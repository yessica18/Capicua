/**
 * CAPICÚA — Puente entre la Capi del navegador y el endpoint /api/capi
 *
 * QUE RESUELVE
 * El frontend pedia su proveedor de IA a window.claude.use("sample"),
 * que solo existe dentro de un artifact, o a CapAPI, cuya URL base esta
 * vacia en produccion. Sin ninguno de los dos, CapIA.AI.get() devolvia
 * null y cualquier pregunta a Capi terminaba en {code:"unavailable"}.
 *
 * QUE HACE
 * Envuelve CapIA.AI.get: si no aparece un proveedor nativo, entrega uno
 * que habla con /api/capi (Gemini corre en el VPS, la clave nunca llega
 * al navegador) respetando el contrato que ya usa el resto del codigo:
 * recibe texto o lista de mensajes, admite onText para el efecto de
 * escritura y devuelve { text }.
 *
 * CONTRATO DEL ENDPOINT
 *   POST /api/capi   Content-Type: application/json
 *   envia  { pregunta: "<=800 caracteres", contexto?: "enunciado actual" }
 *   200    { respuesta: "texto de Capi" }
 *   4xx/5xx{ error: "mensaje amigable para el estudiante" }
 *
 * CADENA DE RESPALDO, para que el chat nunca quede en blanco:
 *   /api/capi -> motor matematico local (CapSolver) -> /api/capi-ask
 *   -> aviso amable dentro del chat.
 *
 * Mientras espera, deshabilita el boton de enviar. No toca la interfaz:
 * ni estilos, ni HTML, ni animaciones.
 */
