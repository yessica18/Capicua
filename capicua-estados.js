/**
 * CAPICÚA — Separación del progreso académico y el estado del juego (P0.5)
 *
 * QUE PIDE EL DOCUMENTO
 * RM-03: "La vida RPG es independiente del progreso académico."
 * RM-08: "Las recompensas nunca certifican dominio académico."
 * P0.5:  migrar capicua-estado-v1 hacia academicProgress
 *        (capicua_academic_v2) y rpgState (capicua_rpg_v2) sin perder
 *        avance ni avatares existentes.
 *
 * COMO ESTABA
 * Las 34 claves del estado vivian en un solo bloque, capicua-estado-v1.
 * Las monedas, los cosmeticos y los cofres compartian archivo con la
 * evidencia de aprendizaje (dominio, errores, estadisticas). Se
 * comprobo que hoy las recompensas no alteran lo academico, pero era
 * una coincidencia feliz, no una garantia: cualquier fallo al guardar
 * el juego se llevaba por delante el historial de estudio.
 *
 * QUE HACE ESTE MODULO
 * Guarda, ademas del bloque original, dos copias separadas e
 * independientes. El motor sigue trabajando igual (cero riesgo), pero
 * la evidencia academica queda en su propia caja:
 *
 *   capicua_academic_v2 -> dominio, errores, estadisticas, laboratorios,
 *                          diagnostico, planes e historial
 *   capicua_rpg_v2      -> xp, monedas, objetos, cofres, misiones,
 *                          jefes, logros, arcade y rachas
 *
 * Si algun dia el estado del juego se pierde o se corrompe, el progreso
 * academico se puede recuperar entero desde su propia caja.
 *
 * No toca la interfaz: ni estilos, ni HTML, ni animaciones.
 */
(function () {
  "use strict";

  var LEGADO    = "capicua-estado-v1";
  var ACADEMICO = "capicua_academic_v2";
  var JUEGO     = "capicua_rpg_v2";

  // Evidencia de aprendizaje. Nunca la escribe una recompensa.
  var CLAVES_ACADEMICAS = [
    "mastery",      // dominio por habilidad
    "errors",       // registro de las 6 categorias de error
    "stats",        // aciertos, fallos, superados, recuperados
    "labs",         // laboratorios
    "diagnostic",   // diagnostico inicial
    "plans",        // plan de estudio
    "history"       // historial de actividad academica
  ];

  // Estado del juego: motivacional y cosmetico.
  var CLAVES_JUEGO = [
    "xp", "pi", "owned", "equipped", "weapons", "defeated", "dailyChest",
    "bestCombo", "achievements", "missions", "missionProgress", "bosses",
    "legendary", "curios", "arcade", "plus", "streak", "daily"
  ];

  function leerJSON(clave) {
    try { var t = localStorage.getItem(clave); return t ? JSON.parse(t) : null; }
    catch (e) { return null; }
  }
  function escribirJSON(clave, obj) {
    try { localStorage.setItem(clave, JSON.stringify(obj)); return true; }
    catch (e) { return false; }
  }

  function extraer(estado, claves) {
    var out = {};
    claves.forEach(function (k) { if (estado && estado[k] !== undefined) out[k] = estado[k]; });
    return out;
  }

  /** Separa el estado actual en sus dos cajas. */
  function separar(estado) {
    if (!estado || typeof estado !== "object") return false;
    var ahora = Date.now();
    var okA = escribirJSON(ACADEMICO, {
      v: 2, tipo: "academicProgress", actualizado: ahora,
      datos: extraer(estado, CLAVES_ACADEMICAS)
    });
    var okR = escribirJSON(JUEGO, {
      v: 2, tipo: "rpgState", actualizado: ahora,
      datos: extraer(estado, CLAVES_JUEGO)
    });
    return okA && okR;
  }

  /**
   * Migracion desde el bloque antiguo. Es segura de repetir y NUNCA
   * borra capicua-estado-v1: el documento pide migrar sin perder nada,
   * asi que el original se conserva como respaldo.
   */
  function migrar() {
    var legado = leerJSON(LEGADO);
    if (!legado) return "sin estado previo";
    if (leerJSON(ACADEMICO) && leerJSON(JUEGO)) return "ya estaba separado";
    return separar(legado) ? "migrado" : "no se pudo migrar";
  }

  /**
   * Recupera la evidencia academica si el estado del juego se perdio.
   * Devuelve los datos academicos guardados, para volcarlos al motor.
   */
  function recuperarAcademico() {
    var caja = leerJSON(ACADEMICO);
    return caja && caja.datos ? caja.datos : null;
  }

  /** Permite auditar que la separacion existe y esta al dia. */
  function verificar() {
    var a = leerJSON(ACADEMICO), r = leerJSON(JUEGO);
    var S = window.CapEngine && window.CapEngine.S;
    return {
      academicoGuardado: !!a,
      juegoGuardado: !!r,
      clavesAcademicas: a && a.datos ? Object.keys(a.datos) : [],
      clavesJuego: r && r.datos ? Object.keys(r.datos) : [],
      cajasIndependientes: !!(a && r),
      alDia: !!(S && a && JSON.stringify(a.datos) === JSON.stringify(extraer(S, CLAVES_ACADEMICAS)))
    };
  }

  /** Engancha el guardado del motor para mantener las cajas al dia. */
  function enganchar() {
    var E = window.CapEngine;
    if (!E || !E.Store || typeof E.Store.save !== "function" || E.Store.__separado) return false;

    var guardarOriginal = E.Store.save.bind(E.Store);
    E.Store.save = function (forzar) {
      var r = guardarOriginal(forzar);
      try { separar(E.S); } catch (e) { /* guardar las copias nunca debe romper el juego */ }
      return r;
    };
    E.Store.__separado = true;

    migrar();
    try { separar(E.S); } catch (e) {}
    return true;
  }

  window.CapEstados = {
    separar: function () { return separar(window.CapEngine && window.CapEngine.S); },
    migrar: migrar,
    verificar: verificar,
    recuperarAcademico: recuperarAcademico,
    CLAVES_ACADEMICAS: CLAVES_ACADEMICAS,
    CLAVES_JUEGO: CLAVES_JUEGO
  };

  if (!enganchar()) {
    var n = 0;
    var t = setInterval(function () { if (enganchar() || ++n > 60) clearInterval(t); }, 250);
    window.addEventListener("load", enganchar);
  }
})();
