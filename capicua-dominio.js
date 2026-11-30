/**
 * CAPICÚA — Las Tres Llaves: estándar estricto de dominio (P1)
 *
 * QUE PIDE EL DOCUMENTO
 * "Una calificación de 85 % en una actividad describe solo esa sesión
 *  y no certifica dominio por sí sola."
 *
 *   Llave 1 — Dominio:      >= 80 % en una evaluación representativa,
 *                           con un tamaño mínimo de muestra.
 *   Llave 2 — Consistencia: resolver problemas equivalentes en MAS DE
 *                           UNA actividad o sesión (3 aciertos seguidos
 *                           son señal positiva, nunca única prueba).
 *   Llave 3 — Retención:    desempeño suficiente en al menos DOS repasos
 *                           espaciados (primer intervalo ~24 h).
 *   Transferencia:          al menos un problema nuevo o aplicado
 *                           resuelto justificando el método.
 *
 * Progresión: NO INICIADO → EN PROGRESO → COMPETENTE → DOMINADO → CONSOLIDADO
 *
 * Y una regla que el documento repite: el sistema debe poder decir
 * "evidencia insuficiente" en vez de inventarse un nivel. Eso es lo que
 * hace este módulo: calcula el nivel SOLO con evidencia registrada y,
 * cuando no alcanza, lo dice.
 *
 * RM-08: ninguna recompensa, cofre, racha ni batalla puede mover esto.
 * Solo entran evidencias académicas con su procedimiento.
 *
 * Los datos viven en CapEngine.S.mastery, que capicua-estados.js guarda
 * en la caja academica independiente (capicua_academic_v2).
 *
 * No toca la interfaz: ni estilos, ni HTML, ni animaciones.
 */
