/**
 * CAPICÚA — Equivalencia matemática y clasificación de errores (P1)
 *
 * DOS COSAS QUE PIDE EL DOCUMENTO
 *
 * 1. Pizarra por EQUIVALENCIA, no por coincidencia literal:
 *    "evalúa pasos intermedios y equivalencia matemática (no
 *     coincidencia literal); acepta métodos alternativos válidos".
 *    Es decir: si la respuesta correcta es (x+2)(x+3) y la estudiante
 *    escribe (x+3)(x+2) o x^2+5x+6, las tres valen. Comparar textos
 *    las daría por malas.
 *
 * 2. Clasificar el error en las SEIS categorías de la Parte IV:
 *    conceptual, procedimental, de cálculo, de signo, de lectura y
 *    de representación.
 *
 * COMO SE COMPRUEBA LA EQUIVALENCIA
 * Sin álgebra simbólica: se evalúan las dos expresiones en varios
 * puntos al azar. Si coinciden en todos, son la misma función. Es el
 * método estándar de identidad numérica y no se deja engañar por el
 * orden de los factores ni por la forma de escribirlo.
 *
 * HONESTIDAD ANTE LA DUDA
 * Si una expresión no se puede leer con seguridad, NO se declara
 * incorrecta: se devuelve "no se pudo comparar". Marcar como error
 * algo que quizá estaba bien sería lo peor que podría pasarle a quien
 * estudia.
 *
 * No toca la interfaz: ni estilos, ni HTML, ni animaciones.
 */
