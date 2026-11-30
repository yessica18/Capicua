/**
 * CAPICÚA — Las rachas astronómicas (RM-09)
 *
 * Tres formas de sostener el hábito de estudio, cada una basada en un
 * objeto real del universo elegido porque su rareza explica la regla:
 *
 *   MAGNETAR (en solitario)
 *     Una estrella de neutrones con el campo magnético más brutal que
 *     se conoce. Tu constancia personal: un día de estudio la alimenta.
 *
 *   SISTEMA BINARIO DE CONTACTO (en pareja)
 *     Dos estrellas tan cercanas que comparten su envoltura y se tocan.
 *     Regla del documento: si una de las dos no estudia, la otra NO es
 *     castigada. La racha avanza si cualquiera de las dos aparece.
 *
 *   CÚMULO GLOBULAR (con amigos, 2 a 50)
 *     Cientos de miles de estrellas ligadas por gravedad desde hace
 *     12.000 millones de años. Avanza si participa la mayoría del grupo
 *     (umbral configurable y visible, como pide el documento).
 *
 * REGLAS QUE CUMPLE (RM-09)
 *   - Se congelan y reactivan automáticamente tras una ausencia.
 *   - El récord histórico NUNCA se pierde, pase lo que pase.
 *   - Cero culpa: no hay mensajes de reproche por faltar.
 *   - Zona horaria, corte diario y período de gracia explícitos.
 *
 * Convive con la racha que ya existía (CapEngine.S.streak): la lee como
 * base del Magnetar para no perder los días ya acumulados.
 *
 * No toca la interfaz: ni estilos, ni HTML, ni animaciones.
 */