(function () {
  "use strict";

  var UMBRAL_DOMINIO   = 0.80;  // Llave 1: 80 %
  var MUESTRA_MINIMA   = 5;     // ejercicios mínimos para que el % signifique algo
  var SESIONES_MINIMAS = 2;     // Llave 2: más de una actividad o sesión
  var REPASOS_MINIMOS  = 2;     // Llave 3: al menos dos repasos espaciados
  var HORAS_ENTRE_REPASOS = 20; // ~24 h con holgura, el documento lo deja ajustable
  var RETENCION_MINIMA = 0.70;  // "desempeño suficiente" en el repaso

  var NIVELES = ["no iniciado", "en progreso", "competente", "dominado", "consolidado"];

  function estado() {
    var E = window.CapEngine;
    if (!E || !E.S) return null;
    if (!E.S.mastery || typeof E.S.mastery !== "object") E.S.mastery = {};
    return E.S;
  }

  function nuevaHabilidad() {
    return {
      intentos: [],       // { ok, ts, sesion, tipo, conPista, justifico }
      repasos: [],        // { ts, acierto }
      nivel: "no iniciado",
      actualizado: 0
    };
  }

  function registroDe(id) {
    var S = estado();
    if (!S) return null;
    if (!S.mastery[id]) S.mastery[id] = nuevaHabilidad();
    var h = S.mastery[id];
    // Compatibilidad: si venia de un formato anterior, no se pierde nada.
    if (!Array.isArray(h.intentos)) h.intentos = [];
    if (!Array.isArray(h.repasos)) h.repasos = [];
    return h;
  }

  /**
   * Registra UNA evidencia académica.
   *
   * @param {string} id        habilidad (p. ej. "factorizacion")
   * @param {object} ev
   *        ok        {boolean} si la resolvió correctamente
   *        tipo      {string}  "practica" | "evaluacion" | "repaso" | "transferencia"
   *        sesion    {string}  identificador de la sesión o actividad
   *        conPista  {boolean} si recibió ayuda (se registra, no castiga)
   *        justifico {boolean} si explicó el método (necesario para transferencia)
   */
  function registrar(id, ev) {
    if (!id || !ev || typeof ev !== "object") return null;
    var h = registroDe(id);
    if (!h) return null;

    var ahora = ev.ts || Date.now();
    var tipo = ev.tipo || "practica";
    var entrada = {
      ok: !!ev.ok,
      ts: ahora,
      sesion: String(ev.sesion || ("s" + new Date(ahora).toISOString().slice(0, 13))),
      tipo: tipo,
      conPista: !!ev.conPista,
      justifico: !!ev.justifico
    };

    if (tipo === "repaso") h.repasos.push({ ts: ahora, acierto: !!ev.ok });
    h.intentos.push(entrada);

    // No crece sin límite: se conservan los 200 intentos más recientes.
    if (h.intentos.length > 200) h.intentos = h.intentos.slice(-200);
    if (h.repasos.length > 50) h.repasos = h.repasos.slice(-50);

    var ev2 = evaluar(id);
    h.nivel = ev2.nivel;
    h.actualizado = ahora;

    try { if (window.CapEngine && window.CapEngine.Store) window.CapEngine.Store.save(); } catch (e) {}
    return ev2;
  }

  /** Llave 1 — Dominio: >= 80 % con muestra suficiente. */
  function llaveDominio(h) {
    var evalu = h.intentos.filter(function (i) { return i.tipo === "evaluacion" || i.tipo === "practica"; });
    if (evalu.length < MUESTRA_MINIMA) {
      return { ok: false, suficiente: false,
               detalle: "Evidencia insuficiente: " + evalu.length + " de " + MUESTRA_MINIMA + " ejercicios mínimos." };
    }
    var aciertos = evalu.filter(function (i) { return i.ok; }).length;
    var pct = aciertos / evalu.length;
    return { ok: pct >= UMBRAL_DOMINIO, suficiente: true, valor: pct,
             detalle: Math.round(pct * 100) + " % de acierto en " + evalu.length + " ejercicios (se piden " + Math.round(UMBRAL_DOMINIO * 100) + " %)." };
  }

  /** Llave 2 — Consistencia: acierta en más de una sesión distinta. */
  function llaveConsistencia(h) {
    var sesiones = {};
    h.intentos.forEach(function (i) {
      if (!sesiones[i.sesion]) sesiones[i.sesion] = { ok: 0, total: 0 };
      sesiones[i.sesion].total++;
      if (i.ok) sesiones[i.sesion].ok++;
    });
    var buenas = Object.keys(sesiones).filter(function (s) {
      return sesiones[s].ok > 0 && (sesiones[s].ok / sesiones[s].total) >= 0.5;
    });
    return { ok: buenas.length >= SESIONES_MINIMAS, suficiente: Object.keys(sesiones).length >= SESIONES_MINIMAS,
             valor: buenas.length,
             detalle: "Resuelto con acierto en " + buenas.length + " de " + Object.keys(sesiones).length +
                      " sesiones (se piden " + SESIONES_MINIMAS + " distintas)." };
  }

  /** Llave 3 — Retención: >= 2 repasos espaciados con buen desempeño. */
  function llaveRetencion(h) {
    if (h.repasos.length < REPASOS_MINIMOS) {
      return { ok: false, suficiente: false,
               detalle: "Faltan repasos: " + h.repasos.length + " de " + REPASOS_MINIMOS + "." };
    }
    var orden = h.repasos.slice().sort(function (a, b) { return a.ts - b.ts; });
    var espaciados = 0;
    for (var i = 1; i < orden.length; i++) {
      if ((orden[i].ts - orden[i - 1].ts) >= HORAS_ENTRE_REPASOS * 3600000) espaciados++;
    }
    var aciertos = orden.filter(function (r) { return r.acierto; }).length;
    var tasa = aciertos / orden.length;
    var ok = espaciados >= (REPASOS_MINIMOS - 1) && tasa >= RETENCION_MINIMA;
    return { ok: ok, suficiente: true, valor: tasa,
             detalle: orden.length + " repasos, " + espaciados + " realmente espaciados, " +
                      Math.round(tasa * 100) + " % de acierto." };
  }

  /** Transferencia: un problema nuevo o aplicado resuelto justificando. */
  function llaveTransferencia(h) {
    var t = h.intentos.filter(function (i) { return i.tipo === "transferencia" && i.ok && i.justifico; });
    return { ok: t.length >= 1, suficiente: true, valor: t.length,
             detalle: t.length + " reto(s) de transferencia resuelto(s) justificando el método." };
  }

  /**
   * Calcula el nivel con la evidencia disponible. Nunca inventa: si no
   * alcanza para decidir, lo dice con "evidencia insuficiente".
   */
  function evaluar(id) {
    var S = estado();
    if (!S || !S.mastery[id]) {
      return { id: id, nivel: "no iniciado", evidenciaInsuficiente: true,
               llaves: {}, razon: "Todavía no hay evidencia registrada de esta habilidad." };
    }
    var h = S.mastery[id];
    if (!h.intentos || !h.intentos.length) {
      return { id: id, nivel: "no iniciado", evidenciaInsuficiente: true,
               llaves: {}, razon: "Todavía no hay evidencia registrada de esta habilidad." };
    }

    var k = {
      dominio: llaveDominio(h),
      consistencia: llaveConsistencia(h),
      retencion: llaveRetencion(h),
      transferencia: llaveTransferencia(h)
    };

    var nivel, razon;
    var insuficiente = !k.dominio.suficiente;

    if (k.dominio.ok && k.consistencia.ok && k.retencion.ok && k.transferencia.ok) {
      // Consolidado exige sostenerlo: más repasos de los mínimos.
      if (h.repasos.length > REPASOS_MINIMOS && k.retencion.valor >= 0.8) {
        nivel = "consolidado";
        razon = "Las tres llaves más transferencia, sostenidas en repasos posteriores.";
      } else {
        nivel = "dominado";
        razon = "Cumple las tres llaves y la transferencia.";
      }
    } else if (k.dominio.ok && k.consistencia.ok) {
      nivel = "competente";
      razon = "Domina y es consistente, pero falta " +
              (!k.retencion.ok ? "retención en repasos espaciados" : "un reto de transferencia") + ".";
    } else if (!k.dominio.suficiente) {
      nivel = "en progreso";
      razon = k.dominio.detalle;
    } else {
      nivel = "en progreso";
      razon = !k.dominio.ok ? k.dominio.detalle : k.consistencia.detalle;
    }

    return {
      id: id, nivel: nivel, llaves: k, razon: razon,
      evidenciaInsuficiente: insuficiente,
      // Un porcentaje aislado JAMAS certifica: queda explícito.
      certificaPorPorcentaje: false
    };
  }

  /** Resumen legible de todas las habilidades con evidencia. */
  function resumen() {
    var S = estado();
    if (!S) return [];
    return Object.keys(S.mastery).map(function (id) {
      var e = evaluar(id);
      return { habilidad: id, nivel: e.nivel, razon: e.razon };
    });
  }

  /** Qué le falta exactamente a una habilidad para subir de nivel. */
  function queFalta(id) {
    var e = evaluar(id);
    var faltan = [];
    Object.keys(e.llaves).forEach(function (n) {
      if (!e.llaves[n].ok) faltan.push({ llave: n, detalle: e.llaves[n].detalle });
    });
    return { nivel: e.nivel, faltan: faltan };
  }

  window.CapDominio = {
    registrar: registrar,
    evaluar: evaluar,
    resumen: resumen,
    queFalta: queFalta,
    NIVELES: NIVELES,
    UMBRALES: {
      dominio: UMBRAL_DOMINIO, muestraMinima: MUESTRA_MINIMA,
      sesionesMinimas: SESIONES_MINIMAS, repasosMinimos: REPASOS_MINIMOS,
      horasEntreRepasos: HORAS_ENTRE_REPASOS, retencionMinima: RETENCION_MINIMA
    }
  };
})();