(function () {
  "use strict";

  // Endpoint propio con Gemini en el backend. La clave vive en el
  // servidor: el navegador nunca la ve.
  var ENDPOINT = "/api/capi";
  // Respaldo: la funcion anterior, por si el endpoint nuevo no responde.
  var ENDPOINT_PREVIO = "/api/capi-ask";
  var TIEMPO_MAX = 30000;
  var MAX_PREGUNTA = 800;

  /** Mensajes claros para el estudiante segun el fallo. */
  var MENSAJES = {
    429: "Estoy recibiendo muchas preguntas ahora mismo. Espera un momento y vuelve a intentarlo.",
    503: "El servicio de IA esta ocupado. Intentalo de nuevo en unos segundos.",
    502: "No logre comunicarme con el servicio de IA. Intentalo otra vez.",
    500: "Algo fallo de mi lado. Intentalo de nuevo, por favor.",
    400: "No pude entender esa pregunta. Intenta escribirla de otra forma.",
    timeout: "Me esta tomando demasiado responder. Intentalo de nuevo.",
    offline: "Parece que no hay conexion. Revisa tu internet e intentalo otra vez."
  };

  /** Mientras Capi piensa, el boton de enviar queda deshabilitado. */
  function bloquearEnvio(bloquear) {
    try {
      var form = document.querySelector("#cf");
      if (!form) return;
      var btn = form.querySelector('button[type="submit"]');
      if (!btn) return;
      btn.disabled = !!bloquear;
      btn.setAttribute("aria-busy", bloquear ? "true" : "false");
    } catch (e) {}
  }

  /**
   * El resto del codigo espera onText({text, delta}), nunca una cadena:
   * el chat hace ({text}) => ... y una cadena le llegaba como undefined.
   */
  function pintar(opciones, texto) {
    if (!opciones || typeof opciones.onText !== "function") return;
    try { opciones.onText({ text: texto, delta: texto }); } catch (e) {}
  }

  /** Enunciado del ejercicio o leccion en pantalla, si lo hay. */
  function contextoActual() {
    try {
      var sel = ".exam-question, .ex-q, #dq .dq, .dq";
      var vista = document.getElementById("view");
      if (!vista) return "";
      var el = vista.querySelector(sel);
      var txt = el ? (el.innerText || "").trim() : "";
      return txt.slice(0, 600);
    } catch (e) { return ""; }
  }

  /** Convierte lo que recibe AI.ask en { message, history }. */
  function normalizar(entrada) {
    if (typeof entrada === "string") return { message: entrada, history: [] };

    if (Array.isArray(entrada)) {
      // El primer turno "user" es el bloque de reglas de Capi, no algo
      // que dijera el estudiante: no debe viajar como contexto.
      var esReglas = function (m) {
        var c = String(m.content || "");
        return c.length > 400 && /Eres Capi|Reglas:/.test(c);
      };
      var turnos = entrada
        .filter(function (m) { return m && m.content && !esReglas(m); })
        .filter(function (m, i, a) {
          // Tras quitar las reglas queda su acuse ("Entendido. Soy Capi.").
          return !(i === 0 && m.role === "assistant" && /Soy Capi/.test(m.content));
        })
        .map(function (m) {
          return { role: m.role === "assistant" ? "assistant" : "user", content: String(m.content) };
        });
      // El ultimo turno del estudiante es la pregunta; el resto, contexto.
      var ultimo = "";
      for (var i = turnos.length - 1; i >= 0; i--) {
        if (turnos[i].role === "user") { ultimo = turnos[i].content; turnos.splice(i, 1); break; }
      }
      return { message: ultimo || (turnos.length ? turnos[turnos.length - 1].content : ""), history: turnos.slice(-10) };
    }

    if (entrada && typeof entrada === "object" && entrada.content) {
      return { message: String(entrada.content), history: [] };
    }
    return { message: String(entrada == null ? "" : entrada), history: [] };
  }

  /** Nombre del estudiante, si el motor ya lo tiene. */
  function nombreEstudiante() {
    try {
      var S = window.CapEngine && window.CapEngine.S;
      return (S && (S.name || (S.profile && S.profile.name))) || "Aventurero";
    } catch (e) { return "Aventurero"; }
  }

  /**
   * Resuelve con el motor matematico que corre en el propio navegador.
   * Es el ultimo recurso cuando el backend no responde, y hace que
   * factorizar, resolver ecuaciones o derivar funcionen siempre.
   */
  function resolverAqui(mensaje, opciones) {
    try {
      var S = window.CapSolver;
      if (!S || !S.resolver) return null;
      var sol = S.resolver(mensaje);
      if (!sol) return null;
      var texto = S.formatear(sol);
      pintar(opciones, texto);
      return { text: texto, offline: true, source: "motor-local" };
    } catch (e) { return null; }
  }

  /** Proveedor con la misma firma que esperaba el codigo original. */
  async function proveedorBackend(entrada, opciones) {
    opciones = opciones || {};
    var datos = normalizar(entrada);

    if (!datos.message.trim()) throw { code: "empty", message: "Sin pregunta" };

    var pregunta = datos.message.trim().slice(0, MAX_PREGUNTA);

    // Contexto: lo que pase quien llama, o el enunciado en pantalla, o
    // los ultimos turnos de la conversacion.
    var contexto = opciones.contexto || contextoActual();
    if (!contexto && datos.history.length) {
      contexto = datos.history.slice(-4)
        .map(function (m) { return (m.role === "user" ? "Estudiante: " : "Capi: ") + m.content; })
        .join("\n").slice(0, 600);
    }

    bloquearEnvio(true);
    try {
      var control = new AbortController();
      var reloj = setTimeout(function () { control.abort(); }, TIEMPO_MAX);
      // El boton "Detener" del chat manda su propia senal: se encadena
      // para que cancelar de verdad corte la peticion.
      var detener = function () { try { control.abort(); } catch (e) {} };
      if (opciones.signal) {
        if (opciones.signal.aborted) detener();
        else opciones.signal.addEventListener("abort", detener);
      }
      var resp = null, fallo = null;

      try {
        resp = await fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pregunta: pregunta, contexto: contexto || undefined }),
          signal: control.signal
        });
      } catch (err) {
        fallo = (err && err.name === "AbortError") ? "timeout" : "offline";
      }
      clearTimeout(reloj);
      if (opciones.signal) {
        try { opciones.signal.removeEventListener("abort", detener); } catch (e) {}
      }
      // Si fue el estudiante quien detuvo, no se muestra ningun aviso.
      if (opciones.signal && opciones.signal.aborted) throw { code: "cancelled" };

      // Sin red o sin respuesta: el motor matematico del navegador
      // resuelve igual factorizar, ecuaciones y derivadas.
      if (fallo) {
        var local = resolverAqui(pregunta, opciones);
        if (local) return local;
        return respuestaAmable(MENSAJES[fallo], opciones);
      }

      var data = null;
      try { data = await resp.json(); } catch (e) { data = null; }

      // Respuesta buena
      if (resp.ok && data && data.respuesta) {
        var texto = String(data.respuesta);
        pintar(opciones, texto);
        return { text: texto, source: "capi-api" };
      }

      // El backend contesto con un error pensado para mostrarse tal cual.
      // Antes de rendirse, si es matematica Capi la resuelve aqui mismo.
      var localB = resolverAqui(pregunta, opciones);
      if (localB) return localB;

      var mensaje = (data && data.error)
        ? String(data.error)
        : (MENSAJES[resp.status] || "No pude responder en este momento. Intentalo de nuevo.");

      // Ultimo intento: la funcion anterior, si sigue desplegada.
      if (!resp.ok && resp.status >= 500) {
        var previo = await intentarPrevio(pregunta, datos, opciones);
        if (previo) return previo;
      }
      return respuestaAmable(mensaje, opciones);
    } finally {
      bloquearEnvio(false);
    }
  }

  /** Muestra el aviso dentro del chat, sin romper nada. */
  function respuestaAmable(mensaje, opciones) {
    var texto = String(mensaje || "No pude responder ahora mismo.");
    pintar(opciones, texto);
    return { text: texto, aviso: true, source: "aviso" };
  }

  /** Respaldo con el endpoint anterior. Devuelve null si tampoco sirve. */
  async function intentarPrevio(pregunta, datos, opciones) {
    try {
      var r = await fetch(ENDPOINT_PREVIO, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: pregunta, history: datos.history,
          mode: opciones.mode || "aprender", studentName: nombreEstudiante()
        })
      });
      if (!r.ok) return null;
      var d = await r.json();
      var texto = d && d.text ? String(d.text) : "";

      // Ese backend trae ademas una guia local revisada; se muestra
      // siempre señalada como guia, nunca como respuesta de la IA.
      if (d && d.offline && d.localFallback) {
        texto = texto + "\n\n" + String(d.localFallback) +
          "\n\n_(Guía local de CAPICÚA, no generada por inteligencia artificial.)_";
      }
      if (!texto) return null;

      pintar(opciones, texto);
      return { text: texto, offline: !!(d && d.offline), source: (d && d.source) || "capi-ask" };
    } catch (e) { return null; }
  }

  /**
   * CapIA.AI.json llama proveedor.json: sin esto el "Quiz con Capi"
   * fallaba con TypeError en lugar de generar preguntas.
   */
  proveedorBackend.json = async function (entrada, opciones) {
    var r = await proveedorBackend(entrada, opciones || {});
    var txt = String((r && r.text) || "");
    var m = txt.match(/[\[{][\s\S]*[\]}]/);
    return JSON.parse(m ? m[0] : txt);
  };

  /** El modo investigacion pregunta por las capacidades disponibles. */
  proveedorBackend.limits = async function () {
    return { images: false, tools: false };
  };

  /** Envuelve CapIA.AI.get conservando el proveedor nativo si aparece. */
  function instalar() {
    var IA = window.CapIA;
    if (!IA || !IA.AI || typeof IA.AI.get !== "function" || IA.AI.__puente) return false;

    var getOriginal = IA.AI.get.bind(IA.AI);

    IA.AI.get = async function () {
      var nativo = null;
      try { nativo = await getOriginal(); } catch (e) { nativo = null; }
      return nativo || proveedorBackend;   // El nativo siempre tiene prioridad.
    };

    IA.AI.__puente = true;
    return true;
  }

  if (!instalar()) {
    // CapIA puede definirse despues; se reintenta un rato y se deja de
    // insistir para no quedar girando en vano.
    var intentos = 0;
    var t = setInterval(function () {
      if (instalar() || ++intentos > 40) clearInterval(t);
    }, 250);
    document.addEventListener("DOMContentLoaded", instalar);
    window.addEventListener("load", instalar);
  }
})();
