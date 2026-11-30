/* ═══════════════════════════════════════════════════════════
   CAPICÚA — Módulo "Matemáticas en tu día a día"
   Reutiliza el motor académico central (XP, PI, Store, Capi)
   en vez de crear un sistema paralelo. Estética: tarjetas del
   cuerpo del saber + íconos celestiales (CapCosmos), sin CSS
   nuevo, para no alterar la identidad visual de la página.
   ═══════════════════════════════════════════════════════════ */
(function(){
  "use strict";

  function init(){
    var t = window.CapEngine, ui = window.CapUI, cos = window.CapCosmos;
    if(!t || !ui || !cos){ setTimeout(init, 200); return; }
    setup(t, ui, cos);
  }

  function setup(t, ui, cos){

    /* ───────────────── utilidades ───────────────── */
    function ri(a, b){ return Math.floor(Math.random() * (b - a + 1)) + a; }
    function pick(arr){ return arr[Math.floor(Math.random() * arr.length)]; }
    function money(n){ return "$" + Math.round(n).toLocaleString("es-CO"); }
    function shuffle4(correct, wrongs, fmt){
      fmt = fmt || String;
      var opts = [correct].concat(wrongs);
      for(var i = opts.length - 1; i > 0; i--){
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = opts[i]; opts[i] = opts[j]; opts[j] = tmp;
      }
      return { opts: opts.map(fmt), ansIdx: opts.indexOf(correct) };
    }
    function state(){
      var P = t.S();
      if(!P.vidareal) P.vidareal = { done: 0, byCat: {}, dayRuns: 0, survived: 0 };
      return P.vidareal;
    }
    function markDone(catId, ok){
      var v = state();
      v.done++;
      var c = v.byCat[catId] || { ok: 0, tot: 0 };
      c.tot++; if(ok) c.ok++;
      v.byCat[catId] = c;
      t.Store.save();
    }
    function mastery(catId){
      var c = state().byCat[catId];
      if(!c || c.tot === 0) return "No iniciado";
      var r = c.ok / c.tot;
      if(c.tot < 3) return "En progreso";
      if(r >= 0.9 && c.tot >= 10) return "Consolidado";
      if(r >= 0.75 && c.tot >= 6) return "Dominado";
      if(r >= 0.5) return "Competente";
      return "En progreso";
    }

    /* ───────────── 12 categorías (MODALIDAD B) ─────────────
       Cada una mapeada a un ícono celestial ya existente en la
       página, para que la sección se vea parte del mismo universo. */
    var CATS = [
      { id: "compras", name: "Compras y supermercados", cel: "aritmetica" },
      { id: "finanzas", name: "Finanzas personales", cel: "algebra" },
      { id: "cocina", name: "Cocina y alimentación", cel: "geometria" },
      { id: "transporte", name: "Transporte y movilidad", cel: "trigonometria" },
      { id: "hogar", name: "Hogar y construcciones", cel: "lineal" },
      { id: "tecnologia", name: "Tecnología y servicios", cel: "calculo" },
      { id: "estudio", name: "Estudio y educación", cel: "datos" },
      { id: "trabajo", name: "Trabajo y emprendimiento", cel: "vectorial" },
      { id: "viajes", name: "Viajes y turismo", cel: "ecdif" },
      { id: "medioambiente", name: "Medioambiente y recursos", cel: "fisica" },
      { id: "deporte", name: "Deportes y actividad física", cel: "em" },
      { id: "comunidad", name: "Comunidad y sociedad", cel: "ingenieria" }
    ];
    function catById(id){ for(var i=0;i<CATS.length;i++) if(CATS[i].id===id) return CATS[i]; return CATS[0]; }

    /* ───────────── generadores de escenarios ─────────────
       Cada uno recibe un nivel 1–5 y devuelve:
       { text, question, opts, ansIdx, steps (procedimiento) } */
    var GEN = {};

    GEN.compras = [
      function(lvl){
        var price = ri(2, lvl) * 10000 + ri(0,9)*1000, pct = pick([10,15,20,25,30]);
        var disc = Math.round(price*pct/100), final = price - disc;
        var r = shuffle4(final, [disc, price+disc, Math.round(price*(1-pct/200))], money);
        return { text: "Un producto cuesta " + money(price) + " y tiene " + pct + "% de descuento.",
          question: "¿Cuánto pagas?", opts: r.opts, ansIdx: r.ansIdx,
          steps: ["Descuento: " + money(price)+" × "+pct+"% = "+money(disc), "Pagas: "+money(price)+" − "+money(disc)+" = "+money(final)] };
      },
      function(lvl){
        var gA = ri(250+lvl*50, 500+lvl*100), pA = ri(2,6)*1000;
        var gB = gA + ri(1,3)*250, pB = pA + ri(500,2000);
        var ppkA = pA/gA, ppkB = pB/gB, cheaper = ppkA < ppkB ? "A" : "B";
        var r = shuffle4(cheaper, ["Ambos cuestan lo mismo","No se puede determinar", cheaper==="A"?"B":"A"]);
        return { text: "El producto A: "+gA+" g por "+money(pA)+". El producto B: "+gB+" g por "+money(pB)+".",
          question: "¿Cuál tiene menor precio por gramo?", opts: r.opts, ansIdx: r.ansIdx,
          steps: ["A: "+money(pA)+" ÷ "+gA+" g ≈ "+ppkA.toFixed(2)+"/g", "B: "+money(pB)+" ÷ "+gB+" g ≈ "+ppkB.toFixed(2)+"/g"] };
      },
      function(lvl){
        var total = ri(3,8)*10000+ri(0,9)*1000, pago = Math.ceil(total/10000)*10000+ri(0,2)*10000;
        var vuelto = pago-total, r = shuffle4(vuelto,[pago,total,pago+total],money);
        return { text: "Pagas una compra de "+money(total)+" con un billete de "+money(pago)+".",
          question: "¿Cuánto te deben devolver?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [money(pago)+" − "+money(total)+" = "+money(vuelto)] };
      }
    ];

    GEN.finanzas = [
      function(lvl){
        var ingreso = ri(8,20)*100000, gasto = Math.round(ingreso*(0.4+ri(0,3)/10));
        var ahorro = ingreso-gasto, r = shuffle4(ahorro,[ingreso,gasto,ingreso+gasto],money);
        return { text: "Una persona gana "+money(ingreso)+" al mes y gasta "+money(gasto)+".",
          question: "¿Cuánto logra ahorrar ese mes?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [money(ingreso)+" − "+money(gasto)+" = "+money(ahorro)] };
      },
      function(lvl){
        var meta = ri(6,15)*100000, tiene = Math.round(meta*(0.2+ri(0,4)/10)), meses = ri(3,8);
        var falta = meta-tiene, cuota = Math.round(falta/meses), r = shuffle4(cuota,[falta,Math.round(meta/meses),tiene],money);
        return { text: "Quieres reunir "+money(meta)+". Ya tienes "+money(tiene)+" y planeas ahorrar lo mismo cada mes durante "+meses+" meses.",
          question: "¿Cuánto debes ahorrar cada mes?", opts: r.opts, ansIdx: r.ansIdx,
          steps: ["Falta: "+money(meta)+" − "+money(tiene)+" = "+money(falta), "Por mes: "+money(falta)+" ÷ "+meses+" = "+money(cuota)] };
      },
      function(lvl){
        var cap = ri(3,10)*100000, tasa = pick([1,1.5,2,2.5]), interes = Math.round(cap*tasa/100);
        var r = shuffle4(interes,[cap+interes,Math.round(cap*tasa),cap],money);
        return { text: "Un préstamo de "+money(cap)+" cobra "+tasa+"% de interés simple en un mes.",
          question: "¿Cuánto es el interés de ese mes?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [money(cap)+" × "+tasa+"% = "+money(interes)] };
      }
    ];

    GEN.cocina = [
      function(lvl){
        var base = ri(2,4), personasA = pick([2,4]), personasB = personasA + ri(1,4);
        var res = base*personasB/personasA, isWhole = Number.isInteger(res);
        var r = shuffle4(isWhole?res:Math.round(res*2)/2, [base, base+1, base*2], function(v){ return String(v).replace(".",","); });
        return { text: "Una receta usa "+base+" tazas de harina para "+personasA+" personas.",
          question: "¿Cuántas tazas necesitas para "+personasB+" personas?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [base+" ÷ "+personasA+" = "+(base/personasA)+" taza(s) por persona", "× "+personasB+" = "+res+" tazas"] };
      },
      function(lvl){
        var costo = ri(8,25)*1000, porciones = pick([4,6,8,10]);
        var cp = Math.round(costo/porciones), r = shuffle4(cp,[costo,costo*porciones,Math.round(costo/2)],money);
        return { text: "Preparar un plato para "+porciones+" porciones cuesta "+money(costo)+" en total.",
          question: "¿Cuánto cuesta cada porción?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [money(costo)+" ÷ "+porciones+" = "+money(cp)] };
      }
    ];

    GEN.transporte = [
      function(lvl){
        var h = ri(7,10), m = pick([0,10,15,20,30,45]), antes = pick([5,10,15]), dura = ri(15,20+lvl*5);
        var totalMin = antes+dura, salidaMin = h*60+m-totalMin, sh = Math.floor(salidaMin/60), sm = salidaMin%60;
        var fmt = function(hh,mm){ return (hh<10?"0":"")+hh+":"+(mm<10?"0":"")+mm; };
        var correct = fmt(sh,sm), r = shuffle4(correct,[fmt(sh,mm=m),fmt(h,sm),fmt(sh-1,sm)]);
        return { text: "Tienes una cita a las "+fmt(h,m)+" y quieres llegar "+antes+" min antes. El recorrido dura "+dura+" min.",
          question: "¿A qué hora debes salir?", opts: r.opts, ansIdx: r.ansIdx,
          steps: ["Tiempo total a restar: "+antes+" + "+dura+" = "+totalMin+" min", "Hora de salida: "+correct] };
      },
      function(lvl){
        var km = ri(6,15+lvl*4)*4, rend = pick([10,12,14,16]), precioL = ri(13,16)*1000;
        var litros = km/rend, costo = Math.round(litros*precioL), r = shuffle4(costo,[Math.round(precioL*km),Math.round(precioL/rend),Math.round(litros)],money);
        return { text: "Un vehículo recorre "+km+" km y gasta un litro cada "+rend+" km. El litro cuesta "+money(precioL)+".",
          question: "¿Cuánto cuesta el combustible usado?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [km+" ÷ "+rend+" = "+litros+" litros", litros+" × "+money(precioL)+" = "+money(costo)] };
      }
    ];

    GEN.hogar = [
      function(lvl){
        var largo = ri(3,6), ancho = ri(2,5), lado = pick([0.4,0.5,0.6]);
        var area = largo*ancho, areaB = lado*lado, n = Math.ceil(area/areaB);
        var r = shuffle4(n,[Math.round(area),n+ri(2,6),Math.round(area/lado)]);
        return { text: "Una habitación mide "+largo+" m × "+ancho+" m. Las baldosas cuadradas tienen "+lado+" m de lado.",
          question: "¿Cuántas baldosas se necesitan como mínimo?", opts: r.opts, ansIdx: r.ansIdx,
          steps: ["Área de la habitación: "+largo+" × "+ancho+" = "+area+" m²", "Área de cada baldosa: "+lado+"² = "+areaB+" m²", area+" ÷ "+areaB+" ≈ "+n] };
      },
      function(lvl){
        var kwh = ri(3,8), tarifa = ri(600,1100), dias = 30;
        var costo = Math.round(kwh*tarifa*dias), r = shuffle4(costo,[Math.round(kwh*tarifa),Math.round(tarifa*dias),costo*2],money);
        return { text: "Un electrodoméstico consume "+kwh+" kWh al día. El kWh cuesta "+money(tarifa)+".",
          question: "¿Cuánto cuesta usarlo durante "+dias+" días?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [kwh+" × "+money(tarifa)+" × "+dias+" = "+money(costo)] };
      }
    ];

    GEN.tecnologia = [
      function(lvl){
        var gb = ri(2,8), usadoPct = ri(30,90);
        var usado = Math.round(gb*usadoPct/100*10)/10, r = shuffle4(usado,[gb-usado,gb,usadoPct],function(v){return v+" GB";});
        return { text: "Un plan de datos de "+gb+" GB lleva "+usadoPct+"% consumido.",
          question: "¿Cuántos GB ha usado?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [gb+" × "+usadoPct+"% = "+usado+" GB"] };
      },
      function(lvl){
        var p1 = ri(15,40)*1000, p2 = p1+ri(5,20)*1000, meses = ri(6,12);
        var dif = (p2-p1)*meses, r = shuffle4(dif,[p2-p1,p1*meses,p2*meses],money);
        return { text: "Un plan de streaming cuesta "+money(p1)+"/mes y otro "+money(p2)+"/mes.",
          question: "¿Cuánto más pagarías por el segundo en "+meses+" meses?", opts: r.opts, ansIdx: r.ansIdx,
          steps: ["Diferencia mensual: "+money(p2)+" − "+money(p1)+" = "+money(p2-p1), "× "+meses+" meses = "+money(dif)] };
      }
    ];

    GEN.estudio = [
      function(lvl){
        var notas = []; for(var i=0;i<ri(3,5);i++) notas.push(ri(25,50)/10);
        var sum = notas.reduce(function(a,b){return a+b;},0), prom = Math.round(sum/notas.length*10)/10;
        var r = shuffle4(prom,[Math.round(sum*10)/10,notas[0],Math.round(sum/(notas.length+1)*10)/10]);
        return { text: "Tus notas del corte son: "+notas.join(", ")+".",
          question: "¿Cuál es tu promedio?", opts: r.opts, ansIdx: r.ansIdx,
          steps: ["Suma: "+notas.join("+")+" = "+sum, "÷ "+notas.length+" = "+prom] };
      },
      function(lvl){
        var total = ri(40,100), correctas = ri(Math.round(total*0.4), Math.round(total*0.95));
        var pct = Math.round(correctas/total*100), r = shuffle4(pct,[Math.round(total/correctas*100),correctas,100-pct],function(v){return v+"%";});
        return { text: "En un simulacro respondiste bien "+correctas+" de "+total+" preguntas.",
          question: "¿Qué porcentaje de aciertos obtuviste?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [correctas+" ÷ "+total+" × 100 = "+pct+"%"] };
      }
    ];

    GEN.trabajo = [
      function(lvl){
        var horas = ri(4,8), dias = ri(5,6), tarifaH = ri(6,15)*1000;
        var total = horas*dias*tarifaH, r = shuffle4(total,[horas*tarifaH,dias*tarifaH,total*2],money);
        return { text: "Trabajas "+horas+" horas al día, "+dias+" días a la semana, a "+money(tarifaH)+" la hora.",
          question: "¿Cuánto ganas en la semana?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [horas+" × "+dias+" × "+money(tarifaH)+" = "+money(total)] };
      },
      function(lvl){
        var costo = ri(5,15)*1000, venta = costo+Math.round(costo*(0.2+ri(0,4)/10));
        var util = venta-costo, pct = Math.round(util/costo*100), r = shuffle4(pct,[Math.round(util/venta*100),util,venta],function(v){return v+"%";});
        return { text: "Un producto cuesta producirlo "+money(costo)+" y se vende en "+money(venta)+".",
          question: "¿Qué porcentaje de utilidad sobre el costo se gana?", opts: r.opts, ansIdx: r.ansIdx,
          steps: ["Utilidad: "+money(venta)+" − "+money(costo)+" = "+money(util), money(util)+" ÷ "+money(costo)+" × 100 ≈ "+pct+"%"] };
      }
    ];

    GEN.viajes = [
      function(lvl){
        var km = ri(200,900), vel = pick([60,70,80,90]);
        var horas = Math.round(km/vel*10)/10, r = shuffle4(horas,[Math.round(vel/km*10)/10,km-vel,Math.round(km*vel/100)/10],function(v){return v+" h";});
        return { text: "Un viaje de "+km+" km se hace a "+vel+" km/h promedio.",
          question: "¿Cuánto dura aproximadamente?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [km+" ÷ "+vel+" ≈ "+horas+" h"] };
      },
      function(lvl){
        var presupuesto = ri(8,25)*100000, hotel = Math.round(presupuesto*0.4), comida = Math.round(presupuesto*0.25);
        var resto = presupuesto-hotel-comida, r = shuffle4(resto,[hotel,comida,presupuesto],money);
        return { text: "Para un viaje tienes "+money(presupuesto)+". Planeas gastar "+money(hotel)+" en hotel y "+money(comida)+" en comida.",
          question: "¿Cuánto te queda para el resto de gastos?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [money(presupuesto)+" − "+money(hotel)+" − "+money(comida)+" = "+money(resto)] };
      }
    ];

    GEN.medioambiente = [
      function(lvl){
        var litrosMin = 8, antes = ri(8,14), despues = antes-ri(2,5);
        var ahorro = (antes-despues)*litrosMin, r = shuffle4(ahorro,[antes*litrosMin,despues*litrosMin,ahorro*2],function(v){return v+" L";});
        return { text: "Una ducha gasta "+litrosMin+" L por minuto. Reduces el tiempo de "+antes+" a "+despues+" minutos.",
          question: "¿Cuántos litros ahorras por ducha?", opts: r.opts, ansIdx: r.ansIdx,
          steps: ["Minutos ahorrados: "+antes+" − "+despues+" = "+(antes-despues), "× "+litrosMin+" L = "+ahorro+" L"] };
      },
      function(lvl){
        var kgSemana = ri(5,12), reciclaPct = pick([20,30,40,50]);
        var reciclado = Math.round(kgSemana*reciclaPct/100*10)/10, r = shuffle4(reciclado,[kgSemana-reciclado,kgSemana,reciclaPct],function(v){return v+" kg";});
        return { text: "Un hogar produce "+kgSemana+" kg de residuos a la semana y recicla el "+reciclaPct+"%.",
          question: "¿Cuántos kg recicla por semana?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [kgSemana+" × "+reciclaPct+"% = "+reciclado+" kg"] };
      }
    ];

    GEN.deporte = [
      function(lvl){
        var km = ri(3,10), minTot = ri(18,55);
        var ritmo = Math.round(minTot/km*10)/10, r = shuffle4(ritmo,[Math.round(km/minTot*10)/10,minTot-km,km*minTot],function(v){return v+" min/km";});
        return { text: "Corres "+km+" km en "+minTot+" minutos.",
          question: "¿Cuál es tu ritmo por kilómetro?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [minTot+" ÷ "+km+" ≈ "+ritmo+" min/km"] };
      },
      function(lvl){
        var tiros = ri(10,25), fallidos = ri(2,8);
        var aciertos = tiros-fallidos, pct = Math.round(aciertos/tiros*100), r = shuffle4(pct,[Math.round(fallidos/tiros*100),aciertos,tiros],function(v){return v+"%";});
        return { text: "De "+tiros+" lanzamientos en un partido, fallaste "+fallidos+".",
          question: "¿Cuál fue tu porcentaje de efectividad?", opts: r.opts, ansIdx: r.ansIdx,
          steps: ["Aciertos: "+tiros+" − "+fallidos+" = "+aciertos, aciertos+" ÷ "+tiros+" × 100 ≈ "+pct+"%"] };
      }
    ];

    GEN.comunidad = [
      function(lvl){
        var total = ri(80,300), aFavor = ri(Math.round(total*0.3), Math.round(total*0.8));
        var pct = Math.round(aFavor/total*100), r = shuffle4(pct,[Math.round(total/aFavor*100),total-aFavor,aFavor],function(v){return v+"%";});
        return { text: "En una encuesta a "+total+" vecinos, "+aFavor+" apoyan construir una ciclovía.",
          question: "¿Qué porcentaje está a favor?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [aFavor+" ÷ "+total+" × 100 ≈ "+pct+"%"] };
      },
      function(lvl){
        var fondo = ri(5,20)*100000, familias = ri(8,25);
        var cada = Math.round(fondo/familias), r = shuffle4(cada,[fondo*familias,Math.round(fondo/(familias+5)),fondo],money);
        return { text: "Un fondo comunitario de "+money(fondo)+" se reparte en partes iguales entre "+familias+" familias.",
          question: "¿Cuánto recibe cada familia?", opts: r.opts, ansIdx: r.ansIdx,
          steps: [money(fondo)+" ÷ "+familias+" = "+money(cada)] };
      }
    ];

    function rollExercise(catId, lvl){
      var pool = GEN[catId] || GEN.compras;
      return pick(pool)(lvl || 2);
    }

    /* ───────────── render de un ejercicio (MC de 4 opciones) ───────────── */
    function renderExercise(el, catId, lvl, onDone){
      var cat = catById(catId);
      var ex = rollExercise(catId, lvl);
      el.innerHTML =
        '<div class="card">' +
          '<div class="row between"><span class="eyebrow">' + ui.esc(cat.name) + '</span>' + cos.celestial(cat.cel, 46) + '</div>' +
          '<p class="lead">' + ui.esc(ex.text) + '</p>' +
          '<p class="h3">' + ui.esc(ex.question) + '</p>' +
          '<div class="opts">' + ex.opts.map(function(o, i){
            return '<button type="button" class="opt" data-i="' + i + '">' + ui.esc(String(o)) + '</button>';
          }).join('') + '</div>' +
          '<div id="vrFb"></div>' +
        '</div>';
      var answered = false;
      el.querySelectorAll('.opt').forEach(function(btn){
        btn.onclick = function(){
          if(answered) return;
          answered = true;
          var i = +btn.dataset.i, ok = i === ex.ansIdx;
          el.querySelectorAll('.opt').forEach(function(b, bi){
            b.disabled = true;
            if(bi === ex.ansIdx) b.classList.add('ok');
            else if(bi === i) b.classList.add('bad');
          });
          markDone(catId, ok);
          if(ok){ t.addXP(15); t.addPI(8, 'Vida real'); if(ui.confetti) ui.confetti(40); }
          var fb = el.querySelector('#vrFb');
          fb.innerHTML =
            '<div class="fb ' + (ok ? 'ok' : 'bad') + '">' +
              '<div><b class="who">' + (ok ? 'Capi' : 'Capi') + '</b><p>' +
                (ok ? '¡Bien resuelto! Así se piensa esta situación:' : 'No era esa. Mira el procedimiento correcto:') +
              '</p><ol class="steps">' + ex.steps.map(function(s){ return '<li>' + ui.esc(s) + '</li>'; }).join('') + '</ol>' +
              (ok ? '<p class="tiny muted">+15 XP · +8 PI</p>' : '') +
              '</div></div>' +
            '<button class="btn primary" id="vrNext" style="margin-top:.7rem">Siguiente</button>';
          fb.querySelector('#vrNext').onclick = function(){ onDone(ok); };
          if(ui.say) ui.say(ok ? 'Así se usa esto fuera de CAPICÚA también.' : 'Tranquilo, lo importante es entender el procedimiento.', ok ? 'happy' : 'encourage', { speak: false });
        };
      });
    }

    /* ───────────── pantalla principal del módulo ───────────── */
    function renderHome(el){
      var v = state();
      el.innerHTML =
        '<div class="stack">' +
          '<span class="eyebrow">Fuera del Árbol del Saber</span>' +
          '<h1 class="h1">Matemáticas en tu día a día</h1>' +
          '<p class="lead">Aprende a usar las matemáticas en situaciones reales: compras, finanzas, cocina, trabajo, viajes y más. Resueltos: ' + v.done + '.</p>' +
          '<div class="grid">' +
            '<a class="card click" href="#vidareal.dia"><span class="eyebrow">Modalidad A</span><p class="h3">Un día usando matemáticas</p><p class="small muted">Acompaña una jornada completa, de la mañana a la noche, resolviendo lo que se te va cruzando.</p></a>' +
            '<a class="card click" href="#vidareal.cat"><span class="eyebrow">Modalidad B</span><p class="h3">Situaciones de la vida real</p><p class="small muted">Elige libremente entre 12 categorías: compras, finanzas, hogar, viajes y más.</p></a>' +
            '<a class="card click" href="#vidareal.super"><span class="eyebrow">Modalidad C</span><p class="h3">Supervivencia matemática</p><p class="small muted">Administra un presupuesto limitado durante una secuencia de decisiones. Sin castigos, solo estrategia.</p></a>' +
          '</div>' +
          '<div class="section"><p class="h2">Categorías</p><div class="grid sm">' +
            CATS.map(function(c){
              return '<a class="card click" href="#vidareal.cat.' + c.id + '" style="align-items:center;text-align:center">' +
                cos.celestial(c.cel, 56) + '<b class="small">' + ui.esc(c.name) + '</b>' +
                '<span class="chip tiny">' + mastery(c.id) + '</span></a>';
            }).join('') +
          '</div></div>' +
        '</div>';
    }

    /* ───────────── Modalidad B: una categoría ───────────── */
    function renderCategory(el, catId){
      if(!catId || !GEN[catId]){
        el.innerHTML = '<a class="small" href="#vidareal">← Matemáticas en tu día a día</a><div class="section"><p class="h2">Elige una categoría</p><div class="grid sm">' +
          CATS.map(function(c){
            return '<a class="card click" href="#vidareal.cat.' + c.id + '" style="align-items:center;text-align:center">' + cos.celestial(c.cel, 56) + '<b class="small">' + ui.esc(c.name) + '</b></a>';
          }).join('') + '</div></div>';
        return;
      }
      var cat = catById(catId);
      var wrap = document.createElement('div');
      el.innerHTML = '<a class="small" href="#vidareal.cat">← Categorías</a>';
      el.appendChild(wrap);
      var next = function(){ renderExercise(wrap, catId, 2, function(){ next(); }); };
      next();
    }

    /* ───────────── Modalidad A: un día completo ───────────── */
    var DAY_STOPS = [
      { label: 'Mañana', cat: 'compras' },
      { label: 'Desayuno', cat: 'cocina' },
      { label: 'Camino', cat: 'transporte' },
      { label: 'Estudio/trabajo', cat: 'estudio' },
      { label: 'Tarde en casa', cat: 'hogar' },
      { label: 'Noche: cuentas', cat: 'finanzas' }
    ];
    function renderDay(el){
      var i = 0;
      function go(){
        if(i >= DAY_STOPS.length){
          t.addXP(25); t.addPI(15, 'Un día completo'); if(ui.confetti) ui.confetti(90);
          state().dayRuns++; t.Store.save(true);
          el.innerHTML = '<a class="small" href="#vidareal">← Matemáticas en tu día a día</a><div class="card dots" style="text-align:center;align-items:center"><span class="eyebrow px">DÍA COMPLETADO</span><p class="h1">¡Buen día!</p><p class="lead">Resolviste matemáticas desde la mañana hasta la noche. +25 XP · +15 PI</p></div>';
          return;
        }
        var stop = DAY_STOPS[i];
        var wrap = document.createElement('div');
        el.innerHTML = '<a class="small" href="#vidareal">← Salir</a><div class="stagebar">' + DAY_STOPS.map(function(_, k){ return '<i class="' + (k < i ? 'done' : k === i ? 'cur' : '') + '"></i>'; }).join('') + '</div><span class="eyebrow">' + stop.label + '</span>';
        el.appendChild(wrap);
        renderExercise(wrap, stop.cat, 2, function(){ i++; go(); });
      }
      go();
    }

    /* ───────────── Modalidad C: supervivencia matemática ───────────── */
    function renderSurvival(el){
      var budget = 500000, i = 0;
      var cats = ['finanzas', 'compras', 'transporte', 'hogar', 'comunidad'];
      function go(){
        if(i >= cats.length){
          t.addXP(35); t.addPI(20, 'Supervivencia matemática'); if(ui.confetti) ui.confetti(110);
          state().survived++; t.Store.save(true);
          el.innerHTML = '<a class="small" href="#vidareal">← Matemáticas en tu día a día</a><div class="card dots" style="text-align:center;align-items:center"><span class="eyebrow px">RETO SUPERADO</span><p class="h1">¡Administraste bien tus recursos!</p><p class="lead">Presupuesto final simulado: ' + money(budget) + '. +35 XP · +20 PI</p></div>';
          return;
        }
        var wrap = document.createElement('div');
        el.innerHTML = '<a class="small" href="#vidareal">← Salir</a><div class="card flat"><span class="eyebrow">Presupuesto simulado</span><p class="h3">' + money(budget) + '</p></div>';
        el.appendChild(wrap);
        renderExercise(wrap, cats[i], 3, function(ok){
          budget += ok ? ri(10000, 30000) : -ri(5000, 15000);
          budget = Math.max(0, budget);
          i++; go();
        });
      }
      go();
    }

    /* ───────────── registro de la vista con sub-rutas ───────────── */
    ui.views.vidareal = function(el, sub){
      var parts = (sub || '').split('.');
      if(parts[0] === 'dia') return renderDay(el);
      if(parts[0] === 'super') return renderSurvival(el);
      if(parts[0] === 'cat') return renderCategory(el, parts[1]);
      renderHome(el);
    };

    /* ───────────── ítem en el menú lateral, mismo patrón que capicua-extras.js ───────────── */
    function injectNav(){
      var nav = document.querySelector('#side .nav');
      if(!nav || nav.querySelector('[data-r="vidareal"]')) return;
      var link = document.createElement('a');
      link.href = '#vidareal';
      link.dataset.r = 'vidareal';
      link.innerHTML = ui.ic('globe', 20) + 'Vida real';
      var comunidad = nav.querySelector('[data-r="comunidad"]');
      if(comunidad) nav.insertBefore(link, comunidad);
      else nav.appendChild(link);
    }
    var prevRender = ui.render;
    ui.render = function(){ prevRender.apply(ui, arguments); requestAnimationFrame(injectNav); };
    setTimeout(injectNav, 1200);

    window.CapVidaReal = { CATS: CATS, GEN: GEN, mastery: mastery };
  }

  init();
})();
