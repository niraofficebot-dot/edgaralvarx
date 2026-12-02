/* ==========================================================================
   Edgar Alvarx — interacciones y animaciones
   Animaciones propias hechas con GSAP + ScrollTrigger (incluidos en js/vendor).
   Cada bloque va dentro de safe(): si uno falla, el resto sigue funcionando.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var safe = function (fn) { try { fn(); } catch (err) { if (window.console) console.error(err); } };

  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // si la red de seguridad de la cabecera ya ha mostrado la web sin animar, se queda así
  var motion = hasGsap && !reduce && !window.__sinAnim;
  if (!motion) doc.classList.remove('has-motion');
  if (hasGsap) gsap.registerPlugin(ScrollTrigger);

  var isDesk = function () { return window.innerWidth >= 900; };
  var onIndex = !!$('.intro');
  var MENU = ['inicio', 'enfoque', 'sobre-mi', 'mejores-videos', 'marcas', 'servicios', 'proceso', 'tarifas', 'contacto', 'preguntas', 'trabajos'];
  var NAMES = { 'inicio': 'Inicio', 'enfoque': 'Enfoque', 'sobre-mi': 'Sobre mí', 'mejores-videos': 'Mejores vídeos', 'marcas': 'Resultados', 'servicios': 'Servicios', 'proceso': 'Proceso', 'tarifas': 'Tarifas', 'contacto': 'Contacto', 'preguntas': 'Preguntas', 'trabajos': 'Trabajos' };

  // Posiciones especiales dentro de las secciones fijadas (las rellenan sus animaciones)
  var anchors = {};
  var afterJump = []; // tareas que se hacen justo después de un salto
  var arrive = {}; // al llegar desde el menú: pequeño gesto propio de cada sección
  var introPhase = 'inicio';
  var introInstant = false; // true durante un salto del menú: sin animaciones
  var glideSkipUntil = 0; // tras un salto del menú, sin avance automático en Tarifas

  safe(function () { $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); }); });

  /* ------------------------------------------------------------------
     Utilidad: posición de scroll de cada sección
     ------------------------------------------------------------------ */
  function scrollYFor(id) {
    if (anchors[id]) return anchors[id]();
    if (id === 'contacto') {
      // la palabra y el formulario quedan centrados en la pantalla, con el
      // mismo margen arriba y abajo
      // (se centra en el espacio que queda bajo el menú flotante)
      var wd = document.querySelector('.contact__word'), cd = document.querySelector('.contact .form-card');
      if (wd && cd) {
        var fs = parseFloat(getComputedStyle(wd).fontSize) || 100;
        var docTop = function (el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; };
        var top = docTop(wd) - fs * 0.04;
        var bot = docTop(cd) + cd.offsetHeight;
        var bar = 64, room = window.innerHeight - bar;
        // si no cabe bajo el menú con algo de aire, se centra en toda la pantalla
        if (bot - top > room - 24) { bar = 0; room = window.innerHeight; }
        var y = Math.round((top + bot) / 2 - bar - room / 2);
        // y nunca asoma la sección de arriba ni la de abajo: la pantalla queda
        // siempre dentro de Contacto (que mide al menos una pantalla)
        var sec = document.getElementById('contacto');
        var sTop = docTop(sec), sMax = sTop + sec.offsetHeight - window.innerHeight - 1;
        return Math.max(0, Math.floor(Math.min(Math.max(y, sTop), Math.max(sTop, sMax))));
      }
    }
    var el = document.getElementById(id);
    if (!el) return 0;
    return Math.max(0, el.getBoundingClientRect().top + window.pageYOffset - (id === 'contacto' || id === 'preguntas' ? 40 : 0));
  }

  /* ------------------------------------------------------------------
     1. Portada → Enfoque → Sobre mí
     ------------------------------------------------------------------ */
  function splitWords(p) {
    var nodes = Array.prototype.slice.call(p.childNodes);
    var words = [];
    nodes.forEach(function (n) {
      if (n.nodeType !== 3) return;
      var frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        var s = document.createElement('span');
        s.className = 'w';
        s.textContent = part;
        frag.appendChild(s);
        words.push(s);
      });
      p.replaceChild(frag, n);
    });
    return words;
  }

  /* Aura de la portada: el negro sube en forma de colina (el centro va
     primero y los lados lo alcanzan después) y se ensancha mientras sube,
     con un borde magma que se funde con el negro hacia los laterales.
     p va de 0 (reposo) a 1 (pantalla negra). */
  function veilPainter(box, opt) {
    opt = opt || {};
    var FILL = opt.fill || '#1A1A1C';
    var cv = box && box.querySelector('canvas');
    if (!cv) return function () {};
    var ctx = cv.getContext('2d');
    var Q = 0.25; // baja resolución: el desenfoque CSS lo suaviza
    return function (p) {
      var pre = p < 0 ? -p : 0; p = Math.max(0, p);
      var W = Math.max(2, Math.round(box.clientWidth * Q));
      var H = Math.max(2, Math.round(box.clientHeight * Q));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // invertido: la forma cuelga desde arriba (el blanco baja hacia el negro)
      if (opt.flip) ctx.setTransform(1, 0, 0, -1, 0, H);
      // la caja sobresale un 14 % por arriba y por abajo de la portada
      var vh = H / 1.28, top = vh * 0.14;
      var e = Math.pow(p, 1.6);
      var base = top + vh * (1.05 - 1.4 * e);                          // altura de los lados
      var amp = vh * (0.11 + 0.5 * Math.min(p / 0.65, 1));
      base += vh * 1.2 * pre;
      if (opt.invert) { base -= amp; amp = -amp; }
      var sig = Math.max(W, H * 0.9) * (0.12 + 0.45 * p);                                  // la colina se ensancha
      var g = vh * (0.2 - 0.07 * p);                                   // grosor del borde magma
      var glow = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.25);
      var step = Math.max(1, Math.round(W / 90));
      function path(off) {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (var x = 0; x <= W + step; x += step) {
          var d = (x - W / 2) / sig;
          ctx.lineTo(x, base - amp * Math.exp(-0.5 * d * d) - off);
        }
        ctx.lineTo(W, H);
        ctx.closePath();
      }
      if (glow > 0) {
        var gr = ctx.createLinearGradient(0, 0, W, 0);
        gr.addColorStop(0, 'rgba(3,46,32,' + 0.3 * glow + ')');
        gr.addColorStop(0.24, 'rgba(45, 232, 164,' + 0.6 * glow + ')');
        gr.addColorStop(0.5, 'rgba(70,240,178,' + 0.8 * glow + ')');
        gr.addColorStop(0.76, 'rgba(45, 232, 164,' + 0.6 * glow + ')');
        gr.addColorStop(1, 'rgba(3,46,32,' + 0.3 * glow + ')');
        ctx.fillStyle = gr; path(g); ctx.fill();
        ctx.fillStyle = 'rgba(45, 232, 164,' + 0.5 * glow + ')'; path(g * 0.45); ctx.fill();
      }
      ctx.fillStyle = FILL; path(0); ctx.fill();
    };
  }

  /* ------------------------------------------------------------------
     Títulos: aparición propia (30/11). Cada línea va dentro de una máscara y
     sube desde abajo, ligeramente inclinada, hasta asentarse recta: 0,9 s con la curva de la web (power4.out), 90 ms entre líneas.
     Para volver a la aparición anterior: TITLE_FX = 'antes'.
     ------------------------------------------------------------------ */
  var TITLE_FX = 'settle';
  // La página nueva solo se ve tras el evento «pagereveal» (y, si llega con la
  // transición entre páginas, cuando esta casi ha terminado): los títulos que ya
  // están en pantalla esperan a ese momento para no animarse a escondidas.
  // No depende de escuchar el evento (en algunos entornos el script llega tarde y
  // se lo pierde): espera dos fotogramas, que siempre van después de «pagereveal»,
  // y mira si la cabecera marcó la llegada con transición (clase vt-in).
  var arrival = null, arrivalQ = [], t0 = performance.now();
  function whenRevealed(fn) {
    if (arrival !== null) { fn(arrival && performance.now() - t0 < 2500); return; }
    arrivalQ.push(fn);
    if (arrivalQ.length > 1) return;
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      arrival = document.documentElement.classList.contains('vt-in');
      arrivalQ.splice(0).forEach(function (f) { f(arrival); });
    }); });
  }
  var settleOn = motion && TITLE_FX === 'settle';
  // versión sin memoria, para títulos que se crean de nuevo (ficha de Trabajos)
  function settleNow(lines) {
    if (!settleOn) return null;
    lines = lines.filter(Boolean);
    if (!lines.length) return null;
    var host = document.createElement('span');
    return settleTl(host, lines);
  }
  function settleTl(el, lines) {
    if (!settleOn || !el) return null;
    if (el.__settle) return el.__settle;
    var ins = (lines && lines.length ? lines : [el]).map(function (t) {
      var m = document.createElement('span'), i = document.createElement('span');
      m.className = 'settle'; i.className = 'settle__in';
      while (t.firstChild) i.appendChild(t.firstChild);
      m.appendChild(i); t.appendChild(m);
      return i;
    });
    el.classList.add('has-settle');
    gsap.set(ins, { yPercent: 120, skewY: 4, transformOrigin: '0% 100%' });
    el.__settle = gsap.timeline({ paused: true }).to(ins, {
      yPercent: 0, skewY: 0, duration: 0.9, ease: 'power4.out', stagger: 0.09
    });
    return el.__settle;
  }
  // entra al aparecer en pantalla; al volver a dejarla por abajo se reinicia
  // para repetirse. En un salto del menú queda ya colocado, sin animación.
  function settleOnView(el, lines, start) {
    var tl = settleTl(el, lines);
    if (!tl) return;
    var waiting = false;
    function show(instant) {
      if (instant || introInstant) { waiting = false; tl.pause().progress(1); return; }
      if (waiting || tl.isActive() || tl.progress() === 1) return;
      waiting = true;
      // si la página está entrando con la transición entre páginas, el título
      // aparece cuando la página nueva ya está casi en su sitio
      whenRevealed(function (vt) {
        var d = vt ? 1300 : (document.documentElement.classList.contains('pt-on') ? 700 : 0);
        setTimeout(function () { if (waiting) { waiting = false; tl.play(); } }, d);
      });
    }
    // activo desde que el título asoma hasta el final de la página: los saltos
    // del menú (hacia abajo o hacia arriba) nunca lo dejan escondido
    ScrollTrigger.create({
      trigger: el, start: start || 'top 88%', end: 'max', refreshPriority: -10,
      onEnter: function () { show(false); },
      onEnterBack: function () { show(true); },
      onRefresh: function (self) { if (self.scroll() >= self.start && tl.progress() === 0) show(true); }
    });
    // al subir, el título solo se reinicia cuando ya ha salido del todo por abajo
    // (si no, desaparecía de golpe estando aún a la vista)
    ScrollTrigger.create({
      trigger: el, start: 'top bottom', end: 'max', refreshPriority: -10,
      // comprobación real: solo si el título está de verdad por debajo de la
      // pantalla (un recálculo de la página a mitad de una animación fijada podía
      // lanzar este aviso con el título aún a la vista y lo hacía desaparecer)
      onLeaveBack: function () {
        if (el.getBoundingClientRect().top < window.innerHeight) return;
        waiting = false; tl.pause().progress(0);
      }
    });
    // red de seguridad: si por lo que sea el título está en pantalla y sigue
    // escondido, aparece igualmente
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        setTimeout(function () {
          var r = el.getBoundingClientRect();
          if (r.bottom > 0 && r.top < window.innerHeight && tl.progress() === 0 && !tl.isActive() && !waiting) show(false);
        }, 900);
      });
    }).observe(el);
  }
  function initTitles() {
    if (!settleOn) return;
    ['.brands .label', '.process .label', '.faq .label', '.wk__title'].forEach(function (sel) {
      // Proceso: entra en cuanto asoma por abajo, sin esperar a que suba
      $$(sel).forEach(function (el) { settleOnView(el, null, sel === '.process .label' ? 'top 115%' : null); });
    });
    // Servicios y Contacto no: sus palabras van pegadas al movimiento de la página
  }

  /* ------------------------------------------------------------------
     Botones: rollover letra a letra desde el centro. Cada letra va en una
     celda que la recorta y dentro hay dos copias apiladas; al pasar el cursor
     (o al llegar con el teclado) la pila sube una letra. 700 ms, curva con
     rebote (1,0673), 30 ms de retraso por letra desde el centro. La copia de
     abajo destella en el color de acento durante sus primeros 300 ms.
     ------------------------------------------------------------------ */
  var ROLL_EASE = [0, .0758, .2475, .4502, .6426, .8024, .9213, 1.0004, 1.0456, 1.0652, 1.0673, 1.0592, 1.0464, 1.0326, 1.0202, 1.0102, 1.0031, .9986, 1, 1];
  function rollEase(p) {
    if (p <= 0) return 0; if (p >= 1) return 1;
    var x = p * (ROLL_EASE.length - 1), i = Math.floor(x);
    return ROLL_EASE[i] + (ROLL_EASE[i + 1] - ROLL_EASE[i]) * (x - i);
  }
  function initRoll() {
    if (!motion) return;
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    var ACC = '#2DE8A4', ACC2 = '#9BF5D3';
    $$('.island__now, .cta-btn, .fee__go, .form-send, .soc').forEach(function (el) {
      var host = el.closest('a, button') || el;
      if (host.__roll) return;
      var texts = Array.prototype.filter.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
      if (!texts.length) return;
      // nombre accesible: el texto original (las letras dibujadas quedan ocultas)
      if (!host.getAttribute('aria-label')) host.setAttribute('aria-label', host.textContent.replace(/\s+/g, ' ').trim());
      var stacks = [], lowers = [];
      texts.forEach(function (tn) {
        var wrap = document.createElement('span');
        wrap.className = 'roll'; wrap.setAttribute('aria-hidden', 'true');
        Array.from(tn.nodeValue).forEach(function (ch) {
          if (/\s/.test(ch)) { wrap.appendChild(document.createTextNode(ch)); return; }
          var c = document.createElement('span'); c.className = 'roll__c';
          var s = document.createElement('span'); s.className = 'roll__s';
          var a = document.createElement('span'); a.textContent = ch;
          var b = document.createElement('span'); b.textContent = ch; b.className = 'roll__lo';
          s.appendChild(a); s.appendChild(b); c.appendChild(s); wrap.appendChild(c);
          stacks.push(s); lowers.push(b);
        });
        tn.parentNode.replaceChild(wrap, tn);
      });
      var n = stacks.length, center = (n - 1) / 2, minD = Infinity;
      stacks.forEach(function (_, i) { minD = Math.min(minD, Math.abs(i - center)); });
      var delays = stacks.map(function (_, i) { return Math.round(Math.abs(i - center) - minD) * 0.03; });
      var on = false;
      // los botones que se vuelven del color de acento al pasar el cursor no
      // destellan en ese color (las letras desaparecerían sobre el fondo)
      var flash = !host.matches('.cta-btn, .fee__go, .form-send');
      function go(v) {
        if (v === on) return; on = v;
        stacks.forEach(function (s, i) {
          // cada letra sale de donde esté en ese momento (sin saltos al cambiar a mitad)
          gsap.to(s, { yPercent: v ? -50 : 0, duration: 0.7, ease: rollEase, delay: delays[i], overwrite: 'auto' });
          if (v && flash) gsap.timeline({ delay: delays[i] })
            .set(lowers[i], { color: ACC }).set(lowers[i], { color: ACC2 }, 0.135)
            .set(lowers[i], { clearProps: 'color' }, 0.3);
        });
      }
      host.__roll = go;
      host.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && fine.matches) go(true); });
      host.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') go(false); });
      host.addEventListener('focus', function () { if (host.matches(':focus-visible')) go(true); });
      host.addEventListener('blur', function () { go(false); });
    });
  }

  function initIntro() {
    var intro = $('.intro');
    if (!intro || !motion) return;
    var stage = $('.intro__stage', intro);
    var hero = $('.intro__hero', intro);
    var media = $$('.intro__media', intro);
    var veil = $('.intro__veil', intro);
    var focus = $('.focus', intro);
    var text = $('.focus__text', intro);
    var thumb = $('.focus__thumb', intro);
    var about = $('.about', intro);
    var bestSec = $('.best');
    var frame = $('.about__frame', intro);
    var halfL = $('.about__half--l', intro);
    var halfR = $('.about__half--r', intro);
    var pics = $$('.about__pic', intro);
    var copy = $('.about__copy', intro);
    var copyItems = Array.prototype.slice.call(copy.children);
    // el título «Sobre mí» entra con la aparición de títulos (settle)
    var aboutLabel = $('.label', copy);
    var aboutSettle = settleTl(aboutLabel);
    if (aboutSettle) copyItems = copyItems.filter(function (x) { return x !== aboutLabel; });
    var words = splitWords(text);

    // Copia invisible del párrafo con la miniatura ya abierta: sirve para medir
    // dónde acaba la miniatura y desde ahí hacer crecer la foto.
    var ghost = text.cloneNode(true);
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.cssText = 'position:absolute;left:0;right:0;top:0;visibility:hidden;pointer-events:none;';
    var gThumb = $('.focus__thumb', ghost);
    gThumb.style.visibility = 'hidden';
    var inner = $('.focus__inner', intro);
    inner.style.position = 'relative';
    inner.appendChild(ghost);

    var geo = {};
    function measure() {
      var fs = parseFloat(getComputedStyle(text).fontSize);
      // ancho en 16:9 a partir del alto real de la miniatura (si no, del tamaño de letra)
      var th = gThumb.getBoundingClientRect().height;
      geo.tw = (th > 4 ? th : fs * 1.15) * 16 / 9;
      geo.tm = fs * 0.3;
      gThumb.style.width = geo.tw + 'px';
      gThumb.style.marginRight = geo.tm + 'px';
      // Alinear la copia con el párrafo real
      ghost.style.top = text.offsetTop + 'px';
      ghost.style.width = text.offsetWidth + 'px';
      var s = stage.getBoundingClientRect();
      var r = gThumb.getBoundingClientRect();
      geo.l = r.left - s.left; geo.t = r.top - s.top; geo.w = r.width; geo.h = r.height;
      geo.rad = fs * 0.2;
      geo.sw = stage.clientWidth; geo.sh = stage.clientHeight;
    }
    measure();
    ScrollTrigger.addEventListener('refreshInit', function () {
      // medir con la animación en su estado inicial
      measure();
    });
    // la miniatura recalcula su ancho (16:9) tras cada cambio de tamaño; si no,
    // se quedaba con el ancho medido al abrir la página y podía verse cuadrada
    ScrollTrigger.addEventListener('refresh', function () {
      if (!thumbTl) return;
      var pr = thumbTl.progress();
      thumbTl.invalidate().progress(pr);
    });

    gsap.set(focus, { autoAlpha: 0 });
    gsap.set(copyItems, { autoAlpha: 0, y: 34 });

    /* C · al terminar la frase, la miniatura entra sola (no depende del scroll)
       D · un poco más abajo, la imagen crece a pantalla completa, también sola,
       con la misma curva suave que la transición del menú. Si se vuelve hacia
       arriba, cada escena se deshace completa. */
    var T1 = 2.75, T2 = 2.95;
    var thumbImg = $('img', thumb);
    // 1 · entrada rápida que frena despacio; las letras se desplazan con ella
    var thumbTl = gsap.timeline({ paused: true })
      .set(thumb, { visibility: 'visible' }, 0.001)
      .fromTo(thumb, { width: 0, marginRight: 0 }, {
        width: function () { return geo.tw; },
        marginRight: function () { return geo.tm; },
        duration: 1.0, ease: 'expo.out'
      }, 0)
      .fromTo(thumbImg, { scale: 1.5, filter: 'blur(6px)' }, { scale: 1, filter: 'blur(0px)', duration: 1.0, ease: 'expo.out' }, 0);
    // 2 · la imagen crece a pantalla completa con curva en S y empuja la frase
    //     hacia la derecha (la frase sale empujada, no se desvanece)
    // La ampliación no cambia el tamaño real de la foto (eso obliga al navegador a
    // recolocar y redibujar la imagen entera en cada fotograma y da tirones):
    // la foto ocupa siempre la pantalla y se recorta con una ventana (clip-path)
    // que va de la miniatura a la pantalla completa, mientras la imagen se escala
    // con transform para verse entera dentro de esa ventana. Todo por GPU.
    var picImgs = pics.map(function (pc) { return $('img', pc); });
    var grow = { p: 0 }, winRight = 0, thumbRight = 0, growing = false;
    // punto de partida = dónde está la miniatura AHORA (aunque aún esté entrando):
    // así la foto nunca salta de tamaño al empezar a crecer ni al volver
    function thumbBox() {
      var s = stage.getBoundingClientRect(), r = thumb.getBoundingClientRect();
      var ix = Number(gsap.getProperty(inner, 'x')) || 0;
      if (r.width < 2 || r.height < 2) return { l: geo.l, t: geo.t, w: geo.w, h: geo.h };
      return { l: r.left - s.left - ix, t: r.top - s.top, w: r.width, h: r.height };
    }
    function renderGrow() {
      var W = stage.clientWidth, H = stage.clientHeight, p = grow.p;
      var b0 = thumbBox();
      var x = b0.l * (1 - p), y = b0.t * (1 - p);
      var w = b0.w + (W - b0.w) * p, h = b0.h + (H - b0.h) * p;
      var rad = geo.rad * (1 - p);
      winRight = x + w; thumbRight = b0.l + b0.w;
      // en reposo la foto grande ya está pintada (casi transparente) justo encima
      // de la miniatura: así al empezar no hay un fotograma vacío mientras el
      // navegador la prepara, que era el «microcorte». La miniatura se oculta en
      // el mismo fotograma en que la foto grande pasa a verse.
      frame.style.opacity = (p > 0 || growing) ? '1' : '0.001';
      thumb.style.opacity = (p > 0 || growing) ? '0' : '';
      if (p >= 1) { frame.style.clipPath = 'none'; picImgs.forEach(function (im) { im.style.transform = ''; im.style.width = ''; im.style.height = ''; im.style.maxWidth = ''; }); return; }
      frame.style.clipPath = 'inset(' + y + 'px ' + (W - x - w) + 'px ' + (H - y - h) + 'px ' + x + 'px round ' + rad + 'px)';
      var ar = 16 / 9, im0 = picImgs[0];
      if (im0 && im0.naturalWidth) ar = im0.naturalWidth / im0.naturalHeight;
      var px = isDesk() ? 0.5 : 0.42;
      // caja que ocupa la imagen a pantalla completa (object-fit: cover)
      var bw = Math.max(W, H * ar), bh = bw / ar, ox = (W - bw) * px, oy = (H - bh) * 0.5;
      // la imagen mide lo que su contenido (sin recorte de object-fit): así en una
      // pantalla vertical la foto no se queda en una tira estrecha al encogerse
      var sc = Math.max(w / bw, h / bh);
      var tx = x + (w - bw * sc) * px, ty = y + (h - bh * sc) * 0.5;
      var tr = 'translate3d(' + tx + 'px,' + ty + 'px,0) scale(' + sc + ')';
      var sw = bw + 'px', sh = bh + 'px';
      void ox; void oy;
      picImgs.forEach(function (im) {
        if (im.style.width !== sw) { im.style.width = sw; im.style.height = sh; im.style.maxWidth = 'none'; }
        im.style.transformOrigin = '0 0'; im.style.transform = tr;
      });
    }
    function pushText() {
      gsap.set(inner, { x: Math.max(0, winRight - thumbRight) });
    }
    gsap.set(frame, { left: 0, top: 0, width: '100%', height: '100%', borderRadius: 0, visibility: 'visible' });
    picImgs.forEach(function (im) { if (im.decode) im.decode().catch(function () {}); });
    var growTl = gsap.timeline({ paused: true,
        onStart: function () { growing = true; renderGrow(); },
        onReverseComplete: function () { growing = false; renderGrow(); gsap.set(inner, { visibility: 'visible' }); } })
      .fromTo(grow, { p: 0 }, {
        p: 1, duration: 1.4, ease: 'power3.inOut',
        // 24/11: tras un salto del menú más abajo, al volver la frase se quedaba
        // oculta: mientras la imagen no ocupa toda la pantalla, la frase se ve
        onUpdate: function () { renderGrow(); pushText(); if (grow.p < 1 && inner.style.visibility === 'hidden') gsap.set(inner, { visibility: 'visible' }); }
      }, 0)
      // cuando la imagen ya ocupa todo, la frase (fuera de pantalla) se oculta del todo
      .set(inner, { visibility: 'hidden' }, 1.4)
      .fromTo(pics, { '--pic-fade': 0 }, { '--pic-fade': 1, duration: 0.6, ease: 'power2.out' }, 1.0)
      .to(copyItems, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, 1.15);
    if (aboutSettle) growTl.add(aboutSettle.paused(false), 1.0);

    // Mientras una de las dos animaciones se reproduce, el scroll se queda quieto:
    // la animación nunca se corta y para avanzar hay que volver a deslizar.
    var lockY = null, lockT, lockEnd = 0, lastInput = 0;
    function posFor(t) { var st = tl.scrollTrigger; return st.start + (st.end - st.start) * t / tl.duration(); }
    function lockAt(y, secs) {
      lockY = Math.round(y);
      window.scrollTo(0, lockY);
      clearTimeout(lockT);
      lockEnd = performance.now() + secs * 1000 + 150;
      lastInput = performance.now();
      // se libera cuando la animación ha terminado Y el gesto (con su inercia)
      // ha parado: así un solo deslizamiento nunca dispara dos pasos seguidos
      (function check() {
        var now = performance.now();
        if (now >= lockEnd && now - lastInput > 220) { lockY = null; return; }
        lockT = setTimeout(check, 60);
      })();
    }
    // Un deslizamiento NUEVO (no la inercia del anterior) libera el bloqueo en
    // cuanto la animación ha terminado: la inercia del trackpad va frenando, así
    // que un impulso que vuelve a crecer es otro gesto de la persona.
    var lastMag = 0, lastWheelT = 0;
    function stop(e) {
      if (lockY === null) return;
      var now = performance.now();
      if (e.type === 'wheel') {
        var m = Math.abs(e.deltaY || 0);
        var fresh = m > 6 && (m > lastMag * 1.6 || now - lastWheelT > 160);
        lastMag = m; lastWheelT = now;
        if (now >= lockEnd && fresh) { lockY = null; clearTimeout(lockT); return; }
      }
      lastInput = now; e.preventDefault();
    }
    window.addEventListener('touchstart', function () {
      if (lockY !== null && performance.now() >= lockEnd) { lockY = null; clearTimeout(lockT); }
    }, { passive: true });
    window.addEventListener('wheel', stop, { passive: false });
    window.addEventListener('touchmove', stop, { passive: false });
    window.addEventListener('keydown', function (e) {
      if (lockY !== null && /^(ArrowDown|ArrowUp|PageDown|PageUp|Space| |Home|End)$/.test(e.key)) e.preventDefault();
    });
    window.addEventListener('scroll', function () {
      if (lockY !== null && Math.abs(window.scrollY - lockY) > 1) window.scrollTo(0, lockY);
    }, { passive: true });

    // 3 · la imagen se abre como dos puertas con algo de profundidad y deja ver
    //     la pila de vídeos, que ya está centrada y se acerca un poco
    var bestTitle = $$('.best__title span');
    // 4 · al seguir deslizando aparece «Mejores vídeos»
    var titleTl = gsap.timeline({ paused: true });
    // misma entrada que la frase de Enfoque: sube y pasa de borrosa a nítida,
    // primero la palabra de arriba y luego la de abajo
    var bestSettle = bestTitle.length ? settleTl($('.best__title'), bestTitle) : null;
    if (bestSettle) titleTl.add(bestSettle.paused(false), 0);
    else if (bestTitle.length) {
      // estado inicial explícito: el título está oculto hasta que se abren las puertas
      gsap.set(bestTitle, { y: 36, autoAlpha: 0, filter: 'blur(10px)' });
      titleTl.fromTo(bestTitle, { y: 36, autoAlpha: 0, filter: 'blur(10px)' }, {
        y: 0, autoAlpha: 1, filter: 'blur(0px)', duration: 0.8, ease: 'power2.out', stagger: 0.18, immediateRender: true
      });
    }
    var onC = false, onD = false;
    function setOpen(on) {
      if (on === onC) return;
      onC = on;
      intro.setAttribute('data-theme', on ? 'light' : 'dark');
      intro.classList.toggle('is-done', on);
    }
    // 4 · cuando las puertas terminan de abrirse aparece «Mejores vídeos» y, al volver
    //     hacia arriba, sale con la misma animación al revés. No bloquea el scroll:
    //     desde aquí se puede seguir deslizando con total libertad.
    function syncTitle(on) {
      if (on === onD) return;
      onD = on;
      if (introInstant) { titleTl.pause().progress(on ? 1 : 0); return; }
      if (on) titleTl.play(); else titleTl.reverse();
    }

    // tras cualquier salto (menú o volver desde Trabajos) el título queda puesto si
    // la página ha caído en Mejores vídeos o más abajo (30/11: al volver de
    // Trabajos se quedaba escondido)
    afterJump.push(function () {
      if (tl.time() >= tl.labels.best - 0.08 || window.scrollY >= anchors['mejores-videos']() - 2) {
        onD = true; titleTl.pause().progress(1);
      }
    });

    var bestHold = null;
    function holdBest(on) {
      if (!bestSec) return;
      if (!bestHold) { bestHold = document.createElement('div'); bestHold.className = 'best-hold'; bestHold.setAttribute('aria-hidden', 'true'); bestSec.parentNode.insertBefore(bestHold, bestSec); }
      if (on) { bestHold.style.height = bestSec.offsetHeight + 'px'; bestHold.style.display = 'block'; bestSec.classList.add('is-held'); }
      else { bestSec.classList.remove('is-held'); bestHold.style.display = 'none'; }
      applyRamp();
    }
    // Salida de Mejores vídeos: en el último tramo del anclaje la sección empieza a
    // subir poco a poco (de quieta a la velocidad del scroll) para que la salida
    // no arranque de golpe. PULL coincide con --best-pull del CSS.
    // si cambia el tamaño de la pila (ventana, fuentes…), el hueco que la sustituye
    // mientras está fija se actualiza antes de recalcular las posiciones
    function syncHold() { if (bestHold && bestSec.classList.contains('is-held')) bestHold.style.height = bestSec.offsetHeight + 'px'; }
    ScrollTrigger.addEventListener('refreshInit', syncHold);
    if (window.ResizeObserver && bestSec) new ResizeObserver(function () {
      if (!bestHold || !bestSec.classList.contains('is-held')) return;
      if (bestHold.offsetHeight !== bestSec.offsetHeight) { syncHold(); ScrollTrigger.refresh(); }
    }).observe(bestSec);
    var RAMP = 320, PULL = 160;
    function applyRamp() {
      if (!bestSec) return;
      var y = 0;
      if (bestSec.classList.contains('is-held') && tl && tl.scrollTrigger) {
        var p = (window.scrollY - (tl.scrollTrigger.end - RAMP)) / RAMP;
        p = Math.min(1, Math.max(0, p));
        y = -PULL * p * p;
      }
      gsap.set(bestSec, { y: y });
    }
    var onA = false, onB = false;
    function run(anim, on, at) {
      if (introInstant) { anim.pause().progress(on ? 1 : 0); if (anim === growTl) pushText(); return; }
      var secs = anim.duration() * (on ? 1 - anim.progress() : anim.progress());
      lockAt(at === 'title' ? tl.scrollTrigger.end + 16 : (at === 'end' ? tl.scrollTrigger.end : posFor(at)), secs);
      if (on) anim.play(); else anim.reverse();
    }
    function syncScenes(t) {
      // red de seguridad: por encima de la frase, la miniatura y la imagen grande
      // siempre están recogidas (aunque el scroll haya ido muy rápido)
      if (t < T1 - 0.15 && (onA || onB || growing || thumbTl.progress() > 0 || growTl.progress() > 0)) {
        thumbTl.pause().progress(0); growTl.pause().progress(0);
        grow.p = 0; growing = false; renderGrow();
        gsap.set(thumb, { visibility: 'hidden', opacity: 1 });
        gsap.set(inner, { x: 0, visibility: 'visible' });
        titleTl.pause().progress(0); onD = false;
        onA = false; onB = false;
        if (lockY !== null) { lockY = null; clearTimeout(lockT); }
        return;
      }
      if (lockY !== null) return;
      // si se llega más allá de Sobre mí de golpe (barra de scroll, tecla Fin…),
      // la miniatura y la ampliación quedan hechas sin bloquear ni hacer volver
      if (tl.labels.split && t >= tl.labels.split && (!onA || !onB)) {
        thumbTl.pause().progress(1);
        if (growTl.progress() === 0) { measure(); growTl.invalidate(); }
        growTl.pause().progress(1); pushText();
        onA = true; onB = true;
        // 24/11: el salto del menú a Mejores vídeos pasa por aquí: el título
        // también queda ya puesto (antes se quedaba escondido)
        if (t >= tl.labels.best - 0.08) syncTitle(true);
        return;
      }
      var a = t >= T1, b = t >= T2;
      if (introInstant) {
        // salto desde el menú: todo directamente en su estado final, sin animación
        if (b && growTl.progress() === 0) { measure(); growTl.invalidate(); }
        var d = t >= tl.labels.best - 0.08;
        onA = a; onB = b; onD = d;
        thumbTl.pause().progress(a ? 1 : 0);
        growTl.pause().progress(b ? 1 : 0);
        titleTl.pause().progress(d ? 1 : 0);
        if (b) pushText();
        else {
          grow.p = 0; growing = false; renderGrow();
          gsap.set(thumb, { opacity: 1, visibility: a ? 'visible' : 'hidden' });
          gsap.set(inner, { x: 0, visibility: 'visible' });
        }
        return;
      }
      // un paso cada vez y en orden: al subir se deshace primero la ampliación
      if (onB && !b) { onB = false; run(growTl, false, T2 - 0.03); return; }
      if (onA && !a) { onA = false; run(thumbTl, false, T1 - 0.03); return; }
      if (!onA && a) { onA = true; run(thumbTl, true, T1 + 0.03); return; }
      if (!onB && b) {
        // la miniatura siempre termina antes de crecer
        thumbTl.progress(1);
        if (growTl.progress() === 0) { measure(); growTl.invalidate(); }
        onB = true; run(growTl, true, T2 + 0.03); return;
      }
    }

    var tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: intro,
        start: 'top top',
        end: function () { return '+=' + Math.round(window.innerHeight * (isDesk() ? 4.25 : 3.75)); },
        pin: stage,
        refreshPriority: 10,
        scrub: 0.7,
        invalidateOnRefresh: true,
        anticipatePin: 1,
        // Mejores vídeos queda fija detrás de las puertas mientras dura el anclaje
        // (posición fija del navegador, no se recoloca a mano en cada fotograma)
        onToggle: function (self) { holdBest(self.isActive); },
        onUpdate: function (self) {
          var t = self.progress * tl.duration();
          introPhase = t < 1.5 ? 'inicio' : (t < T2 ? 'enfoque' : (t < tl.labels.split + 0.9 ? 'sobre-mi' : 'mejores-videos'));
          syncScenes(t);
          setOpen(t >= tl.labels.split + 0.6);
          about.classList.toggle('is-live', t >= T2 - 0.4 && !onC);
        }
      }
    });

    tl.eventCallback('onUpdate', function () {
      // el título sale una sola vez: al volver hacia arriba se queda (las puertas
      // lo tapan) y solo se reinicia, sin animación, al regresar a Enfoque o antes
      if (lockY === null && !introInstant) {
        var tt = tl.time();
        if (tt >= tl.labels.best - 0.08) syncTitle(true);
        else if (tt < tl.labels.about && onD) { onD = false; titleTl.pause().progress(0); }
      }
    });

    // A · el fundido negro con borde magma sube y cubre la portada
    var vs = { p: 0 };
    var drawVeil = veilPainter(veil);
    drawVeil(0);
    window.addEventListener('resize', function () { drawVeil(vs.p); });
    // el aura se pinta en cada fotograma si su valor ha cambiado: los saltos desde
    // el menú no lanzan los avisos de la animación y la portada podía quedarse
    // pintada encima de Enfoque (la foto aparecía «en la portada»)
    var veilDrawn = 0;
    gsap.ticker.add(function () { if (vs.p !== veilDrawn) { veilDrawn = vs.p; drawVeil(vs.p); } });
    tl.to(vs, { p: 1, duration: 1.5 }, 0)
      .to(media, { scale: 1.08, duration: 1.5 }, 0)
      .set(focus, { autoAlpha: 1 }, 1.1)
      // el párrafo entra suave (sube y se enfoca) antes de iluminarse
      .fromTo(text, { autoAlpha: 0, y: 36, filter: 'blur(10px)' }, {
        autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.55, ease: 'power2.out'
      }, 1.1)
      // B · la frase se ilumina en blanco con el scroll
      .to(words, { opacity: 1, duration: 0.2, stagger: { each: 0.95 / words.length } }, 1.4)
      .addLabel('focus', 2.6)
      // C y D (miniatura y ampliación) van por tiempo, fuera del scroll: ver syncScenes
      .to({}, { duration: T2 + 0.3 - 2.6 }, 2.6)
      .addLabel('about', T2 + 0.1)
      // E · la imagen se abre como dos puertas, al ritmo del scroll, con un giro 3D
      //     mínimo y alejándose un poco; el texto va pegado a la puerta derecha y
      //     detrás aparece la pila de vídeos, que se acerca
      .addLabel('split', T2 + 0.3)
      .set(hero, { autoAlpha: 0 }, 'split')
      .set(stage, { backgroundColor: 'rgba(245,244,241,0)' }, 'split')
      .fromTo(halfL, { xPercent: 0, rotationY: 0, z: 0, transformOrigin: '0% 50%', transformPerspective: 2000 }, {
        xPercent: -60, rotationY: 6, z: -60, transformOrigin: '0% 50%', transformPerspective: 2000,
        duration: 1.4, ease: 'sine.inOut', immediateRender: false
      }, 'split')
      .fromTo(halfR, { xPercent: 0, rotationY: 0, z: 0, transformOrigin: '100% 50%', transformPerspective: 2000 }, {
        xPercent: 60, rotationY: -6, z: -60, transformOrigin: '100% 50%', transformPerspective: 2000,
        duration: 1.4, ease: 'sine.inOut', immediateRender: false
      }, 'split')
      .fromTo(copy, { x: 0, rotationY: 0, z: 0, transformOrigin: '100% 50%', transformPerspective: 2000 }, {
        x: function () { return stage.clientWidth * 0.60; }, rotationY: -6, z: -60,
        transformOrigin: '100% 50%', transformPerspective: 2000,
        duration: 1.4, ease: 'sine.inOut', immediateRender: false
      }, 'split')
      // en móvil el texto ocupa todo el ancho: se desvanece pronto para no tapar la pila
      .fromTo(copy, { opacity: 1 }, { opacity: function () { return isDesk() ? 1 : 0; }, duration: 0.5, ease: 'power1.out', immediateRender: false }, 'split');
    var stackEl = $('[data-stack]');
    if (stackEl) tl.fromTo(stackEl, { scale: 0.86 }, { scale: 1, duration: 1.4, ease: 'sine.out' }, 'split');
    // F · con la pila ya abierta, un tramo más de scroll en el que no se mueve nada:
    //     así cuesta un poco salir de Mejores vídeos y da tiempo a verla
    tl.addLabel('best', tl.labels.split + 1.4).to({}, { duration: 1.0 }, 'best');

    var st = tl.scrollTrigger;
    ScrollTrigger.create({
      trigger: intro,
      start: function () { return st.end - RAMP; },
      end: function () { return st.end; },
      refreshPriority: 9,
      onUpdate: applyRamp, onLeave: applyRamp, onLeaveBack: applyRamp, onEnterBack: applyRamp
    });
    var at = function (label) { return function () { return st.start + (st.end - st.start) * (tl.labels[label] / tl.duration()); }; };
    anchors['inicio'] = function () { return 0; };
    anchors['enfoque'] = at('focus');
    anchors['sobre-mi'] = at('about');
    anchors['mejores-videos'] = at('best');
    // último punto en el que Mejores vídeos sigue quieta en pantalla (antes de soltarse)
    anchors['mejores-videos-fin'] = function () { return st.end - RAMP; };
  }

  /* ------------------------------------------------------------------
     2. Mejores vídeos: pila de tarjetas
     ------------------------------------------------------------------ */
  function initStack() {
    var stack = $('[data-stack]');
    if (!stack || !hasGsap) return;
    var section = stack.closest('section');
    var cards = $$('.stack__card', stack);
    var info = $('.stack__info', stack);
    var closeBtn = $('.stack__close', stack);
    var n = cards.length;
    var order = cards.map(function (_, i) { return i; }); // order[0] = pieza principal
    var open = false;
    var dur = reduce ? 0 : 0.85;
    var L = {};
    stack.classList.add('is-ready');

    var ROT = [-7, 5, -3.5, 8, -9, 2.5];
    var OFF = [[-26, 10], [24, -6], [-10, -14], [30, 12], [-34, -4], [6, 4]];

    function layout() {
      var W = stack.clientWidth;
      var desk = isDesk();
      L.desk = desk;
      if (!open) {
        var H = Math.min(Math.max(window.innerHeight * 0.62, 420), 640);
        if (!desk) H = Math.max(360, W * 0.9);
        L.H = H;
        var cw = desk ? Math.min(W * 0.36, 440) : W * 0.78;
        var ch = cw * 9 / 16;
        L.closed = { w: cw, h: ch, x: (W - cw) / 2, y: (H - ch) / 2 - 20 + (desk ? 60 : 40) };
        var bt = $('.best__title', stack);
        if (bt) bt.style.top = Math.max(0, L.closed.y - bt.offsetHeight - (desk ? 52 : 32)) + 'px';
        var hn = $('.stack__hint', stack);
        if (hn) hn.style.top = (L.closed.y + L.closed.h + (desk ? 34 : 26)) + 'px';
        return;
      }
      var main = cards[order[0]];
      var vertical = main.getAttribute('data-orient') === 'vertical';
      if (desk) {
        var H2 = Math.min(Math.max(window.innerHeight * 0.74, 520), 760);
        L.H = H2;
        var tw = Math.min(Math.max(W * 0.1, 96), 150), th = tw * 9 / 16, gap = 12;
        var nt = n - 1; var colH = nt * th + (nt - 1) * gap; if (colH > H2) { th = (H2 - (nt - 1) * gap) / nt; tw = th * 16 / 9; colH = H2; }
        L.thumbs = [];
        for (var i = 0; i < nt; i++) L.thumbs.push({ x: 0, y: (H2 - colH) / 2 + i * (th + gap), w: tw, h: th });
        var infoW = Math.min(W * 0.26, 360);
        var areaX = tw + 40, areaW = W - areaX - infoW - 48;
        var mw, mh;
        if (vertical) { mh = H2; mw = mh * 9 / 16; if (mw > areaW) { mw = areaW; mh = mw * 16 / 9; } }
        else { mw = areaW; mh = mw * 9 / 16; if (mh > H2) { mh = H2; mw = mh * 16 / 9; } }
        L.main = { x: areaX + (areaW - mw) / 2, y: (H2 - mh) / 2, w: mw, h: mh };
        L.info = { left: W - infoW, top: 0, width: infoW, height: H2 };
      } else {
        var mw2 = W, mh2 = W * 9 / 16;
        if (vertical) { mh2 = Math.min(window.innerHeight * 0.62, 560); mw2 = mh2 * 9 / 16; }
        var gap2 = 8, tw2 = (W - (n - 2) * gap2) / (n - 1), th2 = tw2 * 9 / 16;
        L.main = { x: (W - mw2) / 2, y: 0, w: mw2, h: mh2 };
        L.thumbs = [];
        for (var j = 0; j < n - 1; j++) L.thumbs.push({ x: j * (tw2 + gap2), y: mh2 + 14, w: tw2, h: th2 });
        var infoTop = mh2 + 14 + th2 + 24;
        L.info = { left: 0, top: infoTop, width: W, height: null };
        info.style.cssText = 'left:0;top:' + infoTop + 'px;width:' + W + 'px;bottom:auto;height:auto;';
        L.H = infoTop + Math.max(info.scrollHeight, 220) + 10;
      }
    }

    function apply(animate) {
      fanned = false;
      layout();
      var d = animate ? dur : 0;
      gsap.to(stack, { height: L.H, duration: d, ease: 'expo.inOut' });
      if (!open) {
        cards.forEach(function (c, k) {
          var pos = order.indexOf(k);
          var o = OFF[pos % OFF.length];
          gsap.to(c, {
            x: L.closed.x + o[0] * (pos ? 1 : 0), y: L.closed.y + o[1] * (pos ? 1 : 0),
            width: L.closed.w, height: L.closed.h, rotation: pos ? ROT[pos % ROT.length] * 0.6 : 0,
            zIndex: n - pos, duration: d, ease: 'expo.inOut', delay: animate ? (n - pos) * 0.025 : 0
          });
        });
        gsap.to(info, { autoAlpha: 0, duration: animate ? 0.25 : 0 });
      } else {
        order.forEach(function (k, pos) {
          var c = cards[k];
          var r = pos === 0 ? L.main : L.thumbs[pos - 1];
          gsap.to(c, {
            x: r.x, y: r.y, width: r.w, height: r.h, rotation: 0, zIndex: pos === 0 ? 20 : 10 - pos,
            borderRadius: pos === 0 ? 18 : 10, duration: d, ease: 'expo.inOut', delay: animate ? pos * 0.04 : 0
          });
        });
        if (L.desk) info.style.cssText = 'left:' + L.info.left + 'px;top:0;width:' + L.info.width + 'px;height:' + L.H + 'px;';
      }
      cards.forEach(function (c, k) {
        c.classList.toggle('is-main', open && order[0] === k);
        c.setAttribute('aria-label', (open && order[0] === k ? 'Reproducir o pausar: ' : (open ? 'Ver: ' : 'Abrir la galería: ')) + c.getAttribute('data-label'));
      });
    }

    function setInfo(animate) {
      var tpl = $('template', cards[order[0]]);
      var fill = function () { info.innerHTML = tpl ? tpl.innerHTML : ''; };
      if (!animate) { fill(); gsap.set(info, { autoAlpha: 1 }); return; }
      // el texto sale desenfocado y el nuevo entra como el resto de textos de la web:
      // sube y pasa de borroso a nítido, línea a línea
      gsap.to(info.children, {
        autoAlpha: 0, y: -10, filter: 'blur(6px)', duration: 0.25, stagger: 0.03, ease: 'power2.in', onComplete: function () {
          fill();
          if (!L.desk) apply(false);
          gsap.set(info, { autoAlpha: 1, y: 0 });
          gsap.fromTo(info.children, { autoAlpha: 0, y: 24, filter: 'blur(10px)' }, {
            autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.7, stagger: 0.08, ease: 'power2.out', clearProps: 'filter'
          });
        }
      });
    }

    function stopAll() {
      cards.forEach(function (c) {
        var v = $('video', c);
        if (v) v.pause();
        c.classList.remove('is-playing');
      });
    }

    function toggleMain() {
      var c = cards[order[0]];
      var v = $('video', c);
      if (!v) {
        v = document.createElement('video');
        v.src = c.getAttribute('data-video');
        v.setAttribute('playsinline', '');
        v.preload = 'auto';
        v.poster = $('img', c).getAttribute('src');
        // controles del navegador, como en Trabajos: duración, volumen y pantalla completa (30/11)
        v.controls = true;
        v.addEventListener('play', function () { c.classList.add('is-started', 'is-playing'); });
        v.addEventListener('pause', function () { c.classList.remove('is-playing'); });
        v.addEventListener('ended', function () { c.classList.remove('is-playing'); });
        c.insertBefore(v, $('.stack__tag', c));
      }
      if (v.paused) {
        stopAll();
        c.classList.add('is-started', 'is-playing');
        var p = v.play();
        if (p && p.catch) p.catch(function () { c.classList.remove('is-playing'); });
      } else {
        v.pause();
        c.classList.remove('is-playing');
      }
    }

    // Al abrir, la galería se coloca siempre igual: centrada en el hueco bajo el
    // menú, entre desde donde entre la persona (30/11). Primero se lleva la página
    // al tramo en que la sección está quieta y después se ajusta lo que falte.
    var centerTw = null;
    function centerOpen() {
      if (!motion || !anchors['mejores-videos']) return;
      var a0 = anchors['mejores-videos'](), a1 = Math.max(a0, anchors['mejores-videos-fin']() - 2);
      var y = window.scrollY, tgt = y < a0 ? a0 : (y > a1 ? a1 : null);
      var fix = function () {
        if (!open || !L.desk) return;
        var r = stack.getBoundingClientRect();
        var curY = gsap.getProperty(stack, 'y') || 0;
        var isl = $('.island'), top = isl ? isl.getBoundingClientRect().bottom + 16 : 90;
        var free = window.innerHeight - top;
        if (L.H > free) return;
        var want = top + (free - L.H) / 2;
        var dy = Math.round(want - (r.top - curY));
        gsap.to(stack, { y: dy, duration: 0.55, ease: 'power3.out', overwrite: 'auto' });
      };
      if (centerTw) centerTw.kill();
      if (tgt === null || Math.abs(tgt - y) < 2) { fix(); return; }
      var o = { y: y };
      glideSkipUntil = performance.now() + 1200;
      centerTw = gsap.to(o, { y: tgt, duration: 0.6, ease: 'power3.inOut',
        onUpdate: function () { window.scrollTo(0, o.y); }, onComplete: fix });
    }
    function openStack() {
      if (open) return;
      open = true;
      clearTimeout(closeT); stack.classList.remove('is-closing');
      hideHint();
      stack.classList.add('is-open');
      setInfo(false);
      gsap.set(info, { autoAlpha: 0 });
      apply(true);
      gsap.set(info, { autoAlpha: 1 });
      gsap.fromTo(info.children, { autoAlpha: 0, y: 24, filter: 'blur(10px)' }, {
        autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.7, stagger: 0.08, ease: 'power2.out', delay: dur * 0.6, clearProps: 'filter'
      });
      range = null; setTimeout(measureRange, (dur + 0.6) * 1000);
      centerOpen();
    }
    // Con la galería abierta no se puede deslizar la página: hay que cerrarla
    // (X, Esc o pulsando fuera) para seguir avanzando
    // (en móvil, si la ficha abierta no cabe en pantalla, se puede mover solo
    // dentro de la galería para leerla entera)
    var range = null;
    function measureRange() {
      var r = stack.getBoundingClientRect(), y = window.scrollY;
      var minY = y + r.top - 90, maxY = y + r.bottom - window.innerHeight + 30;
      range = maxY > minY + 10 ? [minY, maxY] : null;
    }
    function blockScroll(e) {
      if (!open) return;
      if (!range) { e.preventDefault(); return; }
      var dy = e.deltaY !== undefined ? e.deltaY : 0, y = window.scrollY;
      if (e.type === 'wheel' && ((dy > 0 && y >= range[1] - 1) || (dy < 0 && y <= range[0] + 1))) e.preventDefault();
    }
    window.addEventListener('scroll', function () {
      if (!open || !range) return;
      var y = window.scrollY;
      if (y > range[1]) window.scrollTo(0, range[1]); else if (y < range[0]) window.scrollTo(0, range[0]);
    }, { passive: true });
    window.addEventListener('wheel', blockScroll, { passive: false });
    window.addEventListener('touchmove', blockScroll, { passive: false });
    window.addEventListener('keydown', function (e) {
      if (open && /^(ArrowDown|ArrowUp|PageDown|PageUp| |Home|End)$/.test(e.key) && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) e.preventDefault();
    });
    var closeT;
    function closeStack() {
      if (!open) return;
      stopAll();
      cards.forEach(function (c) { c.classList.remove('is-started'); gsap.to(c, { borderRadius: 18, duration: dur }); });
      open = false;
      hideHint();
      // el título vuelve cuando las tarjetas ya se han recogido
      stack.classList.add('is-closing');
      clearTimeout(closeT);
      closeT = setTimeout(function () { stack.classList.remove('is-closing'); }, (dur + 0.15) * 1000);
      stack.classList.remove('is-open');
      if (centerTw) centerTw.kill();
      gsap.to(stack, { y: 0, duration: dur, ease: 'expo.inOut', overwrite: 'auto' });
      apply(true);
    }
    function pick(k) {
      var pos = order.indexOf(k);
      if (pos <= 0) return;
      stopAll();
      var prev = order[0];
      cards[prev].classList.remove('is-started', 'is-playing');
      var pv = $('video', cards[prev]); if (pv) { pv.pause(); pv.controls = false; }
      var nv = $('video', cards[k]); if (nv) nv.controls = true;
      order[0] = k; order[pos] = prev;
      apply(true);
      setInfo(true);
    }

    cards.forEach(function (c, k) {
      c.setAttribute('data-label', c.getAttribute('aria-label'));
      var act = function (ev) {
        if (!open) openStack();
        else if (order[0] === k) {
          // con el vídeo en marcha, los clics en el vídeo los gestionan sus controles
          if (ev && ev.target && ev.target.tagName === 'VIDEO' && c.classList.contains('is-started')) return;
          toggleMain();
        }
        else pick(k);
      };
      c.addEventListener('click', function (ev) { ev.stopPropagation(); act(ev); });
      c.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); act(); }
      });
    });
    closeBtn.addEventListener('click', function (ev) { ev.stopPropagation(); closeStack(); });
    info.addEventListener('click', function (ev) { ev.stopPropagation(); });
    section.addEventListener('click', function (ev) {
      if (!open) return;
      if (ev.target.closest('a, button, .stack__card, .stack__info')) return;
      closeStack();
    });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeStack(); });

    // Al pasar el ratón, la pila se abre un poco (solo ordenador)
    var fanned = false;
    var hint = $('.stack__hint', stack);
    function hideHint() {
      if (hint && isDesk() && !reduce) gsap.set(hint, { autoAlpha: 0, y: 10, filter: 'blur(6px)' });
    }
    function fan(on) {
      if (on === fanned || open || !isDesk() || reduce) return;
      fanned = on;
      if (hint) gsap.to(hint, on
        ? { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.5, ease: 'power2.out' }
        : { autoAlpha: 0, y: 10, filter: 'blur(6px)', duration: 0.35, ease: 'power2.in' });
      order.forEach(function (k, pos) {
        if (pos) gsap.to(cards[k], { rotation: ROT[pos % ROT.length] * (on ? 1 : 0.6), duration: 0.6, ease: 'power3.out' });
      });
    }
    // el abanico solo se activa con el cursor encima de las tarjetas
    stack.addEventListener('pointermove', function (ev) { fan(!!ev.target.closest('.stack__card')); });
    stack.addEventListener('mouseleave', function () { if (!open) fan(false); });

    var rt;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { apply(false); ScrollTrigger.refresh(); }, 150); });
    apply(false);
  }

  /* ------------------------------------------------------------------
     3. Servicios: las tarjetas suben y la palabra se queda en su sitio
     ------------------------------------------------------------------ */
  function initServices() {
    var sec = $('.services');
    if (!sec || !motion) return;
    var stage = $('.services__stage', sec);
    var cards = $$('.svc-card', sec);
    var vh = function () { return window.innerHeight; };
    var word = $('.services__word', sec);
    // Las tarjetas pasan sin pausas, a la velocidad del scroll: solo se quedan
    // quietas si la persona deja de deslizar. Cuando la segunda sale de la
    // pantalla, el anclaje termina y la web sigue sin tramos muertos.
    var cardH = function () { return cards[0].offsetHeight; };
    var below = function () { return (vh() + cardH()) / 2 + 24; };  // justo fuera, por abajo
    var above = function () { return -below(); };                    // justo fuera, por arriba
    gsap.set(cards, { y: below });
    var ARR = 280; // px: llegada de la palabra
    // las tarjetas avanzan más rápido que el dedo: con la mitad de scroll recorren
    // lo mismo (las animaciones se ven enteras sin tener que deslizar tanto)
    var SPEED = 0.5;
    // la palabra termina de llegar justo antes de que asome la primera tarjeta
    var arrEnd = function () { return Math.max(120, Math.min(ARR, Math.round(below() * 0.25 * SPEED) - 4)); };
    // duraciones en píxeles de scroll, para que tarjeta y dedo vayan a la par
    var tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: sec, start: 'top top',
        end: function () { return '+=' + Math.round(tl.duration() * (below() / 1000) * SPEED); },
        pin: stage, scrub: 0.9, invalidateOnRefresh: true, anticipatePin: 1, refreshPriority: 8
      }
    });
    // cada tramo dura 1000 unidades = below() px de scroll
    // todas las tarjetas, una tras otra (2-dic: el original solo movía dos)
    tl.fromTo(cards[0], { y: below }, { y: 0, duration: 1000 }, 250);
    for (var ci = 0; ci < cards.length; ci++) {
      tl.to(cards[ci], { y: above, duration: 1000 });
      if (cards[ci + 1]) tl.fromTo(cards[ci + 1], { y: below }, { y: 0, duration: 1000 }, '<');
    }
    // la palabra llega todavía en movimiento y frena poco a poco (sin parón al
    // anclarse). Va directa al scroll, sin retardo, para que no dé tirones.
    if (word) gsap.fromTo(word, { y: function () { return arrEnd() / 2; } }, {
      y: 0, ease: 'power1.out',
      scrollTrigger: { trigger: sec, start: 'top top', end: function () { return '+=' + arrEnd(); }, scrub: true, invalidateOnRefresh: true, refreshPriority: 7 }
    });
    // salida (y vuelta): al acabar, la palabra empieza a subir poco a poco hasta ir
    // a la velocidad del scroll, para que al soltarse el anclaje no arranque de golpe
    if (word) gsap.fromTo(word, { y: 0 }, {
      y: -ARR / 2, ease: 'power1.in', immediateRender: false,
      scrollTrigger: {
        trigger: sec, scrub: true, invalidateOnRefresh: true, refreshPriority: 7,
        start: function () { return tl.scrollTrigger.end - ARR; },
        end: function () { return tl.scrollTrigger.end; }
      }
    });
    // desde el menú se llega con la palabra ya casi en su sitio (centrada) y justo
    // antes de que asome la primera tarjeta
    anchors['servicios'] = function () { return tl.scrollTrigger.start + arrEnd(); };
  }

  /* ------------------------------------------------------------------
     4. Proceso: la barra se llena y los pasos aparecen en orden
     ------------------------------------------------------------------ */
  function initProcess() {
    var sec = $('.process');
    if (!sec || !motion) return;
    var stage = $('.process__stage', sec);
    var fill = $('.rail__fill', sec);
    var dot = $('.rail__dot', sec);
    var steps = $$('.step', sec);
    var n = steps.length;
    var desk = isDesk();

    function mark(p) {
      var active = Math.min(n - 1, Math.floor(p * n * 0.999));
      steps.forEach(function (s, i) {
        s.classList.toggle('is-on', i === active && p > 0.01);
        s.classList.toggle('is-past', i < active);
      });
    }

    var mm = gsap.matchMedia();
    mm.add('(min-width: 900px)', function () {
      gsap.set(fill, { scaleX: 0, scaleY: 1 });
      gsap.set(steps, { autoAlpha: 0, y: 18 });
      var tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: sec, start: 'top top', end: function () { return '+=' + Math.round(window.innerHeight * 2.0); }, // 24/11: antes 2.85 (más corto, mismas animaciones)
          pin: stage, scrub: 0.5, invalidateOnRefresh: true, refreshPriority: 6,
          onUpdate: function (self) { mark(Math.max(0, (self.progress * 1.1 - LEAD) / 0.85)); }
        }
      });
      // un tramo de reposo al llegar: la barra no arranca hasta que el bloque ha frenado
      var LEAD = 0.15;
      tl.to({}, { duration: LEAD })
        .to(fill, { scaleX: 1, duration: 0.85 }, LEAD)
        .fromTo(dot, { '--p': '0%' }, { '--p': '100%', duration: 0.85 }, LEAD);
      steps.forEach(function (s, i) { tl.to(s, { autoAlpha: 1, y: 0, duration: 0.08, ease: 'power2.out' }, LEAD + i * (0.85 / n)); });
      tl.to({}, { duration: 0.1 });
      // llegada suave: al anclarse, el contenido sigue subiendo y frena poco a poco
      // (como la palabra de Servicios), en vez de pararse en seco
      var inner = $('.wrap', stage), ARR = 420;
      // power1.out arranca exactamente a la velocidad del scroll (sin tirón)
      var arr = gsap.fromTo(inner, { y: ARR / 2 }, {
        y: 0, ease: 'power1.out',
        scrollTrigger: { trigger: sec, start: function () { return tl.scrollTrigger.start; }, end: function () { return tl.scrollTrigger.start + ARR; }, scrub: true, refreshPriority: 5 }
      });
      // salida: en el último tramo el contenido empieza a subir poco a poco, así
      // deja sitio antes y Tarifas puede llegar más pronto (sin hueco vacío)
      var kids = $$(':scope > *', inner), EXIT = 480;
      var ext = gsap.fromTo(kids, { y: 0 }, {
        y: -EXIT * 0.72, ease: 'power1.in', immediateRender: false,
        scrollTrigger: { trigger: sec, start: function () { return tl.scrollTrigger.end - EXIT; }, end: function () { return tl.scrollTrigger.end; }, scrub: true, refreshPriority: 5 }
      });
      anchors['proceso'] = function () { return tl.scrollTrigger.start + ARR; };
      return function () { arr.scrollTrigger.kill(); arr.kill(); ext.scrollTrigger.kill(); ext.kill(); gsap.set([fill, dot, inner].concat(steps, kids), { clearProps: 'all' }); delete anchors['proceso']; };
    });
    mm.add('(max-width: 899px)', function () {
      gsap.set(fill, { scaleY: 0, scaleX: 1, transformOrigin: 'top' });
      gsap.set(steps, { autoAlpha: 0.15, y: 14 });
      var rail = $('.rail', sec);
      var tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: rail, start: 'top 75%', end: 'bottom 45%', scrub: 0.5,
          onUpdate: function (self) { mark(self.progress); }
        }
      });
      tl.to(fill, { scaleY: 1, duration: 1 }, 0).fromTo(dot, { '--p': '0%' }, { '--p': '100%', duration: 1 }, 0);
      steps.forEach(function (s, i) { tl.to(s, { autoAlpha: 1, y: 0, duration: 0.12 }, i / n); });
      return function () { gsap.set([fill, dot].concat(steps), { clearProps: 'all' }); };
    });
    void desk;
  }

  /* ------------------------------------------------------------------
     5. Tarifas: la imagen crece entre «Tarifas» y «fee»
     ------------------------------------------------------------------ */
  function initFeesIntro() {
    var wrap = $('.fees__intro');
    if (!wrap || !motion) return;
    var row = $('.fees__row', wrap);
    var media = $('.fees__media', wrap);
    var imgs = $$('img', media);
    var wl = $('.fees__word--l', wrap);
    var wr = $('.fees__word--r', wrap);
    // tamaño inicial de la foto (según el ancho de la pantalla)
    // proporción de la referencia: la foto mide unas 3,6 veces el tamaño de letra de «Tarifas»
    var startW = function () { var fs = parseFloat(getComputedStyle(wl).fontSize) || 60; return Math.round(Math.max(110, Math.min(fs * 3.6, window.innerHeight * 0.42 * 0.8, 340))); };
    gsap.set(media, { width: startW, height: function () { return startW() * 1.25; } });
    var tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: wrap, start: 'top top',
        // el tramo crece con la línea de tiempo (la tarjeta se añade al final)
        end: function () { return '+=' + Math.round(window.innerHeight * 1.05 * tl.duration() / 1.9); }, // 24/11: antes 1.5
        pin: row, scrub: 0.6, invalidateOnRefresh: true, anticipatePin: 1, refreshPriority: 5,
        onUpdate: function (self) {
          wrap.setAttribute('data-theme', self.progress > 0.45 ? 'dark' : 'light');
          // red de seguridad: la fila solo se oculta al final del todo
          var hide = self.progress >= 1;
          if (hide !== (row.style.visibility === 'hidden')) gsap.set(row, { autoAlpha: hide ? 0 : 1 });
        },
        // al terminar, la foto a pantalla completa se queda de fondo (es .fees__bg,
        // idéntica y fija) y las tarifas suben por encima de ella
        // (tras un salto desde el menú también hay que volver a mostrarla al
        // llegar desde arriba; si no, la entrada no se veía y solo funcionaba al subir)
        onLeave: function () { gsap.set(row, { autoAlpha: 0 }); },
        onEnterBack: function () { gsap.set(row, { autoAlpha: 1 }); },
        onEnter: function () { gsap.set(row, { autoAlpha: 1 }); },
        onLeaveBack: function () { gsap.set(row, { autoAlpha: 1 }); },
        onRefresh: function (self) { gsap.set(row, { autoAlpha: self.progress >= 1 ? 0 : 1 }); }
      }
    });
    // llegada y vuelta suaves: el contenido entra todavía en movimiento y frena
    var ARR = 280;
    gsap.fromTo([wl, media, wr], { y: ARR / 2 }, {
      y: 0, ease: 'power1.out',
      scrollTrigger: { trigger: wrap, start: 'top top', end: '+=' + ARR, scrub: true, refreshPriority: 5 }
    });
    tl.to({}, { duration: 0.15 })
      // tamaño inicial recalculado en cada refresco (si la ventana cambia o la
      // página se abre dentro de un marco que aún no tiene su tamaño final)
      .fromTo(media, { width: startW, height: function () { return startW() * 1.25; }, borderRadius: 12 }, {
        width: function () { return window.innerWidth; },
        height: function () { return window.innerHeight; },
        borderRadius: 0, duration: 1.6, ease: 'power2.inOut'
      }, 0.15)
      .to([wl, wr], { opacity: 0, duration: 1.2 }, 0.5);
    // Se suceden cuatro fotos mientras crece
    // la del atardecer (la última) entra antes para que se vea más tiempo
    var SWAP = [0, 0.55, 0.95, 1.15];
    imgs.forEach(function (im, i) { if (i) tl.set(im, { opacity: 1 }, SWAP[i] !== undefined ? SWAP[i] : 0.15 + i * 0.4); });
    // el oscurecido acompaña el final del crecimiento y casi no queda tramo
    // muerto: la tarjeta aparece poco después de que la foto ocupe la pantalla
    tl.to(media, { '--dim': 0.5, duration: 0.45 }, 1.4)
      .to({}, { duration: 0.05 });
    anchors['tarifas'] = function () { return tl.scrollTrigger.end + 60; };
  }

  /* Carpeta con pestañas */
  function initFolder() {
    var f = $('[data-folder]');
    if (!f) return;
    var tabs = $$('.folder__tab', f);
    var ind = $('.folder__ind', f);
    var panel = $('.folder__panel', f);
    var cur = 0;
    // la carpeta mide siempre lo que la tarifa más larga: no cambia de tamaño
    var fees = $$('.fee', panel);
    function lockSize() {
      panel.style.minHeight = '';
      var hMax = 0;
      fees.forEach(function (fe) { hMax = Math.max(hMax, fe.offsetHeight); });
      var note = $('.fees__note', panel);
      if (hMax) panel.style.minHeight = (hMax + (note ? note.offsetHeight : 0)) + 'px';
    }
    window.addEventListener('resize', lockSize);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(lockSize);
    function place(animate) {
      var t = tabs[cur];
      var props = { x: t.offsetLeft, width: t.offsetWidth };
      // el rebote nunca saca la pestaña por fuera del borde de la tarjeta
      var minX = 34;
      if (hasGsap && animate && !reduce) gsap.to(ind, Object.assign(props, { duration: 0.55, ease: 'back.out(1.3)',
        modifiers: { x: function (v) { return Math.max(parseFloat(v), minX) + 'px'; } } }));
      else if (hasGsap) gsap.set(ind, props);
      else { ind.style.transform = 'translateX(' + props.x + 'px)'; ind.style.width = props.width + 'px'; }
      panel.classList.toggle('is-first', cur === 0);
      ind.classList.toggle('is-first', cur === 0);
    }
    function select(i, focus) {
      if (i === cur) return;
      var oldP = document.getElementById(tabs[cur].getAttribute('aria-controls'));
      var newP = document.getElementById(tabs[i].getAttribute('aria-controls'));
      tabs[cur].setAttribute('aria-selected', 'false'); tabs[cur].tabIndex = -1;
      tabs[i].setAttribute('aria-selected', 'true'); tabs[i].tabIndex = 0;
      if (focus) tabs[i].focus();
      cur = i;
      place(true);
      if (hasGsap && !reduce) {
        gsap.to(oldP, {
          autoAlpha: 0, y: -8, filter: 'blur(4px)', duration: 0.18, onComplete: function () {
            oldP.hidden = true; gsap.set(oldP, { clearProps: 'all' });
            newP.hidden = false;
            gsap.fromTo(newP, { autoAlpha: 0, y: 12, filter: 'blur(6px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.45, ease: 'power3.out', clearProps: 'filter' });
          }
        });
      } else { oldP.hidden = true; newP.hidden = false; }
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(i); });
      t.addEventListener('keydown', function (ev) {
        if (ev.key === 'ArrowRight') { ev.preventDefault(); select((cur + 1) % tabs.length, true); }
        if (ev.key === 'ArrowLeft') { ev.preventDefault(); select((cur - 1 + tabs.length) % tabs.length, true); }
      });
    });
    // Cristal: una sola forma (pestaña activa + orejas curvas + tarjeta) dibujada
    // con clip-path en una única capa. Así no hay uniones ni líneas entre piezas,
    // y se sigue a la pestaña mientras rebota.
    var glassEl = $('.folder__glass', f);
    var tabsBox = $('.folder__tabs', f);
    var lastShape = '';
    function drawGlass() {
      if (!glassEl) return;
      var W = f.offsetWidth, T = tabsBox.offsetTop, B = panel.offsetTop, P = B + panel.offsetHeight;
      var ix = (hasGsap ? Number(gsap.getProperty(ind, 'x')) : 0) || 0;
      var iw = ind.offsetWidth;
      var rm = 18, re = 16, rt = 16;
      var x0 = tabsBox.offsetLeft + ix - tabsBox.scrollLeft, x1 = x0 + iw;
      x0 = Math.max(rm + re, x0); x1 = Math.min(W - rm - re, Math.max(x1, x0 + 2 * rt));
      var key = [W, T, B, P, x0.toFixed(1), x1.toFixed(1)].join(',');
      if (key === lastShape) return;
      lastShape = key;
      var d = 'M0,' + (B + rm) + ' A' + rm + ',' + rm + ' 0 0 1 ' + rm + ',' + B +
        ' L' + (x0 - re) + ',' + B + ' A' + re + ',' + re + ' 0 0 0 ' + x0 + ',' + (B - re) +
        ' L' + x0 + ',' + (T + rt) + ' A' + rt + ',' + rt + ' 0 0 1 ' + (x0 + rt) + ',' + T +
        ' L' + (x1 - rt) + ',' + T + ' A' + rt + ',' + rt + ' 0 0 1 ' + x1 + ',' + (T + rt) +
        ' L' + x1 + ',' + (B - re) + ' A' + re + ',' + re + ' 0 0 0 ' + (x1 + re) + ',' + B +
        ' L' + (W - rm) + ',' + B + ' A' + rm + ',' + rm + ' 0 0 1 ' + W + ',' + (B + rm) +
        ' L' + W + ',' + (P - rm) + ' A' + rm + ',' + rm + ' 0 0 1 ' + (W - rm) + ',' + P +
        ' L' + rm + ',' + P + ' A' + rm + ',' + rm + ' 0 0 1 0,' + (P - rm) + ' Z';
      glassEl.style.clipPath = 'path("' + d + '")';
      glassEl.style.webkitClipPath = 'path("' + d + '")';
    }
    if (glassEl) {
      f.classList.add('has-glass');
      if (hasGsap) gsap.ticker.add(drawGlass);
      tabsBox.addEventListener('scroll', drawGlass, { passive: true });
    }

    place(false); lockSize(); drawGlass();
    window.addEventListener('resize', function () { place(false); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(false); });

    // Aparición ligada al scroll y fundida con el final de la foto: mientras la
    // última foto termina de llenar la pantalla, la tarjeta va apareciendo en su
    // sitio; al subir, se deshace igual y la foto empieza a encogerse a la vez.
    // Sin bloqueos ni saltos: todo sigue al dedo (con un poco de suavizado).
    var body = $('.fees__body');
    if (motion && body) {
      var title = $('.fees__title', f);
      var heads = title ? [title].concat(tabs) : tabs;
      function introST() {
        var w = $('.fees__intro');
        return ScrollTrigger.getAll().filter(function (x) { return x.pin && x.trigger === w; })[0];
      }
      var cardTl = gsap.timeline({ paused: true })
        .fromTo(f, { scale: 0.965 }, { scale: 1, duration: 0.8, ease: 'power2.out' }, 0);
      if (glassEl) cardTl.fromTo(glassEl, { '--ga': 0, '--gb': '0px' }, { '--ga': 1, '--gb': '24px', duration: 0.7, ease: 'power1.out' }, 0);
      else cardTl.fromTo([ind, panel], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.7 }, 0);
      cardTl.fromTo(heads, { autoAlpha: 0, filter: 'blur(8px)' }, { autoAlpha: 1, filter: 'blur(0px)', duration: 0.45, stagger: 0.05, ease: 'power1.out' }, 0.1)
        .fromTo(panel, { autoAlpha: 0, filter: 'blur(10px)' }, { autoAlpha: 1, filter: 'blur(0px)', duration: 0.55, ease: 'power1.out' }, 0.2)
        .set(heads.concat(panel), { clearProps: 'filter' }, 0.8);
      // Un solo movimiento al ritmo del dedo: primero crece la foto y, en cuanto
      // llena la pantalla, aparecen el título y la tarjeta (en la misma línea de
      // tiempo, así nunca se descoordinan ni hace falta bloquear la página).
      // «Imán»: si la persona suelta a mitad de la aparición de la tarjeta, la
      // página termina sola el gesto hacia el punto más cercano (tarjeta abierta
      // o foto completa sin tarjeta).
      var ist = introST();
      if (ist && ist.animation) {
        var itl = ist.animation;
        var cardFrom = itl.duration() + 0.02, CARD_LEN = 0.7;
        itl.fromTo(cardTl, { progress: 0 }, { progress: 1, duration: CARD_LEN, ease: 'none', immediateRender: false }, cardFrom)
          .to({}, { duration: 0.06 });
        var total = itl.duration();
        var p0 = cardFrom / total, p1 = (cardFrom + CARD_LEN) / total;
        ScrollTrigger.create({
          trigger: ist.trigger, refreshPriority: 4,
          start: function () { return ist.start; }, end: function () { return ist.end; },
          snap: {
          snapTo: function (v) {
            if (v <= p0 + 0.002 || v >= 1) return v;
            if (v >= p1) return 1;
            return (v - p0) / (p1 - p0) < 0.5 ? p0 : 1;
          },
          duration: { min: 0.35, max: 0.8 }, delay: 0.12, ease: 'power2.inOut', inertia: false
          }
        });
      }
    }

    // «Pedir presupuesto»: rellena el formulario con esa tarifa
    $$('[data-fee]', f).forEach(function (a) {
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        var key = a.getAttribute('data-fee');
        var sel = $('#f-presupuesto');
        var svc = $('#f-servicio');
        if (sel) { var opt = $('option[data-fee="' + key + '"]', sel); if (opt) sel.value = opt.value; }
        if (svc && !svc.value) svc.value = key === 'cine' ? 'Filmmaking' : 'UGC';
        goTo('contacto');
      });
    });
  }

  /* Final de la página: al bajar desde Preguntas sube el mismo fundido negro
     con borde magma de la portada y termina en el negro del pie */
  function initPageEnd() {
    // la página termina en un escalón con sombra y el pie aparece debajo, quieto,
    // como si estuviera ahí desde el principio (se mueve lo mismo que el scroll)
    var foot = $('.footer');
    if (!foot || !$('.faq') || !motion) return;
    document.documentElement.classList.add('has-reveal');
    // el pie va «pegado» al borde de abajo de la pantalla (lo mueve el propio
    // navegador, sin tirones) y la página pasa por encima; solo se hace visible
    // cuando ya está cerca, para que no asome por ningún hueco de más arriba
    ScrollTrigger.create({
      trigger: $('.faq'), start: 'bottom 300%',
      onEnter: function () { foot.classList.add('is-near'); },
      onLeaveBack: function () { foot.classList.remove('is-near'); }
    });
  }

  /* Salida de Tarifas: fundido con borde magma hacia el blanco de Contacto */
  function initFeesExit() {
    var body = $('.fees__body');
    var exit = $('.fees__exit');
    if (!body || !exit || !motion) return;
    gsap.fromTo(exit, { '--rise': 0 }, {
      '--rise': 1, ease: 'none',
      scrollTrigger: { trigger: body, start: 'bottom 115%', end: 'bottom bottom', scrub: 0.4 }
    });
  }

  /* ------------------------------------------------------------------
     6. Formulario de contacto (Hostinger con PHP; plan B: correo preparado)
     ------------------------------------------------------------------ */
  function initForm() {
    var form = $('[data-form]');
    if (!form) return;
    var msg = $('.form-msg', form);
    var btn = $('.form-send', form);
    var EMAIL = 'info@niraagency.com';
    function planB(data) {
      var body = 'Nombre: ' + data.get('nombre') + '\nCorreo: ' + data.get('email') +
        (data.get('empresa') ? '\nEmpresa: ' + data.get('empresa') : '') +
        (data.get('presupuesto') ? '\nPresupuesto: ' + data.get('presupuesto') : '') +
        (data.get('servicio') ? '\nServicio: ' + data.get('servicio') : '') +
        '\n\n' + data.get('mensaje');
      window.location.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Nuevo proyecto — ' + data.get('nombre')) + '&body=' + encodeURIComponent(body);
      msg.classList.remove('is-ok');
      msg.textContent = 'No se ha podido enviar desde aquí, así que te he abierto el correo con el mensaje preparado.';
    }
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      msg.classList.remove('is-ok');
      var bad = $$('[required]', form).filter(function (el) { return !el.value.trim() || (el.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.value.trim())); });
      if (bad.length) { msg.textContent = 'Revisa los campos marcados con *.'; bad[0].focus(); return; }
      var data = new FormData(form);
      btn.disabled = true;
      msg.textContent = 'Enviando…';
      (form.getAttribute('action') ? fetch(form.getAttribute('action'), { method: 'POST', body: data, headers: { 'Accept': 'application/json' } })
        : Promise.reject('sin-servidor')).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
        .then(function (j) {
          if (!j || !j.ok) throw new Error('ko');
          form.reset();
          msg.classList.add('is-ok');
          msg.textContent = 'Mensaje enviado. Gracias, te responderé pronto.';
        })
        .catch(function () { planB(data); })
        .then(function () { btn.disabled = false; });
    });
  }

  /* ------------------------------------------------------------------
     7. Preguntas frecuentes (desplegables)
     ------------------------------------------------------------------ */
  function initAccordion() {
    var root = $('[data-qa]');
    if (!root) return;
    var items = $$('.qa__item', root);
    var card = $('.qa__card', root), txt = $('.qa__card-txt', root);
    var wide = window.matchMedia('(min-width: 900px) and (hover: hover)');
    var active = null, cardOn = false, leaveT = 0;
    var anim = hasGsap && !reduce;

    function setState(it, on) {
      it.classList.toggle('is-open', on);
      $('.qa__q', it).setAttribute('aria-expanded', on ? 'true' : 'false');
    }

    /* --- Escritorio: al pasar por una pregunta se ilumina la fila y a la
       derecha se abre un cuadro con la respuesta, alineado con la fila --- */
    function cardY(it) {
      // siempre centrado en su fila: puede sobresalir por arriba y por abajo
      return it.offsetTop + it.offsetHeight / 2 - card.offsetHeight / 2;
    }
    function show(it) {
      clearTimeout(leaveT);
      if (it === active && cardOn) return;
      if (active) setState(active, false);
      active = it; setState(it, true);
      var p = $('.qa__a p', it).textContent;
      if (!cardOn) {
        txt.textContent = p;
        cardOn = true; card.classList.add('is-on');
        if (anim) {
          gsap.killTweensOf([card, txt]);
          gsap.set(card, { y: cardY(it) });
          gsap.fromTo(card, { autoAlpha: 0, scale: 0.92, filter: 'blur(8px)' },
            { autoAlpha: 1, scale: 1, filter: 'blur(0px)', duration: 0.5, ease: 'power3.out' });
          gsap.fromTo(txt, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, delay: 0.08, ease: 'power3.out' });
        } else card.style.transform = 'translateY(' + cardY(it) + 'px)';
        return;
      }
      if (anim) {
        // el cuadro se desliza hasta la nueva fila y el texto cambia con un fundido
        gsap.killTweensOf(txt);
        gsap.to(txt, { autoAlpha: 0, filter: 'blur(4px)', duration: 0.14, ease: 'power1.in', onComplete: function () {
          txt.textContent = p;
          gsap.to(card, { y: cardY(it), duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
          gsap.fromTo(txt, { autoAlpha: 0, y: 6, filter: 'blur(4px)' }, { autoAlpha: 1, y: 0, filter: 'blur(0px)', duration: 0.35, ease: 'power3.out' });
        } });
        gsap.to(card, { y: cardY(it), duration: 0.55, ease: 'power3.out', overwrite: 'auto' });
      } else { txt.textContent = p; card.style.transform = 'translateY(' + cardY(it) + 'px)'; }
    }
    function hide() {
      if (!cardOn) return;
      cardOn = false; card.classList.remove('is-on');
      if (active) { setState(active, false); active = null; }
      if (anim) gsap.to(card, { autoAlpha: 0, scale: 0.96, filter: 'blur(6px)', duration: 0.3, ease: 'power2.in', overwrite: 'auto' });
    }

    /* --- Móvil / pantallas táctiles: la respuesta se abre debajo --- */
    function closeIn(it) {
      if (!it.classList.contains('is-open')) return;
      var a = $('.qa__a', it); setState(it, false);
      if (anim) {
        gsap.to($('p', a), { autoAlpha: 0, y: -6, duration: 0.2 });
        gsap.to(a, { height: 0, duration: 0.45, ease: 'power3.inOut', onComplete: function () { a.hidden = true; gsap.set(a, { clearProps: 'height' }); ScrollTrigger.refresh(); } });
      } else a.hidden = true;
    }
    function openIn(it) {
      var a = $('.qa__a', it); setState(it, true); a.hidden = false;
      if (anim) {
        gsap.fromTo(a, { height: 0 }, { height: 'auto', duration: 0.6, ease: 'expo.out', onComplete: function () { ScrollTrigger.refresh(); } });
        gsap.fromTo($('p', a), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.55, delay: 0.08, ease: 'power3.out' });
      }
    }

    items.forEach(function (it) {
      var q = $('.qa__q', it);
      it.addEventListener('mouseenter', function () { if (wide.matches) show(it); });
      q.addEventListener('focus', function () { if (wide.matches) show(it); });
      q.addEventListener('click', function () {
        if (wide.matches) { show(it); return; }
        var was = it.classList.contains('is-open');
        items.forEach(closeIn);
        if (!was) openIn(it);
      });
    });
    root.addEventListener('mouseleave', function () { if (wide.matches) leaveT = setTimeout(hide, 120); });
    root.addEventListener('focusout', function (ev) { if (wide.matches && !root.contains(ev.relatedTarget)) hide(); });
    // al cambiar de modo (girar la tableta, redimensionar) se limpia todo
    var reset = function () {
      hide();
      items.forEach(function (it) { setState(it, false); var a = $('.qa__a', it); a.hidden = true; if (anim) gsap.set([a, $('p', a)], { clearProps: 'all' }); });
    };
    if (wide.addEventListener) wide.addEventListener('change', reset); else if (wide.addListener) wide.addListener(reset);
  }

  /* ------------------------------------------------------------------
     8. Trabajos: filtros por sector + vídeo destacado + barra lateral
     ------------------------------------------------------------------ */
  function initWorks() {
    var root = $('[data-tabs]');
    if (!root || !$('.wk')) return;
    var stage = $('[data-stage]', root);
    var infoEl = $('[data-info]', root);
    var list = $('[data-list]', root);
    var lis = $$('[data-list] > li', root);
    var opts = $$('[data-sector-menu] button', root);
    var menu = $('[data-sector-menu]', root);
    var pickBtn = $('[data-sector-btn]', root);
    var nameEl = $('[data-sector-name]', root);
    var anim = hasGsap && !reduce;
    var current = null, idx = 0;

    // reproductor: portada + botón; al pulsar se carga el vídeo
    function render(btn, animate) {
      lis.forEach(function (li) { $('.wk__item', li).removeAttribute('aria-current'); });
      btn.setAttribute('aria-current', 'true');
      current = btn;
      var poster = btn.getAttribute('data-poster');
      var vertical = btn.getAttribute('data-orient') === 'vertical';
      var build = function () {
        stage.innerHTML = '';
        stage.classList.toggle('is-v', vertical);
        var im = document.createElement('img'); im.src = poster; im.alt = ''; stage.appendChild(im);
        var play = document.createElement('button');
        play.type = 'button'; play.className = 'wk__play';
        play.setAttribute('aria-label', 'Reproducir el vídeo');
        play.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>';
        play.addEventListener('click', function () {
          var v = document.createElement('video');
          v.src = btn.getAttribute('data-video'); v.controls = true; v.setAttribute('playsinline', ''); v.autoplay = true; v.poster = poster;
          stage.appendChild(v); play.remove();
          var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
        });
        stage.appendChild(play);
        infoEl.innerHTML = $('template', btn).innerHTML;
      };
      if (animate && anim) {
        // si cambia la orientación, el marco se transforma (16:9 <-> 9:16) mientras
        // la imagen se funde; si no, solo se funde
        var morph = stage.classList.contains('is-v') !== vertical;
        gsap.to([stage.children, infoEl], { autoAlpha: 0, duration: 0.18, overwrite: 'auto', onComplete: function () {
          var r0 = stage.getBoundingClientRect();
          build();
          var kids = stage.children;
          if (morph) {
            gsap.set(stage, { clearProps: 'width,height,x' });
            var r1 = stage.getBoundingClientRect();
            gsap.set(stage, { width: r0.width, height: r0.height });
            var dx = r0.left - stage.getBoundingClientRect().left;
            gsap.fromTo(stage, { width: r0.width, height: r0.height, x: dx }, { width: r1.width, height: r1.height, x: 0, duration: 0.75, ease: 'power3.inOut', overwrite: 'auto', clearProps: 'width,height,x' });
          }
          gsap.fromTo(kids, { autoAlpha: 0, scale: 1.015 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'power3.out', delay: morph ? 0.45 : 0 });
          infoIn();
        } });
      } else { build(); if (anim) infoIn(true); }
    }
    // ficha: marca y título entran con la aparición de títulos (settle); el
    // texto, con el fundido de siempre
    function infoIn(first) {
      // al entrar en Trabajos la ficha del primer vídeo ya está puesta, sin
      // animación (30/11, decisión de diseño): solo se anima al cambiar de vídeo
      if (first) { gsap.set(infoEl, { autoAlpha: 1, y: 0 }); return; }
      var tl = settleNow([$('h2', infoEl), $('.wk__sub', infoEl)]);
      if (!tl) { gsap.fromTo(infoEl, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out' }); return; }
      gsap.set(infoEl, { autoAlpha: 1, y: 0 });
      var desc = $('.wk__desc', infoEl);
      if (first) {
        // al llegar a la página, espera a que termine la transición entre páginas
        if (desc) gsap.set(desc, { autoAlpha: 0 });
        whenRevealed(function (vt) { setTimeout(function () {
          tl.play(); if (desc) gsap.to(desc, { autoAlpha: 1, duration: 0.45, delay: 0.25, ease: 'power1.out' });
        }, vt ? 1300 : 0); });
        return;
      }
      tl.play();
      if (desc) gsap.fromTo(desc, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.45, delay: 0.2, ease: 'power3.out' });
    }

    // sector: filtra la lista, renumera y abre el primer vídeo
    function setSector(i, dir) {
      idx = (i + opts.length) % opts.length;
      var o = opts[idx], cat = o.getAttribute('data-cat');
      opts.forEach(function (x, k) { x.setAttribute('aria-selected', String(k === idx)); });
      var swap = function () { nameEl.textContent = cat === '*' ? 'Todos' : cat; };
      if (dir && anim && settleOn) {
        // el nombre del sector cambia con la aparición de títulos
        var lab0 = $('.wk__current-in', pickBtn);
        gsap.to(lab0, { autoAlpha: 0, duration: 0.14, ease: 'power1.in', overwrite: 'auto', onComplete: function () {
          swap(); gsap.set(lab0, { autoAlpha: 1 });
          var st = settleNow([nameEl]); if (st) st.play();
        } });
      } else if (dir && anim) {
        var lab = $('.wk__current-in', pickBtn);
        gsap.timeline()
          .to(lab, { x: -14 * dir, autoAlpha: 0, filter: 'blur(4px)', duration: 0.16, ease: 'power1.in', onComplete: swap })
          .fromTo(lab, { x: 14 * dir, autoAlpha: 0, filter: 'blur(4px)' }, { x: 0, autoAlpha: 1, filter: 'blur(0px)', duration: 0.38, ease: 'power3.out' });
      } else swap();
      var first = null, n = 0, shown = [];
      lis.forEach(function (li) {
        var ok = cat === '*' || li.getAttribute('data-cat') === cat || li.getAttribute('data-fmt') === cat;
        li.hidden = !ok;
        if (ok) { n++; $('.wk__n', li).textContent = (n < 10 ? '0' : '') + n; shown.push(li); if (!first) first = li; }
      });
      list.scrollTop = 0;
      if (dir !== undefined && anim) gsap.fromTo(shown, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out', stagger: 0.035, overwrite: 'auto' });
      if (first) render($('.wk__item', first), dir !== undefined);
    }

    // menú pequeño para elegir el sector directamente
    function openMenu(on) {
      pickBtn.setAttribute('aria-expanded', String(on));
      if (on) {
        menu.hidden = false;
        if (anim) gsap.fromTo(menu, { autoAlpha: 0, y: -6, scale: 0.97 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.32, ease: 'power3.out', overwrite: 'auto' });
        var sel = opts[idx]; if (sel) sel.focus({ preventScroll: true });
      } else if (!menu.hidden) {
        if (anim) gsap.to(menu, { autoAlpha: 0, y: -4, duration: 0.18, ease: 'power1.in', overwrite: 'auto', onComplete: function () { menu.hidden = true; } });
        else menu.hidden = true;
      }
    }
    pickBtn.addEventListener('click', function () { openMenu(menu.hidden); });
    opts.forEach(function (o, k) {
      o.addEventListener('click', function () { openMenu(false); if (k !== idx) setSector(k, k > idx ? 1 : -1); pickBtn.focus({ preventScroll: true }); });
    });
    document.addEventListener('click', function (ev) { if (!menu.hidden && !ev.target.closest('.wk__pick')) openMenu(false); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !menu.hidden) { openMenu(false); pickBtn.focus(); } });
    $('[data-prev]', root).addEventListener('click', function () { openMenu(false); setSector(idx - 1, -1); });
    $('[data-next]', root).addEventListener('click', function () { openMenu(false); setSector(idx + 1, 1); });

    lis.forEach(function (li) {
      var b = $('.wk__item', li);
      b.addEventListener('click', function () { if (b !== current) render(b, true); });
    });
    var want = null;
    try { want = new URLSearchParams(location.search).get('cat') || sessionStorage.getItem('wkcat'); sessionStorage.removeItem('wkcat'); } catch (e) { /* nada */ }
    var start = 0;
    if (want) opts.forEach(function (o, k) { if (o.getAttribute('data-cat') === want) start = k; });
    setSector(start);
  }


  /* ------------------------------------------------------------------
     Cabecera: color según el fondo y nombre de la sección actual
     ------------------------------------------------------------------ */
  var hdr = $('[data-hdr]');
  var themed = $$('[data-theme]');
  var named = $$('main > section[data-name]');
  var lastName = '';
  function currentId() {
    if (!onIndex) return document.body.getAttribute('data-page') === 'trabajos' ? 'trabajos' : null;
    var y = window.innerHeight * 0.42;
    for (var i = named.length - 1; i >= 0; i--) {
      var r = named[i].getBoundingClientRect();
      // Mejores vídeos está fija detrás de la portada mientras dura la intro:
      // entonces manda la fase de la intro, no su posición
      if (named[i].classList.contains('is-held')) continue;
      if (r.top <= y && r.bottom > y) {
        var id = named[i].id;
        return id === 'inicio' ? introPhase : id;
      }
    }
    return lastName && lastName !== 'x' ? lastName : 'inicio';
  }
  function updateHeader() {
    if (!hdr) return;
    var y = 38, best = null, bh = Infinity;
    themed.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top <= y && r.bottom > y && r.height < bh) { best = el; bh = r.height; }
    });
    hdr.classList.toggle('is-light', !!best && best.getAttribute('data-theme') === 'light');
    var id = currentId();
    if (id && id !== lastName) {
      lastName = id;
      $$('.island__list a').forEach(function (a) { a.setAttribute('aria-current', String(a.getAttribute('data-go') === id)); });
    }
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { requestAnimationFrame(function () { ticking = false; updateHeader(); }); });
  }, { passive: true });
  if (window.ScrollTrigger) ScrollTrigger.addEventListener('scrollEnd', updateHeader);

  /* ------------------------------------------------------------------
     Menú (isla que se despliega con rebote)
     ------------------------------------------------------------------ */
  var island = $('[data-island]');
  var islandOpen = false;
  function setIsland(open) {
    if (!island || open === islandOpen) return;
    islandOpen = open;
    var bar = $('.island__bar', island);
    var panel = $('.island__panel', island);
    bar.setAttribute('aria-expanded', String(open));
    if (hdr) hdr.classList.toggle('menu-open', open);
    if (!hasGsap || reduce) { island.classList.toggle('is-open', open); island.style.width = open ? '300px' : ''; return; }
    var from = { width: island.offsetWidth, height: island.offsetHeight };
    var items = $$('.island__head, .island__list li', island);
    gsap.killTweensOf([island, bar].concat(items));
    if (open) {
      island.classList.add('is-open');
      var w = Math.max(from.width, Math.min(300, window.innerWidth - 40));
      gsap.timeline()
        .to(bar, { autoAlpha: 0, duration: 0.15, ease: 'power1.out' }, 0)
        .fromTo(island, from, { width: w, height: panel.scrollHeight, duration: 0.75, ease: 'back.out(1.6)' }, 0)
        .fromTo(items, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, stagger: 0.025, duration: 0.35, ease: 'power2.out' }, 0.1);
    } else {
      // medir el tamaño cerrado sin que se note
      island.classList.remove('is-open');
      gsap.set(island, { clearProps: 'width,height' });
      var to = { width: island.offsetWidth, height: island.offsetHeight };
      island.classList.add('is-open');
      gsap.set(island, from);
      gsap.timeline({ onComplete: function () {
          island.classList.remove('is-open');
          gsap.set(island, { clearProps: 'width,height' });
          gsap.set(items.concat(bar), { clearProps: 'all' });
        } })
        .to(items, { autoAlpha: 0, y: -6, duration: 0.16, stagger: { each: 0.012, from: 'end' }, ease: 'power2.in' }, 0)
        .to(island, { height: to.height, duration: 0.42, ease: 'power3.inOut' }, 0.08)
        .to(island, { width: to.width, duration: 0.5, ease: 'back.out(1.3)' }, 0.22)
        .fromTo(bar, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: 'power1.out' }, 0.25);
    }
  }
  // cierre sin animación (al volver a la página desde la caché del navegador)
  function closeIslandNow() {
    if (!island) return;
    islandOpen = false;
    var bar = $('.island__bar', island);
    bar.setAttribute('aria-expanded', 'false');
    if (hdr) hdr.classList.remove('menu-open');
    island.classList.remove('is-open');
    if (hasGsap) {
      var items = $$('.island__head, .island__list li', island);
      gsap.killTweensOf([island, bar].concat(items));
      gsap.set(island, { clearProps: 'width,height' });
      gsap.set(items.concat(bar), { clearProps: 'all' });
    } else island.style.width = '';
  }
  if (island) {
    $('.island__bar', island).addEventListener('click', function (ev) { ev.stopPropagation(); setIsland(!islandOpen); });
    var closeBtn = $('.island__close', island);
    if (closeBtn) closeBtn.addEventListener('click', function (ev) { ev.stopPropagation(); setIsland(false); });
    document.addEventListener('click', function (ev) { if (islandOpen && !island.contains(ev.target)) setIsland(false); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') setIsland(false); });
  }

  /* Flecha que sale por la derecha y entra otra por la izquierda al poner y al
     quitar el cursor (botón Contacto y botones «Pedir presupuesto») */
  function arrowSwap(btn, arrows, dir) {
    dir = dir || 1;
    if (!window.matchMedia('(hover: hover)').matches) return;
    var cur = 0;
    function swap() {
      var out = arrows[cur], inn = arrows[1 - cur];
      cur = 1 - cur;
      gsap.to(out, { xPercent: 170 * dir, duration: 0.45, ease: 'power3.inOut', overwrite: true });
      gsap.fromTo(inn, { xPercent: -170 * dir }, { xPercent: 0, duration: 0.45, ease: 'power3.out', delay: 0.08, overwrite: true });
    }
    btn.addEventListener('mouseenter', swap);
    btn.addEventListener('mouseleave', swap);
  }
  safe(function () {
    if (!motion) return;
    $$('.fee__go, .form-send, .svc-card__go, .island__work a').forEach(function (b) {
      var arrows = [$('.cta-btn__a1', b), $('.cta-btn__a2', b)];
      if (!arrows[0] || !arrows[1]) return;
      gsap.set(arrows, { x: 0 });
      gsap.set(arrows[1], { xPercent: -170 });
      arrowSwap(b, arrows);
    });
  });

  var hdrIn = null; // entrada de Menú y Contacto pendiente (la lanza pageIn)
  /* Botón de contacto: la flecha entra al cargar la página */
  safe(function () {
    var b = $('.cta-btn');
    if (!b || !motion) return;
    var isBack = b.classList.contains('cta-btn--back');
    // la entrada (botón que crece con rebote y flecha que entra) solo al abrir la
    // página: no en «Volver al portafolio» ni al volver desde Trabajos
    var entrance = !isBack && !doc.classList.contains('pt-on');
    var isl = $('.hdr .island');
    var arrows = [$('.cta-btn__a1', b), $('.cta-btn__a2', b)];
    // x: 0 anula el desplazamiento del CSS (si no, GSAP lo suma y la segunda flecha
    // nunca llega a verse al pasar el cursor)
    gsap.set(arrows, { x: 0 });
    var dir = isBack ? -1 : 1;
    gsap.set(arrows[1], { xPercent: -170 * dir });
    var play = function (d0) {
      if (isl) gsap.fromTo(isl, { scale: 0.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.7, ease: 'back.out(1.8)', delay: d0 });
      gsap.fromTo(b, { scale: 0.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.7, ease: 'back.out(1.8)', delay: d0 + 0.1 });
      gsap.fromTo(arrows[0], { xPercent: -160 * dir }, { xPercent: 0, duration: 0.6, ease: 'power3.out', delay: d0 + 0.35 });
    };
    if (entrance && doc.classList.contains('ld-on')) {
      // 24/11: con la entrada de la página, Menú y Contacto esperan a que la
      // ventana termine de abrirse (ver pageIn)
      gsap.set([isl, b].filter(Boolean), { scale: 0.4, autoAlpha: 0 });
      gsap.set(arrows[0], { xPercent: -160 * dir });
      hdrIn = function () { play(0); };
    } else if (entrance) play(0.25);
    // al poner y al quitar el cursor, la flecha sale por la derecha y entra otra
    // por la izquierda (la misma animación en los dos sentidos)
    arrowSwap(b, arrows, dir);
    // al pulsarla, rebota como el menú
    b.addEventListener('pointerdown', function () {
      gsap.killTweensOf(b, 'scale,scaleX,scaleY');
      var s = b.matches(':hover') ? HOVER_UP : 1;
      gsap.timeline()
        .to(b, { scaleX: 0.9, scaleY: 0.86, duration: 0.12, ease: 'power2.out' })
        .to(b, { scaleX: s, scaleY: s, duration: 0.7, ease: 'back.out(3.2)' });
    });
    hoverPop(b);
  });

  /* Menú y Contacto: al pasar el cursor crecen un poco con un rebote suave
     y al salir vuelven a su tamaño */
  var HOVER_UP = 1.07;
  function hoverPop(el, skip) {
    if (!hasGsap || reduce || !window.matchMedia('(hover: hover)').matches) return;
    el.addEventListener('mouseenter', function () {
      if (skip && skip()) return;
      gsap.to(el, { scaleX: HOVER_UP, scaleY: HOVER_UP, duration: 0.55, ease: 'back.out(3)', overwrite: 'auto' });
      nudge(el, true);
    });
    el.addEventListener('mouseleave', function () {
      gsap.to(el, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'back.out(2.2)', overwrite: 'auto' });
      nudge(el, false);
    });
  }
  // el botón de al lado se desplaza justo lo que crece el otro, con el mismo
  // rebote, así la separación entre los dos no cambia
  function nudge(el, on) {
    var isl = $('.island'), cta = $('.hdr .cta-btn');
    if (!isl || !cta) return;
    var other = el === isl ? cta : isl;
    var d = on ? el.offsetWidth * (HOVER_UP - 1) / 2 : 0;
    gsap.to(other, { x: el === isl ? d : -d, duration: on ? 0.55 : 0.5, ease: on ? 'back.out(3)' : 'back.out(2.2)', overwrite: 'auto' });
  }
  var islandEl = $('.island');
  if (islandEl) {
    hoverPop(islandEl, function () { return islandEl.classList.contains('is-open'); });
    // al abrirse el menú vuelve a su tamaño para desplegarse
    $('.island__bar', islandEl).addEventListener('click', function () { gsap.to(islandEl, { scaleX: 1, scaleY: 1, duration: 0.25, overwrite: 'auto' }); });
  }

  /* ------------------------------------------------------------------
     Transición de ventana al saltar desde el menú
     ------------------------------------------------------------------ */
  var wt = $('.wt');
  var busy = false;
  function bgOf(id) {
    var el = id && document.getElementById(id);
    if (id === 'inicio') return '#FFFFFF';
    if (id === 'trabajos') return '#F5F4F1';
    if (!el || id === 'enfoque' || id === 'sobre-mi') return '#1A1A1C';
    if (id === 'tarifas') return '#F5F4F1';
    if (id === 'inicio') return '#FFFFFF';
    while (el && el !== document.body) {
      var c = getComputedStyle(el).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\(.*,\s*0\)$/.test(c)) return c;
      el = el.parentElement;
    }
    return getComputedStyle(document.body).backgroundColor;
  }
  function cover(id, done, origin, color) {
    if (!motion || !wt) { done(); return; }
    var W = window.innerWidth, H = window.innerHeight;
    // nace con la forma de la barra del menú (cerrada) y crece hasta la pantalla
    var bar = origin || (island && $('.island__bar', island));
    var r = (bar || document.body).getBoundingClientRect();
    var bw = Math.min(r.width, 240), bh = Math.min(r.height, 40);
    var l0 = r.left + (r.width - bw) / 2, t0 = r.top;
    var st = { t: t0, r: W - l0 - bw, b: H - t0 - bh, l: l0, rad: bh / 2 };
    function paint() { wt.style.clipPath = 'inset(' + st.t + 'px ' + st.r + 'px ' + st.b + 'px ' + st.l + 'px round ' + st.rad + 'px)'; }
    gsap.killTweensOf(wt); gsap.killTweensOf(st);
    gsap.set(wt, { visibility: 'visible', autoAlpha: 0, backgroundColor: color || bgOf(id) });
    paint();
    gsap.timeline({ onComplete: done })
      .to(wt, { autoAlpha: 1, duration: 0.2, ease: 'power1.out' }, 0)
      // los cuatro bordes siguen la misma curva (arranque suave, aceleración, frenada larga) y llegan a la vez
      .to(st, { t: 0, r: 0, b: 0, l: 0, duration: 1.15, ease: 'power4.inOut', onUpdate: paint }, 0)
      .to(st, { rad: 0, duration: 0.45, ease: 'power2.out' }, 0.75);
  }
  function uncover() {
    if (!motion || !wt) return;
    gsap.timeline()
      .to(wt, { autoAlpha: 0, duration: 0.18, ease: 'none' })
      .set(wt, { visibility: 'hidden', clearProps: 'clipPath' });
  }
  function jump(id) {
    // id: sección del menú, un número (posición exacta) o una función que la calcula
    var y = typeof id === 'function' ? id() : (typeof id === 'number' ? id : scrollYFor(id));
    glideSkipUntil = performance.now() + 400;
    introInstant = true;
    window.scrollTo(0, y);
    if (hasGsap) {
      ScrollTrigger.update();
      // sin animación de llegada: cada escena salta ya a su estado final en ese punto
      ScrollTrigger.getAll().forEach(function (st) {
        var tw = st.getTween && st.getTween();
        if (tw) tw.progress(1);
        else if (st.animation) st.animation.progress(st.progress);
      });
    }
    afterJump.forEach(function (f) { try { f(); } catch (e) { /* nada */ } });
    introInstant = false;
    // Contacto se centra con medidas tomadas tras el salto (algunas escenas
    // de arriba cambian de alto al ponerse en su estado final)
    if (id === 'contacto') {
      var y2 = scrollYFor(id);
      if (Math.abs(y2 - window.scrollY) > 2) { glideSkipUntil = performance.now() + 400; window.scrollTo(0, y2); if (hasGsap) ScrollTrigger.update(); }
    }
    updateHeader();
  }
  /* Ventana: la sección de destino ya está en su sitio y se ve a través de un
     rectángulo que nace en la barra del menú y crece hasta toda la pantalla. */
  function clipTo(el, v) {
    var m = el.getBoundingClientRect();
    el.style.clipPath = 'inset(' + (v.y - m.top) + 'px ' + (m.right - (v.x + v.w)) + 'px ' +
      (m.bottom - (v.y + v.h)) + 'px ' + (v.x - m.left) + 'px round ' + v.rad + 'px)';
  }
  /* Copia fija de lo que se ve ahora: se queda debajo mientras la ventana con la
     sección de destino crece por encima (la vista actual no desaparece). */
  function snapshot(parts) {
    var box = document.createElement('div');
    box.className = 'wt-snap';
    box.setAttribute('aria-hidden', 'true');
    box.setAttribute('inert', '');
    var y = window.scrollY || window.pageYOffset || 0;
    var vh = window.innerHeight;
    parts.forEach(function (el) {
      var c = el.cloneNode(true);
      c.removeAttribute('id');
      $$('[id]', c).forEach(function (n) { n.removeAttribute('id'); });
      // vídeos: solo un fotograma fijo de los que están a la vista, el resto vacíos
      var ov = $$('video', el), cv = $$('video', c);
      cv.forEach(function (v, i) {
        var o = ov[i], rr = o.getBoundingClientRect(), cvs = null;
        if (rr.bottom > 0 && rr.top < vh && rr.width && o.readyState >= 2) {
          try {
            cvs = document.createElement('canvas');
            cvs.width = o.videoWidth; cvs.height = o.videoHeight;
            cvs.getContext('2d').drawImage(o, 0, 0);
            cvs.className = v.className; cvs.style.cssText = v.style.cssText;
          } catch (e) { cvs = null; }
        }
        v.removeAttribute('autoplay'); v.removeAttribute('src'); v.preload = 'none';
        $$('source', v).forEach(function (s) { s.remove(); });
        if (cvs) v.replaceWith(cvs);
      });
      var oc = $$('canvas', el), cc = $$('canvas', c);
      cc.forEach(function (k, i) {
        try {
          k.width = oc[i].width; k.height = oc[i].height;
          var kx = k.getContext('2d');
          // 24/11: el desenfoque CSS del aura de portada (filter: blur) se
          // recalculaba en cada fotograma de la transición y la volvía a
          // tirones; en la copia va ya «horneado» en el lienzo
          var f = getComputedStyle(oc[i]).filter, m = /blur\(([\d.]+)px\)/.exec(f || '');
          if (m && 'filter' in kx && oc[i].clientWidth) {
            kx.filter = 'blur(' + (parseFloat(m[1]) * k.width / oc[i].clientWidth) + 'px)';
            kx.drawImage(oc[i], 0, 0);
            kx.filter = 'none';
            k.style.filter = 'none';
          } else kx.drawImage(oc[i], 0, 0);
        } catch (e) { /* vacío */ }
      });
      box.appendChild(c);
    });
    document.body.insertBefore(box, document.body.firstChild);
    box.scrollTop = y;
    return box;
  }
  function goTo(id) {
    if (busy) return;
    setIsland(false);
    if (!motion) { jump(id); return; }
    busy = true;
    var W = window.innerWidth, H = window.innerHeight;
    var bar = island && $('.island__bar', island);
    var r = (bar || document.body).getBoundingClientRect();
    var bw = Math.min(r.width, 240), bh = Math.min(r.height, 40);
    var v = { x: r.left + (r.width - bw) / 2, y: r.top, w: bw, h: bh, rad: bh / 2 };
    var main = $('#main'), foot = $('.footer');
    var parts = [main, foot].filter(Boolean);
    var snap = null;
    try { snap = snapshot(parts); } catch (e) { snap = null; }
    // 1 · salto a la sección (ya en su estado final); la vista actual sigue a la vista en la copia
    gsap.killTweensOf(wt);
    gsap.set(wt, { visibility: 'hidden', autoAlpha: 0 });
    jump(id);
    if (arrive[id]) safe(arrive[id]);
    // 24/11: las partes ancladas (position: fixed, p. ej. la palabra «Servicios»)
    // no las recorta la ventana de #main: se recortan también, por separado
    var clipEls = parts.concat($$('.pin-spacer > *', main || document).filter(function (el) {
      return getComputedStyle(el).position === 'fixed';
    }));
    clipEls.forEach(function (el) { clipTo(el, v); });
    // 24/11: algunas secciones (Servicios) tienen fondo transparente y por la
    // ventana se veía la copia de la vista anterior (la portada detrás de la
    // palabra): durante la transición #main lleva el fondo de la sección destino
    var mainBg = main ? main.style.backgroundColor : '';
    if (main) main.style.backgroundColor = bgOf(id);
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* sin historial */ }
    // 2 · la ventana crece: los cuatro bordes con la misma curva, llegan a la vez
    gsap.timeline({ onComplete: function () {
        clipEls.forEach(function (el) { el.style.clipPath = ''; });
        if (main) main.style.backgroundColor = mainBg;
        if (snap) snap.remove();
        busy = false;
      } })
      .to(v, { x: 0, y: 0, w: W, h: H, duration: 1.15, ease: 'power4.inOut',
        onUpdate: function () { clipEls.forEach(function (el) { clipTo(el, v); }); } }, 0)
      .to(v, { rad: 0, duration: 0.45, ease: 'power2.out' }, 0.75);
  }
  /* Cortina entre páginas (portafolio <-> Trabajos). dir 1: de izquierda a
     derecha (ir a Trabajos); dir -1: de derecha a izquierda (volver).
     Entra con el borde inclinado que se endereza al cubrir; en la página nueva
     espera a que esté cargada y sale por el otro lado (el borde se inclina al irse). */
  var pt = $('.pt');
  var ptFlag = null;
  try { ptFlag = sessionStorage.getItem('pt'); sessionStorage.removeItem('pt'); } catch (e) { ptFlag = null; }
  if (!motion || !pt) { ptFlag = null; document.documentElement.classList.remove('pt-on'); }
  function ptPaint(mode, dir, e) {
    var W = window.innerWidth, H = window.innerHeight, S0 = Math.min(W * 0.2, 280), s, c, a, b, pts;
    if (mode === 'in') { s = S0 * (1 - e); c = -S0 / 2 + e * (W + S0 / 2); a = c + s / 2; b = c - s / 2; pts = [[0, 0], [a, 0], [b, H], [0, H]]; }
    else { s = S0 * e; c = e * (W + S0 / 2); a = c + s / 2; b = c - s / 2; pts = [[a, 0], [W, 0], [W, H], [b, H]]; }
    if (dir < 0) pts = pts.map(function (q) { return [W - q[0], q[1]]; });
    pt.style.clipPath = 'polygon(' + pts.map(function (q) { return q[0].toFixed(1) + 'px ' + q[1] + 'px'; }).join(', ') + ')';
  }
  function ptCover(dir, done) {
    if (!motion || !pt) { done(); return; }
    busy = true;
    var o = { e: 0 };
    ptPaint('in', dir, 0);
    gsap.set(pt, { visibility: 'visible' });
    var D = 0.75, went = false;
    function go() {
      if (went) return; went = true;
      try { sessionStorage.setItem('pt', dir > 0 ? 'r' : 'l'); } catch (e) { /* sin almacenamiento */ }
      done();
    }
    gsap.to(o, { e: 1, duration: D, ease: 'power3.inOut', onUpdate: function () { ptPaint('in', dir, o.e); }, onComplete: go });
    // la página nueva se pide antes de que la cortina termine de cubrir (al 75 %):
    // mientras llega, la cortina sigue entrando, y así la pantalla gris dura menos
    gsap.delayedCall(D * 0.75, go);
  }
  var ptDone = false;
  function ptReveal() {
    if (!ptFlag || ptDone) return;
    ptDone = true;
    var dir = ptFlag === 'l' ? -1 : 1, o = { e: 0 };
    ptPaint('out', dir, 0);
    gsap.set(pt, { visibility: 'visible' });
    document.documentElement.classList.remove('pt-on');
    gsap.to(o, { e: 1, duration: 0.75, ease: 'power3.inOut', onUpdate: function () { ptPaint('out', dir, o.e); },
      onComplete: function () { gsap.set(pt, { visibility: 'hidden', clearProps: 'clipPath' }); } });
  }
  // la otra página se pide por adelantado (en reposo, o al acercar el cursor al enlace)
  // para que al pulsar ya esté descargada
  var ptPre = {};
  function ptPrefetch(href) {
    href = href.split('#')[0];
    if (!href || ptPre[href]) return; ptPre[href] = 1;
    var l = document.createElement('link'); l.rel = 'prefetch'; l.href = href; document.head.appendChild(l);
  }
  window.addEventListener('load', function () {
    var idle = window.requestIdleCallback || function (f) { setTimeout(f, 1200); };
    idle(function () { var hm = $('meta[name="home-page"]'); ptPrefetch(onIndex ? 'trabajos.html' : ((hm && hm.content) || 'index.html')); });
  });
  document.addEventListener('pointerover', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[href^="trabajos.html"], a[data-back]');
    if (a) ptPrefetch(a.getAttribute('href'));
  });
  // si algo tarda demasiado en cargar, la cortina se va igualmente
  if (ptFlag) setTimeout(ptReveal, 1500);
  // en Trabajos no hace falta esperar a todas las imágenes: basta con las fuentes
  if (ptFlag && !onIndex) {
    var ptFonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ptFonts.then(function () { requestAnimationFrame(ptReveal); });
  }
  // al volver con el botón «atrás» del navegador la página puede venir de la caché con la cortina puesta
  window.addEventListener('pageshow', function (ev) {
    if (ev.persisted && islandOpen) closeIslandNow();
    if (ev.persisted && pt) { busy = false; gsap.set(pt, { visibility: 'hidden', clearProps: 'clipPath' }); document.documentElement.classList.remove('pt-on'); }
  });
  /* Transición entre el portafolio y Trabajos.
     PAGE_FX = 'shift': la página actual se encoge (0,9) y sube mientras la nueva
       entra desde abajo solapada y luego crece hasta llenar la pantalla
       (1,5 s, diseño propio; ver «Cambio de página» en css/transicion.css).
       Al volver, lo mismo hacia abajo. Usa View Transitions del navegador; donde no
       existe (p. ej. Firefox) se usa la cortina.
     PAGE_FX = 'cortina': la versión anterior (cortina oscura lateral). */
  var PAGE_FX = 'shift';
  var vtOk = !!(window.PageRevealEvent && window.CSS && CSS.supports && CSS.supports('view-transition-name', 'none'));
  function pageShift(href, type) {
    try { sessionStorage.setItem('vt', type); } catch (e) { return false; }
    window.location.href = href;
    return true;
  }
  function goPage(href, id) {
    if (!motion) { setIsland(false); window.location.href = href; return; }
    if (/^trabajos\.html/.test(href)) {
      // el menú se queda abierto y sale con la página: si se cerraba a la vez,
      // la transición lo congelaba a medio cerrar (30/11)
      if (PAGE_FX === 'shift' && vtOk && pageShift(href, 'shift')) return;
      setIsland(false);
      ptCover(1, function () { window.location.href = href; }); return;
    }
    setIsland(false);
    cover(id || 'inicio', function () { window.location.href = href; });
  }
  // al ir a Trabajos se recuerda en qué sección estaba la persona, y el botón
  // «Volver al portafolio» la devuelve justo ahí (si entra directa, a Mejores vídeos)
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest('a[href^="trabajos.html"]');
    if (!a || !onIndex) return;
    var id = currentId() || 'mejores-videos';
    try {
      sessionStorage.setItem('volver', id); sessionStorage.setItem('volverBg', bgOf(id));
      // color que tapa la página al volver mientras se coloca (Tarifas se ve oscura por su foto)
      sessionStorage.setItem('volverVt', id === 'tarifas' ? '#1A1A1C' : bgOf(id));
      // y el punto exacto de la página, para volver justo ahí (si la ventana no cambia de tamaño)
      // se guarda como «sección + distancia desde su inicio» (30/11): al volver, la
      // página se recalcula (fuentes, fotos) y una posición absoluta caía en otra sección
      var dy = 0; try { dy = Math.round(window.scrollY - scrollYFor(id)); } catch (e2) { dy = 0; }
      sessionStorage.setItem('volverY', JSON.stringify([id, dy, window.innerWidth, window.innerHeight]));
      if (a.getAttribute('data-cat')) sessionStorage.setItem('wkcat', a.getAttribute('data-cat'));
    } catch (e) { /* sin almacenamiento */ }
  }, true);
  var backBtn = $('[data-back]');
  if (backBtn) {
    var backId = 'mejores-videos', backBg = '#F5F4F1';
    try { backId = sessionStorage.getItem('volver') || backId; backBg = sessionStorage.getItem('volverBg') || backBg; } catch (e) { /* sin almacenamiento */ }
    // HOME: la portada (en la vista previa de Claude es otra copia, ver <meta name="home-page">)
    var homeMeta = $('meta[name="home-page"]'), HOME = (homeMeta && homeMeta.content) || 'index.html';
    var backHref = backId === 'inicio' ? HOME : HOME + '#' + backId;
    backBtn.setAttribute('href', backHref);
    backBtn.addEventListener('click', function (ev) {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      ev.preventDefault();
      if (PAGE_FX === 'shift' && vtOk && pageShift(backHref, 'shift-back')) return;
      ptCover(-1, function () { window.location.href = backHref; });
    });
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest('a[data-go], .island__list a, a[href^="trabajos.html"]');
    if (!a || a.hasAttribute('data-back') || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    var id = a.getAttribute('data-go');
    var href = a.getAttribute('href');
    if (onIndex && id && id !== 'trabajos' && href.charAt(0) === '#') { ev.preventDefault(); goTo(id); return; }
    if (href && href.charAt(0) !== '#') { ev.preventDefault(); goPage(href, id); }
  });


  /* ------------------------------------------------------------------
     Marcas y resultados: donut 3D de logos. Gira solo, despacio, en el
     sentido del último scroll (bajar → un lado, subir → el otro) y acelera
     con la velocidad del dedo. Solo se anima mientras se ve.
     Cifras: cuentan desde 0 al entrar en pantalla (una vez).
     ------------------------------------------------------------------ */
  function initBrands() {
    var sec = $('.brands'); if (!sec) return;
    var ring = $('.ring', sec), items = $$('.ring__it', sec);
    var rot = 0, target = 0, visible = false, lastY = window.scrollY, raf = 0;
    // CINTA en WebGL: todos los logos se pintan en una sola tira (una imagen
    // larga) que se enrolla en un cilindro. Así el logo se dobla en las curvas
    // como una cinta, por detrás se ve del revés y los bordes quedan lisos.
    // TILT = cuánto vemos el anillo desde arriba (poco = más de frente);
    // ROLL = inclinación del anillo; CAM = distancia de la cámara (perspectiva);
    // (el giro con el scroll se ajusta con TURNS, más abajo)
    var TILT = 7, ROLL = 11, CAM = 1100;
    var canvas = document.createElement('canvas');
    canvas.className = 'ring__gl';
    canvas.setAttribute('aria-hidden', 'true');
    var gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true, alpha: true }) ||
             canvas.getContext('webgl', { antialias: true, premultipliedAlpha: true, alpha: true });
    if (!gl) { ring.classList.add('ring--flat'); return; } // sin WebGL: fila de logos fija
    ring.appendChild(canvas);
    var gl2 = !!(window.WebGL2RenderingContext && gl instanceof WebGL2RenderingContext);

    var VS = 'attribute vec2 aP; uniform float uR, uRot, uTilt, uRoll, uCam, uH; uniform vec2 uView;' +
      'varying vec2 vUV; varying float vDepth;' +
      'void main(){ float t = aP.x + uRot; float x = uR*sin(t); float z = uR*cos(t); float y = aP.y*uH;' +
      // ver el anillo un poco desde arriba: los de delante bajan
      ' float y2 = y*cos(uTilt) - z*sin(uTilt); float z2 = y*sin(uTilt) + z*cos(uTilt);' +
      ' float s = uCam/(uCam - z2); vec2 p = vec2(x*s, y2*s);' +
      ' float c = cos(uRoll), sn = sin(uRoll); p = vec2(p.x*c + p.y*sn, -p.x*sn + p.y*c);' +
      ' gl_Position = vec4(p.x/(uView.x*0.5), p.y/(uView.y*0.5), 0.0, 1.0);' +
      ' vUV = vec2(aP.x/6.2831853, 0.5 - aP.y); vDepth = cos(t); }';
    var FS = 'precision mediump float; uniform sampler2D uTex; uniform float uBack;' +
      'varying vec2 vUV; varying float vDepth;' +
      'void main(){ if ((uBack > 0.5) == gl_FrontFacing) discard;' +
      ' vec4 c = texture2D(uTex, vUV); float a = 0.32 + 0.68*(vDepth + 1.0)*0.5;' +
      ' gl_FragColor = c * a; }';
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); ring.classList.add('ring--flat'); return; }
    gl.useProgram(prog);
    var U = {};
    ['uR', 'uRot', 'uTilt', 'uRoll', 'uCam', 'uH', 'uView', 'uTex', 'uBack'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    // malla: una banda con 240 tramos alrededor del círculo
    var SEG = 240, verts = [];
    for (var i = 0; i <= SEG; i++) { var a = i / SEG * Math.PI * 2; verts.push(a, 0.5, a, -0.5); }
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'aP');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var tex = gl.createTexture();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    var R = 300, H = 60, W = 0, Hc = 0, dpr = 1, texOk = false;
    function radius() { R = Math.min(window.innerWidth * (window.innerWidth < 700 ? 0.36 : 0.23), 330); }
    // pinta todos los logos, en negro, en una tira tan larga como el círculo
    function buildTexture() {
      var k = parseFloat(getComputedStyle(ring).getPropertyValue('--ring-k')) || 1.6;
      var circ = 2 * Math.PI * R, q = Math.min(2, (window.devicePixelRatio || 1)) * 1.5;
      var logos = items.map(function (it) {
        var img = $('img', it), h = parseFloat(it.style.getPropertyValue('--h')) * k;
        var ar = (img.offsetWidth && img.offsetHeight) ? img.offsetWidth / img.offsetHeight
          : ((img.naturalWidth && img.naturalHeight) ? img.naturalWidth / img.naturalHeight : 3);
        return { img: img, h: h, w: h * ar, gris: it.getAttribute('data-tone') === 'gris' };
      });
      H = Math.max.apply(null, logos.map(function (l) { return l.h; })) + 4;
      var sumW = logos.reduce(function (s, l) { return s + l.w; }, 0);
      var gap = Math.max(20, (circ - sumW) / logos.length);
      var scale = Math.min(q, 4096 / (sumW + gap * logos.length)); // máx. 4096 px de textura
      var cv = document.createElement('canvas');
      cv.width = Math.round((sumW + gap * logos.length) * scale); cv.height = Math.round(H * scale);
      var c = cv.getContext('2d');
      var x = gap / 2;
      logos.forEach(function (l) {
        // cada logo en su lienzo: negro plano, o en grises si tiene partes
        // internas que se perderían en negro (data-tone="gris")
        var lw = Math.max(1, Math.round(l.w * scale)), lh = Math.max(1, Math.round(l.h * scale));
        var t = document.createElement('canvas'); t.width = lw; t.height = lh;
        var tc = t.getContext('2d');
        try {
          tc.drawImage(l.img, 0, 0, lw, lh);
          if (l.gris) {
            var d = tc.getImageData(0, 0, lw, lh), px = d.data;
            for (var i = 0; i < px.length; i += 4) {
              var lum = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
              var v = Math.round(Math.pow(lum, 1.6) * 215);
              px[i] = px[i + 1] = px[i + 2] = v;
            }
            tc.putImageData(d, 0, 0);
          } else {
            tc.globalCompositeOperation = 'source-in'; tc.fillStyle = '#000'; tc.fillRect(0, 0, lw, lh);
          }
        } catch (e) {
          try { tc.globalCompositeOperation = 'source-in'; tc.fillStyle = '#000'; tc.fillRect(0, 0, lw, lh); } catch (e2) { /* nada */ }
        }
        c.drawImage(t, Math.round(x * scale), Math.round((H - l.h) / 2 * scale));
        x += l.w + gap;
      });
      // la tira mide justo una vuelta: el último hueco cierra con el primero
      R = (sumW + gap * logos.length) / (2 * Math.PI);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (gl2) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      else { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      texOk = true;
    }
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = ring.clientWidth; Hc = ring.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hc * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    // 24/11: al llegar desde el menú, el anillo da medio giro que frena poco a
    // poco para llamar la atención (se suma al giro del scroll)
    var spinOff = { d: 0 };
    arrive['marcas'] = function () {
      if (reduce) return;
      gsap.killTweensOf(spinOff);
      spinOff.d = -170; draw();
      gsap.to(spinOff, { d: 0, duration: 2.4, delay: 0.5, ease: 'power2.out', onUpdate: draw });
    };
    function draw() {
      if (!texOk) return;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(U.uR, R); gl.uniform1f(U.uRot, (rot + spinOff.d) * Math.PI / 180);
      gl.uniform1f(U.uTilt, TILT * Math.PI / 180); gl.uniform1f(U.uRoll, ROLL * Math.PI / 180);
      gl.uniform1f(U.uCam, CAM); gl.uniform1f(U.uH, H); gl.uniform2f(U.uView, W, Hc);
      gl.uniform1i(U.uTex, 0);
      // primero la cara de atrás (del revés y más clara), luego la de delante
      gl.uniform1f(U.uBack, 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2);
      gl.uniform1f(U.uBack, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2);
    }
    function setup() { size(); radius(); buildTexture(); draw(); }
    // espera a que los logos estén cargados
    var imgs = items.map(function (it) { return $('img', it); });
    var pending = imgs.filter(function (im) { return !im.complete; }).length;
    var go = function () { safe(setup); };
    if (!pending) go();
    else imgs.forEach(function (im) { if (!im.complete) im.addEventListener('load', function () { if (--pending === 0) go(); }); im.addEventListener('error', function () { if (--pending === 0) go(); }); });
    var rT;
    window.addEventListener('resize', function () { clearTimeout(rT); rT = setTimeout(go, 150); });
    if (!reduce) {
      // solo gira mientras se desliza: el scroll mueve un objetivo y el anillo lo
      // alcanza con suavidad; al parar el dedo, el anillo se detiene
      var tick = function () {
        var d = target - rot;
        if (Math.abs(d) < 0.02) { rot = target; draw(); raf = 0; return; }
        rot += d * 0.12; draw();
        raf = requestAnimationFrame(tick);
      };
      // 24/11: el giro va atado a la posición del anillo en pantalla: desde que
      // asoma por abajo hasta que sale por arriba da TURNS vueltas, así todas
      // las marcas pasan por delante mientras se ve (a cualquier velocidad de
      // scroll y en cualquier pantalla). Subiendo, gira al revés.
      var TURNS = 1.8; // 24/11: más giro para que todas pasen por delante con el anillo bien a la vista
      var aim = function () {
        var r = ring.getBoundingClientRect(), vh = window.innerHeight;
        var p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
        return p * 360 * TURNS;
      };
      rot = target = aim(); draw();
      window.addEventListener('scroll', function () {
        if (!visible) return;
        target = aim();
        if (!raf) raf = requestAnimationFrame(tick);
      }, { passive: true });
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) { target = aim(); if (!raf) raf = requestAnimationFrame(tick); } }).observe(ring);
    }

    // Cifras: cuentan desde 0 cada vez que se llega a ellas (al salir de la
    // pantalla vuelven a 0 sin que se vea)
    var nums = $$('.stat__num', sec);
    var fmt = function (v, dec) { return v.toLocaleString('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: 'always' }); };
    if (reduce || !window.IntersectionObserver) return;
    nums.forEach(function (el) {
      var to = parseFloat(el.getAttribute('data-to')), dec = parseInt(el.getAttribute('data-dec') || '0', 10);
      var run = 0, done = false;
      el.textContent = fmt(0, dec);
      new IntersectionObserver(function (en) {
        var e0 = en[0];
        if (!e0.isIntersecting) { run++; done = false; el.textContent = fmt(0, dec); return; }
        if (done || e0.intersectionRatio < 0.6) return;
        done = true;
        var me = ++run, t0 = performance.now(), D = 1600;
        (function step(t) {
          if (me !== run) return;
          var p = Math.min(1, Math.max(0, (t - t0) / D)), e = 1 - Math.pow(1 - p, 4);
          var v = to * e; v = dec ? Math.round(v * Math.pow(10, dec)) / Math.pow(10, dec) : Math.round(v);
          el.textContent = fmt(v, dec);
          if (p < 1) requestAnimationFrame(step);
        })(t0);
      }, { threshold: [0, 0.6] }).observe(el);
    });
  }

  /* ------------------------------------------------------------------
     Arranque
     ------------------------------------------------------------------ */
  safe(initIntro);
  safe(initStack);
  safe(initBrands);
  safe(initServices);
  safe(initProcess);
  safe(initFeesIntro);
  safe(initFolder);
  safe(initFeesExit);
  safe(initForm);
  safe(initAccordion);
  safe(initPageEnd);
  safe(initWorks);
  safe(initTitles);
  safe(initRoll);
  window.__ready = true;
  // al volver desde Trabajos: al punto exacto donde estaba la persona (o, si la
  // ventana ha cambiado de tamaño, al principio de su sección)
  var backTarget;
  function takeBackY() {
    try {
      var v = JSON.parse(sessionStorage.getItem('volverY') || 'null');
      sessionStorage.removeItem('volverY');
      if (!v || typeof v[0] !== 'string' || MENU.indexOf(v[0]) < 0) return null;
      var sid = v[0], dy = +v[1] || 0;
      // otra ventana o casi al inicio de la sección: al inicio de la sección
      if (v[2] !== window.innerWidth || v[3] !== window.innerHeight || Math.abs(dy) < 40) return sid;
      // si no, el mismo punto dentro de su sección, recalculado en cada salto
      return function () { return Math.max(0, scrollYFor(sid) + dy); };
    } catch (e) { /* nada */ }
    return null;
  }
  var vtArriving = doc.classList.contains('vt-in');
  try { vtArriving = vtArriving || !!sessionStorage.getItem('vt'); } catch (e) { /* nada */ }
  if (onIndex && (vtArriving || ptFlag)) safe(function () {
    var id0 = (location.hash || '').slice(1), y0 = takeBackY();
    if (y0 !== null) backTarget = y0;
    else if (id0 && MENU.indexOf(id0) > -1 && id0 !== 'inicio') backTarget = id0;
    if (backTarget !== undefined) { if (hasGsap) ScrollTrigger.refresh(); jump(backTarget); }
  });
  // ya colocada: se destapa (ver vt-hold en la cabecera)
  doc.classList.remove('vt-hold');

  /* 24/11: entrada al abrir la web: la ventana nace donde va la barra del menú,
     crece hasta toda la pantalla con la misma curva que los saltos del menú y,
     al terminar, entran Menú y Contacto */
  function pageIn() {
    if (!doc.classList.contains('ld-on')) return;
    if (!motion || !onIndex || vtArriving || ptFlag || backTarget !== undefined) { doc.classList.remove('ld-on'); if (hdrIn) { hdrIn(); hdrIn = null; } return; }
    window.__ldGo = true;
    var main = $('#main'), foot = $('.footer');
    var parts = [main, foot].filter(Boolean);
    // misma pastilla que pinta el CSS mientras carga (centrada, donde van Menú y Contacto)
    var W = window.innerWidth, H = window.innerHeight;
    var v = { x: W / 2 - 120, y: 14, w: 240, h: 40, rad: 20 };
    var paint = function () { parts.forEach(function (el) { clipTo(el, v); }); };
    paint();
    document.body.style.backgroundColor = '#1A1A1C';
    doc.classList.remove('ld-on');
    var done = function () {
      parts.forEach(function (el) { el.style.clipPath = ''; });
      document.body.style.backgroundColor = '';
      if (hdrIn) { hdrIn(); hdrIn = null; }
    };
    gsap.timeline({ delay: 0.15, onComplete: done })
      .to(v, { x: 0, y: 0, w: W, h: H, duration: 1.3, ease: 'power4.inOut', onUpdate: paint }, 0)
      .to(v, { rad: 0, duration: 0.5, ease: 'power2.out' }, 0.85);
  }
  function startPageIn() {
    if (!doc.classList.contains('ld-on')) return;
    // espera a la foto de portada (como mucho 1,5 s) para que la ventana no se abra en blanco
    var img = $('.intro__media img');
    var go = function () { if (go.d) return; go.d = true; safe(pageIn); };
    setTimeout(go, 1500);
    if (img && img.decode) img.decode().then(go, go); else go();
  }
  function afterLoad() {
    if (hasGsap) ScrollTrigger.refresh();
    updateHeader();
    var id = (location.hash || '').slice(1);
    if (backTarget !== undefined && !userMoved) jump(backTarget);
    else if (onIndex && id && MENU.indexOf(id) > -1 && id !== 'inicio' && (ptFlag || vtArriving)) jump(id);
    else if (onIndex && id && MENU.indexOf(id) > -1 && id !== 'inicio') {
      if (motion && wt) {
        gsap.set(wt, { visibility: 'visible', autoAlpha: 1, backgroundColor: bgOf(id), clipPath: 'inset(0px 0px 0px 0px round 0px)' });
        jump(id);
        uncover();
      } else jump(id);
    }
    if (ptFlag) {
      var fr = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
      fr.then(function () { requestAnimationFrame(ptReveal); });
    }
  }
  safe(startPageIn);
  // marca para el <link rel="expect"> de la cabecera: la página ya está colocada
  safe(function () { var mk = document.createElement('i'); mk.id = 'vt-listo'; mk.hidden = true; document.body.appendChild(mk); });
  if (document.readyState === 'complete') afterLoad();
  else window.addEventListener('load', afterLoad);
  // al volver de Trabajos, si la página se recalcula (fuentes, fotos) antes de que
  // la persona toque nada, se vuelve a colocar en su punto
  var userMoved = false;
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (ev) {
    window.addEventListener(ev, function () { userMoved = true; }, { once: true, passive: true });
  });
  function reBack() { if (backTarget !== undefined && !userMoved) safe(function () { jump(backTarget); }); }
  if (document.fonts && document.fonts.ready && hasGsap) document.fonts.ready.then(function () { ScrollTrigger.refresh(); reBack(); });
  updateHeader();
})();
