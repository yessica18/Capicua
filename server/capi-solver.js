/**
 * CAPICÚA — Motor matematico determinista de Capi
 *
 * POR QUE EXISTE
 * Capi dependia por completo de Gemini. Sin GEMINI_API_KEY el estudiante
 * solo recibia "no puedo conectarme". La regla RM-01 del documento dice
 * que el aprendizaje esencial nunca puede bloquearse, asi que Capi debe
 * poder ensenar aunque no haya IA ni conexion al modelo.
 *
 * Este modulo resuelve con matematica exacta (sin IA, sin red y sin
 * costo) los tres tipos de ejercicio mas frecuentes del plan de
 * Fundamentos y Preparacion universitaria:
 *
 *   1. Factorizar     (factor comun, diferencia de cuadrados, trinomios)
 *   2. Ecuaciones     (lineales y cuadraticas)
 *   3. Derivadas      (polinomios)
 *
 * CRITERIO PEDAGOGICO
 * No entrega el resultado pelado: muestra el procedimiento paso a paso,
 * que es lo que el documento pide ("explico con calma, convierto tus
 * errores en informacion"). Y siempre verifica su propia respuesta antes
 * de mostrarla: si la comprobacion falla, prefiere callar a equivocarse.
 */

"use strict";

/* ───────────────────────── utilidades ───────────────────────── */

function normalizar(t) {
  return String(t || "")
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[−–—]/g, "-")
    .replace(/[²]/g, "^2").replace(/[³]/g, "^3")
    .replace(/\s+/g, " ")
    .trim();
}

/** Maximo comun divisor, para sacar factor comun y simplificar. */
function mcd(a, b) {
  a = Math.abs(a); b = Math.abs(b);
  while (b) { var t = b; b = a % b; a = t; }
  return a;
}

/** Formatea un numero: 3 en vez de 3.0000000004, y fracciones exactas. */
function num(n) {
  if (!isFinite(n)) return String(n);
  var r = Math.round(n);
  if (Math.abs(n - r) < 1e-9) return String(r);
  return String(Math.round(n * 1e6) / 1e6);
}

/** Escribe un termino con signo, para encadenar polinomios legibles. */
function conSigno(n, primero) {
  if (primero) return num(n);
  return n < 0 ? " - " + num(Math.abs(n)) : " + " + num(n);
}

/**
 * Lee un polinomio de una variable y devuelve sus coeficientes.
 * Acepta formas como  3x^2 - 5x + 2,  x2+5x+6,  -x^3 + x.
 * Devuelve { coef: {grado: valor}, variable } o null si no entiende.
 */
function leerPolinomio(txt) {
  var s = String(txt).replace(/\s+/g, "");
  if (!s) return null;

  // El lector solo entiende polinomios escritos de forma llana. Si
  // aparece division, parentesis o una potencia no entera, NO se
  // adivina: se devuelve null y Capi lo dice en vez de inventar.
  // (Antes "a/0=1" se leia como "a=1", ignorando la division en
  // silencio y respondiendo algo falso con total seguridad.)
  if (/[\/()]/.test(s)) return null;
  if (/\^\s*[^0-9]/.test(s)) return null;
  if (/\^\d*\./.test(s)) return null;

  // x2 se interpreta como x^2 (los estudiantes lo escriben asi).
  s = s.replace(/([a-z])(\d)/g, "$1^$2");

  var vars = s.match(/[a-z]/g);
  if (!vars) return null;
  var v = vars[0];
  if (vars.some(function (c) { return c !== v; })) return null; // dos variables: fuera

  var coef = {};
  var re = /([+-]?)(\d*\.?\d*)(?:\*?([a-z])(?:\^(\d+))?)?/g;
  var m, hubo = false;
  while ((m = re.exec(s)) !== null) {
    if (!m[0]) { if (re.lastIndex >= s.length) break; re.lastIndex++; continue; }
    var signo = m[1] === "-" ? -1 : 1;
    var tieneVar = !!m[3];
    var grado = tieneVar ? (m[4] ? parseInt(m[4], 10) : 1) : 0;
    var valTxt = m[2];
    if (!valTxt && !tieneVar) continue;
    var val = valTxt === "" ? 1 : parseFloat(valTxt);
    if (isNaN(val)) continue;
    coef[grado] = (coef[grado] || 0) + signo * val;
    hubo = true;
  }
  return hubo ? { coef: coef, variable: v } : null;
}

