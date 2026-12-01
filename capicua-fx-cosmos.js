/* ═══════════════════════════════════════════════════════════
   CAPICÚA — Efectos cósmicos de cierre de lección
   · Victoria: expansión de galaxia + iluminación especial
   · Derrota:  lluvia de meteoros
   Módulo aislado: inyecta su propio CSS, no toca estilos
   existentes. Respeta el ajuste "reducir movimiento".
   ═══════════════════════════════════════════════════════════ */
(function(){
  "use strict";

  var CSS = '' +
  '.cfx{position:fixed;inset:0;pointer-events:none;z-index:9998;overflow:hidden;contain:strict}' +

  /* ── victoria: iluminación especial ── */
  '.cfx-bloom{position:absolute;inset:-20%;background:radial-gradient(circle at 50% 46%,rgba(255,255,255,.9),rgba(170,205,255,.42) 22%,rgba(120,86,220,.22) 42%,rgba(40,20,80,0) 68%);opacity:0;animation:cfxBloom 2.3s ease-out forwards;mix-blend-mode:screen}' +
  '@keyframes cfxBloom{0%{opacity:0;transform:scale(.25)}14%{opacity:1}55%{opacity:.55}100%{opacity:0;transform:scale(1.55)}}' +

  /* ── victoria: expansión de galaxia ── */
  '.cfx-gal{position:absolute;left:50%;top:46%;width:min(72vmin,580px);height:min(72vmin,580px);opacity:0;transform:translate(-50%,-50%) scale(.08);animation:cfxGal 2.7s cubic-bezier(.16,.82,.28,1) forwards}' +
  '@keyframes cfxGal{0%{opacity:0;transform:translate(-50%,-50%) scale(.08) rotate(0deg)}12%{opacity:1}70%{opacity:.85}100%{opacity:0;transform:translate(-50%,-50%) scale(2.7) rotate(165deg)}}' +

  '.cfx-ring{position:absolute;left:50%;top:46%;width:38vmin;height:38vmin;border-radius:50%;border:2px solid rgba(196,220,255,.9);box-shadow:0 0 26px rgba(150,190,255,.6),inset 0 0 26px rgba(150,190,255,.35);transform:translate(-50%,-50%) scale(.05);opacity:0;animation:cfxRing 2s ease-out forwards}' +
  '@keyframes cfxRing{0%{opacity:.95;transform:translate(-50%,-50%) scale(.05)}100%{opacity:0;transform:translate(-50%,-50%) scale(3.5)}}' +

  '.cfx-star{position:absolute;left:50%;top:46%;width:3px;height:3px;border-radius:50%;background:#fff;box-shadow:0 0 9px 1px rgba(205,228,255,.95);opacity:0;animation:cfxStar 1.9s ease-out forwards}' +
  '@keyframes cfxStar{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}12%{opacity:1}100%{opacity:0;transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(1.15)}}' +

  /* ── derrota: lluvia de meteoros ── */
  '.cfx-dark{position:absolute;inset:0;background:radial-gradient(ellipse at 50% -10%,rgba(150,60,80,.3),rgba(20,10,30,.12) 55%,transparent 75%);opacity:0;animation:cfxDark 3.2s ease-out forwards}' +
  '@keyframes cfxDark{0%{opacity:0}18%{opacity:1}72%{opacity:.8}100%{opacity:0}}' +

  '.cfx-met{position:absolute;top:0;width:2px;height:min(24vh,190px);border-radius:2px;background:linear-gradient(to bottom,rgba(255,220,170,0),rgba(255,226,180,.28),#ffd79a);filter:drop-shadow(0 0 7px rgba(255,165,80,.85));opacity:0;animation:cfxMet linear forwards}' +
  '.cfx-met::after{content:"";position:absolute;bottom:-4px;left:-2.5px;width:7px;height:7px;border-radius:50%;background:#fff4df;box-shadow:0 0 14px 5px rgba(255,170,80,.8)}' +
  '@keyframes cfxMet{0%{opacity:0;transform:translate3d(0,-28vh,0) rotate(20deg)}9%{opacity:1}88%{opacity:1}100%{opacity:0;transform:translate3d(-30vh,122vh,0) rotate(20deg)}}' +

  /* ── apertura del cofre ── */
  '.cfx-cf{position:absolute;width:44vmin;height:44vmin;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.96),rgba(255,216,118,.62) 28%,rgba(255,158,40,.26) 52%,transparent 72%);opacity:0;transform:translate(-50%,-50%) scale(.05);animation:cfxCF 1.6s ease-out forwards;mix-blend-mode:screen}' +
  '@keyframes cfxCF{0%{opacity:0;transform:translate(-50%,-50%) scale(.05)}16%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(2.25)}}' +

  '.cfx-rays{position:absolute;width:54vmin;height:54vmin;opacity:0;transform:translate(-50%,-50%) rotate(0deg) scale(.18);animation:cfxRays 2.1s ease-out forwards;mix-blend-mode:screen}' +
  '@keyframes cfxRays{0%{opacity:0;transform:translate(-50%,-50%) rotate(0deg) scale(.18)}22%{opacity:.8}100%{opacity:0;transform:translate(-50%,-50%) rotate(58deg) scale(1.5)}}' +

  '.cfx-coin{position:absolute;width:13px;height:13px;border-radius:50%;background:linear-gradient(145deg,#fff4c8,#ffc230 46%,#d98a00);box-shadow:0 0 11px rgba(255,190,70,.9),inset 0 -2px 0 rgba(150,80,0,.35);opacity:0;transform:translate(-50%,-50%) scale(.3);animation:cfxCoin ease-out forwards}' +
  '@keyframes cfxCoin{0%{opacity:0;transform:translate(-50%,-50%) scale(.3)}14%{opacity:1}100%{opacity:0;transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(.7) rotate(var(--rot))}}' +

  '@media (prefers-reduced-motion: reduce){.cfx{display:none}}';

  function injectCSS(){
    if(document.getElementById('cfx-css')) return;
    var st = document.createElement('style');
    st.id = 'cfx-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function reduced(){
    try{
      if(window.CapEngine && CapEngine.S && CapEngine.S.settings && CapEngine.S.settings.motion) return true;
    }catch(e){}
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function stage(ms){
    injectCSS();
    var el = document.createElement('div');
    el.className = 'cfx';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    setTimeout(function(){ el.remove(); }, ms);
    return el;
  }

  /* galaxia espiral dibujada en SVG, con la paleta del universo CAPICÚA */
  function galaxySVG(){
    return '' +
    '<svg class="cfx-gal" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
        '<radialGradient id="cfxCore"><stop offset="0%" stop-color="#fff"/><stop offset="35%" stop-color="#ffe9b0"/><stop offset="70%" stop-color="#ffb866" stop-opacity=".55"/><stop offset="100%" stop-color="#ff9a3c" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="cfxHalo"><stop offset="0%" stop-color="#bcd4ff" stop-opacity=".55"/><stop offset="60%" stop-color="#7b5cf0" stop-opacity=".22"/><stop offset="100%" stop-color="#2a1a5e" stop-opacity="0"/></radialGradient>' +
        '<filter id="cfxBlur"><feGaussianBlur stdDeviation="2.6"/></filter>' +
        '<filter id="cfxBlur2"><feGaussianBlur stdDeviation="1.1"/></filter>' +
      '</defs>' +
      '<circle cx="100" cy="100" r="92" fill="url(#cfxHalo)"/>' +
      '<g filter="url(#cfxBlur)" opacity=".92">' +
        '<ellipse cx="100" cy="100" rx="86" ry="26" fill="none" stroke="#8ab4ff" stroke-width="7" stroke-opacity=".5" transform="rotate(12 100 100)"/>' +
        '<ellipse cx="100" cy="100" rx="70" ry="20" fill="none" stroke="#c89bff" stroke-width="6" stroke-opacity=".5" transform="rotate(58 100 100)"/>' +
        '<ellipse cx="100" cy="100" rx="54" ry="15" fill="none" stroke="#7fe3ff" stroke-width="5" stroke-opacity=".45" transform="rotate(104 100 100)"/>' +
        '<ellipse cx="100" cy="100" rx="38" ry="11" fill="none" stroke="#ffd98a" stroke-width="4" stroke-opacity=".5" transform="rotate(150 100 100)"/>' +
      '</g>' +
      '<g filter="url(#cfxBlur2)">' +
        '<circle cx="62" cy="86" r="1.6" fill="#fff"/><circle cx="142" cy="112" r="1.4" fill="#fff"/>' +
        '<circle cx="118" cy="62" r="1.2" fill="#dceaff"/><circle cx="78" cy="132" r="1.5" fill="#dceaff"/>' +
        '<circle cx="154" cy="78" r="1.1" fill="#fff"/><circle cx="48" cy="118" r="1.3" fill="#fff"/>' +
      '</g>' +
      '<circle cx="100" cy="100" r="34" fill="url(#cfxCore)"/>' +
    '</svg>';
  }

  /* ── VICTORIA ── */
  function win(){
    if(reduced()) return;
    var el = stage(3000);
    var html = '<div class="cfx-bloom"></div>' + galaxySVG();
    for(var r = 0; r < 3; r++){
      html += '<div class="cfx-ring" style="animation-delay:' + (r * 0.26) + 's"></div>';
    }
    for(var i = 0; i < 46; i++){
      var ang = Math.random() * Math.PI * 2;
      var dist = 28 + Math.random() * 48;
      html += '<div class="cfx-star" style="' +
        '--dx:' + (Math.cos(ang) * dist).toFixed(1) + 'vmin;' +
        '--dy:' + (Math.sin(ang) * dist).toFixed(1) + 'vmin;' +
        'animation-delay:' + (Math.random() * 0.5).toFixed(2) + 's"></div>';
    }
    el.innerHTML = html;
  }

  /* ── DERROTA ── */
  function meteors(){
    if(reduced()) return;
    var el = stage(3600);
    var html = '<div class="cfx-dark"></div>';
    for(var i = 0; i < 20; i++){
      var left = Math.round(Math.random() * 125);
      var dur = (1.1 + Math.random() * 0.9).toFixed(2);
      var delay = (Math.random() * 1.9).toFixed(2);
      var len = Math.round(60 + Math.random() * 130);
      html += '<div class="cfx-met" style="left:' + left + '%;height:' + len + 'px;' +
        'animation-duration:' + dur + 's;animation-delay:' + delay + 's"></div>';
    }
    el.innerHTML = html;
  }

  /* ── APERTURA DEL COFRE ── */
  function raysSVG(){
    var p = '';
    for(var a = 0; a < 12; a++){
      p += '<polygon points="100,100 ' +
        (100 + 96 * Math.cos((a * 30 - 4) * Math.PI / 180)).toFixed(1) + ',' + (100 + 96 * Math.sin((a * 30 - 4) * Math.PI / 180)).toFixed(1) + ' ' +
        (100 + 96 * Math.cos((a * 30 + 4) * Math.PI / 180)).toFixed(1) + ',' + (100 + 96 * Math.sin((a * 30 + 4) * Math.PI / 180)).toFixed(1) +
        '" fill="url(#cfxRay)"/>';
    }
    return '<svg class="cfx-rays" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><radialGradient id="cfxRay"><stop offset="0%" stop-color="#fff6d0" stop-opacity=".95"/>' +
      '<stop offset="60%" stop-color="#ffc54d" stop-opacity=".45"/>' +
      '<stop offset="100%" stop-color="#ff9a1f" stop-opacity="0"/></radialGradient></defs>' + p + '</svg>';
  }

  function chest(anchor){
    if(reduced()) return;
    var cx = innerWidth / 2, cy = innerHeight / 2;
    try{
      var r = anchor && anchor.getBoundingClientRect && anchor.getBoundingClientRect();
      if(r && r.width) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    }catch(e){}
    var el = stage(2600);
    var at = 'left:' + cx.toFixed(0) + 'px;top:' + cy.toFixed(0) + 'px;';
    var html = '<div class="cfx-cf" style="' + at + '"></div>';
    html += raysSVG().replace('class="cfx-rays"', 'class="cfx-rays" style="' + at + '"');
    for(var i = 0; i < 26; i++){
      var ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.5;
      var dist = 90 + Math.random() * 190;
      html += '<div class="cfx-coin" style="' + at +
        '--dx:' + (Math.cos(ang) * dist).toFixed(0) + 'px;' +
        '--dy:' + (Math.sin(ang) * dist + 120).toFixed(0) + 'px;' +
        '--rot:' + Math.round(Math.random() * 720 - 360) + 'deg;' +
        'animation-duration:' + (1 + Math.random() * 0.7).toFixed(2) + 's;' +
        'animation-delay:' + (Math.random() * 0.35).toFixed(2) + 's"></div>';
    }
    el.innerHTML = html;
  }

  window.CapFX = { win: win, meteors: meteors, galaxy: win, chest: chest };

  /* Prueba sin consola:  capicua.tech/?fx=galaxia | ?fx=meteoros | ?fx=cofre */
  function demoFromURL(){
    injectCSS();
    var p;
    try{ p = new URLSearchParams(location.search).get('fx'); }catch(e){ return; }
    if(!p) return;
    p = p.toLowerCase();
    var run = p === 'meteoros' || p === 'meteors' ? meteors
            : p === 'cofre' || p === 'chest' ? function(){ chest(null); }
            : win;
    var loop = function(){ run(); };
    setTimeout(loop, 700);
    setInterval(loop, 4200);
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demoFromURL);
  else demoFromURL();
})();