(function (raiz) {
  "use strict";

  /* ─────────────── lectura de expresiones ─────────────── */

  function limpiar(txt) {
    return String(txt == null ? "" : txt)
      .toLowerCase()
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[−–—]/g, "-")
      .replace(/×/g, "*").replace(/÷/g, "/")
      .replace(/²/g, "^2").replace(/³/g, "^3").replace(/⁴/g, "^4")
      .replace(/\s+/g, "")
      .trim();
  }

  /**
   * Convierte la expresión a algo que se pueda evaluar:
   * inserta las multiplicaciones implícitas (2x, (x+1)(x+2), 3(x-1))
   * y traduce ^ a potencia.
   */
  function aFuncion(expr) {
    var s = limpiar(expr);
    if (!s) return null;
    if (s.indexOf("=") >= 0) s = s.split("=")[0];   // se compara el lado izquierdo
    if (!/^[0-9a-z+\-*/^().]+$/.test(s)) return null;

    // Equilibrio de paréntesis: si no cierra, no se arriesga.
    var ab = 0;
    for (var i = 0; i < s.length; i++) {
      if (s[i] === "(") ab++;
      else if (s[i] === ")") ab--;
      if (ab < 0) return null;
    }
    if (ab !== 0) return null;

    // Una sola variable (la pizarra trabaja con una incógnita).
    var letras = s.match(/[a-z]/g) || [];
    var unicas = letras.filter(function (v, i, a) { return a.indexOf(v) === i; });
    if (unicas.length > 1) return null;
    var v = unicas[0] || "x";

    var js = s
      .replace(new RegExp("(\\d)(" + v + ")", "g"), "$1*$2")   // 2x  -> 2*x
      .replace(new RegExp("(" + v + ")(\\d)", "g"), "$1^$2")   // x2  -> x^2
      .replace(/(\d|\))\(/g, "$1*(")                            // 2(  -> 2*(
      .replace(new RegExp("(" + v + ")\\(", "g"), "$1*(")       // x(  -> x*(
      .replace(/\)(\d)/g, ")*$1")                               // )2  -> )*2
      .replace(new RegExp("\\)(" + v + ")", "g"), ")*$1")       // )x  -> )*x
      .replace(/\^/g, "**");

    try {
      // Solo se permiten caracteres de una expresión aritmética.
      if (!new RegExp("^[0-9" + v + "+\\-*/().]+$").test(js.replace(/\*\*/g, "*"))) return null;
      var f = new Function(v, '"use strict";return (' + js + ');');
      if (typeof f(1) !== "number") return null;
      return f;
    } catch (e) { return null; }
  }

  /**
   * ¿Son la misma expresión matemática?
   * @returns {{equivalentes:boolean|null, motivo:string}}
   *          equivalentes = null significa "no se pudo comparar".
   */
  function equivalentes(a, b) {
    var fa = aFuncion(a), fb = aFuncion(b);
    if (!fa || !fb) {
      return { equivalentes: null, motivo: "No se pudo leer una de las dos expresiones con seguridad." };
    }
    var puntos = [0.5, 1.3, -2.1, 3.7, -0.8, 5.2, 7.9, -4.4, 11.3, 0.17];
    var comparados = 0;
    for (var i = 0; i < puntos.length; i++) {
      var x = puntos[i], va, vb;
      try { va = fa(x); vb = fb(x); } catch (e) { continue; }
      if (!isFinite(va) || !isFinite(vb)) continue;   // se salta polos y raíces
      comparados++;
      var tol = 1e-7 * Math.max(1, Math.abs(va), Math.abs(vb));
      if (Math.abs(va - vb) > tol) {
        return { equivalentes: false, motivo: "Difieren al evaluarlas: en " + x + " una da " + redondear(va) + " y la otra " + redondear(vb) + "." };
      }
    }
    if (comparados < 4) {
      return { equivalentes: null, motivo: "No hubo puntos suficientes para comparar con seguridad." };
    }
    return { equivalentes: true, motivo: "Coinciden en " + comparados + " valores distintos: son la misma expresión." };
  }

  function redondear(n) {
    return Math.abs(n - Math.round(n)) < 1e-9 ? String(Math.round(n)) : String(Math.round(n * 1000) / 1000);
  }

  /* ───────── las 6 categorías de error del documento ───────── */

  var CATEGORIAS = {
    conceptual:     { nombre: "Conceptual",      ayuda: "Explicar la idea con una representación visual o un contraejemplo." },
    procedimental:  { nombre: "Procedimental",   ayuda: "Señalar el paso exacto y reconstruir el procedimiento." },
    calculo:        { nombre: "De cálculo",      ayuda: "Reconocer que el método está bien y guiar la verificación de la cuenta." },
    signo:          { nombre: "De signo",        ayuda: "Mostrar la regla de signos con ejemplos y representación." },
    lectura:        { nombre: "De lectura",      ayuda: "Enseñar a identificar datos, restricciones y lo que se pregunta." },
    representacion: { nombre: "De representación", ayuda: "Comparar la representación con los datos y el resultado." }
  };

  /**
   * Clasifica un error. Puede devolver VARIAS categorías a la vez o
   * ninguna con confianza: el documento pide admitir baja confianza y
   * "nunca inventar una causa sin evidencia".
   *
   * @param {object} caso
   *        esperado  {string}  respuesta correcta
   *        dada      {string}  lo que escribió la estudiante
   *        pasos     {array}   pasos intermedios, opcional
   *        enunciado {string}  texto del problema, opcional
   */
  function clasificar(caso) {
    caso = caso || {};
    var esperado = caso.esperado, dada = caso.dada;
    var out = { categorias: [], confianza: "baja", detalle: [], correcta: false };

    var eq = equivalentes(esperado, dada);
    if (eq.equivalentes === true) {
      out.correcta = true;
      out.confianza = "alta";
      out.detalle.push("La respuesta es equivalente a la esperada, aunque esté escrita distinto.");
      return out;
    }
    if (eq.equivalentes === null) {
      out.detalle.push(eq.motivo + " No se marca como error: hace falta revisarlo a mano.");
      out.indeterminado = true;
      return out;
    }

    var fe = aFuncion(esperado), fd = aFuncion(dada);

    // ── De signo: coincide al invertir el signo ──
    if (fe && fd) {
      var soloSigno = true, puntosOk = 0;
      [1.3, -2.1, 3.7, 0.5].forEach(function (x) {
        try {
          var a = fe(x), b = fd(x);
          if (!isFinite(a) || !isFinite(b)) return;
          puntosOk++;
          if (Math.abs(a + b) > 1e-7 * Math.max(1, Math.abs(a))) soloSigno = false;
        } catch (e) { soloSigno = false; }
      });
      if (soloSigno && puntosOk >= 3) {
        out.categorias.push("signo");
        out.confianza = "alta";
        out.detalle.push("El resultado es exactamente el opuesto: el método está bien y falló la regla de signos.");
        return terminar(out);
      }
    }

    // ── De cálculo: la forma es la misma, solo cambia un número ──
    var formaE = forma(esperado), formaD = forma(dada);
    if (formaE && formaD && formaE === formaD) {
      out.categorias.push("calculo");
      out.confianza = "media";
      out.detalle.push("El planteamiento tiene la misma estructura; la diferencia está en un valor concreto.");
    }

    // ── Procedimental: usa los mismos elementos en otro orden ──
    var pe = piezas(esperado), pd = piezas(dada);
    if (pe.length && pe.length === pd.length && mismoConjunto(pe, pd) && pe.join("") !== pd.join("")) {
      out.categorias.push("procedimental");
      out.confianza = "media";
      out.detalle.push("Aparecen los mismos elementos pero en otro orden: revisar el orden de las operaciones.");
    }

    // ── De lectura: el enunciado pide algo que la respuesta ignora ──
    if (caso.enunciado) {
      var en = limpiar(caso.enunciado);
      var pistas = ["almenos", "comomaximo", "comominimo", "nomayor", "nomenor", "entre", "solo", "excepto", "positivo", "negativo", "entero"];
      var hayCondicion = pistas.some(function (p) { return en.indexOf(p) >= 0; });
      if (hayCondicion && !out.categorias.length) {
        out.categorias.push("lectura");
        out.confianza = "baja";
        out.detalle.push("El enunciado incluye una condición que conviene volver a leer.");
      }
    }

    // ── De representación: se pedía gráfica, vector o matriz ──
    if (/grafic|vector|matriz|recta|plano|pendiente/.test(limpiar(caso.enunciado || ""))) {
      out.categorias.push("representacion");
      out.detalle.push("La tarea es de representación: comparar dibujo, datos y resultado.");
    }

    // ── Conceptual: no encaja en ninguna de las anteriores ──
    if (!out.categorias.length) {
      out.categorias.push("conceptual");
      out.confianza = "baja";
      out.detalle.push("No hay señal clara de cálculo ni de signo; probablemente sea la idea de fondo. Conviene confirmarlo preguntando.");
    }

    return terminar(out);
  }

  function terminar(out) {
    out.intervenciones = out.categorias.map(function (c) {
      return { categoria: c, nombre: (CATEGORIAS[c] || {}).nombre || c, ayuda: (CATEGORIAS[c] || {}).ayuda || "" };
    });
    return out;
  }

  /** Estructura de la expresión, sustituyendo los números por "n". */
  function forma(e) {
    var s = limpiar(e);
    if (!s) return null;
    return s.replace(/\d+(\.\d+)?/g, "n");
  }

  /** Piezas sueltas (números y variables) de una expresión. */
  function piezas(e) {
    var s = limpiar(e);
    return (s.match(/\d+(\.\d+)?|[a-z]/g) || []).slice(0, 40);
  }

  function mismoConjunto(a, b) {
    var x = a.slice().sort().join("|"), y = b.slice().sort().join("|");
    return x === y;
  }

  /**
   * Revisa una cadena de pasos de la pizarra: cada paso debe seguir
   * siendo equivalente al anterior. Devuelve el primer paso donde se
   * rompe la igualdad, que es justo lo que hay que señalar.
   */
  function revisarPasos(pasos) {
    if (!Array.isArray(pasos) || pasos.length < 2) {
      return { ok: null, motivo: "Hacen falta al menos dos pasos para comparar." };
    }
    for (var i = 1; i < pasos.length; i++) {
      var eq = equivalentes(pasos[i - 1], pasos[i]);
      if (eq.equivalentes === false) {
        return { ok: false, pasoRoto: i + 1, desde: pasos[i - 1], hasta: pasos[i],
                 motivo: "Entre el paso " + i + " y el " + (i + 1) + " la igualdad se pierde. " + eq.motivo };
      }
      if (eq.equivalentes === null) {
        return { ok: null, pasoRoto: i + 1, motivo: eq.motivo };
      }
    }
    return { ok: true, motivo: "Todos los pasos mantienen la igualdad." };
  }

  var API = {
    equivalentes: equivalentes,
    clasificar: clasificar,
    revisarPasos: revisarPasos,
    CATEGORIAS: CATEGORIAS
  };

  if (typeof module !== "undefined" && module.exports) module.exports = API;
  raiz.CapEquivalencia = API;
})(typeof window !== "undefined" ? window : globalThis);