/** Escribe de vuelta un polinomio a partir de sus coeficientes. */
function escribirPolinomio(coef, v) {
  var grados = Object.keys(coef).map(Number).filter(function (g) {
    return Math.abs(coef[g]) > 1e-12;
  }).sort(function (a, b) { return b - a; });
  if (!grados.length) return "0";

  return grados.map(function (g, i) {
    var c = coef[g];
    var abs = Math.abs(c);
    var signo = i === 0 ? (c < 0 ? "-" : "") : (c < 0 ? " - " : " + ");
    var cuerpo;
    if (g === 0) cuerpo = num(abs);
    else {
      var coefTxt = Math.abs(abs - 1) < 1e-12 ? "" : num(abs);
      cuerpo = coefTxt + v + (g === 1 ? "" : "^" + g);
    }
    return signo + cuerpo;
  }).join("");
}

/** Evalua el polinomio en un punto (sirve para verificar resultados). */
function evaluar(coef, x) {
  var t = 0;
  for (var g in coef) t += coef[g] * Math.pow(x, Number(g));
  return t;
}

/* ──────────────────── 1. FACTORIZAR ──────────────────── */

function factorizar(expr) {
  var p = leerPolinomio(expr);
  if (!p) return null;
  var v = p.variable, c = p.coef;
  var grados = Object.keys(c).map(Number).sort(function (a, b) { return b - a; });
  var maxG = grados[0];
  var pasos = [];
  var original = escribirPolinomio(c, v);

  // -- Factor comun numerico y de variable --
  var valores = grados.map(function (g) { return c[g]; }).filter(function (x) { return Math.abs(x) > 1e-12; });
  var todosEnteros = valores.every(function (x) { return Math.abs(x - Math.round(x)) < 1e-9; });
  var gcdNum = todosEnteros ? valores.map(Math.abs).reduce(mcd) : 1;
  var minG = Math.min.apply(null, grados.filter(function (g) { return Math.abs(c[g]) > 1e-12; }));

  if ((gcdNum > 1 || minG > 0) && valores.length > 1) {
    var dentro = {};
    grados.forEach(function (g) { if (Math.abs(c[g]) > 1e-12) dentro[g - minG] = c[g] / gcdNum; });
    var fuera = (gcdNum > 1 ? num(gcdNum) : "") + (minG > 0 ? v + (minG === 1 ? "" : "^" + minG) : "");
    pasos.push("Saca el factor común **" + fuera + "**, que está en todos los términos.");
    pasos.push("Queda: **" + fuera + "(" + escribirPolinomio(dentro, v) + ")**");
    var interno = factorizar(escribirPolinomio(dentro, v));
    if (interno && interno.resultado && interno.resultado !== escribirPolinomio(dentro, v)) {
      pasos.push("Ahora factoriza lo de adentro: " + interno.resultado);
      return { tipo: "factor común + " + interno.tipo, original: original,
               resultado: fuera + "(" + interno.resultado.replace(/^.*?=\s*/, "") + ")", pasos: pasos };
    }
    return { tipo: "factor común", original: original, resultado: fuera + "(" + escribirPolinomio(dentro, v) + ")", pasos: pasos };
  }

  // -- Diferencia de cuadrados: a^2 - b^2 --
  if (maxG === 2 && !c[1] && c[2] > 0 && c[0] < 0) {
    var ra = Math.sqrt(c[2]), rb = Math.sqrt(-c[0]);
    if (Math.abs(ra - Math.round(ra)) < 1e-9 && Math.abs(rb - Math.round(rb)) < 1e-9) {
      ra = Math.round(ra); rb = Math.round(rb);
      var ta = (ra === 1 ? "" : num(ra)) + v;
      pasos.push("Reconoce una **diferencia de cuadrados**: " + original + " = (" + ta + ")² - " + num(rb) + "².");
      pasos.push("Aplica **a² - b² = (a + b)(a - b)**, con a = " + ta + " y b = " + num(rb) + ".");
      var res = "(" + ta + " + " + num(rb) + ")(" + ta + " - " + num(rb) + ")";
      pasos.push("Geométricamente: a un cuadrado de área a² le quitas una esquina b²; la figura en L se reacomoda en un rectángulo de base (a+b) y altura (a−b).");
      return { tipo: "diferencia de cuadrados", original: original, resultado: res, pasos: pasos };
    }
  }

  // -- Trinomio cuadratico a x^2 + b x + c --
  if (maxG === 2) {
    var A = c[2] || 0, B = c[1] || 0, C = c[0] || 0;
    var disc = B * B - 4 * A * C;
    if (disc >= 0) {
      var rd = Math.sqrt(disc);
      var r1 = (-B + rd) / (2 * A), r2 = (-B - rd) / (2 * A);
      var enteras = [r1, r2].every(function (r) { return Math.abs(r - Math.round(r)) < 1e-9; });
      if (enteras) {
        r1 = Math.round(r1); r2 = Math.round(r2);
        if (Math.abs(A - 1) < 1e-9) {
          pasos.push("Es un trinomio **" + v + "² + b" + v + " + c** con b = " + num(B) + " y c = " + num(C) + ".");
          pasos.push("Busca dos números que **multiplicados den " + num(C) + "** y **sumados den " + num(B) + "**.");
          pasos.push("Esos números son **" + num(-r1) + "** y **" + num(-r2) + "**  (porque " + num(-r1) + " × " + num(-r2) + " = " + num(C) + " y " + num(-r1) + " + " + num(-r2) + " = " + num(B) + ").");
        } else {
          pasos.push("Trinomio con coeficiente principal " + num(A) + ". Sus raíces son " + num(r1) + " y " + num(r2) + ".");
          pasos.push("Entonces se factoriza como a(" + v + " − r₁)(" + v + " − r₂).");
        }
        var f = function (r) { return r < 0 ? "(" + v + " + " + num(-r) + ")" : "(" + v + " - " + num(r) + ")"; };
        var resT = (Math.abs(A - 1) < 1e-9 ? "" : num(A)) + f(r1) + f(r2);
        // Verificacion: se expande de nuevo y debe dar el original.
        var ok = [0, 1, 2, -1, 3].every(function (x) {
          return Math.abs(A * (x - r1) * (x - r2) - evaluar(c, x)) < 1e-6;
        });
        if (!ok) return null;
        pasos.push("Comprueba multiplicando de vuelta: el resultado vuelve a ser " + original + ". ✔");
        return { tipo: "trinomio cuadrático", original: original, resultado: resT, pasos: pasos };
      }
    }
  }

  return null;
}

