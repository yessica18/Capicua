/**
 * CAPICÚA — Roles, protección y congelación de vínculos (RM-06 / RM-07)
 *
 * REGLAS QUE IMPLEMENTA
 *
 *   EL MENTOR es el ÚNICO que da pistas estratégicas.
 *   Sin un mentor vinculado no hay pistas: ni Capi, ni la mascota, ni
 *   los cofres las sustituyen. Y el mentor nunca entrega la respuesta
 *   final, solo 2 o 3 pistas progresivas.
 *
 *   LA MASCOTA acompaña y PROTEGE: su escudo absorbe algunos ataques
 *   del enemigo durante la lección. Nunca enseña ni da pistas, nunca
 *   muere y nunca se pierde.
 *
 *   CAPI enseña y evalúa. No da pistas de misión.
 *
 *   CONGELACIÓN SIN PÉRDIDA (RM-07)
 *   Si pasa un día sin entrar, la racha, la mascota y el mentor se
 *   CONGELAN: se ven apagados, en pausa. No se pierden, no mueren, no
 *   se borran. Basta completar una lección para que vuelvan a brillar.
 *   Es la misma idea que Olvidina con las estrellas: se atenúan, nunca
 *   se borran.
 *
 * No toca la interfaz: expone el estado para que la vista lo pinte,
 * sin cambiar estilos, HTML ni animaciones.
 */
