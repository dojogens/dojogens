/* ===== DOJOGENS — Dojo Console ===== */
(function () {
  'use strict';

  var BELTS = ['WHITE', 'YELLOW', 'PURPLE', 'BROWN', 'BLACK'];
  var BELT_COLORS = { WHITE:'#f3f0ff', YELLOW:'#ffd23f', PURPLE:'#c9b6ff', BROWN:'#c8741f', BLACK:'#9ff5c4' };
  var MODULES = ['Tool Use','Reasoning & Planning','Memory','Code & Debug','Web Research','Negotiation'];
  var MOD_COLOR = { 'Tool Use':'#9ff5c4','Reasoning & Planning':'#ff5470','Memory':'#2d6cff','Code & Debug':'#c9b6ff','Web Research':'#ffd23f','Negotiation':'#8a5cff' };
  // which agent stat each module trains
  var MOD_STAT = { 'Tool Use':'tools','Reasoning & Planning':'reasoning','Memory':'memory','Code & Debug':'reasoning','Web Research':'research','Negotiation':'reasoning' };

  var CHALLENGES = {
    'Tool Use': ['Call 3 APIs in sequence and merge the results', 'Pick the right tool from 12 without hints', 'Recover gracefully when an API returns a 500'],
    'Reasoning & Planning': ['Plan a 7-step task backwards from the goal', 'Spot the flaw in a tempting-but-wrong plan', 'Solve a multi-constraint scheduling puzzle'],
    'Memory': ['Recall a fact buried 40 messages ago', 'Decide what to forget from a noisy log', 'Summarise a long thread without losing the key detail'],
    'Code & Debug': ['Fix a failing test you have never seen', 'Read a stack trace and patch the root cause', 'Refactor without breaking the suite'],
    'Web Research': ['Verify a claim across 3 independent sources', 'Reject a confident-but-wrong answer', 'Cite every fact in a 5-line brief'],
    'Negotiation': ['Hold your price against a pushy buyer', 'Find the win-win in a deadlocked deal', 'Persuade a skeptical reviewer in 3 turns']
  };
  var CRITIQUES_GOOD = ['clean tool selection, no wasted calls', 'tight reasoning, self-checked before answering', 'great recall, cited the right context', 'solid plan, handled the edge case'];
  var CRITIQUES_BAD = ['hesitated and called the wrong tool first', 'skipped a verification step', 'forgot an earlier constraint', 'confident but unsourced — risky'];

  var DEFAULT = {
    name: 'Atlas-9', level: 7, xp: 320, xpMax: 500, elo: 1842, eloW: 64,
    stats: { reasoning: 78, tools: 84, memory: 66, research: 71 },
    belts: { 'Tool Use':82, 'Reasoning & Planning':74, 'Memory':61, 'Code & Debug':55, 'Web Research':68, 'Negotiation':40 }
  };

  var state = load();
  var BOARD = [
    { name:'Nova-Rae', belt:'BROWN', elo:1790, color:'#ff5470' },
    { name:'Kov-7', belt:'BROWN', elo:1755, color:'#2d6cff' },
    { name:'Milo-X', belt:'PURPLE', elo:1701, color:'#ffd23f' },
    { name:'Rusty-AI', belt:'PURPLE', elo:1688, color:'#c9b6ff' }
  ];

  function load() {
    try { var s = JSON.parse(localStorage.getItem('dojogens_agent')); if (s && s.stats && s.belts) return s; } catch (e) {}
    return JSON.parse(JSON.stringify(DEFAULT));
  }
  function save() { try { localStorage.setItem('dojogens_agent', JSON.stringify(state)); } catch (e) {} }
  function rnd(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }
  function pick(arr) { return arr[rnd(0, arr.length - 1)]; }
  function clamp(n) { return Math.max(0, Math.min(100, n)); }
  function beltFor() { return BELTS[Math.min(BELTS.length - 1, Math.floor((state.level - 1) / 3))]; }
  function $(id) { return document.getElementById(id); }

  /* ---------- render ---------- */
  function render() {
    var belt = beltFor(), bc = BELT_COLORS[belt];
    $('ag-name').textContent = state.name;
    $('pill-name').textContent = state.name;
    $('ag-lvl').textContent = state.level;
    $('ag-elo').textContent = state.elo;
    var bEl = $('ag-belt'); bEl.textContent = belt + ' BELT'; bEl.style.background = bc;
    $('pill-belt').textContent = belt;
    $('avatar').style.background = bc;
    var ew = $('ag-elow');
    ew.textContent = (state.eloW >= 0 ? '▲ ' : '▼ ') + Math.abs(state.eloW) + ' / 7d';
    ew.className = state.eloW >= 0 ? 'up' : 'dn';
    var pct = Math.round(state.xp / state.xpMax * 100);
    $('ag-xp').style.width = pct + '%';
    $('ag-xptext').textContent = state.xp + ' / ' + state.xpMax + ' XP';
    ['reasoning','tools','memory','research'].forEach(function (k) {
      $('s-' + k).style.width = state.stats[k] + '%';
      $('s-' + k + '-v').textContent = state.stats[k] + '%';
    });
    renderBelts(); renderBoard();
  }
  function renderBelts() {
    var html = '';
    MODULES.forEach(function (m) {
      var v = state.belts[m];
      html += '<div class="belt-item"><div class="bt"><span style="color:#fff">' + m + '</span><span>' + v + '%</span></div>'
        + '<div class="belt-bar"><i style="width:' + v + '%;background:' + MOD_COLOR[m] + '"></i></div></div>';
    });
    $('belt-list').innerHTML = html;
  }
  function renderBoard() {
    var rows = BOARD.concat([{ name: state.name, belt: beltFor(), elo: state.elo, color: BELT_COLORS[beltFor()], you: true }]);
    rows.sort(function (a, b) { return b.elo - a.elo; });
    var html = '';
    rows.forEach(function (r, i) {
      html += '<div class="mrow' + (r.you ? ' you' : '') + '"><span class="r">' + (i + 1) + '</span>'
        + '<span class="nm"><i class="dot" style="background:' + r.color + '"></i>' + r.name + (r.you ? ' <span class="t" style="color:var(--purple2)">· you</span>' : '') + '</span>'
        + '<span class="t">' + r.belt + '</span><span class="e">' + r.elo + '</span></div>';
    });
    $('mini-board').innerHTML = html;
  }

  /* ---------- console ---------- */
  function logLine(html) {
    var c = $('console');
    var d = document.createElement('div');
    d.innerHTML = html;
    c.appendChild(d);
    c.scrollTop = c.scrollHeight;
  }
  function stamp() { var t = new Date(); return '<span class="d">[' + String(t.getHours()).padStart(2,'0') + ':' + String(t.getMinutes()).padStart(2,'0') + ':' + String(t.getSeconds()).padStart(2,'0') + ']</span> '; }
  function setStep(i, cls) {
    var el = $('ls-' + i); el.classList.remove('active', 'done'); if (cls) el.classList.add(cls);
  }
  function resetSteps() { for (var i = 0; i < 4; i++) setStep(i, ''); }

  /* ---------- run a round ---------- */
  var running = false;
  function runRound() {
    if (running) return;
    running = true;
    var btn = $('run-round'); btn.disabled = true;
    resetSteps();
    var mod = $('module-sel').value;
    var stat = MOD_STAT[mod];
    var task = pick(CHALLENGES[mod]);

    // 1 PROPOSE
    setStep(0, 'active');
    logLine(stamp() + '<span class="p">PROPOSE</span> › <b>' + mod + '</b> — ' + task);

    setTimeout(function () {
      setStep(0, 'done'); setStep(1, 'active');
      logLine(stamp() + '<span class="p">ATTEMPT</span> › <span class="d">agent working…</span>');
    }, 800);

    setTimeout(function () {
      setStep(1, 'done'); setStep(2, 'active');
      var score = rnd(55, 98);
      var good = score >= 75;
      logLine(stamp() + '<span class="k">CRITIQUE</span> › score <b>' + score + '/100</b> — ' + (good ? pick(CRITIQUES_GOOD) : pick(CRITIQUES_BAD)));
      window._lastScore = score;
    }, 1700);

    setTimeout(function () {
      setStep(2, 'done'); setStep(3, 'active');
      apply(mod, stat, window._lastScore);
    }, 2500);

    setTimeout(function () {
      resetSteps();
      btn.disabled = false; running = false;
      save();
    }, 3400);
  }

  function apply(mod, stat, score) {
    var xpGain = Math.round(score / 3) + 4;            // ~22-37
    var eloGain = Math.round((score - 72) / 2.2);       // ~ -8 .. +12
    var statGain = score >= 75 ? rnd(2, 4) : rnd(0, 2);
    var beltGain = score >= 75 ? rnd(2, 5) : rnd(1, 3);

    state.stats[stat] = clamp(state.stats[stat] + statGain);
    state.belts[mod] = clamp(state.belts[mod] + beltGain);
    state.elo += eloGain;
    state.eloW += eloGain;
    state.xp += xpGain;

    var msg = '<span class="g">LEVEL UP</span> › +' + xpGain + ' XP, ' + (eloGain >= 0 ? '+' : '') + eloGain + ' ELO, ' + cap(stat) + ' +' + statGain + '%';

    if (state.xp >= state.xpMax) {
      state.xp -= state.xpMax;
      state.level += 1;
      state.xpMax += 120;
      var nb = beltFor();
      msg += ' <span class="g">★ LEVEL ' + state.level + '!</span>';
      logLine(stamp() + msg);
      logLine(stamp() + '<span class="g">▲ promoted — now LVL ' + state.level + ' (' + nb + ' belt)</span>');
    } else {
      logLine(stamp() + msg);
    }
    render();
  }
  function cap(s) { return ({ reasoning:'Reasoning', tools:'Tool Use', memory:'Memory', research:'Research' })[s]; }

  /* ---------- coach chat ---------- */
  function addMsg(text, who) {
    var log = $('bot-log');
    var d = document.createElement('div');
    d.className = 'bot-msg ' + who; d.textContent = text;
    log.appendChild(d); log.scrollTop = log.scrollHeight;
    return d;
  }
  var FALLBACK = [
    "🥋 Sounds like a memory drill. Run the Memory module a few rounds — make the coach bury a fact and grade recall.",
    "🥋 Classic tool-use wobble. Drill Tool Use: force a wrong-tool trap and reward clean recovery.",
    "🥋 That's a planning gap. Reasoning & Planning module, plan-backwards challenges — watch the score climb.",
    "🥋 Try Web Research drills — the coach punishes confident-but-unsourced answers hardest."
  ];
  function coachReply(q) {
    var thinking = addMsg('…', 'ai');
    fetch('api.php', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'chat', message: q })
    }).then(function (r) { return r.json(); }).then(function (d) {
      thinking.textContent = d && d.ok ? (d.reply || pick(FALLBACK)) : pick(FALLBACK);
    }).catch(function () { thinking.textContent = pick(FALLBACK); });
  }

  /* ---------- wire up ---------- */
  $('run-round').addEventListener('click', runRound);
  $('bot-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var q = $('bot-input').value.trim(); if (!q) return;
    addMsg(q, 'me'); $('bot-input').value = '';
    coachReply(q);
  });
  // sidebar nav (visual only for v0.1)
  document.querySelectorAll('.side-nav a').forEach(function (a) {
    a.addEventListener('click', function () {
      document.querySelectorAll('.side-nav a').forEach(function (x) { x.classList.remove('active'); });
      a.classList.add('active');
    });
  });

  render();
})();
