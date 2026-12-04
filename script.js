/* Motasim — portfolio interactions. No dependencies. */
(function () {
  'use strict';

  var doc = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var mq = function (q) { return window.matchMedia(q); };
  var reduce = mq('(prefers-reduced-motion: reduce)').matches;
  var fine = mq('(hover: hover) and (pointer: fine)').matches;
  var wide = mq('(min-width: 1024px) and (min-aspect-ratio: 5/4)');
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 4); };
  var sweep = function (t) { return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2; };
  var lerp = function (a, b, k) { return a + (b - a) * k; };

  var hero = $('.hero');
  var stage = $('#stage');
  var figure = $('#figure');

  var yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------------------------------------------------------------
     Name: split into masked letters (MOTASIM rises, SHAHID drops in
     from above, right to left), then size each line to the stage.
     --------------------------------------------------------------- */
  $$('[data-split]').forEach(function (el, line) {
    var letters = el.textContent.trim().split('');
    el.textContent = '';
    letters.forEach(function (ch, i) {
      var order = line === 0 ? i : letters.length - 1 - i;
      var mask = document.createElement('span');
      mask.className = 'ltr';
      var inner = document.createElement('span');
      inner.textContent = ch;
      inner.style.setProperty('--d', ((line === 0 ? 0.1 : 0.25) + order * 0.055).toFixed(3) + 's');
      mask.appendChild(inner);
      el.appendChild(mask);
    });
  });

  // The ink twin used by the spotlight: same markup, outlined type and a duotone portrait
  var twin = figure.cloneNode(true);
  twin.id = '';
  twin.className = 'figure figure--ink';
  twin.setAttribute('aria-hidden', 'true');
  $$('h1', twin).forEach(function (h) {
    var d = document.createElement('div');
    d.className = h.className;
    d.innerHTML = h.innerHTML;
    h.replaceWith(d);
  });
  $$('.sr-only', twin).forEach(function (n) { n.remove(); });
  $('img', twin).alt = '';
  figure.after(twin);

  function lineWidth(el) {
    var first = el.firstElementChild, last = el.lastElementChild;
    if (!first) return el.getBoundingClientRect().width;
    return last.getBoundingClientRect().right - first.getBoundingClientRect().left;
  }

  function fitName() {
    var w = stage.clientWidth;
    var isWide = wide.matches;
    var targets = [w * 1.0, w * (isWide ? 0.74 : 0.86)];
    ['.name-1', '.name-2'].forEach(function (sel, i) {
      var els = $$(sel, stage);
      els[0].style.fontSize = '100px';
      var measured = lineWidth(els[0]);
      var size = measured ? (100 * targets[i]) / measured : 100;
      els.forEach(function (el) { el.style.fontSize = size.toFixed(2) + 'px'; });
    });
    var name = $('.name', figure);
    if (isWide) {
      // On a short, wide window the name gives up width so the intro still fits on screen
      var budget = stage.clientHeight * 0.4;
      var h = name.getBoundingClientRect().height;
      if (h > budget) {
        var k = budget / h;
        $$('.name-1, .name-2', stage).forEach(function (el) {
          el.style.fontSize = (parseFloat(el.style.fontSize) * k).toFixed(2) + 'px';
        });
      }
    }
    stage.style.setProperty('--nh', name.getBoundingClientRect().height + 'px');
  }

  fitName();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitName);
  var resizeRaf;
  window.addEventListener('resize', function () {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(fitName);
  });

  /* ---------------------------------------------------------------
     Intro splash, then the hero entrance
     --------------------------------------------------------------- */
  var started = false;
  function startHero() {
    if (started) return;
    started = true;
    hero.classList.add('go');
    stage.classList.add('go');
    fillDots($('#heroDots'), 30, 16, 1.2);
    setTimeout(function () { spotReady = true; }, 1000);
  }

  var splash = $('#splash');
  if (doc.classList.contains('with-intro') && splash) {
    var opened = false;
    var count = $('#splashCount');
    doc.style.overflow = 'hidden';

    var open = function () {
      if (opened) return;
      opened = true;
      try { sessionStorage.setItem('intro-seen', '1'); } catch (e) {}
      startHero();
      var radius = Math.hypot(window.innerWidth, window.innerHeight) / 2 + 24;
      var t0 = performance.now();
      (function step(now) {
        var t = Math.min(1, (now - t0) / 850);
        splash.style.setProperty('--hole', (sweep(t) * radius).toFixed(1) + 'px');
        if (t < 1) requestAnimationFrame(step);
        else { splash.hidden = true; doc.style.overflow = ''; }
      })(t0);
      window.removeEventListener('keydown', open);
    };

    var begin = function () {
      splash.classList.add('play');
      var t0 = performance.now();
      (function tick(now) {
        var t = Math.min(1, (now - t0) / 1350);
        count.textContent = String(Math.round(easeOut(t) * 100)).padStart(2, '0');
        if (t < 1 && !opened) requestAnimationFrame(tick);
      })(t0);
      setTimeout(open, 1450);
    };

    var fontWait = new Promise(function (r) { setTimeout(r, 1200); });
    Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), fontWait]).then(begin);
    window.addEventListener('keydown', open);
    splash.addEventListener('pointerdown', open);
  } else {
    if (splash) splash.hidden = true;
    requestAnimationFrame(function () { requestAnimationFrame(startHero); });
  }

  /* ---------------------------------------------------------------
     Dot calendars (hero card and the sticky sprint card)
     --------------------------------------------------------------- */
  function buildDots(el, n) {
    if (!el) return [];
    var frag = document.createDocumentFragment();
    for (var i = 0; i < n; i++) frag.appendChild(document.createElement('i'));
    el.appendChild(frag);
    return $$('i', el);
  }
  function fillDots(el, n, on, delay) {
    var dots = el.children.length ? $$('i', el) : buildDots(el, n);
    dots.forEach(function (d, i) {
      if (i >= n - on) setTimeout(function () { d.classList.add('on'); }, reduce ? 0 : (delay * 1000 + (i - (n - on)) * 55));
    });
  }
  buildDots($('#heroDots'), 30);

  var sprintDots = buildDots($('#sprintDots'), 30);
  var sprintDay = $('#sprintDay');
  var process = $('#process');
  function updateSprint() {
    if (!process) return;
    var r = process.getBoundingClientRect();
    var vh = window.innerHeight;
    var p = Math.min(1, Math.max(0, (vh * 0.7 - r.top) / (r.height - vh * 0.3)));
    var day = Math.max(1, Math.round(p * 30));
    sprintDots.forEach(function (d, i) { d.classList.toggle('on', i < day); });
    if (sprintDay) sprintDay.textContent = String(day).padStart(2, '0');
  }

  /* ---------------------------------------------------------------
     Pointer: depth, ink spotlight and the custom cursor
     --------------------------------------------------------------- */
  var spotReady = false;
  var ptr = { x: 0, y: 0, nx: 0, ny: 0, inHero: false };
  var depth = { x: 0, y: 0 };
  var spot = { x: 0, y: 0, r: 0, target: 0, placed: false };

  // Mouse only, decided per event, so it works whatever size the window started at
  var isMouse = function (e) { return e.pointerType === 'mouse' || (!e.pointerType && fine); };

  if (!reduce) {
    hero.addEventListener('pointermove', function (e) {
      if (!isMouse(e)) return;
      ptr.inHero = true;
      ptr.nx = (e.clientX / window.innerWidth) * 2 - 1;
      ptr.ny = (e.clientY / window.innerHeight) * 2 - 1;
      var rect = stage.getBoundingClientRect();
      ptr.sx = e.clientX - rect.left;
      ptr.sy = e.clientY - rect.top;
      var overUi = e.target.closest('.intro, .w-stack, .hero-foot, a, button');
      var inFigure = ptr.sy < figure.offsetHeight + 40;
      spot.target = spotReady && !overUi && inFigure ? Math.max(90, Math.min(170, stage.clientWidth * 0.14)) : 0;
      if (spot.target && !spot.placed) { spot.x = ptr.sx; spot.y = ptr.sy; spot.placed = true; }
    });
    hero.addEventListener('pointerleave', function () {
      ptr.inHero = false; ptr.nx = 0; ptr.ny = 0; spot.target = 0;
    });
  }

  var cursor = $('#cursor');
  var cur = { x: -100, y: -100, rx: -100, ry: -100 };
  if (!reduce && cursor) {
    cursor._dot = $('.c-dot-w', cursor);
    cursor._ring = $('.c-ring-w', cursor);
    window.addEventListener('pointermove', function (e) {
      if (!isMouse(e)) {
        doc.classList.remove('has-cursor');
        cursor.classList.add('hidden');
        return;
      }
      doc.classList.add('has-cursor');
      cur.x = e.clientX; cur.y = e.clientY;
      cursor.classList.remove('hidden');
      var t = e.target;
      var view = t.closest && t.closest('[data-cursor="view"]');
      var link = !view && t.closest && t.closest('a, button, summary, select, label, .btn, .chip-btn');
      var text = t.closest && t.closest('textarea, input');
      cursor.classList.toggle('view', !!view);
      cursor.classList.toggle('link', !!link);
      cursor.classList.toggle('hidden', !!text);
    }, { passive: true });
    document.addEventListener('pointerleave', function () { cursor.classList.add('hidden'); });
    window.addEventListener('blur', function () { cursor.classList.add('hidden'); });
  } else if (cursor) {
    cursor.remove();
    cursor = null;
  }

  function frame() {
    // depth
    depth.x = lerp(depth.x, ptr.nx, 0.06);
    depth.y = lerp(depth.y, ptr.ny, 0.06);
    if (Math.abs(depth.x) > 0.0005 || Math.abs(depth.y) > 0.0005 || ptr.inHero) {
      stage.style.setProperty('--mx', depth.x.toFixed(4));
      stage.style.setProperty('--my', depth.y.toFixed(4));
    }
    // spotlight
    spot.r = lerp(spot.r, spot.target, 0.12);
    if (ptr.sx != null) { spot.x = lerp(spot.x, ptr.sx, 0.22); spot.y = lerp(spot.y, ptr.sy, 0.22); }
    if (spot.r > 0.5) {
      stage.classList.add('spot');
      stage.style.setProperty('--sx', spot.x.toFixed(1) + 'px');
      stage.style.setProperty('--sy', spot.y.toFixed(1) + 'px');
      stage.style.setProperty('--sr', spot.r.toFixed(1) + 'px');
    } else if (stage.classList.contains('spot')) {
      stage.classList.remove('spot');
      spot.placed = false;
    }
    // cursor
    if (cursor) {
      cur.rx = lerp(cur.rx, cur.x, 0.2);
      cur.ry = lerp(cur.ry, cur.y, 0.2);
      cursor._dot.style.transform = 'translate3d(' + cur.x + 'px,' + cur.y + 'px,0)';
      cursor._ring.style.transform = 'translate3d(' + cur.rx.toFixed(1) + 'px,' + cur.ry.toFixed(1) + 'px,0)';
    }
    requestAnimationFrame(frame);
  }
  if (!reduce) requestAnimationFrame(frame);

  /* ---------------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------------- */
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    $$('.rv').forEach(function (el) { io.observe(el); });
  } else {
    $$('.rv').forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------------------------------------------------------------
     Navigation: glass on scroll, hides on the way down, follows the
     section colour, marks the current section
     --------------------------------------------------------------- */
  var nav = $('#nav');
  var lastY = window.scrollY;
  var darkEls = $$('.dark, .marquee');
  var navLinks = $$('.nav-links a[href^="#"]');
  var sections = navLinks.map(function (a) { return $(a.getAttribute('href')); });

  function onScroll() {
    var y = window.scrollY;
    nav.classList.toggle('scrolled', y > 12);
    if (!$('#menu').classList.contains('open')) nav.classList.toggle('hide', y > 700 && y > lastY + 2);
    if (y < lastY - 2) nav.classList.remove('hide');
    lastY = y;

    var probe = 36;
    var onDark = darkEls.some(function (el) {
      var r = el.getBoundingClientRect();
      return r.top <= probe && r.bottom >= probe;
    });
    nav.classList.toggle('on-dark', onDark);

    var current = -1;
    sections.forEach(function (s, i) {
      if (s && s.getBoundingClientRect().top < window.innerHeight * 0.4) current = i;
    });
    navLinks.forEach(function (a, i) { a.classList.toggle('active', i === current); });

    updateSprint();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Menu
  var menu = $('#menu'), openBtn = $('#menuOpen'), closeBtn = $('#menuClose');
  function setMenu(open) {
    menu.classList.toggle('open', open);
    openBtn.setAttribute('aria-expanded', String(open));
    doc.style.overflow = open ? 'hidden' : '';
    if (open) closeBtn.focus(); else openBtn.focus({ preventScroll: true });
  }
  openBtn.addEventListener('click', function () { setMenu(true); });
  closeBtn.addEventListener('click', function () { setMenu(false); });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) setMenu(false); });

  /* ---------------------------------------------------------------
     Email: copy the address as well as opening the mail app
     --------------------------------------------------------------- */
  var emailLink = $('#emailLink'), copied = $('#copied');
  if (emailLink && navigator.clipboard) {
    emailLink.addEventListener('click', function () {
      navigator.clipboard.writeText('muhammadmotasimbin.shahid@gmail.com').then(function () {
        copied.classList.add('show');
        setTimeout(function () { copied.classList.remove('show'); }, 2200);
      }).catch(function () {});
    });
  }

  /* ---------------------------------------------------------------
     Contact chat: name, email, what they need, budget, details,
     then a summary they confirm before it is sent to Formspree
     --------------------------------------------------------------- */
  var chat = $('#chat');
  if (chat && window.fetch) {
    var log = $('#chatLog'), chips = $('#chatChips'), chatForm = $('#chatForm');
    var field = $('#chatField'), sendBtn = $('.chat-send', chatForm), restartBtn = $('#chatRestart');
    var EMAIL = 'muhammadmotasimbin.shahid@gmail.com';
    var data = {}, step = -1, busy = false, started2 = false;

    var first = function () { return (data.name || '').split(/\s+/)[0]; };
    var steps = [
      { key: 'name', label: 'Name',
        ask: function () { return "Hi, I'm Motasim. Thanks for stopping by! What's your name?"; },
        placeholder: 'Your name', auto: 'name', mode: 'text',
        check: function (v) { return v.length >= 2 || 'Just your first name is fine.'; } },
      { key: 'email', label: 'Email',
        ask: function () { return 'Nice to meet you, ' + first() + '. What email should I reply to?'; },
        placeholder: 'you@company.com', auto: 'email', mode: 'email',
        check: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || "That email doesn't look quite right. Mind checking it?"; } },
      { key: 'service', label: 'Needs',
        ask: function () { return 'What can I help you with?'; },
        chips: ['New product / MVP', 'Design (UI/UX, web, brand)', 'AI agents & automation', 'Join my team (role or contract)', 'Fix or upgrade an app', 'Something else'],
        placeholder: 'Pick one, or type your own' },
      { key: 'budget', label: 'Budget',
        ask: function () { return 'Roughly what budget do you have in mind?'; },
        chips: ['Under $2k', '$2k – $5k', '$5k – $15k', '$15k+', "It's a salaried role", 'Not sure yet'],
        placeholder: 'Pick one, or type your own' },
      { key: 'message', label: 'Details',
        ask: function () { return 'Last one: tell me a bit about it. Goals, timeline, links, anything useful.'; },
        placeholder: 'A few sentences is perfect',
        check: function (v) { return v.length >= 10 || 'A little more detail helps me reply properly.'; } }
    ];

    var scrollDown = function () { log.scrollTop = log.scrollHeight; };
    var bubble = function (who, text) {
      var el = document.createElement('div');
      el.className = 'msg msg--' + who;
      if (text != null) el.textContent = text;
      log.appendChild(el);
      scrollDown();
      return el;
    };
    var botSay = function (text, then) {
      var t = bubble('bot');
      t.classList.add('typing');
      t.setAttribute('aria-label', 'Motasim is typing');
      t.innerHTML = '<i></i><i></i><i></i>';
      setTimeout(function () {
        t.classList.remove('typing');
        t.removeAttribute('aria-label');
        t.textContent = typeof text === 'function' ? '' : text;
        if (typeof text === 'function') text(t);
        scrollDown();
        if (then) then();
      }, reduce ? 0 : 550 + Math.min(700, (typeof text === 'string' ? text.length : 40) * 9));
    };
    var setChips = function (list, onPick) {
      chips.innerHTML = '';
      (list || []).forEach(function (c) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip-btn' + (c.primary ? ' chip-btn--primary' : '');
        b.textContent = c.label || c;
        b.addEventListener('click', function () { onPick(c.label || c, c); });
        chips.appendChild(b);
      });
      scrollDown();
    };
    var setInput = function (on, s) {
      field.disabled = !on; sendBtn.disabled = !on;
      field.value = '';
      field.placeholder = on ? (s && s.placeholder) || 'Type your answer…' : '';
      field.setAttribute('autocomplete', (s && s.auto) || 'off');
      field.setAttribute('inputmode', (s && s.mode) || 'text');
      autosize();
    };
    var autosize = function () { field.style.height = 'auto'; field.style.height = Math.min(140, field.scrollHeight) + 'px'; };
    var errEl = null;
    var showError = function (msg) {
      clearError();
      errEl = document.createElement('p');
      errEl.className = 'chat-err';
      errEl.setAttribute('role', 'alert');
      errEl.textContent = msg;
      chat.insertBefore(errEl, chatForm);
    };
    var clearError = function () { if (errEl) { errEl.remove(); errEl = null; } };

    var ask = function (i) {
      step = i;
      var s = steps[i];
      setInput(false);
      setChips([]);
      botSay(s.ask(), function () {
        setInput(true, s);
        if (s.chips) setChips(s.chips, answer);
        if (chat._engaged) field.focus({ preventScroll: true });
      });
    };

    var answer = function (raw) {
      if (busy || step < 0 || step >= steps.length) return;
      var v = String(raw || '').trim();
      var s = steps[step];
      if (!v) return;
      var ok = s.check ? s.check(v) : true;
      if (ok !== true) { showError(ok); return; }
      clearError();
      data[s.key] = v;
      bubble('me', v);
      setChips([]);
      restartBtn.hidden = false;
      if (step + 1 < steps.length) ask(step + 1); else summary();
    };

    var summary = function () {
      step = steps.length;
      setInput(false);
      botSay('Perfect, ' + first() + '. Here is what I have:', function () {
        var card = bubble('sum');
        var dl = document.createElement('dl');
        steps.forEach(function (s) {
          var dt = document.createElement('dt'); dt.textContent = s.label;
          var dd = document.createElement('dd'); dd.textContent = data[s.key];
          dl.appendChild(dt); dl.appendChild(dd);
        });
        card.appendChild(dl);
        scrollDown();
        setChips([{ label: 'Send it', primary: true }, { label: 'Start over' }], function (label) {
          if (label === 'Send it') send(); else restart();
        });
      });
    };

    var send = function () {
      if (busy) return;
      busy = true;
      setChips([]);
      bubble('me', 'Send it');
      var payload = {
        name: data.name, email: data.email, service: data.service, budget: data.budget, message: data.message,
        _subject: 'New brief from ' + data.name + ' (' + data.service + ')'
      };
      fetch(chat.dataset.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (r) {
        if (!r.ok) throw new Error('bad');
        botSay("Got it! I'll reply to " + data.email + ' soon. Talk soon, ' + first() + '.');
        restartBtn.hidden = true;
        if (typeof gtag === 'function') gtag('event', 'generate_lead', { method: 'contact_chat', service: data.service, budget: data.budget });
      }).catch(function () {
        botSay(function (el) {
          el.appendChild(document.createTextNode("Hmm, that didn't go through. You can email me directly at "));
          var a = document.createElement('a');
          a.href = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Project brief') ;
          a.textContent = EMAIL;
          a.style.textDecoration = 'underline';
          el.appendChild(a);
          el.appendChild(document.createTextNode('.'));
        });
        setChips([{ label: 'Try again', primary: true }], function () { busy = false; send(); });
      }).then(function () { busy = false; });
    };

    var restart = function () {
      data = {}; busy = false;
      log.innerHTML = '';
      clearError();
      restartBtn.hidden = true;
      ask(0);
    };

    chatForm.addEventListener('submit', function (e) { e.preventDefault(); answer(field.value); });
    field.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); answer(field.value); }
    });
    field.addEventListener('input', function () { autosize(); clearError(); });
    restartBtn.addEventListener('click', restart);
    chat.addEventListener('pointerdown', function () { chat._engaged = true; });
    chat.addEventListener('focusin', function () { chat._engaged = true; });

    setInput(false);
    var begin = function () { if (!started2) { started2 = true; ask(0); } };
    if ('IntersectionObserver' in window) {
      var cio = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { begin(); cio.disconnect(); } }, { threshold: 0.3 });
      cio.observe(chat);
    } else begin();
  }

  // Track the outbound actions that matter
  $$('a[href*="calendly.com"]').forEach(function (a) {
    a.addEventListener('click', function () {
      if (typeof gtag === 'function') gtag('event', 'book_call_click', { location: a.closest('section') ? a.closest('section').id : 'nav' });
    });
  });
})();