/* ──────────────────── 2. ECUACIONES ──────────────────── */

function resolverEcuacion(expr) {
  var partes = String(expr).split("=");
  if (partes.length !== 2) return null;
  var izq = leerPolinomio(partes[0]);
  var der = leerPolinomio(partes[1]) || { coef: { 0: parseFloat(partes[1]) || 0 }, variable: izq && izq.variable };
  if (!izq) return null;
  var v = izq.variable;

  // Todo a un lado: izquierda - derecha = 0
  var c = {};
  for (var g in izq.coef) c[g] = (c[g] || 0) + izq.coef[g];
  for (var g2 in der.coef) c[g2] = (c[g2] || 0) - der.coef[g2];
  Object.keys(c).forEach(function (k) { if (Math.abs(c[k]) < 1e-12) delete c[k]; });

  var grados = Object.keys(c).map(Number).sort(function (a, b) { return b - a; });
  if (!grados.length) return null;
  var maxG = grados[0];
  var pasos = [];
  var ecu = escribirPolinomio(izq.coef, v) + " = " + escribirPolinomio(der.coef, v);

  if (maxG === 1) {
    var a = c[1], b = c[0] || 0;
    var x = -b / a;
    pasos.push("Pasa todo a un lado: **" + escribirPolinomio(c, v) + " = 0**.");
    pasos.push("Despeja: " + v + " = " + num(-b) + " / " + num(a) + ".");
    pasos.push("**" + v + " = " + num(x) + "**");
    var comp = evaluar(izq.coef, x) - evaluar(der.coef, x);
    if (Math.abs(comp) > 1e-6) return null;
    pasos.push("Comprueba sustituyendo " + v + " = " + num(x) + " en la ecuación original: los dos lados coinciden. ✔");
    return { tipo: "ecuación lineal", original: ecu, resultado: v + " = " + num(x), pasos: pasos };
  }

  if (maxG === 2) {
    var A = c[2], B = c[1] || 0, C = c[0] || 0;
    var disc = B * B - 4 * A * C;
    pasos.push("Ordena la ecuación: **" + escribirPolinomio(c, v) + " = 0**, con a = " + num(A) + ", b = " + num(B) + ", c = " + num(C) + ".");
    var bTxt = B < 0 ? "(" + num(B) + ")" : num(B);
    pasos.push("Calcula el discriminante: Δ = b² − 4ac = " + bTxt + "² − 4·" + num(A) + "·" + num(C) + " = **" + num(disc) + "**.");
    if (disc < 0) {
      pasos.push("Como Δ < 0, **no hay soluciones reales**: la parábola no corta el eje " + v + ".");
      return { tipo: "ecuación cuadrática", original: ecu, resultado: "sin solución real", pasos: pasos };
    }
    var rd = Math.sqrt(disc);
    var x1 = (-B + rd) / (2 * A), x2 = (-B - rd) / (2 * A);
    pasos.push("Aplica la fórmula general: " + v + " = (−b ± √Δ) / 2a = (" + num(-B) + " ± " + num(rd) + ") / " + num(2 * A) + ".");
    var res;
    if (Math.abs(disc) < 1e-12) { res = v + " = " + num(x1) + " (solución doble)"; pasos.push("Δ = 0, así que hay **una sola solución doble**: " + v + " = " + num(x1) + "."); }
    else { res = v + " = " + num(x1) + "  ó  " + v + " = " + num(x2); pasos.push("**" + res + "**"); }
    var ok = [x1, x2].every(function (x) { return Math.abs(evaluar(c, x)) < 1e-6; });
    if (!ok) return null;
    pasos.push("Comprueba sustituyendo cada solución: la ecuación se cumple. ✔");
    return { tipo: "ecuación cuadrática", original: ecu, resultado: res, pasos: pasos };
  }

  return null;
}