(function () {
  "use strict";

  var CLAVE = "rachas";
  var CORTE_HORA = 4;          // el día de estudio cambia a las 4 a.m. local
  var GRACIA_HORAS = 6;        // margen antes de considerar rota una racha
  var UMBRAL_GRUPO = 0.5;      // mayoría del grupo (visible y configurable)

  /** Los tres tipos, con su dato astronómico real. */
  var TIPOS = {
    magnetar: {
      id: "magnetar",
      nombre: "Magnetar",
      modo: "solitario",
      lema: "Tu constancia, imposible de ignorar",
      dato: "Su campo magnético es tan intenso que a 1.000 km desordenaría los átomos de tu cuerpo. Es el imán más potente del universo conocido.",
      color: "#8be9ff"
    },
    binario: {
      id: "binario",
      nombre: "Sistema Binario de Contacto",
      modo: "pareja",
      lema: "Dos que se sostienen",
      dato: "Dos estrellas tan pegadas que comparten la misma envoltura de gas y se rozan mientras giran en apenas unas horas.",
      color: "#ff9ad5",
      // Si una no estudia, la otra no pierde nada (RM-09).
      bastaUno: true
    },
    cumulo: {
      id: "cumulo",
      nombre: "Cúmulo Globular",
      modo: "amigos",
      lema: "Muchos, unidos por gravedad",
      dato: "Cientos de miles de estrellas apretadas en una bola que lleva unos 12.000 millones de años sin deshacerse: de lo más antiguo que existe.",
      color: "#ffd98b",
      umbral: UMBRAL_GRUPO
    }
  };

  /* ───────── fechas: día de estudio con corte e hora local ───────── */

  /** Devuelve el "día de estudio" (AAAA-MM-DD) aplicando el corte. */
  function diaDe(ts) {
    var d = new Date(ts == null ? Date.now() : ts);
    if (d.getHours() < CORTE_HORA) d.setDate(d.getDate() - 1);
    return d.getFullYear() + "-" +
           String(d.getMonth() + 1).padStart(2, "0") + "-" +
           String(d.getDate()).padStart(2, "0");
  }

  function diasEntre(a, b) {
    if (!a || !b) return null;
    var pa = a.split("-").map(Number), pb = b.split("-").map(Number);
    var da = Date.UTC(pa[0], pa[1] - 1, pa[2]), db = Date.UTC(pb[0], pb[1] - 1, pb[2]);
    return Math.round((db - da) / 86400000);
  }

  /* ───────────────────── estado y persistencia ───────────────────── */

  function raiz() {
    var E = window.CapEngine;
    if (!E || !E.S) return null;
    if (!E.S[CLAVE] || typeof E.S[CLAVE] !== "object") E.S[CLAVE] = {};
    return E.S[CLAVE];
  }

  function nueva(tipo) {
    return {
      tipo: tipo,
      actual: 0,
      record: 0,          // nunca se borra (RM-09)
      ultimoDia: null,
      congelada: false,
      diasActivos: [],    // historial reciente
      miembros: [],       // para pareja y grupo
      aportes: {}         // dia -> [ids que participaron]
    };
  }

  function obtener(tipo) {
    var R = raiz();
    if (!R || !TIPOS[tipo]) return null;
    if (!R[tipo]) {
      R[tipo] = nueva(tipo);
      // El Magnetar hereda lo que la persona ya llevaba acumulado:
      // su esfuerzo previo no se tira a la basura.
      if (tipo === "magnetar") {
        try {
          var vieja = window.CapEngine.S.streak;
          if (vieja && typeof vieja.cur === "number") {
            R[tipo].actual = vieja.cur;
            R[tipo].record = Math.max(vieja.best || 0, vieja.cur || 0);
            R[tipo].ultimoDia = vieja.last ? diaDe(vieja.last) : null;
          }
        } catch (e) {}
      }
    }
    return R[tipo];
  }

  function guardar() {
    try { if (window.CapEngine && window.CapEngine.Store) window.CapEngine.Store.save(); } catch (e) {}
  }

  /* ─────────────────────── lógica de racha ─────────────────────── */

  /**
   * Revisa si la racha sigue viva. Si hubo ausencia, NO la borra:
   * la congela y conserva el récord. Reactivar es volver a estudiar.
   */
  function revisar(r) {
    if (!r.ultimoDia) return r;
    var hoy = diaDe();
    var dif = diasEntre(r.ultimoDia, hoy);
    if (dif === null) return r;

    // Mismo día o el siguiente: la racha sigue viva.
    if (dif <= 1) { r.congelada = false; return r; }

    // Margen de gracia: un despiste de unas horas no rompe nada.
    var horasDesde = (Date.now() - new Date(r.ultimoDia + "T12:00:00").getTime()) / 3600000;
    if (dif === 2 && horasDesde < (24 + GRACIA_HORAS)) { r.congelada = false; return r; }

    // Ausencia real: se congela. El récord permanece intacto.
    r.congelada = true;
    return r;
  }

  /**
   * Registra actividad válida de estudio.
   * @param {string} tipo    magnetar | binario | cumulo
   * @param {string} quien   id de la persona (para pareja y grupo)
   */
  function registrar(tipo, quien) {
    var r = obtener(tipo);
    if (!r) return null;
    var def = TIPOS[tipo];
    var hoy = diaDe();
    quien = quien || "yo";

    if (!r.aportes[hoy]) r.aportes[hoy] = [];
    if (r.aportes[hoy].indexOf(quien) < 0) r.aportes[hoy].push(quien);

    // ¿El día cuenta ya como completo para este tipo de racha?
    if (!cuentaElDia(r, def, hoy)) { guardar(); return estadoDe(tipo); }

    if (r.ultimoDia === hoy) { guardar(); return estadoDe(tipo); } // ya contaba

    revisar(r);
    var dif = r.ultimoDia ? diasEntre(r.ultimoDia, hoy) : null;

    if (r.congelada || dif === null || dif > 2) {
      // Reactivación tras ausencia: empieza de nuevo SIN perder el récord.
      r.actual = 1;
      r.congelada = false;
    } else {
      r.actual = r.actual + 1;
    }

    r.ultimoDia = hoy;
    r.record = Math.max(r.record, r.actual);
    r.diasActivos.push(hoy);
    if (r.diasActivos.length > 120) r.diasActivos = r.diasActivos.slice(-120);

    // El Magnetar mantiene sincronizada la racha original.
    if (tipo === "magnetar") {
      try {
        var S = window.CapEngine.S;
        if (S.streak) { S.streak.cur = r.actual; S.streak.best = Math.max(S.streak.best || 0, r.record); S.streak.last = Date.now(); }
      } catch (e) {}
    }

    guardar();
    return estadoDe(tipo);
  }

  /** Decide si la participación de hoy basta para que el día cuente. */
  function cuentaElDia(r, def, hoy) {
    var hoyAportes = r.aportes[hoy] || [];
    if (def.modo === "solitario") return hoyAportes.length >= 1;

    if (def.modo === "pareja") {
      // bastaUno: la falta de actividad de una no castiga a la otra.
      return hoyAportes.length >= 1;
    }

    if (def.modo === "amigos") {
      var total = Math.max(1, r.miembros.length || hoyAportes.length);
      return (hoyAportes.length / total) >= (def.umbral || UMBRAL_GRUPO);
    }
    return false;
  }

  /** Define quiénes forman la pareja o el grupo. */
  function definirMiembros(tipo, lista) {
    var r = obtener(tipo);
    if (!r) return null;
    r.miembros = Array.isArray(lista) ? lista.slice(0, 50) : [];
    guardar();
    return estadoDe(tipo);
  }

  /** Estado legible de una racha, sin una sola palabra de reproche. */
  function estadoDe(tipo) {
    var r = obtener(tipo), def = TIPOS[tipo];
    if (!r) return null;
    revisar(r);
    var hoy = diaDe();
    var hoyAportes = r.aportes[hoy] || [];
    var total = Math.max(1, r.miembros.length || hoyAportes.length || 1);

    var mensaje;
    if (r.actual === 0 && r.record === 0) mensaje = "Aún no has empezado esta racha. Cuando quieras.";
    else if (r.congelada) mensaje = "Tu racha está congelada esperándote. Tu récord de " + r.record + " sigue guardado.";
    else if (r.ultimoDia === hoy) mensaje = "Hoy ya cuenta. Llevas " + r.actual + (r.actual === 1 ? " día." : " días.");
    else mensaje = "Llevas " + r.actual + (r.actual === 1 ? " día" : " días") + ". Hoy todavía puedes sumar.";

    return {
      tipo: tipo,
      nombre: def.nombre,
      modo: def.modo,
      lema: def.lema,
      dato: def.dato,
      color: def.color,
      actual: r.actual,
      record: r.record,       // jamás se pierde
      congelada: !!r.congelada,
      hoyCuenta: r.ultimoDia === hoy,
      participacionHoy: hoyAportes.length,
      miembros: r.miembros.length,
      umbral: def.umbral || null,
      faltanHoy: def.modo === "amigos"
        ? Math.max(0, Math.ceil(total * (def.umbral || UMBRAL_GRUPO)) - hoyAportes.length)
        : 0,
      mensaje: mensaje
    };
  }

  function todas() {
    return Object.keys(TIPOS).map(estadoDe);
  }

  window.CapRachas = {
    TIPOS: TIPOS,
    registrar: registrar,
    estado: estadoDe,
    todas: todas,
    definirMiembros: definirMiembros,
    diaDe: diaDe,
    AJUSTES: { corteHora: CORTE_HORA, graciaHoras: GRACIA_HORAS, umbralGrupo: UMBRAL_GRUPO }
  };
})();
