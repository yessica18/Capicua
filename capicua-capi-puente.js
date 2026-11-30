/**
 * CAPICÚA — Puente entre la Capi del navegador y el backend /api/capi-ask
 *
 * EL PROBLEMA QUE RESUELVE
 * El frontend pedia su proveedor de IA a window.claude.use("sample"),
 * que solo existe dentro de un artifact de Claude, o a CapAPI, cuya URL
 * base esta vacia en produccion. En capicuamath.netlify.app no habia
 * ninguno de los dos, asi que CapIA.AI.get() devolvia null y cualquier
 * pregunta a Capi terminaba en {code:"unavailable"}.
 *
 * Mientras tanto la funcion /api/capi-ask si funciona y ademas trae una
 * guia pedagogica local (localFallback) que nadie estaba mostrando.
 *
 * QUE HACE
 * Envuelve CapIA.AI.get: si no aparece ningun proveedor nativo, entrega
 * uno que habla con /api/capi-ask respetando el contrato que ya usa el
 * resto del codigo: recibe texto o lista de mensajes, admite onText para
 * el efecto de escritura y devuelve { text }.
 *
 * No toca la interfaz: ni estilos, ni HTML, ni animaciones. Solo
 * reconecta la tuberia que estaba suelta.
 *
 * Cuando se configure GEMINI_API_KEY en Netlify, Capi empieza a
 * responder con IA real sin cambiar una sola linea mas.
 */
(function () {
  "use strict";

  var ENDPOINT = "/api/capi-ask";
  var TIEMPO_MAX = 25000;

  /** Convierte lo que recibe AI.ask en { message, history }. */
  function normalizar(entrada) {
    if (typeof entrada === "string") return { message: entrada, history: [] };

    if (Array.isArray(entrada)) {
      var turnos = entrada
        .filter(function (m) { return m && m.content; })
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
      if (typeof opciones.onText === "function") { try { opciones.onText(texto); } catch (e) {} }
      return { text: texto, offline: true, source: "motor-local" };
    } catch (e) { return null; }
  }

  /** Proveedor con la misma firma que esperaba el codigo original. */
  async function proveedorBackend(entrada, opciones) {
    opciones = opciones || {};
    var datos = normalizar(entrada);

    if (!datos.message.trim()) throw { code: "empty", message: "Sin pregunta" };

    var control = new AbortController();
    var reloj = setTimeout(function () { control.abort(); }, TIEMPO_MAX);

    var resp;
    try {
      resp = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: datos.message,
          history: datos.history,
          mode: opciones.mode || "aprender",
          studentName: nombreEstudiante()
        }),
        signal: control.signal
      });
    } catch (err) {
      clearTimeout(reloj);
      // Sin red: antes de rendirse, Capi intenta resolverlo aqui mismo.
      var local = resolverAqui(datos.message, opciones);
      if (local) return local;
      throw { code: err && err.name === "AbortError" ? "timeout" : "offline" };
    }
    clearTimeout(reloj);

    if (resp.status === 429) throw { code: "rate_limited" };
    if (!resp.ok) {
      // El backend no esta (404 sin funciones, 500, etc.). El motor
      // matematico vive tambien en el navegador, asi que el ejercicio
      // se resuelve igual: RM-01, el aprendizaje no depende de la red.
      var local2 = resolverAqui(datos.message, opciones);
      if (local2) return local2;
      throw { code: "unavailable", status: resp.status };
    }

    var data;
    try { data = await resp.json(); } catch (e) { throw { code: "unavailable" }; }

    var texto = data && data.text ? String(data.text) : "";

    // Si la IA no esta disponible, el backend igual trae una guia local
    // revisada. Antes se descartaba y el estudiante se quedaba sin nada;
    // ahora se muestra, siempre señalada como guia local y no como IA.
    if (data && data.offline && data.localFallback) {
      texto = texto + "\n\n" + String(data.localFallback) +
        "\n\n_(Guía local de CAPICÚA, no generada por inteligencia artificial.)_";
    }

    if (!texto) throw { code: "unavailable" };

    // El codigo existente usa onText para ir pintando la respuesta.
    if (typeof opciones.onText === "function") {
      try { opciones.onText(texto); } catch (e) {}
    }

    return { text: texto, offline: !!(data && data.offline), source: (data && data.source) || "capi-ask" };
  }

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