(function () {
  "use strict";

  var CLAVE = "vinculos";
  var HORAS_PARA_CONGELAR = 36;   // más de un día sin aparecer
  var ESCUDO_MAXIMO = 3;          // ataques que la mascota puede absorber
  var HORAS_REGENERA_ESCUDO = 6;  // se recupera solo con el tiempo

  function S() {
    var E = window.CapEngine;
    return (E && E.S) ? E.S : null;
  }

  function datos() {
    var s = S();
    if (!s) return null;
    if (!s[CLAVE] || typeof s[CLAVE] !== "object") {
      s[CLAVE] = { ultimaVisita: Date.now(), escudoUsado: 0, escudoDesde: Date.now(), pistasDadas: {} };
    }
    return s[CLAVE];
  }

  function guardar() {
    try { if (window.CapEngine && window.CapEngine.Store) window.CapEngine.Store.save(); } catch (e) {}
  }

  /* ──────────────── congelación de los vínculos ──────────────── */

  function horasSinVenir() {
    var d = datos();
    if (!d || !d.ultimaVisita) return 0;
    return (Date.now() - d.ultimaVisita) / 3600000;
  }

  function congelados() {
    return horasSinVenir() > HORAS_PARA_CONGELAR;
  }

  /**
   * Se llama al completar una lección: todo vuelve a brillar.
   * Es el único gesto necesario para reactivar; no hay castigo ni
   * nada que recuperar, porque nada se perdió.
   */
  function despertar(motivo) {
    var d = datos();
    if (!d) return null;
    var estabanDormidos = congelados();
    d.ultimaVisita = Date.now();
    if (estabanDormidos) {
      // Al volver, la mascota recupera su escudo entero.
      d.escudoUsado = 0;
      d.escudoDesde = Date.now();
    }
    guardar();
    return {
      reactivado: estabanDormidos,
      motivo: motivo || "leccion",
      mensaje: estabanDormidos
        ? "Tu mascota, tu mentor y tu racha vuelven a brillar. Te estaban esperando."
        : "Todo sigue despierto."
    };
  }

  /* ─────────────────────── el mentor ─────────────────────── */

  function mentorActual() {
    var s = S();
    var id = s && s.profile ? s.profile.mentor : null;
    return id || null;
  }

  /** RM-06: sin mentor vinculado no existen las pistas. */
  function puedePedirPista() {
    var m = mentorActual();
    if (!m) {
      return { puede: false, motivo: "sin-mentor",
               mensaje: "Las pistas las da tu mentor, y todavía no tienes uno. Elige un mentor en la sección Mentores y podrá guiarte." };
    }
    if (congelados()) {
      return { puede: true, mentor: m, congelado: true,
               mensaje: "Tu mentor estaba en pausa y despierta para ayudarte." };
    }
    return { puede: true, mentor: m, congelado: false };
  }

  /**
   * Pide una pista al mentor. Son progresivas (2 o 3 niveles) y la
   * última sigue SIN entregar la respuesta final: eso lo prohíbe el
   * documento de forma explícita.
   */
  function pedirPista(tema, nivelPedido) {
    var permiso = puedePedirPista();
    if (!permiso.puede) return { ok: false, motivo: permiso.motivo, mensaje: permiso.mensaje };

    var d = datos();
    var clave = String(tema || "general");
    var dadas = d.pistasDadas[clave] || 0;
    var nivel = Math.max(1, Math.min(3, nivelPedido || (dadas + 1)));

    var guiones = {
      1: "Piensa primero qué te están dando y qué te piden. Nombra el dato clave antes de operar.",
      2: "Hay un camino conocido para este tipo de problema. Recuerda la propiedad o el método que conecta ese dato con lo que buscas.",
      3: "Escribe el primer paso del método y compruébalo tú: si ese paso es correcto, el resto se ordena solo. No te voy a dar el resultado: quiero que lo veas tú."
    };

    d.pistasDadas[clave] = Math.max(dadas, nivel);
    guardar();

    return {
      ok: true,
      de: permiso.mentor,
      nivel: nivel,
      ultima: nivel >= 3,
      texto: guiones[nivel],
      // Queda explícito para cualquier vista que lo use.
      entregaRespuesta: false
    };
  }

  /** Ni la mascota ni Capi pueden dar pistas de misión (RM-06). */
  function pistaDeMascota() {
    return { ok: false, motivo: "rol-incorrecto",
             mensaje: "Tu mascota te acompaña y te protege, pero las pistas son cosa del mentor." };
  }

  /* ─────────────────────── la mascota ─────────────────────── */

  function mascotaActual() {
    var s = S();
    if (!s) return null;
    if (s.profile && s.profile.avatar && s.profile.avatar.pet && s.profile.avatar.pet !== "pet-ninguna") {
      return s.profile.avatar.pet;
    }
    return (s.plus && s.plus.ally) || null;
  }

  /** El escudo se regenera solo con el paso del tiempo. */
  function escudo() {
    var d = datos();
    if (!d) return { disponible: 0, maximo: ESCUDO_MAXIMO };
    var horas = (Date.now() - (d.escudoDesde || Date.now())) / 3600000;
    var recuperados = Math.floor(horas / HORAS_REGENERA_ESCUDO);
    if (recuperados > 0 && d.escudoUsado > 0) {
      d.escudoUsado = Math.max(0, d.escudoUsado - recuperados);
      d.escudoDesde = Date.now();
      guardar();
    }
    var hay = mascotaActual() ? Math.max(0, ESCUDO_MAXIMO - d.escudoUsado) : 0;
    return { disponible: hay, maximo: mascotaActual() ? ESCUDO_MAXIMO : 0, mascota: mascotaActual(), congelada: congelados() };
  }

  /**
   * La mascota intercepta un ataque del enemigo durante la lección.
   * Devuelve si lo absorbió. Nunca muere ni se pierde por hacerlo.
   */
  function absorberAtaque() {
    var d = datos();
    if (!d) return { absorbido: false, motivo: "sin-estado" };
    var m = mascotaActual();
    if (!m) {
      return { absorbido: false, motivo: "sin-mascota",
               mensaje: "No tienes mascota activa que te proteja todavía." };
    }
    var e = escudo();
    if (e.disponible <= 0) {
      return { absorbido: false, motivo: "escudo-agotado", restantes: 0,
               mensaje: "El escudo de tu mascota está recargándose. Vuelve a estar listo en un rato." };
    }
    d.escudoUsado = Math.min(ESCUDO_MAXIMO, d.escudoUsado + 1);
    if (d.escudoUsado === 1) d.escudoDesde = Date.now();
    guardar();
    return {
      absorbido: true,
      restantes: Math.max(0, ESCUDO_MAXIMO - d.escudoUsado),
      mensaje: "Tu mascota se interpone y bloquea el ataque."
    };
  }

  /* ──────────────────── estado para la vista ──────────────────── */

  function estado() {
    var cong = congelados();
    var m = mentorActual(), p = mascotaActual();
    var racha = null;
    try { racha = window.CapRachas ? window.CapRachas.estado("magnetar") : null; } catch (e) {}

    return {
      congelados: cong,
      horasSinVenir: Math.round(horasSinVenir() * 10) / 10,
      mentor: { id: m, hay: !!m, congelado: cong, rol: "Único que da pistas estratégicas. Nunca da la respuesta final." },
      mascota: { id: p, hay: !!p, congelada: cong, escudo: escudo(), rol: "Acompaña y protege. No enseña ni da pistas." },
      capi: { rol: "Enseña y evalúa. No da pistas de misión." },
      racha: racha ? { actual: racha.actual, record: racha.record, congelada: racha.congelada } : null,
      // RM-07, siempre verdadero
      sePierdeAlgo: false,
      mensaje: cong
        ? "Tu mentor, tu mascota y tu racha están en pausa, esperándote. Completa una lección y vuelven a brillar: no se ha perdido nada."
        : "Todo está despierto y acompañándote."
    };
  }

  /** Enganche: al guardar progreso de una lección, todo despierta. */
  function enganchar() {
    var E = window.CapEngine;
    if (!E || !E.Store || E.Store.__roles) return false;
    datos();
    E.Store.__roles = true;
    return true;
  }

  window.CapRoles = {
    estado: estado,
    despertar: despertar,
    congelados: congelados,
    puedePedirPista: puedePedirPista,
    pedirPista: pedirPista,
    pistaDeMascota: pistaDeMascota,
    escudo: escudo,
    absorberAtaque: absorberAtaque,
    AJUSTES: { horasParaCongelar: HORAS_PARA_CONGELAR, escudoMaximo: ESCUDO_MAXIMO, horasRegeneraEscudo: HORAS_REGENERA_ESCUDO }
  };

  if (!enganchar()) {
    var n = 0;
    var t = setInterval(function () { if (enganchar() || ++n > 60) clearInterval(t); }, 250);
  }
})();