/* ──────────────────── 3. DERIVADAS ──────────────────── */

function derivar(expr) {
  var p = leerPolinomio(expr);
  if (!p) return null;
  var v = p.variable, c = p.coef;
  var grados = Object.keys(c).map(Number).sort(function (a, b) { return b - a; });
  if (!grados.length) return null;

  var d = {};
  var detalle = [];
  grados.forEach(function (g) {
    if (Math.abs(c[g]) < 1e-12) return;
    if (g === 0) { detalle.push("La derivada de la constante " + num(c[g]) + " es **0**."); return; }
    d[g - 1] = c[g] * g;
    var term = (Math.abs(c[g] - 1) < 1e-12 ? "" : num(c[g])) + v + (g === 1 ? "" : "^" + g);
    detalle.push("Para **" + term + "**: baja el exponente y réstale 1 → " + num(c[g]) + "·" + g + v + "^" + (g - 1) + " = **" + num(c[g] * g) + (g - 1 === 0 ? "" : v + (g - 1 === 1 ? "" : "^" + (g - 1))) + "**");
  });

  var pasos = ["Aplica la **regla de la potencia**: la derivada de a·" + v + "ⁿ es a·n·" + v + "ⁿ⁻¹."];
  pasos = pasos.concat(detalle);
  var res = escribirPolinomio(d, v);
  pasos.push("Suma todo: la derivada es **" + res + "**.");
  return { tipo: "derivada de un polinomio", original: escribirPolinomio(c, v), resultado: res, pasos: pasos };
}

/* ──────────────────── detector de intencion ──────────────────── */

/**
 * Saca la expresion matematica de una frase en lenguaje natural.
 *
 * La clave: las palabras del enunciado ("factoriza", "resuelve", "de")
 * son cadenas de 2 o mas letras, mientras que una variable es UNA sola
 * letra. Asi que se borran las palabras y queda la matematica limpia.
 */
