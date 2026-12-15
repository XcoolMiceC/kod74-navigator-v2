/* ============================================================
   ПРАВОВОЙ НАВИГАТОР · КОД 74 — ОБЩИЙ UI И ПРОСТРАНСТВЕННОЕ ДВИЖЕНИЕ (ui.js)
   - Тёмная/светлая тема (kod74-theme) и версия для слабовидящих
   - Пространственный Hero (#hero): anime.js вход, левитация 3 карт, 3D-параллакс
   - Живой предпросмотр каталога разделов ([data-ed-index])
   - Скролл-манифест ([data-scroll-words]), счётчики цифр ([data-counter]),
     световой блик на карточках и лайтбокс изображений
   ============================================================ */
(function () {
  'use strict';

  var root = document.documentElement;
  var body = document.body;

  var rmQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  var finePointer = window.matchMedia
    ? window.matchMedia('(hover: hover) and (pointer: fine)').matches
    : false;

  function motionOff() {
    return root.dataset.readingMode === 'on' || rmQuery.matches;
  }

  /* ---------- 1. Тема (Dark Obsidian / Light Swiss Gallery) ---------- */
  var themeBtn = document.getElementById('themeToggle');
  function syncThemeBtn() {
    if (!themeBtn) return;
    var light = root.classList.contains('theme-light');
    themeBtn.setAttribute('aria-pressed', String(light));
    themeBtn.title = light ? 'Переключить на тёмную тему' : 'Переключить на светлую тему';
  }
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var light = root.classList.toggle('theme-light');
      try { localStorage.setItem('kod74-theme', light ? 'light' : 'dark'); } catch (e) {}
      syncThemeBtn();
    });
    syncThemeBtn();
  }

  /* ---------- 2. Версия для слабовидящих ---------- */
  var readingBtn = document.getElementById('readingToggle');
  var readingBar = document.getElementById('readingSettings');
  var readingSize = document.getElementById('readingSize');
  var readingContrast = document.getElementById('readingContrast');

  function dispatchReading() {
    document.dispatchEvent(new CustomEvent('kod74:reading-mode'));
    document.dispatchEvent(new CustomEvent('husky:reading-mode'));
  }

  function syncReadingUI() {
    var on = root.dataset.readingMode === 'on';
    if (readingBtn) {
      readingBtn.hidden = false;
      readingBtn.setAttribute('aria-pressed', String(on));
    }
    if (readingBar) readingBar.hidden = !on;
    if (readingSize && root.dataset.readingSize) readingSize.value = root.dataset.readingSize;
    if (readingContrast && root.dataset.readingContrast) readingContrast.value = root.dataset.readingContrast;
  }

  if (readingBtn) {
    readingBtn.hidden = false;
    readingBtn.addEventListener('click', function () {
      var on = root.dataset.readingMode !== 'on';
      if (on) {
        root.dataset.readingMode = 'on';
        try { localStorage.setItem('kod74-reading-mode', '1'); } catch (e) {}
      } else {
        delete root.dataset.readingMode;
        try { localStorage.removeItem('kod74-reading-mode'); } catch (e) {}
      }
      syncReadingUI();
      dispatchReading();
    });
  }
  if (readingSize) {
    readingSize.addEventListener('change', function () {
      root.dataset.readingSize = readingSize.value;
      try { localStorage.setItem('kod74-reading-size', readingSize.value); } catch (e) {}
    });
  }
  if (readingContrast) {
    readingContrast.addEventListener('change', function () {
      if (readingContrast.value === 'dark') {
        root.dataset.readingContrast = 'dark';
        try { localStorage.setItem('kod74-reading-contrast', 'dark'); } catch (e) {}
      } else {
        delete root.dataset.readingContrast;
        try { localStorage.removeItem('kod74-reading-contrast'); } catch (e) {}
      }
    });
  }
  syncReadingUI();

  /* ---------- 3. Мобильное меню и сжатие шапки ---------- */
  var burger = document.querySelector('.burger');
  var primaryNav = document.getElementById('primaryNav');
  if (burger && primaryNav) {
    burger.addEventListener('click', function () {
      var open = body.classList.toggle('nav-open');
      burger.setAttribute('aria-expanded', String(open));
    });
    primaryNav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        body.classList.remove('nav-open');
        burger.setAttribute('aria-expanded', 'false');
      });
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && body.classList.contains('nav-open')) {
        body.classList.remove('nav-open');
        burger.setAttribute('aria-expanded', 'false');
      }
    });
  }

  var scrollTick = false;
  function updateHeaderScroll() {
    scrollTick = false;
    body.classList.toggle('is-scrolled', window.scrollY > 28);
  }
  window.addEventListener('scroll', function () {
    if (!scrollTick) {
      scrollTick = true;
      requestAnimationFrame(updateHeaderScroll);
    }
  }, { passive: true });
  updateHeaderScroll();

  /* ---------- 4. Пространственный Hero (#hero) ---------- */
  function initSpatialHero() {
    var hero = document.getElementById('hero');
    if (!hero) return;

    var orbs = Array.prototype.slice.call(hero.querySelectorAll('.hx-orb'));
    var floats = Array.prototype.slice.call(hero.querySelectorAll('.hx-orb__float'));
    var animNodes = hero.querySelectorAll('[data-hero-anim]');
    var A = window.anime;

    if (!motionOff() && A && typeof A.animate === 'function') {
      if (animNodes.length) {
        A.animate(animNodes, {
          opacity: [0, 1],
          translateY: [18, 0],
          duration: 750,
          delay: typeof A.stagger === 'function' ? A.stagger(85) : 0,
          ease: 'outExpo'
        });
      }
      if (orbs.length) {
        A.animate(orbs, {
          opacity: [0, 1],
          scale: [0.88, 1],
          duration: 950,
          delay: typeof A.stagger === 'function' ? A.stagger(120, { start: 220 }) : 220,
          ease: 'outExpo'
        });
      }
    }

    var floatAnims = [];
    var floatDurations = [4700, 5500, 6200];
    var floatRanges = [[-8, 8], [9, -9], [-7, 7]];

    function stopFloats() {
      floatAnims.forEach(function (inst) {
        try { if (inst && typeof inst.pause === 'function') inst.pause(); } catch (e) {}
      });
      floatAnims = [];
      floats.forEach(function (el) { el.style.transform = ''; });
    }

    function syncFloats() {
      stopFloats();
      if (motionOff() || window.innerWidth < 1024 || !A || typeof A.animate !== 'function') return;
      floats.forEach(function (el, idx) {
        floatAnims.push(A.animate(el, {
          translateY: floatRanges[idx % floatRanges.length],
          duration: floatDurations[idx % floatDurations.length],
          alternate: true,
          loop: true,
          ease: 'inOutSine'
        }));
      });
    }

    var tx = 0, ty = 0, cx = 0, cy = 0, raf = null, inViewport = true;
    function resetOrbs() {
      orbs.forEach(function (orb) { orb.style.transform = ''; });
    }

    function tickParallax() {
      raf = null;
      if (!inViewport || motionOff() || window.innerWidth < 1024 || !finePointer) {
        resetOrbs();
        return;
      }
      cx += (tx - cx) * 0.07;
      cy += (ty - cy) * 0.07;
      orbs.forEach(function (orb) {
        var depth = parseFloat(orb.getAttribute('data-depth')) || 16;
        orb.style.transform = 'translate3d(' + (cx * depth).toFixed(2) + 'px, ' + (cy * depth).toFixed(2) + 'px, 0)';
      });
      if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) {
        raf = requestAnimationFrame(tickParallax);
      }
    }

    if (finePointer && orbs.length) {
      hero.addEventListener('pointermove', function (e) {
        if (!inViewport || motionOff() || window.innerWidth < 1024) return;
        var rect = hero.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        tx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        ty = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        if (!raf) raf = requestAnimationFrame(tickParallax);
      }, { passive: true });
      hero.addEventListener('pointerleave', function () {
        tx = 0; ty = 0;
        if (!raf && window.innerWidth >= 1024 && !motionOff()) raf = requestAnimationFrame(tickParallax);
      });
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          inViewport = en.isIntersecting;
          if (!inViewport && raf) { cancelAnimationFrame(raf); raf = null; }
        });
      }, { threshold: 0.05 }).observe(hero);
    }

    function onEnvChange() {
      if (window.innerWidth < 1024 || motionOff()) {
        if (raf) { cancelAnimationFrame(raf); raf = null; }
        tx = 0; ty = 0; cx = 0; cy = 0;
        resetOrbs();
      }
      syncFloats();
    }
    window.addEventListener('resize', onEnvChange, { passive: true });
    document.addEventListener('kod74:reading-mode', onEnvChange);
    try { rmQuery.addEventListener('change', onEnvChange); } catch (e) {}
    syncFloats();
  }

  /* ---------- 5. Живой предпросмотр разделов (#sections) ---------- */
  function initEditorialIndex() {
    var wrap = document.querySelector('[data-ed-index]');
    if (!wrap) return;
    var rows = Array.prototype.slice.call(wrap.querySelectorAll('[data-ed-target]'));
    var shots = Array.prototype.slice.call(wrap.querySelectorAll('[data-ed-shot]'));
    if (!rows.length || !shots.length) return;
    var activeIdx = 0;

    function select(idx) {
      if (idx === activeIdx || idx < 0 || idx >= shots.length) return;
      activeIdx = idx;
      rows.forEach(function (r, i) { r.classList.toggle('is-active', i === activeIdx); });
      shots.forEach(function (s, i) { s.classList.toggle('is-active', i === activeIdx); });
      var A = window.anime;
      var img = shots[activeIdx] && shots[activeIdx].querySelector('img');
      if (!motionOff() && img && A && typeof A.animate === 'function') {
        A.animate(img, { scale: [1.04, 1], duration: 620, ease: 'outCubic' });
      }
    }

    rows.forEach(function (row) {
      var idx = parseInt(row.getAttribute('data-ed-target'), 10);
      if (isNaN(idx)) return;
      row.addEventListener('pointerenter', function () { select(idx); });
      row.addEventListener('focus', function () { select(idx); });
    });
  }

  /* ---------- 6. Пословное освещение манифеста ---------- */
  function initScrollWords() {
    var blocks = document.querySelectorAll('[data-scroll-words]');
    if (!blocks.length) return;
    var entries = [];
    blocks.forEach(function (el) {
      var raw = el.textContent.trim();
      if (!raw) return;
      var words = raw.split(/\s+/);
      el.textContent = '';
      var spans = words.map(function (w, i) {
        var sp = document.createElement('span');
        sp.className = 'sw-word';
        sp.textContent = w + (i < words.length - 1 ? ' ' : '');
        el.appendChild(sp);
        return sp;
      });
      entries.push({ el: el, spans: spans });
    });

    function paintAllFull() {
      entries.forEach(function (item) {
        item.spans.forEach(function (sp) { sp.style.opacity = '1'; });
      });
    }

    var wordTick = false;
    function renderWords() {
      wordTick = false;
      if (motionOff()) { paintAllFull(); return; }
      var vh = window.innerHeight || 800;
      entries.forEach(function (item) {
        var r = item.el.getBoundingClientRect();
        var start = vh * 0.90;
        var end = vh * 0.28;
        var progress = Math.max(0, Math.min(1, (start - r.top) / Math.max(start - end, 1)));
        var n = item.spans.length;
        for (var i = 0; i < n; i++) {
          var local = Math.max(0, Math.min(1, (progress - i / n) / Math.max(Math.min(1, (i + 2.2) / n) - i / n, 0.001)));
          item.spans[i].style.opacity = (0.24 + 0.76 * local).toFixed(3);
        }
      });
    }

    function scheduleWords() {
      if (!wordTick) { wordTick = true; requestAnimationFrame(renderWords); }
    }
    window.addEventListener('scroll', scheduleWords, { passive: true });
    window.addEventListener('resize', scheduleWords, { passive: true });
    document.addEventListener('kod74:reading-mode', scheduleWords);
    renderWords();
  }

  /* ---------- 7. Световой блик на карточках + счётчики цифр ---------- */
  if (finePointer) {
    document.addEventListener('pointermove', function (e) {
      if (motionOff()) return;
      var el = e.target.closest && e.target.closest('.card');
      if (!el) return;
      var r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
    }, { passive: true });
  }

  function initCounters() {
    var A = window.anime;
    var nodes = document.querySelectorAll('[data-counter]');
    if (!nodes.length || !A || typeof A.animate !== 'function' || motionOff()) return;

    function formatVal(val, decimals) {
      if (decimals > 0) return val.toFixed(decimals).replace('.', ',');
      return Math.round(val).toLocaleString('ru-RU');
    }

    function run(el) {
      if (el.dataset.counted) return;
      el.dataset.counted = '1';
      var target = parseFloat(el.getAttribute('data-counter'));
      if (isNaN(target)) return;
      var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      var suffix = el.getAttribute('data-suffix') || '';
      var obj = { v: 0 };
      A.animate(obj, {
        v: target,
        duration: 1250,
        ease: 'outExpo',
        onUpdate: function () {
          el.textContent = formatVal(motionOff() ? target : obj.v, decimals) + suffix;
        },
        onComplete: function () {
          el.textContent = formatVal(target, decimals) + suffix;
        }
      });
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { run(en.target); io.unobserve(en.target); }
        });
      }, { threshold: 0.25 });
      nodes.forEach(function (n) { io.observe(n); });
    } else {
      nodes.forEach(run);
    }
  }

  /* ---------- 8. Лайтбокс для карт и схем ---------- */
  function initLightbox() {
    var box = document.getElementById('lightbox');
    if (!box) return;
    var img = box.querySelector('.lightbox__img');
    var cap = box.querySelector('.lightbox__cap');
    var closeBtn = box.querySelector('.lightbox__close');

    function openBox(src, caption) {
      if (!src) return;
      img.src = src;
      img.alt = caption || 'Увеличенное изображение карты';
      cap.textContent = caption || '';
      box.classList.add('is-open');
      box.setAttribute('aria-hidden', 'false');
      body.style.overflow = 'hidden';
      if (closeBtn) closeBtn.focus();
    }

    function closeBox() {
      box.classList.remove('is-open');
      box.setAttribute('aria-hidden', 'true');
      body.style.overflow = '';
    }

    document.addEventListener('click', function (e) {
      var trigger = e.target.closest && e.target.closest('[data-lightbox-src]');
      if (!trigger) return;
      e.preventDefault();
      openBox(trigger.getAttribute('data-lightbox-src'), trigger.getAttribute('data-lightbox-cap'));
    });

    if (closeBtn) closeBtn.addEventListener('click', closeBox);
    box.addEventListener('click', function (e) { if (e.target === box) closeBox(); });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && box.classList.contains('is-open')) closeBox();
    });
  }

  initSpatialHero();
  initEditorialIndex();
  initScrollWords();
  initCounters();
  initLightbox();
})();
