/* ============================================================
   КОД 74 — ГАЛЕРЕЯ ИЛЛЮСТРИРОВАННЫХ КАРТ И КАТАЛОГ 52 КАНДИДАТОВ (deck.js)
   ============================================================ */
(function () {
  'use strict';

  var data = window.KOD74_CATALOG;
  var gridEl = document.getElementById('catalogGrid');
  var countEl = document.getElementById('catalogCount');
  var searchEl = document.getElementById('catalogSearch');
  var seriesBar = document.getElementById('seriesFilterBar');

  if (!data || !gridEl) return;

  var suitsById = {};
  (data.suits || []).forEach(function (s) { suitsById[s.id] = s; });
  var seriesById = {};
  (data.series || []).forEach(function (s) { seriesById[s.id] = s; });

  var state = { suit: 'all', series: 'all', query: '' };

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  if (seriesBar && data.series) {
    seriesBar.innerHTML =
      '<button class="chip chip--active" type="button" data-filter-series="all" aria-pressed="true">Все серии</button>' +
      data.series.map(function (s) {
        return '<button class="chip" type="button" data-filter-series="' + esc(s.id) + '" aria-pressed="false">' + esc(s.name) + '</button>';
      }).join('');
  }

  function matches(c) {
    if (state.suit !== 'all' && c.suit !== state.suit) return false;
    if (state.series !== 'all' && c.series !== state.series) return false;
    if (state.query) {
      var q = state.query.toLowerCase();
      var hay = (c.code + ' ' + c.title + ' ' + c.fact).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  }

  function render() {
    var list = (data.candidates || []).filter(matches);
    if (countEl) {
      countEl.textContent = 'Показано кандидатов: ' + list.length + ' из ' + data.candidates.length;
    }
    if (!list.length) {
      gridEl.innerHTML = '<div class="card"><p style="margin:0;color:var(--text-2)">Ни один сюжет не найден. Попробуйте сбросить фильтр или запрос.</p></div>';
      return;
    }

    gridEl.innerHTML = list.map(function (c) {
      var suit = suitsById[c.suit] || { name: c.suit, color: 'var(--primary)' };
      var ser = c.series ? seriesById[c.series] : null;
      var srcHtml = (c.sources || []).map(function (src) {
        return '<a href="' + esc(src.url) + '" target="_blank" rel="noopener">' + esc(src.label) + ' ↗</a>';
      }).join('');

      return (
        '<article class="card cat-card" style="--suit-accent:' + suit.color + '">' +
          '<div class="cat-card__top">' +
            '<span class="cat-card__num">(' + esc(c.code) + ') · ' + esc(suit.short) + '</span>' +
            (c.memorialOnly
              ? '<span class="badge badge--warn">Историческая память</span>'
              : (ser ? '<span class="badge badge--accent">' + esc(ser.name.split(':')[0]) + '</span>' : '')) +
          '</div>' +
          '<h3 style="margin:0;font-size:18px">' + esc(c.title) + '</h3>' +
          '<p class="cat-card__fact">' + esc(c.fact) + '</p>' +
          (c.memorialOnly
            ? '<p style="margin:0;font-size:12.5px;color:var(--warning)">Историческая память: реальные трагедии Южного Урала сохраняются в архиве колоды и не используются как игровые карточки действий.</p>'
            : '') +
          (srcHtml ? '<div class="cat-card__sources">' + srcHtml + '</div>' : '') +
        '</article>'
      );
    }).join('');
  }

  document.querySelectorAll('[data-filter-suit]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.suit = btn.getAttribute('data-filter-suit');
      document.querySelectorAll('[data-filter-suit]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('chip--active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      render();
    });
  });

  if (seriesBar) {
    seriesBar.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('[data-filter-series]');
      if (!btn) return;
      state.series = btn.getAttribute('data-filter-series');
      seriesBar.querySelectorAll('[data-filter-series]').forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('chip--active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      render();
    });
  }

  if (searchEl) {
    searchEl.addEventListener('input', function () {
      state.query = searchEl.value.trim();
      render();
    });
  }

  render();
})();