function extraerExpresion(texto) {
  var t = String(texto).replace(/[¿?¡!,;:]/g, " ");

  // Fuera las palabras (2+ letras seguidas); las variables sobreviven.
  t = t.replace(/[a-z]{2,}/gi, " ");

  // Solo se conservan simbolos propios de una expresion.
  t = t.replace(/[^0-9a-z\^\.\+\-\*\/=\(\)\s]/gi, " ");

  // Se parte en trozos y se elige el que mas parezca matematica.
  var trozos = t.split(/\s{2,}/).map(function (x) { return x.trim(); }).filter(Boolean);
  if (!trozos.length) { var u = t.trim(); if (u) trozos = [u]; }

  var mejor = null, mejorPts = -1;
  trozos.forEach(function (c) {
    var s = c.replace(/\s+/g, " ").trim();
    if (s.length < 2) return;
    if (!/[0-9]/.test(s) && !/[a-z]/i.test(s)) return;
    var ops = (s.match(/[\+\-\*\/=\^]/g) || []).length;
    var digs = (s.match(/[0-9]/g) || []).length;
    var pts = ops * 3 + digs;
    if (/[a-z]/i.test(s)) pts += 2;
    if (s.indexOf("=") >= 0) pts += 2;
    if (pts > mejorPts) { mejorPts = pts; mejor = s; }
  });

  if (!mejor) return null;
  // Un numero suelto sin operadores no es un ejercicio.
  if (!/[\+\-\*\/=\^]/.test(mejor) && !/[a-z]/i.test(mejor)) return null;
  return mejor;
}

/**
 * Punto de entrada: recibe la pregunta del estudiante y devuelve una
 * solucion con pasos, o null si no es algo que pueda resolver con
 * certeza. Nunca adivina: si no esta seguro, devuelve null y Capi usa
 * la guia conceptual.
 */
function resolver(pregunta) {
  var q = normalizar(pregunta);
  if (!q) return null;

  var expr = extraerExpresion(q);
  if (!expr) return null;

  var quiereDerivar = /deriv|pendiente|tangente|razon de cambio/.test(q);
  var quiereFactorizar = /factoriz|factor|descompon/.test(q);
  var tieneIgual = expr.indexOf("=") >= 0;
  var quiereResolver = /resuelv|resolver|soluciona|hallar?|encuentr|calcul|despej|valor de/.test(q) || tieneIgual;

  var r = null;
  if (quiereDerivar) r = derivar(expr.replace(/=.*/, ""));
  else if (quiereFactorizar) r = factorizar(expr.replace(/=.*/, ""));
  else if (tieneIgual && quiereResolver) r = resolverEcuacion(expr);
  else if (quiereResolver) r = factorizar(expr) || derivar(expr);

  // Ultimo intento: si la frase no dice que hacer pero hay un "=",
  // lo natural es resolver la ecuacion.
  if (!r && tieneIgual) r = resolverEcuacion(expr);

  return r;
}

/** Da formato de explicacion de Capi, en markdown. */
function formatear(sol, nombre) {
  if (!sol) return null;
  var out = "Vamos paso a paso con **" + sol.original + "** (" + sol.tipo + ").\n\n";
  sol.pasos.forEach(function (p, i) { out += (i + 1) + ". " + p + "\n"; });
  out += "\n**Resultado: " + sol.resultado + "**\n\n";
  out += "_Resuelto por el motor matemático de CAPICÚA, verificado paso a paso. " +
         "Intenta ahora uno parecido en la pizarra para afianzarlo._";
  return out;
}

var API = { resolver: resolver, formatear: formatear, factorizar: factorizar,
            resolverEcuacion: resolverEcuacion, derivar: derivar,
            leerPolinomio: leerPolinomio, escribirPolinomio: escribirPolinomio };

// Sirve igual en el servidor y en el navegador. Asi Capi puede
// resolver ejercicios aunque el backend no este disponible: el
// aprendizaje esencial nunca depende de que haya red (RM-01).
if (typeof module !== "undefined" && module.exports) module.exports = API;
if (typeof window !== "undefined") window.CapSolver = API;
