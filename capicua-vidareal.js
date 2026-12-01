/* ═══════════════════════════════════════════════════════════
   CAPICÚA — "Matemáticas en tu día a día"
   Integrado al motor académico central: cada ejercicio escribe
   en el grafo de habilidades vía CapEngine.answer(), por lo que
   cuenta para el dominio, la transferencia y el repaso espaciado.
   No crea progreso ni economía paralela.
   ═══════════════════════════════════════════════════════════ */
(function(){
  "use strict";

  function init(){
    var t = window.CapEngine, ui = window.CapUI, cos = window.CapCosmos, C = window.CapContent;
    if(!t || !ui || !cos || !C){ setTimeout(init, 200); return; }
    setup(t, ui, cos, C);
  }

  function setup(t, ui, cos, C){

    /* ───────── utilidades ───────── */
    function ri(a, b){ return Math.floor(Math.random() * (b - a + 1)) + a; }
    function pick(a){ return a[Math.floor(Math.random() * a.length)]; }
    function money(n){ return "$" + Math.round(n).toLocaleString("es-CO"); }
    function dec(n){ return String(Math.round(n * 100) / 100).replace(".", ","); }
    function esc(s){ return ui.esc(String(s)); }

    /* Baraja las opciones. correct es el valor bueno; wrongs son
       [valor, tipoDeError, porqué] — el tipo solo se usa cuando el
       estudiante elige esa opción concreta, que es la evidencia. */
    function mk(correct, wrongs, fmt){
      fmt = fmt || String;
      var opts = [{ t: fmt(correct), ok: true }];
      wrongs.forEach(function(w){
        var v = fmt(w[0]);
        if(opts.some(function(o){ return o.t === v; })) return;
        opts.push({ t: v, err: w[1], why: w[2] });
      });
      for(var i = opts.length - 1; i > 0; i--){
        var j = Math.floor(Math.random() * (i + 1)), x = opts[i]; opts[i] = opts[j]; opts[j] = x;
      }
      return opts;
    }

    var ERR = {
      conceptual: "Error conceptual",
      procedimental: "Error procedimental",
      calculo: "Error de cálculo",
      signo: "Error de signo",
      lectura: "Error de lectura",
      representacion: "Error de representación"
    };

    /* ───────── estado propio (solo lo que el motor no guarda) ───────── */
    function vr(){
      var P = t.S;
      if(!P.vidareal) P.vidareal = { done: 0, dayRuns: 0, survived: 0, lvl: 0, profile: "estudiante" };
      return P.vidareal;
    }

    /* ───────── 12 categorías, con ícono celestial del propio universo ───────── */
    var CATS = [
      { id: "compras",       name: "Compras y supermercados",   cel: "aritmetica" },
      { id: "finanzas",      name: "Finanzas personales",       cel: "algebra" },
      { id: "cocina",        name: "Cocina y alimentación",     cel: "geometria" },
      { id: "transporte",    name: "Transporte y movilidad",    cel: "trigonometria" },
      { id: "hogar",         name: "Hogar y construcciones",    cel: "lineal" },
      { id: "tecnologia",    name: "Tecnología y servicios",    cel: "calculo" },
      { id: "estudio",       name: "Estudio y educación",       cel: "datos" },
      { id: "trabajo",       name: "Trabajo y emprendimiento",  cel: "vectorial" },
      { id: "viajes",        name: "Viajes y turismo",          cel: "ecdif" },
      { id: "medioambiente", name: "Medioambiente y recursos",  cel: "fisica" },
      { id: "deporte",       name: "Deportes y actividad física", cel: "em" },
      { id: "comunidad",     name: "Comunidad y sociedad",      cel: "ingenieria" }
    ];
    function catById(id){ for(var i=0;i<CATS.length;i++) if(CATS[i].id===id) return CATS[i]; return CATS[0]; }

    var NIVELES = [
      { n: 1, name: "Cotidiano",  desc: "Operaciones directas, cantidades pequeñas." },
      { n: 2, name: "Práctico",   desc: "Porcentajes, proporciones y comparaciones." },
      { n: 3, name: "Intermedio", desc: "Varios pasos y cifras más grandes." },
      { n: 4, name: "Avanzado",   desc: "Decidir entre alternativas y optimizar." },
      { n: 5, name: "Experto",    desc: "Situaciones integradas y datos de sobra." }
    ];

    /* escala de magnitud según nivel 1–5 */
    function K(lvl){ return [1, 1, 1.6, 2.6, 4, 6][lvl] || 1.6; }

    /* ───────── generadores ─────────
       skill: id real del grafo de habilidades de CAPICÚA.
       Así el progreso NO es paralelo: alimenta el mismo dominio
       que las lecciones del Árbol del Saber. */
    var GEN = {};

    GEN.compras = [
      { id: "descuento", skill: "a9", f: function(L){
        var price = ri(2, 4 + L) * 10000 + ri(0,9) * 1000, pct = pick([10,15,20,25,30,35]);
        var disc = Math.round(price * pct / 100), fin = price - disc;
        return { text: "Un producto cuesta " + money(price) + " y tiene " + pct + "% de descuento.",
          q: "¿Cuánto pagas?",
          opts: mk(fin, [
            [disc, "lectura", "Ese es el descuento, no lo que pagas. La pregunta pide el precio final."],
            [price + disc, "signo", "Sumaste el descuento en vez de restarlo."],
            [Math.round(price * (1 - pct/1000)), "procedimental", "Dividiste entre 1000 en vez de entre 100 al pasar el porcentaje."]
          ], money),
          steps: ["Descuento: " + money(price) + " × " + pct + "% = " + money(disc),
                  "Pagas: " + money(price) + " − " + money(disc) + " = " + money(fin)],
          uso: "Sirve cada vez que compares una oferta real en una tienda." };
      }},
      { id: "porkilo", skill: "a10", f: function(L){
        var gA = ri(250, 400 + L*120), pA = ri(2, 4 + L) * 1000;
        var gB = gA + ri(1,3) * 250, pB = pA + ri(500, 1200 + L*400);
        var ppA = pA/gA, ppB = pB/gB, best = ppA < ppB ? "El producto A" : "El producto B";
        var worst = ppA < ppB ? "El producto B" : "El producto A";
        return { text: "El producto A trae " + gA + " g por " + money(pA) + ". El producto B trae " + gB + " g por " + money(pB) + ".",
          q: "¿Cuál sale más barato por gramo?",
          opts: mk(best, [
            [worst, "conceptual", "Comparaste solo el precio total. Lo que decide es el precio por gramo."],
            ["Cuestan lo mismo por gramo", "calculo", "Al dividir precio entre gramos no dan iguales."],
            ["No se puede determinar", "conceptual", "Sí se puede: basta dividir cada precio entre sus gramos."]
          ]),
          steps: ["A: " + money(pA) + " ÷ " + gA + " g ≈ " + dec(ppA) + " por gramo",
                  "B: " + money(pB) + " ÷ " + gB + " g ≈ " + dec(ppB) + " por gramo",
                  "Gana el menor: " + best.toLowerCase()],
          uso: "Es la comparación que hacen los supermercados en la etiqueta pequeña." };
      }},
      { id: "vuelto", skill: "a2", f: function(L){
        var total = ri(3, 5 + L*2) * 10000 + ri(0,9) * 1000;
        var pago = Math.ceil(total/10000)*10000 + ri(0,2)*10000, v = pago - total;
        return { text: "Pagas una compra de " + money(total) + " con " + money(pago) + ".",
          q: "¿Cuánto te deben devolver?",
          opts: mk(v, [
            [pago + total, "signo", "Sumaste en vez de restar."],
            [total, "lectura", "Ese es el valor de la compra, no el vuelto."],
            [Math.abs(v - 1000), "calculo", "Se te fue un millar al restar."]
          ], money),
          steps: [money(pago) + " − " + money(total) + " = " + money(v)],
          uso: "Para revisar el vuelto antes de salir de la caja." };
      }}
    ];

    GEN.finanzas = [
      { id: "ahorromes", skill: "a2", f: function(L){
        var ing = ri(8, 12 + L*4) * 100000, gas = Math.round(ing * (0.4 + ri(0,3)/10));
        var ah = ing - gas;
        return { text: "Una persona gana " + money(ing) + " al mes y gasta " + money(gas) + ".",
          q: "¿Cuánto ahorra ese mes?",
          opts: mk(ah, [
            [ing + gas, "signo", "Sumaste ingresos y gastos en vez de restarlos."],
            [gas, "lectura", "Ese es el gasto, no el ahorro."],
            [Math.round(ing * 0.1), "conceptual", "El ahorro no es un porcentaje fijo: es lo que sobra."]
          ], money),
          steps: [money(ing) + " − " + money(gas) + " = " + money(ah)],
          uso: "Es la resta con la que empieza cualquier presupuesto." };
      }},
      { id: "metaahorro", skill: "a3", f: function(L){
        var meta = ri(6, 10 + L*3) * 100000, tiene = Math.round(meta * (0.2 + ri(0,4)/10));
        var meses = ri(3, 4 + L), falta = meta - tiene, cuota = Math.round(falta/meses);
        return { text: "Quieres reunir " + money(meta) + ". Ya tienes " + money(tiene) + " y ahorrarás lo mismo cada mes durante " + meses + " meses.",
          q: "¿Cuánto debes ahorrar cada mes?",
          opts: mk(cuota, [
            [Math.round(meta/meses), "procedimental", "Dividiste la meta completa. Primero hay que restar lo que ya tienes."],
            [falta, "lectura", "Eso es lo que falta en total, no lo de cada mes."],
            [Math.round(falta/(meses+1)), "calculo", "Usaste un mes de más al dividir."]
          ], money),
          steps: ["Falta: " + money(meta) + " − " + money(tiene) + " = " + money(falta),
                  "Por mes: " + money(falta) + " ÷ " + meses + " = " + money(cuota)],
          uso: "Para saber si una meta de ahorro es realista con tu sueldo." };
      }},
      { id: "interes", skill: "a9", f: function(L){
        var cap = ri(3, 6 + L*2) * 100000, tasa = pick([1, 1.5, 2, 2.5, 3]);
        var ints = Math.round(cap * tasa / 100);
        return { text: "Un préstamo de " + money(cap) + " cobra " + dec(tasa) + "% de interés simple en un mes.",
          q: "¿Cuánto es el interés de ese mes?",
          opts: mk(ints, [
            [cap + ints, "lectura", "Eso es lo que deberías pagar en total, no el interés."],
            [Math.round(cap * tasa), "procedimental", "Olvidaste dividir entre 100 al usar el porcentaje."],
            [Math.round(ints / 12), "conceptual", "La tasa ya es mensual: no hay que repartirla entre 12."]
          ], money),
          steps: [money(cap) + " × " + dec(tasa) + "% = " + money(cap) + " × " + dec(tasa/100) + " = " + money(ints)],
          uso: "Es lo primero que conviene mirar antes de aceptar una cuota.",
          nota: "Ejercicio simulado con interés simple. No es asesoría financiera." };
      }}
    ];

    GEN.cocina = [
      { id: "receta", skill: "a10", f: function(L){
        var base = ri(2, 2 + L), pA = pick([2,4]), pB = pA + ri(1, 2 + L);
        var res = base * pB / pA;
        return { text: "Una receta usa " + base + " tazas de harina para " + pA + " personas.",
          q: "¿Cuántas tazas necesitas para " + pB + " personas?",
          opts: mk(Math.round(res*2)/2, [
            [base + (pB - pA), "conceptual", "Sumaste la diferencia de personas. La relación es proporcional, no se suma."],
            [base, "lectura", "Esa es la cantidad original, para " + pA + " personas."],
            [base * pB, "procedimental", "Multiplicaste por el total de personas sin dividir entre las " + pA + " originales."]
          ], function(v){ return dec(v) + " tazas"; }),
          steps: [base + " ÷ " + pA + " = " + dec(base/pA) + " tazas por persona",
                  dec(base/pA) + " × " + pB + " = " + dec(res) + " tazas"],
          uso: "Es la misma regla para ajustar cualquier receta a los que sean." };
      }},
      { id: "porcion", skill: "a3", f: function(L){
        var porc = pick([4,6,8,10]), cp = ri(1, 2 + L) * 1000 + ri(0,9)*100;
        var costo = cp * porc;
        return { text: "Preparar un plato para " + porc + " porciones cuesta " + money(costo) + " en total.",
          q: "¿Cuánto cuesta cada porción?",
          opts: mk(cp, [
            [costo, "lectura", "Ese es el costo total, no el de una porción."],
            [costo * porc, "procedimental", "Multiplicaste en vez de dividir."],
            [Math.round(costo/(porc+2)), "calculo", "Usaste un número de porciones distinto al del enunciado."]
          ], money),
          steps: [money(costo) + " ÷ " + porc + " = " + money(cp)],
          uso: "Sirve para ponerle precio a lo que cocinas o vendes." };
      }}
    ];

    GEN.transporte = [
      { id: "horasalida", skill: "a2", f: function(L){
        var h = ri(7,10), m = pick([0,10,15,20,30,45]), antes = pick([5,10,15]), dura = ri(15, 20 + L*8);
        var tot = antes + dura, sal = h*60 + m - tot;
        var f2 = function(x){ var hh = Math.floor(((x%1440)+1440)%1440/60), mm = ((x%60)+60)%60; return (hh<10?"0":"")+hh+":"+(mm<10?"0":"")+mm; };
        return { text: "Tienes una cita a las " + f2(h*60+m) + " y quieres llegar " + antes + " min antes. El recorrido dura " + dura + " min.",
          q: "¿A qué hora debes salir?",
          opts: mk(sal, [
            [h*60 + m - dura, "lectura", "Restaste el recorrido pero olvidaste los " + antes + " min de margen."],
            [h*60 + m + tot, "signo", "Sumaste el tiempo en vez de restarlo."],
            [sal - 60, "calculo", "Se te fue una hora completa al restar."]
          ], f2),
          steps: ["Tiempo a restar: " + antes + " + " + dura + " = " + tot + " min",
                  "Salida: " + f2(h*60+m) + " − " + tot + " min = " + f2(sal)],
          uso: "Es el cálculo que evita llegar tarde a una cita o a un parcial." };
      }},
      { id: "combustible", skill: "a3", f: function(L){
        var rend = pick([10,12,14,16]), lit = ri(2, 2 + L*2), km = rend * lit;
        var precio = ri(13,16) * 1000, costo = lit * precio;
        return { text: "Un vehículo recorre " + km + " km y gasta un litro cada " + rend + " km. El litro cuesta " + money(precio) + ".",
          q: "¿Cuánto cuesta el combustible usado?",
          opts: mk(costo, [
            [km * precio, "conceptual", "Multiplicaste los kilómetros por el precio. Primero hay que saber cuántos litros son."],
            [precio, "lectura", "Ese es el precio de un litro, y se usó más de uno."],
            [Math.round(precio/rend), "procedimental", "Dividiste el precio entre el rendimiento; sobra ese paso."]
          ], money),
          steps: [km + " ÷ " + rend + " = " + lit + " litros", lit + " × " + money(precio) + " = " + money(costo)],
          uso: "Para calcular de verdad cuánto cuesta un viaje en carro o moto." };
      }}
    ];

    GEN.hogar = [
      { id: "baldosas", skill: "g6", f: function(L){
        var largo = ri(3, 4 + L), ancho = ri(2, 3 + L), lado = pick([0.4, 0.5, 0.6]);
        var area = largo * ancho, ab = Math.round(lado*lado*100)/100, n = Math.ceil(area/ab);
        return { text: "Una habitación mide " + largo + " m × " + ancho + " m. Las baldosas son cuadradas de " + dec(lado) + " m de lado.",
          q: "¿Cuántas baldosas se necesitan como mínimo?",
          opts: mk(n, [
            [Math.round(area), "lectura", "Esos son los metros cuadrados del piso, no el número de baldosas."],
            [Math.round(area/lado), "procedimental", "Dividiste entre el lado. Hay que dividir entre el área de la baldosa, que es lado × lado."],
            [Math.round(2*(largo+ancho)), "conceptual", "Calculaste el perímetro. Para cubrir un piso se usa el área."]
          ]),
          steps: ["Área del piso: " + largo + " × " + ancho + " = " + area + " m²",
                  "Área de cada baldosa: " + dec(lado) + " × " + dec(lado) + " = " + dec(ab) + " m²",
                  area + " ÷ " + dec(ab) + " ≈ " + n + " baldosas"],
          uso: "Es el cálculo con el que se compra material sin quedarse corto." };
      }},
      { id: "luz", skill: "a3", f: function(L){
        var kwh = ri(2, 3 + L), tarifa = ri(600, 1100), dias = 30, costo = kwh * tarifa * dias;
        return { text: "Un electrodoméstico consume " + kwh + " kWh al día y el kWh cuesta " + money(tarifa) + ".",
          q: "¿Cuánto cuesta tenerlo encendido " + dias + " días?",
          opts: mk(costo, [
            [kwh * tarifa, "lectura", "Ese es el costo de un solo día."],
            [tarifa * dias, "lectura", "Olvidaste multiplicar por los " + kwh + " kWh diarios."],
            [Math.round(costo/kwh/2), "calculo", "Se perdió un factor por el camino."]
          ], money),
          steps: [kwh + " kWh × " + money(tarifa) + " = " + money(kwh*tarifa) + " al día",
                  money(kwh*tarifa) + " × " + dias + " = " + money(costo)],
          uso: "Para entender de dónde sale el valor del recibo de la luz." };
      }}
    ];

    GEN.tecnologia = [
      { id: "datos", skill: "a9", f: function(L){
        var gb = ri(2, 3 + L*2), pct = ri(30, 90), usado = Math.round(gb*pct/100*10)/10;
        return { text: "Un plan de datos de " + gb + " GB lleva " + pct + "% consumido.",
          q: "¿Cuántos GB has usado?",
          opts: mk(usado, [
            [Math.round((gb-usado)*10)/10, "lectura", "Eso es lo que te queda, no lo consumido."],
            [pct, "representacion", "Confundiste el porcentaje con una cantidad de GB."],
            [Math.round(gb*pct)/10, "procedimental", "Te faltó dividir entre 100 al aplicar el porcentaje."]
          ], function(v){ return dec(v) + " GB"; }),
          steps: [gb + " GB × " + pct + "% = " + gb + " × " + dec(pct/100) + " = " + dec(usado) + " GB"],
          uso: "Para saber si te alcanzan los datos hasta fin de mes." };
      }},
      { id: "planes", skill: "a3", f: function(L){
        var p1 = ri(15, 25 + L*5) * 1000, p2 = p1 + ri(5, 10 + L*4) * 1000;
        var meses = ri(6, 12), dif = (p2 - p1) * meses;
        return { text: "Un servicio cuesta " + money(p1) + " al mes y otro " + money(p2) + " al mes.",
          q: "¿Cuánto más pagarías con el segundo en " + meses + " meses?",
          opts: mk(dif, [
            [p2 - p1, "lectura", "Esa es la diferencia de un mes, no de los " + meses + "."],
            [p2 * meses, "conceptual", "Eso es lo que cuesta el segundo plan. Se pregunta cuánto MÁS."],
            [(p1 + p2) * meses, "signo", "Sumaste los dos planes en vez de restarlos."]
          ], money),
          steps: ["Diferencia mensual: " + money(p2) + " − " + money(p1) + " = " + money(p2-p1),
                  money(p2-p1) + " × " + meses + " = " + money(dif)],
          uso: "Es cómo se compara de verdad una suscripción con otra." };
      }}
    ];

    GEN.estudio = [
      { id: "promedio", skill: "s2", f: function(L){
        var n = ri(3, 3 + L), notas = [];
        for(var i=0;i<n;i++) notas.push(ri(25,50)/10);
        var sum = notas.reduce(function(a,b){ return a+b; }, 0), pr = Math.round(sum/n*100)/100;
        return { text: "Tus notas del corte son: " + notas.map(dec).join(", ") + ".",
          q: "¿Cuál es tu promedio?",
          opts: mk(pr, [
            [Math.round(sum*100)/100, "procedimental", "Eso es la suma. Falta dividir entre la cantidad de notas."],
            [notas.slice().sort()[Math.floor(n/2)], "conceptual", "Esa es la nota del medio (mediana), no el promedio."],
            [Math.round(sum/(n+1)*100)/100, "calculo", "Dividiste entre una nota de más."]
          ], dec),
          steps: ["Suma: " + notas.map(dec).join(" + ") + " = " + dec(sum),
                  "Divide entre " + n + ": " + dec(sum) + " ÷ " + n + " = " + dec(pr)],
          uso: "Para saber antes del examen final qué nota necesitas." };
      }},
      { id: "aciertos", skill: "a9", f: function(L){
        var tot = ri(20, 40 + L*15), cor = ri(Math.round(tot*0.4), Math.round(tot*0.95));
        var pct = Math.round(cor/tot*100);
        return { text: "En un simulacro respondiste bien " + cor + " de " + tot + " preguntas.",
          q: "¿Qué porcentaje de aciertos obtuviste?",
          opts: mk(pct, [
            [100-pct, "lectura", "Ese es el porcentaje de fallos."],
            [cor, "representacion", "Ese es el número de aciertos, no su porcentaje."],
            [Math.round(tot/cor*100), "procedimental", "Dividiste al revés: va aciertos ÷ total."]
          ], function(v){ return v + "%"; }),
          steps: [cor + " ÷ " + tot + " = " + dec(cor/tot), "× 100 = " + pct + "%"],
          uso: "Es cómo se leen los resultados del ICFES y de cualquier simulacro." };
      }}
    ];

    GEN.trabajo = [
      { id: "salario", skill: "a3", f: function(L){
        var hrs = ri(4,8), dias = ri(5,6), tar = ri(6, 9 + L*3) * 1000, tot = hrs*dias*tar;
        return { text: "Trabajas " + hrs + " horas al día, " + dias + " días a la semana, a " + money(tar) + " la hora.",
          q: "¿Cuánto ganas en la semana?",
          opts: mk(tot, [
            [hrs * tar, "lectura", "Eso es lo de un solo día."],
            [dias * tar, "lectura", "Olvidaste multiplicar por las " + hrs + " horas."],
            [Math.round(tot/hrs), "calculo", "Se perdió el factor de las horas."]
          ], money),
          steps: [hrs + " × " + dias + " = " + (hrs*dias) + " horas en la semana",
                  (hrs*dias) + " × " + money(tar) + " = " + money(tot)],
          uso: "Para revisar que te estén pagando lo acordado." };
      }},
      { id: "utilidad", skill: "a9", f: function(L){
        var costo = ri(5, 8 + L*4) * 1000, venta = costo + Math.round(costo * (0.2 + ri(0,4)/10));
        var util = venta - costo, pct = Math.round(util/costo*100);
        return { text: "Producir algo cuesta " + money(costo) + " y lo vendes en " + money(venta) + ".",
          q: "¿Qué porcentaje de utilidad ganas sobre el costo?",
          opts: mk(pct, [
            [Math.round(util/venta*100), "conceptual", "Ese es el margen sobre la venta. La pregunta pide sobre el costo."],
            [util, "representacion", "Esa es la ganancia en pesos, no en porcentaje."],
            [Math.round(venta/costo*100), "procedimental", "Eso compara venta con costo, pero no resta la inversión."]
          ], function(v){ return v + "%"; }),
          steps: ["Utilidad: " + money(venta) + " − " + money(costo) + " = " + money(util),
                  money(util) + " ÷ " + money(costo) + " × 100 ≈ " + pct + "%"],
          uso: "Es el número con el que se decide el precio de un producto." };
      }}
    ];

    GEN.viajes = [
      { id: "duracion", skill: "p3", f: function(L){
        var vel = pick([60,70,80,90]), hrs = ri(2, 3 + L), km = vel * hrs;
        return { text: "Un viaje de " + km + " km se hace a " + vel + " km/h en promedio.",
          q: "¿Cuánto dura aproximadamente?",
          opts: mk(hrs, [
            [Math.round(km/vel*60), "representacion", "Ese número está en minutos, y la respuesta se pide en horas."],
            [km - vel, "conceptual", "Restaste. Tiempo es distancia dividida entre velocidad."],
            [Math.round(km*vel/1000), "procedimental", "Multiplicaste en vez de dividir."]
          ], function(v){ return dec(v) + " h"; }),
          steps: ["t = distancia ÷ velocidad", km + " ÷ " + vel + " = " + hrs + " h"],
          uso: "Para calcular a qué hora salir en un viaje por carretera." };
      }},
      { id: "presupuesto", skill: "a2", f: function(L){
        var pre = ri(8, 14 + L*4) * 100000;
        var hotel = Math.round(pre*0.4), comida = Math.round(pre*0.25), resto = pre - hotel - comida;
        return { text: "Para un viaje tienes " + money(pre) + ". Gastarás " + money(hotel) + " en hotel y " + money(comida) + " en comida.",
          q: "¿Cuánto te queda para lo demás?",
          opts: mk(resto, [
            [hotel + comida, "lectura", "Eso es lo que ya está comprometido, no lo que queda."],
            [pre - hotel, "lectura", "Restaste solo el hotel; falta la comida."],
            [pre + hotel + comida, "signo", "Sumaste los gastos al presupuesto en vez de restarlos."]
          ], money),
          steps: [money(pre) + " − " + money(hotel) + " − " + money(comida) + " = " + money(resto)],
          uso: "Es cómo se arma un presupuesto de viaje que no se desborda." };
      }}
    ];

    GEN.medioambiente = [
      { id: "ducha", skill: "a3", f: function(L){
        var lpm = 8, antes = ri(8, 10 + L*2), desp = antes - ri(2, 5);
        var ah = (antes - desp) * lpm;
        return { text: "Una ducha gasta " + lpm + " litros por minuto. Reduces tu tiempo de " + antes + " a " + desp + " minutos.",
          q: "¿Cuántos litros ahorras en cada ducha?",
          opts: mk(ah, [
            [antes * lpm, "lectura", "Eso es lo que gastabas antes en total."],
            [desp * lpm, "lectura", "Eso es lo que gastas ahora, no lo ahorrado."],
            [antes - desp, "representacion", "Esos son los minutos ahorrados; faltó pasarlos a litros."]
          ], function(v){ return v + " L"; }),
          steps: ["Minutos ahorrados: " + antes + " − " + desp + " = " + (antes-desp),
                  (antes-desp) + " × " + lpm + " L = " + ah + " L"],
          uso: "Multiplícalo por 365 y verás lo que ahorra tu casa en un año." };
      }},
      { id: "reciclaje", skill: "a9", f: function(L){
        var kg = ri(5, 8 + L*3), pct = pick([20,30,40,50]), rec = Math.round(kg*pct/100*10)/10;
        return { text: "Un hogar produce " + kg + " kg de residuos por semana y recicla el " + pct + "%.",
          q: "¿Cuántos kilos recicla por semana?",
          opts: mk(rec, [
            [Math.round((kg-rec)*10)/10, "lectura", "Eso es lo que NO se recicla."],
            [pct, "representacion", "Confundiste el porcentaje con kilos."],
            [Math.round(kg*pct)/10, "procedimental", "Faltó dividir entre 100."]
          ], function(v){ return dec(v) + " kg"; }),
          steps: [kg + " × " + pct + "% = " + kg + " × " + dec(pct/100) + " = " + dec(rec) + " kg"],
          uso: "Es la cuenta con la que se mide una meta de reciclaje en un barrio." };
      }}
    ];

    GEN.deporte = [
      { id: "ritmo", skill: "a10", f: function(L){
        var km = ri(3, 4 + L*2), rit = ri(4, 8), min = km * rit;
        return { text: "Corres " + km + " km en " + min + " minutos.",
          q: "¿Cuál es tu ritmo por kilómetro?",
          opts: mk(rit, [
            [Math.round(km/min*100)/100, "procedimental", "Dividiste al revés: va minutos ÷ kilómetros."],
            [min - km, "conceptual", "Restaste. El ritmo es una división."],
            [min, "lectura", "Ese es el tiempo total de toda la carrera."]
          ], function(v){ return dec(v) + " min/km"; }),
          steps: [min + " min ÷ " + km + " km = " + dec(rit) + " min/km"],
          uso: "Es el número con el que los corredores planean una carrera." };
      }},
      { id: "efectividad", skill: "a9", f: function(L){
        var tiros = ri(10, 15 + L*5), fall = ri(2, 8), ac = tiros - fall;
        var pct = Math.round(ac/tiros*100);
        return { text: "De " + tiros + " lanzamientos fallaste " + fall + ".",
          q: "¿Cuál fue tu efectividad?",
          opts: mk(pct, [
            [Math.round(fall/tiros*100), "lectura", "Ese es el porcentaje de fallos."],
            [ac, "representacion", "Esos son los aciertos, no el porcentaje."],
            [Math.round(ac/fall*100), "procedimental", "Dividiste entre los fallos; va entre el total."]
          ], function(v){ return v + "%"; }),
          steps: ["Aciertos: " + tiros + " − " + fall + " = " + ac,
                  ac + " ÷ " + tiros + " × 100 ≈ " + pct + "%"],
          uso: "Así se leen las estadísticas de cualquier deporte." };
      }}
    ];

    GEN.comunidad = [
      { id: "encuesta", skill: "a9", f: function(L){
        var tot = ri(80, 150 + L*60), fav = ri(Math.round(tot*0.3), Math.round(tot*0.8));
        var pct = Math.round(fav/tot*100);
        return { text: "En una encuesta a " + tot + " vecinos, " + fav + " apoyan construir una ciclovía.",
          q: "¿Qué porcentaje está a favor?",
          opts: mk(pct, [
            [100-pct, "lectura", "Ese es el porcentaje en contra."],
            [fav, "representacion", "Esa es la cantidad de personas, no el porcentaje."],
            [Math.round(tot/fav*100), "procedimental", "Dividiste al revés."]
          ], function(v){ return v + "%"; }),
          steps: [fav + " ÷ " + tot + " × 100 ≈ " + pct + "%"],
          uso: "Es cómo se leen los porcentajes que salen en las noticias." };
      }},
      { id: "reparto", skill: "a3", f: function(L){
        var fam = ri(8, 14 + L*4), cada = ri(2, 4 + L) * 10000, fondo = cada * fam;
        return { text: "Un fondo comunitario de " + money(fondo) + " se reparte en partes iguales entre " + fam + " familias.",
          q: "¿Cuánto recibe cada familia?",
          opts: mk(cada, [
            [fondo, "lectura", "Ese es el fondo completo."],
            [fondo * fam, "procedimental", "Multiplicaste en vez de dividir."],
            [Math.round(fondo/(fam+2)), "calculo", "Usaste un número de familias distinto."]
          ], money),
          steps: [money(fondo) + " ÷ " + fam + " = " + money(cada)],
          uso: "Es el reparto equitativo de cualquier recurso común." };
      }}
    ];

    /* ───────── acceso al grafo central de habilidades ───────── */
    function allGens(){
      var out = [];
      Object.keys(GEN).forEach(function(c){ GEN[c].forEach(function(g){ out.push({ cat: c, g: g }); }); });
      return out;
    }
    function skillName(id){ var L = C.LEVELS[id]; return L ? L.name : id; }
    function skillPct(id){ return t.m(id); }
    function skillLabel(id){ return t.label(t.m(id)); }
    function isDue(id){
      try{ var r = t.S.mastery[id]; return !!(r && t.due && t.due(r)); }catch(e){ return false; }
    }
    /* nivel recomendado a partir del dominio real de la habilidad */
    function suggestLvl(skill){
      var p = skillPct(skill);
      if(p < 20) return 1; if(p < 45) return 2; if(p < 65) return 3; if(p < 82) return 4; return 5;
    }
    function curLvl(catId){
      var v = vr();
      if(v.lvl) return v.lvl;
      var sk = GEN[catId] && GEN[catId][0] ? GEN[catId][0].skill : "a9";
      return suggestLvl(sk);
    }

    function rollFrom(catId, lvl, avoidId){
      var pool = GEN[catId] || GEN.compras;
      var use = pool.filter(function(g){ return g.id !== avoidId; });
      var g = pick(use.length ? use : pool);
      return { g: g, cat: catId, ex: g.f(lvl) };
    }
    /* transferencia: misma habilidad, contexto distinto */
    function rollTransfer(skill, avoidId){
      var same = allGens().filter(function(x){ return x.g.skill === skill && x.g.id !== avoidId; });
      if(!same.length) return null;
      var p = pick(same);
      return { g: p.g, cat: p.cat, ex: p.g.f(2) };
    }

    /* ───────── render de un ejercicio ───────── */
    function renderExercise(el, item, lvl, onNext, opts){
      opts = opts || {};
      var cat = catById(item.cat), ex = item.ex, g = item.g;
      var review = isDue(g.skill);
      el.innerHTML =
        '<div class="card">' +
          '<div class="row between"><span class="eyebrow">' + esc(cat.name) +
            (opts.transfer ? ' · misma idea, otro contexto' : '') + '</span>' + cos.celestial(cat.cel, 44) + '</div>' +
          '<div class="row tiny muted" style="gap:.5rem;flex-wrap:wrap">' +
            '<span class="chip tiny">Habilidad: ' + esc(skillName(g.skill)) + '</span>' +
            '<span class="chip tiny">Nivel ' + lvl + ' · ' + esc((NIVELES[lvl-1]||NIVELES[1]).name) + '</span>' +
            (review ? '<span class="chip tiny ok">Repaso programado</span>' : '') +
          '</div>' +
          '<p class="lead">' + esc(ex.text) + '</p>' +
          '<p class="h3">' + esc(ex.q) + '</p>' +
          '<div class="opts">' + ex.opts.map(function(o, i){
            return '<button type="button" class="opt" data-i="' + i + '">' + esc(o.t) + '</button>';
          }).join('') + '</div>' +
          (ex.nota ? '<p class="tiny muted">' + esc(ex.nota) + '</p>' : '') +
          '<div id="vrFb"></div>' +
        '</div>';

      var answered = false;
      el.querySelectorAll('.opt').forEach(function(btn){
        btn.onclick = function(){
          if(answered) return;
          answered = true;
          var i = +btn.dataset.i, chosen = ex.opts[i], ok = !!chosen.ok;
          var correctIdx = 0; ex.opts.forEach(function(o, k){ if(o.ok) correctIdx = k; });
          el.querySelectorAll('.opt').forEach(function(b, bi){
            b.disabled = true;
            if(bi === correctIdx) b.classList.add('ok');
            else if(bi === i) b.classList.add('bad');
          });

          /* ── aquí se escribe en el grafo central, no en un progreso aparte ── */
          try{
            t.answer(g.skill, "vr:" + g.id, {
              correct: ok, hints: 0, attempt: 1, review: review,
              msg: ok ? null : (chosen.why || null)
            });
          }catch(e){}
          vr().done++;
          if(ok){ t.addXP(15); t.addPI(8, "Vida real"); if(ui.confetti) ui.confetti(40); }
          t.check && t.check(); t.Store.save();

          /* ── retroalimentación: la causa del error solo se nombra
                cuando la opción elegida es evidencia de ella ── */
          var head = ok
            ? '<b>¡Bien resuelto!</b> Así se piensa esta situación:'
            : (chosen.err
                ? '<b>' + esc(ERR[chosen.err]) + '.</b> ' + esc(chosen.why)
                : '<b>No era esa.</b> Mira el procedimiento correcto:');
          var fb = el.querySelector('#vrFb');
          fb.innerHTML =
            '<div class="fb ' + (ok ? 'ok' : 'bad') + '"><div>' +
              '<p>' + head + '</p>' +
              '<ol class="steps">' + ex.steps.map(function(s){ return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' +
              (ex.uso ? '<p class="small"><b>Dónde lo usas:</b> ' + esc(ex.uso) + '</p>' : '') +
              (ok ? '<p class="tiny muted">+15 XP · +8 PI · cuenta para <b>' + esc(skillName(g.skill)) + '</b>' + (review ? ' · repaso al día' : '') + '</p>' : '') +
            '</div></div>' +
            '<div class="row" style="margin-top:.7rem">' +
              '<button class="btn primary" id="vrNext">Siguiente</button>' +
              (ok && !opts.transfer ? '<button class="btn" id="vrTrans">Otra situación con la misma idea</button>' : '') +
            '</div>';
          fb.querySelector('#vrNext').onclick = function(){ onNext(ok); };
          var tb = fb.querySelector('#vrTrans');
          if(tb) tb.onclick = function(){
            var nx = rollTransfer(g.skill, g.id);
            if(!nx){ onNext(ok); return; }
            renderExercise(el, nx, lvl, onNext, { transfer: true });
            el.scrollIntoView({ behavior: "smooth", block: "start" });
          };
          if(ui.say) ui.say(ok ? "Eso mismo lo puedes usar fuera de CAPICÚA." : "Lo importante es entender el procedimiento.",
                            ok ? "happy" : "encourage", { speak: false });
        };
      });
    }

    /* ───────── selector de nivel ───────── */
    function lvlBar(catId){
      var cur = curLvl(catId), sk = GEN[catId] ? GEN[catId][0].skill : "a9", sug = suggestLvl(sk);
      return '<div class="stack tight"><span class="eyebrow">Dificultad</span><div class="row">' +
        NIVELES.map(function(n){
          return '<button type="button" class="btn sm ' + (n.n === cur ? 'primary' : '') + '" data-lvl="' + n.n + '">' +
            n.n + ' · ' + n.name + (n.n === sug ? ' ★' : '') + '</button>';
        }).join('') +
        '</div><span class="tiny muted">' + esc((NIVELES[cur-1]||NIVELES[1]).desc) +
        ' La estrella es la que Capi te sugiere por tu dominio actual, pero puedes elegir cualquiera.</span></div>';
    }
    function bindLvl(el, after){
      el.querySelectorAll('[data-lvl]').forEach(function(b){
        b.onclick = function(){ vr().lvl = +b.dataset.lvl; t.Store.save(); after(); };
      });
    }

    /* ───────── pantalla principal ───────── */
    function renderHome(el){
      var v = vr();
      el.innerHTML =
        '<div class="stack">' +
          '<span class="eyebrow">Fuera del Árbol del Saber</span>' +
          '<h1 class="h1">Matemáticas en tu día a día</h1>' +
          '<p class="lead">No estudies matemáticas solamente para un examen: aprende a usarlas en tu vida. Lo que resuelvas aquí suma al mismo dominio que tus lecciones. Resueltos: ' + v.done + '.</p>' +
          '<div class="grid">' +
            '<a class="card click" href="#vidareal.dia"><span class="eyebrow">Modalidad A</span><p class="h3">Un día usando matemáticas</p><p class="small muted">Acompaña una jornada completa, de la mañana a la noche. Elige el perfil que se parezca a tu vida.</p></a>' +
            '<a class="card click" href="#vidareal.cat"><span class="eyebrow">Modalidad B</span><p class="h3">Situaciones de la vida real</p><p class="small muted">Doce categorías para elegir libremente qué quieres practicar.</p></a>' +
            '<a class="card click" href="#vidareal.super"><span class="eyebrow">Modalidad C</span><p class="h3">Supervivencia matemática</p><p class="small muted">Administra un presupuesto limitado. Sin castigos: equivocarte nunca te quita progreso.</p></a>' +
          '</div>' +
          '<div class="section"><div class="row between"><p class="h2">Categorías</p><a class="small" href="#vidareal.prog">Ver mi progreso →</a></div><div class="grid sm">' +
            CATS.map(function(c){
              var sk = GEN[c.id][0].skill;
              return '<a class="card click" href="#vidareal.cat.' + c.id + '" style="align-items:center;text-align:center">' +
                cos.celestial(c.cel, 56) + '<b class="small">' + esc(c.name) + '</b>' +
                '<span class="chip tiny">' + esc(skillLabel(sk)) + '</span></a>';
            }).join('') +
          '</div></div>' +
        '</div>';
    }

    /* ───────── panel de progreso, leído del grafo central ───────── */
    function renderProgress(el){
      var bySkill = {};
      allGens().forEach(function(x){
        (bySkill[x.g.skill] = bySkill[x.g.skill] || { cats: {}, gens: 0 });
        bySkill[x.g.skill].cats[x.cat] = 1; bySkill[x.g.skill].gens++;
      });
      var rows = Object.keys(bySkill).map(function(sk){
        var pct = skillPct(sk), rec = (t.S.mastery || {})[sk] || {};
        var usados = Object.keys(rec.gens || {}).filter(function(k){ return k.indexOf("vr:") === 0; }).length;
        var ctx = Object.keys(bySkill[sk].cats).map(function(c){ return catById(c).name; }).join(", ");
        return { sk: sk, pct: pct, usados: usados, total: bySkill[sk].gens, ctx: ctx,
                 due: isDue(sk), rev: rec.rev || 0 };
      }).sort(function(a,b){ return b.pct - a.pct; });

      el.innerHTML =
        '<a class="small" href="#vidareal">← Matemáticas en tu día a día</a>' +
        '<div class="stack"><h1 class="h1">Mi progreso</h1>' +
        '<p class="lead">Estas son las habilidades reales de CAPICÚA que practicas aquí. El porcentaje es el mismo que ves en el Árbol del Saber: esta sección no lleva un progreso aparte.</p>' +
        rows.map(function(r){
          return '<div class="card"><div class="row between"><b>' + esc(skillName(r.sk)) + '</b>' +
            '<span class="chip tiny' + (r.pct >= 81 ? ' ok' : '') + '">' + esc(t.label(r.pct)) + ' · ' + r.pct + '%</span></div>' +
            '<div class="bar"><i style="width:' + r.pct + '%"></i></div>' +
            '<p class="tiny muted">Contextos: ' + esc(r.ctx) + '</p>' +
            '<p class="tiny muted">Transferencia: la has resuelto en <b>' + r.usados + ' de ' + r.total + '</b> situaciones distintas' +
            (r.rev ? ' · ' + r.rev + ' repasos' : '') +
            (r.due ? ' · <b>toca repasar</b>' : '') + '</p></div>';
        }).join('') +
        '<p class="tiny muted">Dominar algo en un solo contexto no basta: resolver la misma idea en situaciones distintas es la evidencia de que de verdad la entendiste.</p>' +
        '</div>';
    }

    /* ───────── Modalidad B ───────── */
    function renderCategory(el, catId){
      if(!catId || !GEN[catId]){
        el.innerHTML = '<a class="small" href="#vidareal">← Matemáticas en tu día a día</a>' +
          '<div class="section"><p class="h2">Elige una categoría</p><div class="grid sm">' +
          CATS.map(function(c){
            return '<a class="card click" href="#vidareal.cat.' + c.id + '" style="align-items:center;text-align:center">' +
              cos.celestial(c.cel, 56) + '<b class="small">' + esc(c.name) + '</b></a>';
          }).join('') + '</div></div>';
        return;
      }
      var cat = catById(catId);
      function draw(){
        var lvl = curLvl(catId);
        el.innerHTML = '<a class="small" href="#vidareal.cat">← Categorías</a>' +
          '<div class="stack"><h1 class="h1">' + esc(cat.name) + '</h1>' +
          '<div id="vrLvl"></div><div id="vrEx"></div></div>';
        el.querySelector('#vrLvl').innerHTML = lvlBar(catId);
        bindLvl(el, draw);
        var box = el.querySelector('#vrEx'), last = null;
        (function next(){
          var it = rollFrom(catId, curLvl(catId), last);
          last = it.g.id;
          renderExercise(box, it, curLvl(catId), function(){ next(); });
        })();
      }
      draw();
    }

    /* ───────── Modalidad A: un día, según perfil ───────── */
    var PERFILES = {
      estudiante: { name: "Estudiante", stops: [
        ["Antes de salir","transporte"],["Desayuno","cocina"],["En la tienda","compras"],
        ["Clase y notas","estudio"],["Tarde en casa","hogar"],["Cuentas de la noche","finanzas"]] },
      trabajador: { name: "Trabajo", stops: [
        ["Camino al trabajo","transporte"],["Media mañana","trabajo"],["Almuerzo","cocina"],
        ["Compras de regreso","compras"],["Servicios del mes","hogar"],["Cierre del día","finanzas"]] },
      emprendedor: { name: "Emprendimiento", stops: [
        ["Costos del día","trabajo"],["Insumos","compras"],["Precio por porción","cocina"],
        ["Domicilios","transporte"],["Clientes del barrio","comunidad"],["Caja de la noche","finanzas"]] },
      hogar: { name: "Casa y familia", stops: [
        ["Mercado","compras"],["Cocinar para todos","cocina"],["Arreglos de la casa","hogar"],
        ["Agua y energía","medioambiente"],["Plan de datos","tecnologia"],["Presupuesto","finanzas"]] }
    };
    function renderDay(el, prof){
      var v = vr();
      if(!prof){
        el.innerHTML = '<a class="small" href="#vidareal">← Matemáticas en tu día a día</a>' +
          '<div class="stack"><h1 class="h1">Un día usando matemáticas</h1>' +
          '<p class="lead">Elige el día que más se parezca al tuyo. Son seis momentos, de la mañana a la noche.</p>' +
          '<div class="grid sm">' + Object.keys(PERFILES).map(function(k){
            var p = PERFILES[k];
            return '<a class="card click" href="#vidareal.dia.' + k + '"><b>' + esc(p.name) + '</b>' +
              '<span class="tiny muted">' + esc(p.stops.map(function(s){ return s[0]; }).join(" · ")) + '</span></a>';
          }).join('') + '</div></div>';
        return;
      }
      var P = PERFILES[prof] || PERFILES.estudiante, i = 0;
      v.profile = prof;
      (function go(){
        if(i >= P.stops.length){
          t.addXP(25); t.addPI(15, "Un día completo"); if(ui.confetti) ui.confetti(90);
          vr().dayRuns++; t.Store.save(true);
          el.innerHTML = '<a class="small" href="#vidareal">← Matemáticas en tu día a día</a>' +
            '<div class="card dots" style="text-align:center;align-items:center"><span class="eyebrow px">DÍA COMPLETADO</span>' +
            '<p class="h1">¡Buen día!</p><p class="lead">Resolviste matemáticas desde la mañana hasta la noche. +25 XP · +15 PI</p>' +
            '<a class="btn primary" href="#vidareal.prog">Ver qué habilidades subieron</a></div>';
          return;
        }
        var st = P.stops[i], lvl = curLvl(st[1]);
        el.innerHTML = '<a class="small" href="#vidareal">← Salir</a>' +
          '<div class="stagebar">' + P.stops.map(function(_, k){
            return '<i class="' + (k < i ? 'done' : k === i ? 'cur' : '') + '"></i>'; }).join('') + '</div>' +
          '<span class="eyebrow">' + esc(P.name) + ' · ' + esc(st[0]) + '</span><div id="vrEx"></div>';
        renderExercise(el.querySelector('#vrEx'), rollFrom(st[1], lvl), lvl, function(){ i++; go(); });
      })();
    }

    /* ───────── Modalidad C ───────── */
    function renderSurvival(el){
      var budget = 500000, i = 0, cats = ["finanzas","compras","transporte","hogar","comunidad"];
      (function go(){
        if(i >= cats.length){
          t.addXP(35); t.addPI(20, "Supervivencia matemática"); if(ui.confetti) ui.confetti(110);
          vr().survived++; t.Store.save(true);
          el.innerHTML = '<a class="small" href="#vidareal">← Matemáticas en tu día a día</a>' +
            '<div class="card dots" style="text-align:center;align-items:center"><span class="eyebrow px">RETO SUPERADO</span>' +
            '<p class="h1">Administraste bien tus recursos</p>' +
            '<p class="lead">Presupuesto final simulado: ' + money(budget) + '. +35 XP · +20 PI</p></div>';
          return;
        }
        var lvl = Math.min(5, curLvl(cats[i]) + 1);
        el.innerHTML = '<a class="small" href="#vidareal">← Salir</a>' +
          '<div class="card flat"><span class="eyebrow">Presupuesto simulado</span><p class="h3">' + money(budget) + '</p>' +
          '<p class="tiny muted">Solo es parte del escenario: equivocarte aquí no te quita progreso académico.</p></div><div id="vrEx"></div>';
        renderExercise(el.querySelector('#vrEx'), rollFrom(cats[i], lvl), lvl, function(ok){
          budget = Math.max(0, budget + (ok ? ri(10000,30000) : -ri(5000,15000)));
          i++; go();
        });
      })();
    }

    /* ───────── rutas ───────── */
    ui.views.vidareal = function(el, sub){
      var p = (sub || '').split('.');
      if(p[0] === 'dia')  return renderDay(el, p[1]);
      if(p[0] === 'super') return renderSurvival(el);
      if(p[0] === 'prog')  return renderProgress(el);
      if(p[0] === 'cat')   return renderCategory(el, p[1]);
      renderHome(el);
    };

    window.CapVidaReal = { CATS: CATS, GEN: GEN, NIVELES: NIVELES, transfer: rollTransfer };
  }

  init();
})();
