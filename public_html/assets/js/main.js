/* ===== DOJOGENS — $DOGEN ===== */
(function () {
  'use strict';

  // ---- config ---- (EDIT assets/js/config.js, NOT this file)
  var CFG = window.DOJOGENS || {};
  var TOKEN_UTC  = CFG.TOKEN_UTC  || '2026-06-27T18:00:00Z'; // $DOGEN launch (UTC)
  var LAUNCH_UTC = CFG.LAUNCH_UTC || '2026-07-08T17:00:00Z'; // open beta (UTC)
  var CONTRACT   = String(CFG.CONTRACT || 'SOON').trim();
  // CA turns "ready" automatically once a real address (not SOON / blank) is set.
  var CA_READY   = (typeof CFG.CA_READY === 'boolean') ? CFG.CA_READY
                   : (CONTRACT !== '' && CONTRACT.toUpperCase() !== 'SOON');
  var BUY_URL    = CFG.BUY_URL || '#';
  var X_URL      = CFG.X_URL  || 'https://x.com/dojogens';
  var TG_URL     = CFG.TG_URL || 'https://t.me/dojogens';
  var GH_URL     = CFG.GH_URL || 'https://github.com/dojogens/dojogens';

  // ---- mobile nav ----
  var burger = document.getElementById('burger');
  var links = document.querySelector('.nav-links');
  if (burger && links) {
    burger.addEventListener('click', function () { links.classList.toggle('open'); });
    links.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () { links.classList.remove('open'); });
    });
  }

  // ---- countdowns ----
  function pad(n) { return String(n).padStart(2, '0'); }
  function gid(id) { return document.getElementById(id); }
  function countdown(targetISO, el) {
    var target = new Date(targetISO).getTime();
    function tick() {
      var diff = target - Date.now();
      if (diff <= 0) {
        el.d.textContent = el.h.textContent = el.m.textContent = el.s.textContent = '00';
        if (el.label) el.label.textContent = '🔴 LIVE NOW';
        return;
      }
      var s = Math.floor(diff / 1000);
      el.d.textContent = pad(Math.floor(s / 86400));
      el.h.textContent = pad(Math.floor((s % 86400) / 3600));
      el.m.textContent = pad(Math.floor((s % 3600) / 60));
      el.s.textContent = pad(s % 60);
    }
    tick(); setInterval(tick, 1000);
  }
  // $DOGEN token launch (Jun 27 2026, 6PM UTC)
  if (gid('t-d')) countdown(TOKEN_UTC, { d: gid('t-d'), h: gid('t-h'), m: gid('t-m'), s: gid('t-s'), label: document.querySelector('#token .cd-label') });
  // open beta (Jul 8)
  if (gid('cd-d')) countdown(LAUNCH_UTC, { d: gid('cd-d'), h: gid('cd-h'), m: gid('cd-m'), s: gid('cd-s'), label: document.querySelector('#beta .cd-label') });

  // ---- contract address (token section + navbar) ----
  function shortCA(a) { return (a && a.length > 14) ? (a.slice(0, 4) + '…' + a.slice(-4)) : a; }
  function flashEl(el, txt, base) { el.textContent = txt; setTimeout(function () { el.textContent = base; }, 1300); }
  var caText = gid('ca-text'); if (caText) caText.textContent = CONTRACT;                 // full CA in token section
  var navCaText = gid('nav-ca-text'); if (navCaText) navCaText.textContent = CA_READY ? shortCA(CONTRACT) : CONTRACT; // short in navbar

  var caCopy = gid('ca-copy');
  if (caCopy) caCopy.addEventListener('click', function () {
    if (!CA_READY) return flashEl(caCopy, 'SOON', 'COPY');
    navigator.clipboard.writeText(CONTRACT).then(function () { flashEl(caCopy, 'COPIED', 'COPY'); });
  });
  var navCa = gid('nav-ca');
  if (navCa && navCaText) navCa.addEventListener('click', function () {
    if (!CA_READY) return flashEl(navCaText, 'SOON!', shortCA(CONTRACT));
    navigator.clipboard.writeText(CONTRACT).then(function () { flashEl(navCaText, 'COPIED', shortCA(CONTRACT)); });
  });

  // ---- buy ----
  var buyBtn = gid('buy-btn');
  if (buyBtn) buyBtn.addEventListener('click', function (e) {
    if (BUY_URL === '#') { e.preventDefault(); alert('Buy goes live at $DOGEN launch — Jun 27 2026, 6PM UTC.'); }
    else { buyBtn.href = BUY_URL; buyBtn.target = '_blank'; }
  });
  var xl = gid('x-link'), tl = gid('tg-link'), gh = gid('gh-link');
  if (xl) xl.href = X_URL; if (tl) tl.href = TG_URL; if (gh) gh.href = GH_URL;

  // ---- subscribe ----
  var sform = document.getElementById('subscribe-form');
  var msg = document.getElementById('form-msg');
  if (sform) sform.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = document.getElementById('email').value.trim();
    msg.className = 'form-msg'; msg.textContent = 'Saving…';
    fetch('api.php', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'subscribe', email: email })
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d.ok) { msg.className = 'form-msg ok'; msg.textContent = d.message || "You're on the list. 👀"; sform.reset(); }
      else { msg.className = 'form-msg err'; msg.textContent = d.error || 'Something went wrong.'; }
    }).catch(function () { msg.className = 'form-msg err'; msg.textContent = 'Network error — try again.'; });
  });

  // ---- AI bot ----
  var botForm = document.getElementById('bot-form');
  var botInput = document.getElementById('bot-input');
  var botLog = document.getElementById('bot-log');
  function addMsg(text, who) {
    var d = document.createElement('div');
    d.className = 'bot-msg ' + who; d.textContent = text;
    botLog.appendChild(d); botLog.scrollTop = botLog.scrollHeight;
    return d;
  }
  if (botForm) botForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = botInput.value.trim(); if (!q) return;
    addMsg(q, 'me'); botInput.value = '';
    var thinking = addMsg('…', 'ai');
    fetch('api.php', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'chat', message: q })
    }).then(function (r) { return r.json(); }).then(function (d) {
      thinking.textContent = d.ok ? (d.reply || '...') : (d.error || 'gm, my brain is offline rn. Try again later. 👀');
    }).catch(function () { thinking.textContent = 'gm, network glitch. Try again. 👀'; });
  });
})();
