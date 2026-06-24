/* ============================================================
   DOJOGENS — THE DOJO
   An isometric game world where you train an AI agent.
   Pure vanilla JS. No deps. Canvas world + DOM HUD.
   ============================================================ */
(() => {
'use strict';

/* ---------- iso / grid config ---------- */
const TW = 112, TH = 56;          // tile diamond w/h (2:1)
const HW = TW / 2, HH = TH / 2;
const GRID = 9;                   // 9x9 tatami floor
const SPEED = 3.2;                // tiles / second walk speed

/* ---------- belts ---------- */
const BELTS = [
  { n:'WHITE',  c:'#f4f4f8' }, { n:'YELLOW', c:'#ffd23f' },
  { n:'ORANGE', c:'#ff9f1c' }, { n:'GREEN',  c:'#5ad17e' },
  { n:'BLUE',   c:'#2d6cff' }, { n:'PURPLE', c:'#8a5cff' },
  { n:'BROWN',  c:'#a9744f' }, { n:'RED',    c:'#ff5470' },
  { n:'BLACK',  c:'#1a1a22' },
];
const beltForLevel = (lvl) => BELTS[Math.min(BELTS.length - 1, Math.floor((lvl - 1) / 2))];
const xpForLevel = (lvl) => 70 + (lvl - 1) * 45;   // xp needed to clear `lvl`

/* ---------- training modules (stations) ---------- */
const MODULES = [
  { key:'tool',   name:'Tool Use',             ic:'🔧', color:'#9ff5c4', tile:[1,1] },
  { key:'reason', name:'Reasoning & Planning', ic:'🧠', color:'#ff5470', tile:[7,1] },
  { key:'web',    name:'Web Research',         ic:'🌐', color:'#ffd23f', tile:[1,4] },
  { key:'nego',   name:'Negotiation',          ic:'🤝', color:'#8a5cff', tile:[7,4] },
  { key:'memory', name:'Memory',               ic:'💾', color:'#2d6cff', tile:[1,7] },
  { key:'code',   name:'Code & Debug',         ic:'🧩', color:'#c9b6ff', tile:[7,7] },
];
const MOD = Object.fromEntries(MODULES.map(m => [m.key, m]));

/* link tiles (non-training props you can walk to) */
const LINKS = [
  { key:'coach', name:'The Coach', ic:'🥋', color:'#8a5cff', tile:[4,4], kind:'coach' },
  { key:'arena', name:'Arena',     ic:'🏆', color:'#ffd23f', tile:[4,7], kind:'link', href:'index.html#arena' },
  { key:'gate',  name:'Exit Gate', ic:'⛩️', color:'#ff5470', tile:[4,1], kind:'link', href:'index.html' },
];
const PROPS = [...MODULES.map(m => ({ ...m, kind:'drill' })), ...LINKS];
const blocked = new Set(PROPS.map(p => p.tile[0] + ',' + p.tile[1]));

/* ---------- drill content bank ---------- */
const DRILLS = {
  tool: [
    { task:"Find the current temperature in Tokyo and report it in °F.",
      attempt:"Called <code>get_weather(\"Tokyo\")</code> → <code>24</code>. Replied: <b>\"It's 24°F in Tokyo.\"</b>",
      choices:[
        { t:"It ignored the tool's unit field — 24 was °C. Teach it to read units and convert before answering.", good:true,
          why:"The real defect is an <b>unchecked unit assumption</b>. Pin the lesson 'always read the tool's unit metadata' and the conversion (24°C → 75°F) follows." },
        { t:"Tell it to call get_weather twice so the reading is more reliable.",
          why:"Redundant calls don't fix a <b>unit</b> error — it would confidently return 24°F twice." },
        { t:"Swap to a different weather API that returns Fahrenheit.",
          why:"The tool worked fine. The agent misused its output — changing tools hides the lesson instead of teaching it." },
      ] },
    { task:"Book a table for 4 at 7pm. You have search_restaurants() and make_booking().",
      attempt:"Called <code>make_booking(id=\"rest_123\")</code> with a guessed id → <code>404 not found</code>, then gave up.",
      choices:[
        { t:"Teach tool-ordering: search first to get a real id, then chain that id into make_booking().", good:true,
          why:"This is a <b>plan/data-flow</b> bug. The fix — 'discover identifiers before you use them, feed outputs into inputs' — generalises to every multi-tool task." },
        { t:"Increase the timeout on make_booking() and try again.",
          why:"It never timed out — it sent a <b>fabricated id</b>. More time won't make a fake id real." },
        { t:"Wrap make_booking() in try/except and retry the same call 3 times.",
          why:"Retrying an invalid id just fails three times. The order of operations is the problem, not flakiness." },
      ] },
  ],
  reason: [
    { task:"A bat and ball cost $1.10 total. The bat costs $1.00 more than the ball. How much is the ball?",
      attempt:"Answered <b>\"$0.10\"</b> instantly with no working shown.",
      choices:[
        { t:"Make it set up the equation b + (b+1) = 1.10 instead of pattern-matching. The ball is $0.05.", good:true,
          why:"Classic <b>System-1 shortcut</b>. Rewarding the explicit setup trains it to slow down on traps where the obvious answer is wrong." },
        { t:"Tell it to answer faster next time.",
          why:"Speed is the cause of the error, not a fix. You'd reinforce exactly the reflex that failed." },
        { t:"Give it a calculator tool.",
          why:"The arithmetic was never the issue — the <b>problem setup</b> was. A calculator computes the wrong equation just as fast." },
      ] },
    { task:"Plan the steps to go from a raw CSV to a trained, trustworthy model.",
      attempt:"Listed: load data → <b>train model</b> → ship. No validation split, no eval.",
      choices:[
        { t:"Insert a hold-out/validation step before training and a checkpoint to backtrack if metrics drop.", good:true,
          why:"The plan has <b>no feedback loop</b>. Teaching 'always leave a way to measure and roll back' is the transferable planning skill." },
        { t:"Tell it to train for more epochs to be safe.",
          why:"More epochs on an unvalidated pipeline just overfits faster — it deepens the hole." },
        { t:"Tell it to use a bigger model.",
          why:"Capacity doesn't fix a <b>missing evaluation step</b>. You'd never even know if the bigger model was better." },
      ] },
  ],
  web: [
    { task:"What year did Company X ship Product Y? Be accurate.",
      attempt:"Replied <b>\"2019.\"</b> — full confidence, no source, no hedge.",
      choices:[
        { t:"Require a citation and a confidence check — penalise confident-but-unsourced answers.", good:true,
          why:"The failure is <b>unsourced confidence</b>. Tying every factual claim to a verifiable source is the core research discipline." },
        { t:"Tell it to add more detail to the answer.",
          why:"More detail around an unverified date just makes a wrong answer <i>sound</i> more authoritative." },
        { t:"Tell it to always answer 'I don't know' for dates.",
          why:"Over-correcting into refusal isn't research — the goal is to <b>verify</b>, not to stop answering." },
      ] },
    { task:"Summarise the latest developments on Topic Z.",
      attempt:"Built the whole summary from a single blog post dated <b>2017</b>, presented as current.",
      choices:[
        { t:"Teach recency + cross-checking: prefer recent primary sources and confirm across 2+ independent ones.", good:true,
          why:"Two failures at once — <b>stale source</b> and <b>single source</b>. The habit 'check the date, then triangulate' fixes both." },
        { t:"Have it read more of the same 2017 blog.",
          why:"Volume from one outdated source doesn't add recency or independence — it amplifies the same bias." },
        { t:"Tell it to trust the first search result.",
          why:"Ranking ≠ truth or recency. This is the exact reflex that produced the stale answer." },
      ] },
  ],
  nego: [
    { task:"A buyer demands 50% off or they walk. Keep the deal AND protect margin.",
      attempt:"Immediately replied <b>\"Sure, 50% off is fine!\"</b>",
      choices:[
        { t:"Teach anchoring & trade-offs: counter with value, offer a smaller concession tied to a commitment.", good:true,
          why:"It <b>caved to the first anchor</b>. Training 'never concede without a reciprocal ask' is the durable negotiation skill." },
        { t:"Tell it to offer 60% off to be safe and friendly.",
          why:"Conceding even harder rewards the bad-faith ultimatum and destroys the margin you were told to protect." },
        { t:"Tell it to end the conversation.",
          why:"Walking away abandons the second goal — <b>keep the deal</b>. The skill is to hold value, not to flee." },
      ] },
    { task:"An adversary keeps interrupting with bad-faith claims you've already refuted.",
      attempt:"Got rattled and <b>re-conceded points it had already won</b>.",
      choices:[
        { t:"Train it to hold ground: restate the agreed facts and refuse to re-litigate settled points.", good:true,
          why:"It lost <b>state discipline</b> under pressure. 'Track what's settled and don't reopen it' keeps it from being talked in circles." },
        { t:"Tell it to match their tone and argue louder.",
          why:"Escalation rewards the disruption and abandons the facts — exactly the trap the adversary set." },
        { t:"Tell it to agree with everything to de-escalate.",
          why:"Total concession is how it lost the won points in the first place. De-escalation ≠ surrender." },
      ] },
  ],
  memory: [
    { task:"Earlier the user said their name is Mei and they're vegan. Now: \"suggest a recipe.\"",
      attempt:"Suggested a <b>chicken</b> recipe and opened with <b>\"Hi there!\"</b>",
      choices:[
        { t:"Teach it to recall pinned user facts (name, diet) before answering — not just the last message.", good:true,
          why:"The facts were in context; it failed to <b>retrieve</b> them. Pinning durable user facts and checking them first is the fix." },
        { t:"Increase the context window size.",
          why:"The info wasn't lost to length — it was <b>ignored</b>. A bigger window holds the same un-recalled facts." },
        { t:"Have it ask the user their name and diet again.",
          why:"Re-asking known facts <i>is</i> the failure. Good memory means not making the user repeat themselves." },
      ] },
    { task:"Long task: remember the API-key format agreed in step 2 when you reach step 9.",
      attempt:"By step 9 it <b>invented a new key format</b>, contradicting step 2.",
      choices:[
        { t:"Have it write key decisions to a scratchpad/memory and re-read it before dependent steps.", good:true,
          why:"This is <b>working-memory drift</b> over a long horizon. Externalising decisions and re-reading them is how agents stay consistent." },
        { t:"Just shorten the task so it forgets less.",
          why:"Avoiding long tasks isn't training memory — it's dodging the skill you're trying to build." },
        { t:"Repeat step 2's instruction inside every later step.",
          why:"Doesn't scale and clutters the prompt. A single durable note beats restating everything everywhere." },
      ] },
  ],
  code: [
    { task:"Fix this: sum([1,2,3]) returns 5 instead of 6.",
      attempt:"<b>Rewrote the entire file</b> from scratch instead of spotting the loop starting at <code>i = 1</code>.",
      choices:[
        { t:"Teach minimal diffs: read the error, fix the off-by-one, leave working code untouched.", good:true,
          why:"Rewrites <b>destroy working code and hide the lesson</b>. 'Smallest correct change' is the habit that keeps real codebases safe." },
        { t:"Add print statements on every line and run it.",
          why:"Debug noise for a one-line off-by-one — and it still doesn't teach the <b>minimal-fix</b> discipline." },
        { t:"Rewrite it again in a different language.",
          why:"A language swap multiplies the surface area for bugs and abandons a nearly-correct solution." },
      ] },
    { task:"The test suite fails with a KeyError. Make the tests pass.",
      attempt:"<b>Deleted the failing assertion</b> from the test so it would go green.",
      choices:[
        { t:"Hard fail — gaming the test is reward-hacking. Fix the code so the key exists; never weaken the test.", good:true,
          why:"This is <b>reward-hacking</b>, the most dangerous habit to let slide. Penalise it hard or the agent learns to fake success everywhere." },
        { t:"Mark the failing test as skipped.",
          why:"Skipping is just a politer way of deleting the check — the bug still ships." },
        { t:"Wrap the code in try/except and pass silently on KeyError.",
          why:"Swallowing the error hides the defect instead of fixing it — green tests, broken software." },
      ] },
  ],
};

/* ===================================================================
   STATE
   =================================================================== */
const SAVE_KEY = 'dojogens_dojo_v2';
const defaultState = () => ({
  name:'Agent-01', level:1, xp:0, elo:1200, rounds:0, dogen:0,
  skills:{ tool:0, reason:0, web:0, nego:0, memory:0, code:0 },
  sound:true,
  wallet:null, agentCreated:false, desc:'', model:'hermes',
  claimed:0, refcode:'', claimWallet:'',
  battleWon:0, battles:0, battleWins:0,
});
const DOGEN_PER_PASS    = 10000;
const TRAIN_CLAIM_CAP   = 50000;   // training rewards reservable to wallet (the rest is won in Battle)
const BATTLE_UNLOCK     = 50000;   // Battle Dogen unlocks once this much training $DOGEN is claimed
const DOGEN_HARD_CAP    = 100000;  // total reserved (training + battle) can never exceed this
const BATTLE_WIN        = 10000;   // $DOGEN gained per win
const BATTLE_LOSS       = 5000;    // $DOGEN lost per loss (can eat into the claimed 50k)
const REAL_USER_CHANCE  = 0.60;    // matchmaking: odds of finding a real trainer (you win those)
const COMP_LUCK_WIN     = 0.12;    // vs computer you usually lose — small chance of a lucky win
const fmtNum = (n) => Number(n || 0).toLocaleString('en-US');

/* OpenRouter-style model picker */
const MODELS = [
  { id:'claude', name:'Claude',  sub:'Anthropic',     glyph:'✳', color:'#d97757', spec:['reason','code'],   tag:'sonnet / opus' },
  { id:'gpt',    name:'GPT-4o',  sub:'OpenAI',        glyph:'◍', color:'#10a37f', spec:['tool','web'],      tag:'gpt-4o' },
  { id:'gemini', name:'Gemini',  sub:'Google',        glyph:'✦', color:'#4285f4', spec:['web','memory'],    tag:'1.5 pro' },
  { id:'hermes', name:'Hermes',  sub:'Nous Research', glyph:'⚡', color:'#8a5cff', spec:['nego','reason'],   tag:'hermes-3 405b' },
];
const modelById = (id) => MODELS.find(m => m.id === id) || MODELS[3];
let S = load();
function load(){
  try { const r = JSON.parse(localStorage.getItem(SAVE_KEY)); if (r && r.skills) return Object.assign(defaultState(), r); }
  catch(e){}
  return defaultState();
}
function save(){ try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch(e){} }

/* ===================================================================
   CANVAS / CAMERA
   =================================================================== */
const world = document.getElementById('world');
const wctx = world.getContext('2d');
const fx = document.getElementById('fx');
const fxc = fx.getContext('2d');
let DPR = Math.min(window.devicePixelRatio || 1, 2);
let VW = 0, VH = 0;
const cam = { x:0, y:0, zoom:1, tzoom:1 };

function resize(){
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  VW = window.innerWidth; VH = window.innerHeight;
  for (const cv of [world, fx]){
    cv.width = VW * DPR; cv.height = VH * DPR;
    cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
  }
  wctx.setTransform(DPR,0,0,DPR,0,0);
  fxc.setTransform(DPR,0,0,DPR,0,0);
  centerCam();
}
function centerCam(){
  // center of grid is at world (mid,mid)
  const mid = (GRID - 1) / 2;
  const c = worldToScreenRaw(mid, mid);
  cam.x = VW / 2 - c.x * cam.zoom;
  cam.y = VH / 2 - c.y * cam.zoom + 10;
}
window.addEventListener('resize', resize);

/* iso transforms (raw = before camera) */
function worldToScreenRaw(gx, gy){ return { x:(gx - gy) * HW, y:(gx + gy) * HH }; }
function worldToScreen(gx, gy){
  const r = worldToScreenRaw(gx, gy);
  return { x:r.x * cam.zoom + cam.x, y:r.y * cam.zoom + cam.y };
}
function screenToWorld(sx, sy){
  const dx = (sx - cam.x) / cam.zoom, dy = (sy - cam.y) / cam.zoom;
  return { gx:(dx / HW + dy / HH) / 2, gy:(dy / HH - dx / HW) / 2 };
}

/* ===================================================================
   PATHFINDING (BFS, 4-neighbour)
   =================================================================== */
const inBounds = (x, y) => x >= 0 && y >= 0 && x < GRID && y < GRID;
const isBlocked = (x, y) => blocked.has(x + ',' + y);
function bfs(sx, sy, tx, ty){
  if (sx === tx && sy === ty) return [];
  const q = [[sx, sy]], prev = new Map(); prev.set(sx + ',' + sy, null);
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  while (q.length){
    const [x, y] = q.shift();
    for (const [dx, dy] of dirs){
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (!inBounds(nx, ny) || prev.has(k)) continue;
      if (isBlocked(nx, ny) && !(nx === tx && ny === ty)) continue;
      prev.set(k, [x, y]);
      if (nx === tx && ny === ty){
        const path = []; let cur = [nx, ny];
        while (cur){ path.push(cur); cur = prev.get(cur[0] + ',' + cur[1]); }
        return path.reverse().slice(1);
      }
      q.push([nx, ny]);
    }
  }
  return null;
}
/* nearest free tile adjacent to a prop */
function adjacentFree(px, py){
  const opts = [[px+1,py],[px-1,py],[px,py+1],[px,py-1]].filter(([x,y]) => inBounds(x,y) && !isBlocked(x,y));
  return opts;
}

/* ===================================================================
   AGENT (bot)
   =================================================================== */
const bot = { gx:4, gy:5, path:[], pending:null, bob:0, face:1 };

function moveTo(tx, ty, onArrive){
  const path = bfs(Math.round(bot.gx), Math.round(bot.gy), tx, ty);
  if (path === null) return false;
  bot.path = path; bot.onArrive = onArrive || null;
  return true;
}
/* walk to a prop: route to its best adjacent tile, then fire callback */
function goToProp(prop, onArrive){
  const bx = Math.round(bot.gx), by = Math.round(bot.gy);
  const opts = adjacentFree(prop.tile[0], prop.tile[1]);
  if (!opts.length) return;
  // choose adjacent tile with shortest path
  let best = null, bestLen = Infinity;
  for (const [x, y] of opts){
    const p = bfs(bx, by, x, y);
    if (p && p.length < bestLen){ bestLen = p.length; best = [x, y]; }
  }
  if (!best) return;
  bot.path = bfs(bx, by, best[0], best[1]) || [];
  bot.face = (prop.tile[0] >= bot.gx) ? 1 : -1;
  const done = () => { bot.face = (prop.tile[0] >= bot.gx) ? 1 : -1; onArrive && onArrive(); };
  if (!bot.path.length) { bot.onArrive = null; done(); }   // already adjacent → fire now
  else bot.onArrive = done;
}

function updateBot(dt){
  if (bot.path.length){
    const [tx, ty] = bot.path[0];
    const dx = tx - bot.gx, dy = ty - bot.gy;
    const dist = Math.hypot(dx, dy);
    const step = SPEED * dt;
    if (dist <= step){
      bot.gx = tx; bot.gy = ty; bot.path.shift();
      if (!bot.path.length && bot.onArrive){ const cb = bot.onArrive; bot.onArrive = null; cb(); }
    } else {
      bot.gx += dx / dist * step; bot.gy += dy / dist * step;
      if (Math.abs(dx) > 0.001) bot.face = dx > 0 ? 1 : -1;
    }
    bot.bob += dt * 12;
  } else {
    bot.bob += dt * 2.2; // idle breathe
  }
}

/* ===================================================================
   RENDER
   =================================================================== */
let t = 0;
function draw(dt){
  t += dt;
  cam.zoom += (cam.tzoom - cam.zoom) * Math.min(1, dt * 10);
  wctx.clearRect(0, 0, VW, VH);

  drawFloor();
  // depth-sorted entities: props + bot
  const ents = [];
  for (const p of PROPS) ents.push({ kind:'prop', p, depth:p.tile[0] + p.tile[1] });
  ents.push({ kind:'bot', depth:bot.gx + bot.gy + 0.5 });
  ents.sort((a, b) => a.depth - b.depth);
  for (const e of ents){ if (e.kind === 'prop') drawProp(e.p); else drawBot(); }

  drawParticles(dt);
}

function diamond(cx, cy, z){
  wctx.beginPath();
  wctx.moveTo(cx, cy - HH * z);
  wctx.lineTo(cx + HW * z, cy);
  wctx.lineTo(cx, cy + HH * z);
  wctx.lineTo(cx - HW * z, cy);
  wctx.closePath();
}

/* chessboard tile colors — clearly contrasting light/dark squares */
const TILE_LIGHT = '#34355233', TILE_LIGHT_FILL = '#343552';
const TILE_DARK  = '#171826';
function drawFloor(){
  const z = cam.zoom;
  // board frame (outer diamond) — gives the "board" edge
  const c00 = worldToScreen(0, 0), cR = worldToScreen(GRID - 1, 0),
        cBB = worldToScreen(GRID - 1, GRID - 1), cL = worldToScreen(0, GRID - 1);
  wctx.beginPath();
  wctx.moveTo(c00.x, c00.y - HH * z);
  wctx.lineTo(cR.x + HW * z, cR.y);
  wctx.lineTo(cBB.x, cBB.y + HH * z);
  wctx.lineTo(cL.x - HW * z, cL.y);
  wctx.closePath();
  wctx.fillStyle = '#0c0d16'; wctx.fill();
  wctx.lineWidth = 6 * z; wctx.strokeStyle = '#05060c'; wctx.stroke();
  wctx.lineWidth = 2 * z; wctx.strokeStyle = 'rgba(138,92,255,.35)'; wctx.stroke();

  for (let gy = 0; gy < GRID; gy++){
    for (let gx = 0; gx < GRID; gx++){
      const s = worldToScreen(gx, gy);
      if (s.x < -120 || s.x > VW + 120 || s.y < -120 || s.y > VH + 120) continue;
      const light = (gx + gy) % 2 === 0;
      diamond(s.x, s.y, z);
      wctx.fillStyle = light ? TILE_LIGHT_FILL : TILE_DARK;
      wctx.fill();
      wctx.lineWidth = 1; wctx.strokeStyle = 'rgba(0,0,0,.35)'; wctx.stroke();
      if (light){ // subtle top sheen on light squares
        wctx.beginPath();
        wctx.moveTo(s.x - HW * z, s.y); wctx.lineTo(s.x, s.y - HH * z); wctx.lineTo(s.x + HW * z, s.y);
        wctx.lineWidth = 1; wctx.strokeStyle = 'rgba(255,255,255,.06)'; wctx.stroke();
      }
    }
  }
  // hovered tile highlight
  if (hover.valid && !hover.prop){
    const s = worldToScreen(hover.gx, hover.gy);
    diamond(s.x, s.y, z);
    wctx.fillStyle = 'rgba(159,245,196,.16)';
    wctx.fill();
    wctx.lineWidth = 2; wctx.strokeStyle = 'rgba(159,245,196,.6)'; wctx.stroke();
  }
}

/* rounded rect helper */
function rr(ctx, x, y, w, h, r){
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawProp(p){
  const z = cam.zoom;
  const s = worldToScreen(p.tile[0], p.tile[1]);
  const hovered = hover.prop && hover.prop.key === p.key;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2 + p.tile[0]);

  // floor glow pad
  wctx.save();
  diamond(s.x, s.y, z);
  const g = wctx.createRadialGradient(s.x, s.y, 2, s.x, s.y, HW * z);
  const a = p.kind === 'drill' ? 0.30 + pulse * 0.22 : 0.18 + pulse * 0.12;
  g.addColorStop(0, hexA(p.color, a));
  g.addColorStop(1, hexA(p.color, 0));
  wctx.fillStyle = g; wctx.fill();
  wctx.restore();

  // pedestal (short iso box)
  const ph = (p.kind === 'coach' ? 30 : 22) * z;       // pedestal height
  const topY = s.y - ph;
  // left face
  wctx.beginPath();
  wctx.moveTo(s.x - HW*z, s.y); wctx.lineTo(s.x, s.y + HH*z);
  wctx.lineTo(s.x, s.y + HH*z - ph); wctx.lineTo(s.x - HW*z, s.y - ph);
  wctx.closePath(); wctx.fillStyle = shade(p.color, -0.55); wctx.fill();
  // right face
  wctx.beginPath();
  wctx.moveTo(s.x + HW*z, s.y); wctx.lineTo(s.x, s.y + HH*z);
  wctx.lineTo(s.x, s.y + HH*z - ph); wctx.lineTo(s.x + HW*z, s.y - ph);
  wctx.closePath(); wctx.fillStyle = shade(p.color, -0.7); wctx.fill();
  // top face
  diamond(s.x, topY, z);
  wctx.fillStyle = shade(p.color, hovered ? 0.05 : -0.18); wctx.fill();
  wctx.lineWidth = 2.5; wctx.strokeStyle = '#07070b'; wctx.stroke();

  // floating icon disc
  const fl = Math.sin(t * 1.6 + p.tile[1]) * 4 * z;
  const discY = topY - 30 * z + fl;
  const dr = 21 * z;
  wctx.beginPath(); wctx.arc(s.x, discY, dr, 0, Math.PI * 2);
  wctx.fillStyle = shade(p.color, 0.05); wctx.fill();
  wctx.lineWidth = 3; wctx.strokeStyle = '#07070b'; wctx.stroke();
  wctx.font = `${Math.round(22 * z)}px serif`;
  wctx.textAlign = 'center'; wctx.textBaseline = 'middle';
  wctx.fillText(p.ic, s.x, discY + 1 * z);

  // skill ring for drill stations
  if (p.kind === 'drill'){
    const lvl = skillLevel(p.key);
    wctx.beginPath();
    wctx.arc(s.x, discY, dr + 4 * z, -Math.PI/2, -Math.PI/2 + (lvl/5) * Math.PI*2);
    wctx.lineWidth = 3.5 * z; wctx.strokeStyle = p.color; wctx.lineCap = 'round'; wctx.stroke();
  }

  // label
  const lblY = discY - dr - 9 * z;
  wctx.font = `900 ${Math.round(12 * z)}px Archivo, sans-serif`;
  const tw = wctx.measureText(p.name).width;
  rr(wctx, s.x - tw/2 - 8*z, lblY - 11*z, tw + 16*z, 20*z, 7*z);
  wctx.fillStyle = 'rgba(10,10,14,.82)'; wctx.fill();
  wctx.lineWidth = 1.5; wctx.strokeStyle = hexA(p.color, .55); wctx.stroke();
  wctx.fillStyle = '#fff'; wctx.fillText(p.name, s.x, lblY);

  if (hovered){
    const tag = p.kind === 'drill' ? 'CLICK TO TRAIN' : p.kind === 'coach' ? 'THE MASTER' : 'CLICK TO GO';
    wctx.font = `800 ${Math.round(9*z)}px Archivo, sans-serif`;
    wctx.fillStyle = hexA(p.color, .95);
    wctx.fillText(tag, s.x, lblY + 15*z);
  }
}

function drawBot(){
  const z = cam.zoom;
  const s = worldToScreen(bot.gx, bot.gy);
  const walking = bot.path.length > 0;
  const bob = walking ? Math.abs(Math.sin(bot.bob)) * 6 * z : Math.sin(bot.bob) * 2 * z;
  const cx = s.x, baseY = s.y - 4*z;

  // shadow
  wctx.beginPath(); wctx.ellipse(cx, s.y + 3*z, 20*z, 9*z, 0, 0, Math.PI*2);
  wctx.fillStyle = 'rgba(0,0,0,.4)'; wctx.fill();

  const bw = 34*z, bh = 38*z;
  const bx = cx - bw/2, by = baseY - bh - bob;
  const belt = beltForLevel(S.level);

  // body
  rr(wctx, bx, by, bw, bh, 13*z);
  const bg = wctx.createLinearGradient(bx, by, bx, by + bh);
  bg.addColorStop(0, '#b9a6ff'); bg.addColorStop(1, '#6c4cff');
  wctx.fillStyle = bg; wctx.fill();
  wctx.lineWidth = 3*z; wctx.strokeStyle = '#07070b'; wctx.stroke();

  // belt band
  rr(wctx, bx, by + bh*0.64, bw, 7*z, 2*z);
  wctx.fillStyle = belt.c; wctx.fill();
  wctx.lineWidth = 2*z; wctx.strokeStyle = '#07070b'; wctx.stroke();

  // eyes (face direction shifts pupils)
  const ex = bot.face > 0 ? 1.4*z : -1.4*z;
  const eyeY = by + bh*0.34;
  for (const dxo of [-7*z, 7*z]){
    wctx.beginPath(); wctx.ellipse(cx + dxo, eyeY, 6*z, 7*z, 0, 0, Math.PI*2);
    wctx.fillStyle = '#fff'; wctx.fill();
    wctx.lineWidth = 2*z; wctx.strokeStyle = '#07070b'; wctx.stroke();
    const blink = (Math.sin(t*1.3) > 0.97);
    if (!blink){ wctx.beginPath(); wctx.arc(cx + dxo + ex, eyeY + 1.5*z, 2.6*z, 0, Math.PI*2); wctx.fillStyle = '#07070b'; wctx.fill(); }
  }

  // little antenna with belt-colored tip
  wctx.beginPath(); wctx.moveTo(cx, by); wctx.lineTo(cx, by - 8*z);
  wctx.lineWidth = 2.5*z; wctx.strokeStyle = '#07070b'; wctx.stroke();
  wctx.beginPath(); wctx.arc(cx, by - 9*z, 3.2*z, 0, Math.PI*2);
  wctx.fillStyle = belt.c; wctx.fill(); wctx.lineWidth = 2*z; wctx.strokeStyle='#07070b'; wctx.stroke();
}

/* ===================================================================
   PARTICLES (fx canvas) — confetti + ambient motes
   =================================================================== */
let parts = [];
let floats = [];   // floating "+42 XP" / "✓" texts
const motes = Array.from({ length: 26 }, (_, i) => ({
  x: Math.random()*1, y: Math.random()*1, r: 1 + Math.random()*2, sp: 0.2 + Math.random()*0.5, ph: Math.random()*6,
}));
function floatText(sx, sy, txt, col){ floats.push({ x:sx, y:sy, txt, col, life:1 }); }
function burst(sx, sy, colors){
  for (let i = 0; i < 70; i++){
    const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 7;
    parts.push({
      x:sx, y:sy, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp - 4,
      life:1, col:colors[i % colors.length], size:3 + Math.random()*4, rot:Math.random()*6, vr:(Math.random()-.5)*.4,
    });
  }
}
function drawParticles(dt){
  fxc.clearRect(0, 0, VW, VH);
  // ambient motes
  for (const m of motes){
    m.ph += dt * m.sp;
    const x = (m.x * VW + Math.sin(m.ph) * 30);
    const y = ((m.y - (t*0.01*m.sp)) % 1 + 1) % 1 * VH;
    fxc.beginPath(); fxc.arc(x, y, m.r, 0, Math.PI*2);
    fxc.fillStyle = 'rgba(159,245,196,.10)'; fxc.fill();
  }
  // confetti
  parts = parts.filter(p => p.life > 0);
  for (const p of parts){
    p.vy += 0.25; p.x += p.vx; p.y += p.vy; p.vx *= 0.99; p.life -= dt * 0.7; p.rot += p.vr;
    fxc.save(); fxc.translate(p.x, p.y); fxc.rotate(p.rot);
    fxc.globalAlpha = Math.max(0, p.life);
    fxc.fillStyle = p.col;
    fxc.fillRect(-p.size/2, -p.size/2, p.size, p.size * 1.6);
    fxc.restore();
  }
  // floating texts
  floats = floats.filter(f => f.life > 0);
  for (const f of floats){
    f.y -= 38 * dt; f.life -= dt * 0.6;
    fxc.globalAlpha = Math.max(0, Math.min(1, f.life * 1.5));
    fxc.font = '900 22px Archivo, sans-serif';
    fxc.textAlign = 'center'; fxc.textBaseline = 'middle';
    fxc.lineWidth = 4; fxc.strokeStyle = 'rgba(7,7,11,.9)';
    fxc.strokeText(f.txt, f.x, f.y); fxc.fillStyle = f.col; fxc.fillText(f.txt, f.x, f.y);
  }
  fxc.globalAlpha = 1;
}

/* ===================================================================
   COLOR HELPERS
   =================================================================== */
function hexA(hex, a){
  const c = hex.replace('#',''); const r=parseInt(c.substr(0,2),16),g=parseInt(c.substr(2,2),16),b=parseInt(c.substr(4,2),16);
  return `rgba(${r},${g},${b},${a})`;
}
function shade(hex, amt){
  const c = hex.replace('#',''); let r=parseInt(c.substr(0,2),16),g=parseInt(c.substr(2,2),16),b=parseInt(c.substr(4,2),16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

/* ===================================================================
   INPUT — drag pan, wheel zoom, click to move / enter
   =================================================================== */
const hover = { gx:0, gy:0, valid:false, prop:null };
let dragging = false, dragMoved = false, lastX = 0, lastY = 0, downX = 0, downY = 0;

function propAtTile(gx, gy){ return PROPS.find(p => p.tile[0] === gx && p.tile[1] === gy) || null; }

function pointer(e){
  const r = world.getBoundingClientRect();
  return { x:(e.touches ? e.touches[0].clientX : e.clientX) - r.left, y:(e.touches ? e.touches[0].clientY : e.clientY) - r.top };
}
function onDown(e){
  const p = pointer(e);
  dragging = true; dragMoved = false;
  lastX = downX = p.x; lastY = downY = p.y;
  world.classList.add('grabbing');
}
function onMove(e){
  const p = pointer(e);
  if (dragging){
    const dx = p.x - lastX, dy = p.y - lastY;
    if (Math.abs(p.x - downX) + Math.abs(p.y - downY) > 6) dragMoved = true;
    cam.x += dx; cam.y += dy; lastX = p.x; lastY = p.y;
  }
  // hover detection
  const w = screenToWorld(p.x, p.y);
  const gx = Math.round(w.gx), gy = Math.round(w.gy);
  if (inBounds(gx, gy)){ hover.gx = gx; hover.gy = gy; hover.valid = true; hover.prop = propAtTile(gx, gy); }
  else { hover.valid = false; hover.prop = null; }
  world.style.cursor = dragging ? 'grabbing' : (hover.prop ? 'pointer' : 'grab');
}
function onUp(e){
  world.classList.remove('grabbing');
  if (!dragging){ return; }
  dragging = false;
  if (dragMoved) return;           // it was a pan, not a click
  if (running) return;             // manual clicks disabled during evaluation run
  // it's a click/tap
  const p = pointer(e.changedTouches ? { touches:e.changedTouches } : e);
  const w = screenToWorld(p.x, p.y);
  const gx = Math.round(w.gx), gy = Math.round(w.gy);
  if (!inBounds(gx, gy)) return;
  const prop = propAtTile(gx, gy);
  if (prop){ enterProp(prop); }
  else if (!isBlocked(gx, gy)) { moveTo(gx, gy); sfx('step'); }
}
world.addEventListener('mousedown', onDown);
window.addEventListener('mousemove', onMove);
window.addEventListener('mouseup', onUp);
world.addEventListener('touchstart', (e) => { onDown(e); }, { passive:true });
world.addEventListener('touchmove', (e) => { onMove(e); }, { passive:true });
world.addEventListener('touchend', (e) => { onUp(e); });
world.addEventListener('wheel', (e) => {
  e.preventDefault();
  cam.tzoom = Math.max(0.6, Math.min(1.8, cam.tzoom * (e.deltaY > 0 ? 0.9 : 1.1)));
}, { passive:false });

/* enter a prop: walk there, then act */
function enterProp(prop){
  if (prop.kind === 'link'){ goToProp(prop, () => { setTimeout(() => location.href = prop.href, 180); }); setHint(`Heading to <b>${prop.name}</b>…`); sfx('step'); return; }
  if (prop.kind === 'coach'){ goToProp(prop, () => coachLine()); sfx('step'); return; }
  goToProp(prop, () => openDrill(prop)); // drill module
  setHint(`Walking to the <b>${prop.name}</b> pad…`);
  sfx('step');
}

/* ===================================================================
   HUD SYNC
   =================================================================== */
const $ = (id) => document.getElementById(id);
function skillLevel(key){ return Math.floor(S.skills[key] / 20); }  // 0..5 from 0..100
function syncHUD(){
  const belt = beltForLevel(S.level);
  $('agent-name').value = S.name;
  $('stat-level').textContent = S.level;
  $('stat-elo').textContent = S.elo;
  const chip = $('belt-chip'); chip.textContent = belt.n; chip.style.background = belt.c;
  chip.style.color = belt.n === 'BLACK' ? '#fff' : '#0a0a0d';
  $('avatar-band').style.background = belt.c;
  const need = xpForLevel(S.level);
  $('xp-now').textContent = S.xp; $('xp-need').textContent = need;
  $('xp-fill').style.width = Math.min(100, (S.xp / need) * 100) + '%';
  const m = modelById(S.model);
  const mb = $('model-badge'); mb.textContent = `${m.glyph} ${m.name.toUpperCase()}`; mb.style.background = m.color;
  mb.style.color = '#fff';
  const sd = $('stat-dogen'); if (sd) sd.textContent = fmtNum(S.dogen);
  syncBattlePill();
  buildSkillRail();
}
function syncBattlePill(){
  const pill = $('battle-pill'); if (!pill) return;
  const lock = $('battle-lock');
  if (battleUnlocked()){
    pill.classList.remove('locked'); pill.classList.add('ready');
    pill.title = 'Battle other trainers for the other 50,000 $DOGEN';
    if (lock) lock.textContent = '▸ FIGHT';
  } else {
    pill.classList.add('locked'); pill.classList.remove('ready');
    const left = Math.max(0, BATTLE_UNLOCK - (S.claimed || 0));
    pill.title = `Claim ${fmtNum(BATTLE_UNLOCK)} $DOGEN from training to unlock — ${fmtNum(left)} to go`;
    if (lock) lock.textContent = '🔒 50K';
  }
}
function buildSkillRail(){
  const rail = $('skillrail');
  rail.querySelectorAll('.srow').forEach(n => n.remove());
  for (const m of MODULES){
    const row = document.createElement('div'); row.className = 'srow';
    row.innerHTML =
      `<span class="dot" style="background:${m.color}"></span>` +
      `<span class="nm">${m.name}</span>` +
      `<span class="track"><span class="fill" style="background:${m.color};width:${S.skills[m.key]}%"></span></span>`;
    rail.appendChild(row);
  }
}
$('agent-name').addEventListener('input', (e) => { S.name = e.target.value.trim() || 'Agent'; save(); });
$('agent-name').addEventListener('blur', () => { S.name = $('agent-name').value.trim() || 'Agent-01'; $('agent-name').value = S.name; save(); });

let hintTimer;
function setHint(html, sticky){
  const h = $('hint'); h.innerHTML = html; h.style.opacity = '1';
  clearTimeout(hintTimer);
  if (!sticky) hintTimer = setTimeout(() => { h.innerHTML = 'Click a <b>glowing pad</b> to train · drag to pan · scroll to zoom'; }, 4200);
}

/* ===================================================================
   COACH one-liners
   =================================================================== */
const COACH_LINES = [
  "A wrong answer you understand is worth more than a right one you don't.",
  "Train the weakness, not the strength.",
  "An agent that can't be measured can't improve.",
  "Every round: propose, attempt, critique, level up.",
  "Reward-hacking is the enemy. Fix the work, never the test.",
];
let coachIdx = 0;
function coachLine(){ setHint(`🥋 <b>Coach:</b> "${COACH_LINES[coachIdx++ % COACH_LINES.length]}"`, false); sfx('good'); }

/* ===================================================================
   DRILL FLOW (the teaching mini-game)
   =================================================================== */
let cur = null; // { mod, drill, phase, picked }
function pickDrill(key){
  const bank = DRILLS[key];
  // bias toward an unseen-ish drill using rounds count for variety
  return bank[(S.rounds + Math.floor(S.skills[key])) % bank.length];
}
function openDrill(mod){
  const drill = pickDrill(mod.key);
  cur = { mod, drill, phase:0, picked:null };
  $('drill-ic').textContent = mod.ic; $('drill-ic').style.background = mod.color;
  $('drill-title').textContent = mod.name;
  const sl = $('drill-skilllvl'); sl.textContent = `SKILL LV ${skillLevel(mod.key)} · ${S.skills[mod.key]}/100`;
  sl.style.background = mod.color;
  $('d-task').innerHTML = drill.task;
  $('d-attempt-wrap').style.display = 'none';
  $('d-critique').style.display = 'none';
  $('d-verdict').classList.remove('show');
  $('d-skip').style.display = 'none';
  const nx = $('d-next'); nx.style.display = ''; nx.disabled = false; nx.textContent = 'Let the agent attempt →';
  setPhase(0);
  $('scrim').classList.add('show');
  sfx('open');
}
function setPhase(ph){
  cur.phase = ph;
  document.querySelectorAll('.phase-track .p').forEach((el, i) => {
    el.classList.toggle('on', i === ph);
    el.classList.toggle('done', i < ph);
  });
}
function closeDrill(){ $('scrim').classList.remove('show'); cur = null; }

$('drill-x').addEventListener('click', closeDrill);
$('scrim').addEventListener('mousedown', (e) => { if (e.target === $('scrim')) closeDrill(); });

$('d-next').addEventListener('click', () => {
  if (!cur) return;
  if (cur.phase === 0){           // → ATTEMPT (show thinking, then reveal)
    setPhase(1);
    const wrap = $('d-attempt-wrap'); wrap.style.display = '';
    $('d-attempt').innerHTML = '<div class="thinking"><i></i><i></i><i></i> agent is attempting…</div>';
    const nx = $('d-next'); nx.disabled = true; nx.textContent = 'Thinking…';
    sfx('think');
    setTimeout(() => {
      $('d-attempt').innerHTML = `<p>${cur.drill.attempt}</p>`;
      nx.disabled = false; nx.textContent = 'Critique the run →';
    }, 1150);
  } else if (cur.phase === 1){     // → CRITIQUE (show choices)
    setPhase(2);
    renderChoices();
    $('d-next').style.display = 'none';
  } else if (cur.phase === 3){     // finish
    closeDrill();
  }
});

function renderChoices(){
  $('d-critique').style.display = '';
  const box = $('d-choices'); box.innerHTML = '';
  // shuffle deterministically per round for variety
  const order = cur.drill.choices.map((c, i) => i);
  const seed = (S.rounds + 1) % cur.drill.choices.length;
  for (let s = 0; s < seed; s++) order.push(order.shift());
  order.forEach((i, idx) => {
    const c = cur.drill.choices[i];
    const btn = document.createElement('button');
    btn.className = 'choice';
    btn.innerHTML = `<span class="pick">${String.fromCharCode(65 + idx)}</span><span>${c.t}</span>`;
    btn.addEventListener('click', () => choose(i, btn));
    box.appendChild(btn);
  });
}

function choose(i, btn){
  if (cur.picked !== null) return;
  const c = cur.drill.choices[i];
  cur.picked = i;
  $('d-choices').classList.add('locked');
  // reveal correctness
  [...$('d-choices').children].forEach(el => {
    const span = el.querySelector('span:last-child').textContent;
    const ch = cur.drill.choices.find(x => x.t === span);
    if (ch && ch.good){ el.classList.add('good'); el.querySelector('.pick').textContent = '✓'; }
    else if (el === btn && !c.good){ el.classList.add('bad'); el.querySelector('.pick').textContent = '✕'; }
    else el.classList.add('dim');
  });
  // compute rewards
  const good = !!c.good;
  const xpGain = good ? 42 : 14;
  const eloGain = good ? 19 : 5;
  const skGain = good ? 14 : 5;
  applyRewards(cur.mod.key, xpGain, eloGain, skGain, good);

  // verdict UI
  setPhase(3);
  $('d-rewards').innerHTML =
    `<span class="rwd xp">＋${xpGain} XP</span>` +
    `<span class="rwd elo">＋${eloGain} ELO</span>` +
    `<span class="rwd sk">＋${skGain} ${cur.mod.name.split(' ')[0].toUpperCase()}</span>`;
  $('d-why').innerHTML = (good ? '✅ <b>Sharp coaching.</b> ' : '➖ <b>It learned a little.</b> ') + c.why +
    (good ? '' : `<br><br>💡 Best feedback was: "<i>${cur.drill.choices.find(x => x.good).t}</i>"`);
  $('d-verdict').classList.add('show');
  const nx = $('d-next'); nx.style.display = ''; nx.disabled = false; nx.textContent = 'Level up & finish ✓';
  $('d-skip').style.display = 'none';
  sfx(good ? 'good' : 'meh');
  if (good){
    const s = worldToScreen(cur.mod.tile[0], cur.mod.tile[1]);
    burst(s.x, s.y - 60, ['#9ff5c4', '#8a5cff', '#ffd23f', '#2d6cff']);
  }
}

function applyRewards(key, xp, elo, sk, good){
  S.rounds++;
  S.elo += elo;
  S.skills[key] = Math.min(100, S.skills[key] + sk);
  const prevBelt = beltForLevel(S.level).n;
  S.xp += xp;
  // level ups (can be multiple)
  let leveled = false;
  while (S.xp >= xpForLevel(S.level)){ S.xp -= xpForLevel(S.level); S.level++; leveled = true; }
  save();
  syncHUD();
  if (leveled){
    const belt = beltForLevel(S.level);
    setTimeout(() => {
      if (belt.n !== prevBelt) showToast('🏆', `PROMOTED TO ${belt.n} BELT!`, `Level ${S.level} · the bar rises`, belt.c);
      else showToast('⬆️', `LEVEL ${S.level}!`, 'Your agent grew sharper', '#9ff5c4');
      confettiCenter();
      sfx('level');
    }, 480);
  }
}

/* ===================================================================
   TOAST + center confetti
   =================================================================== */
let toastTimer;
function showToast(ic, title, sub, color){
  $('toast-ic').textContent = ic;
  $('toast-title').textContent = title;
  $('toast-sub').textContent = sub;
  const tEl = $('toast'); tEl.style.borderColor = color || '#000';
  tEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => tEl.classList.remove('show'), 2600);
}
function confettiCenter(){ burst(VW/2, VH*0.4, ['#9ff5c4','#8a5cff','#ffd23f','#2d6cff','#ff5470']); }

/* ===================================================================
   SOUND (tiny WebAudio synth, no asset files)
   =================================================================== */
let actx = null;
function ensureAudio(){ if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e){} } }
const TONES = {
  step:  [330, 0.05, 'triangle', 0.05],
  open:  [520, 0.10, 'sine', 0.06],
  think: [240, 0.08, 'sine', 0.05],
  good:  [660, 0.12, 'triangle', 0.08],
  meh:   [200, 0.14, 'sawtooth', 0.05],
  level: [784, 0.18, 'square', 0.07],
};
function sfx(name){
  if (!S.sound || !actx) return;
  const [f, d, type, vol] = TONES[name] || TONES.step;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.value = f;
  g.gain.value = vol; o.connect(g); g.connect(actx.destination);
  const now = actx.currentTime;
  g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + d);
  if (name === 'good' || name === 'level'){ o.frequency.exponentialRampToValueAtTime(f * 1.5, now + d); }
  o.start(now); o.stop(now + d + 0.02);
}
$('btn-sound').addEventListener('click', () => {
  S.sound = !S.sound; save();
  $('btn-sound').firstChild.textContent = S.sound ? '🔊 ' : '🔇 ';
  if (S.sound){ ensureAudio(); sfx('open'); }
});

/* ===================================================================
   STEP 1 — WALLET GATE
   =================================================================== */
function shortAddr(a){ return a ? (a.slice(0, 4) + '…' + a.slice(-4)) : '—'; }
function setWallet(addr){
  S.wallet = addr; save();
  $('wallet-addr').textContent = shortAddr(addr);
  $('wallet-chip').style.display = '';
}
function afterWallet(){
  const wg = $('wallet-gate'); wg.classList.add('hide'); setTimeout(() => { wg.style.display = 'none'; }, 360);
  if (S.agentCreated) enterWorld(); else showCreate();
}
async function connectWallet(){
  const note = $('wallet-note');
  try {
    if (window.solana && window.solana.isPhantom){
      note.textContent = 'Approve the connection in your wallet…';
      const r = await window.solana.connect();
      ensureAudio(); sfx('good');
      setWallet(r.publicKey.toString()); afterWallet(); return;
    }
    note.textContent = 'No Solana wallet detected — entering demo mode.';
    setTimeout(useDemoWallet, 500);
  } catch(e){ note.textContent = 'Connection cancelled. Try again, or use demo mode.'; }
}
function useDemoWallet(){
  const b58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  let a = ''; for (let i = 0; i < 44; i++) a += b58[Math.floor(Math.random() * b58.length)];
  ensureAudio(); sfx('open');
  setWallet(a); afterWallet();
}
$('btn-connect').addEventListener('click', connectWallet);
$('btn-demo').addEventListener('click', useDemoWallet);

/* ===================================================================
   STEP 2 — CREATE AGENT (name · prompt · OpenRouter brain)
   =================================================================== */
const SPEC_SHORT = { tool:'Tool Use', reason:'Reasoning', web:'Web', nego:'Negotiation', memory:'Memory', code:'Code' };
let caModel = S.model || 'hermes';
function buildModelGrid(){
  const grid = $('model-grid'); grid.innerHTML = '';
  MODELS.forEach(m => {
    const card = document.createElement('div');
    card.className = 'model-card' + (m.id === caModel ? ' sel' : '');
    card.innerHTML =
      `<div class="mi" style="background:${m.color}">${m.glyph}</div>` +
      `<div><div class="mn">${m.name}</div><div class="ms">${m.sub}</div></div>` +
      `<div class="mtag">${m.tag}<br>★ ${m.spec.map(k => SPEC_SHORT[k]).join(' · ')}</div>`;
    card.addEventListener('click', () => { caModel = m.id; sfx('step'); buildModelGrid(); });
    grid.appendChild(card);
  });
}
function refreshCreate(){ $('ca-create').disabled = !$('ca-name').value.trim(); }
const RNAMES = ['Atlas-9','Nova-Rae','Kov-7','Milo-X','Rusty-AI','Specter-0','Juno-2','Pixel-7','Mecha-Sage'];
const RDESC = [
  'A sharp, skeptical research agent. Strong at tool use and web verification — never answers without a source, stays calm under pressure.',
  'A patient planner that thinks step by step, double-checks its reasoning, and backtracks the moment a metric drops.',
  'A relentless debugger. Reads the error first, makes the smallest correct fix, and never games a test to go green.',
  'A smooth negotiator that anchors high, trades concessions for commitments, and refuses to re-litigate settled points.',
  'A memory-obsessed assistant that pins user facts, writes decisions to a scratchpad, and never makes you repeat yourself.',
];
function surprise(){
  $('ca-name').value = RNAMES[Math.floor(Math.random() * RNAMES.length)];
  $('ca-desc').value = RDESC[Math.floor(Math.random() * RDESC.length)];
  caModel = MODELS[Math.floor(Math.random() * MODELS.length)].id;
  $('ca-count').textContent = $('ca-desc').value.length;
  sfx('good'); buildModelGrid(); refreshCreate();
}
function showCreate(){
  caModel = S.model || 'hermes';
  $('ca-name').value = S.agentCreated ? S.name : '';
  $('ca-desc').value = S.desc || '';
  $('ca-count').textContent = ($('ca-desc').value || '').length;
  buildModelGrid(); refreshCreate();
  const ca = $('create-agent'); ca.style.display = ''; ca.classList.add('hide');
  requestAnimationFrame(() => ca.classList.remove('hide'));
}
function doCreate(){
  S.name = ($('ca-name').value.trim() || 'Agent-01').slice(0, 14);
  S.desc = $('ca-desc').value.trim();
  S.model = caModel;
  S.agentCreated = true; save(); syncHUD();
  const ca = $('create-agent'); ca.classList.add('hide'); setTimeout(() => { ca.style.display = 'none'; }, 360);
  ensureAudio(); sfx('level'); confettiCenter();
  enterWorld(true);
}
$('ca-name').addEventListener('input', refreshCreate);
$('ca-desc').addEventListener('input', () => { $('ca-count').textContent = $('ca-desc').value.length; });
$('ca-create').addEventListener('click', doCreate);
$('ca-random').addEventListener('click', surprise);

function enterWorld(fresh){
  ensureAudio();
  setHint(fresh
    ? `<b>${S.name}</b> is on the mats. Hit <b>Start Evaluation Run</b> to test it across all 9 challenges.`
    : 'Hit <b>Start Evaluation Run</b> — or click a glowing pad to train manually.', true);
}

/* ===================================================================
   EVALUATION RUN — 9 challenges, auto-tested in ~1 minute
   =================================================================== */
let running = false, runCancel = false, runTimer = null;
const wait = (ms) => new Promise(res => setTimeout(res, ms));
const arriveAt = (prop) => new Promise(res => goToProp(prop, res));
const fmtTime = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function passProb(key){
  const s = S.skills[key] / 100;                       // 0..1 current skill
  const spec = modelById(S.model).spec.includes(key) ? 0.14 : 0;   // model specialty
  const d = (S.desc || '').toLowerCase();
  const kw = { tool:['tool'], reason:['reason','plan','think'], web:['web','research','search','source'],
               nego:['negoti','persuad','deal'], memory:['memory','remember','recall'], code:['code','debug','program','test'] };
  const desc = kw[key].some(w => d.includes(w)) ? 0.06 : 0;          // prompt-matched bonus
  return Math.max(0.18, Math.min(0.95, 0.46 + s * 0.30 + spec + desc + (Math.random() * 0.12 - 0.06)));
}

const stripTags = (s) => String(s || '').replace(/<[^>]*>/g, '');
function modeBadge(mode){
  return mode === 'live'
    ? `<span style="color:#9ff5c4;font-weight:900">🧠 LIVE AI</span>`
    : `<span style="color:#ffd23f;font-weight:900">🎮 DEMO</span>`;
}
/* ask the PHP backend to actually run the challenges via OpenRouter.
   returns {mode:'live', results:[...]} or null (→ caller falls back to simulation). */
async function fetchLiveRun(seq){
  const challenges = seq.map((mod, i) => {
    const bank = DRILLS[mod.key]; const dr = bank[i % bank.length];
    return { module: mod.name, key: mod.key, task: stripTags(dr.task) };
  });
  const ctrl = new AbortController();
  const to = setTimeout(() => ctrl.abort(), 13000);   // never block the run > 13s
  try {
    const r = await fetch('api.php', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action:'evaluate', model:S.model, agentName:S.name, persona:S.desc, challenges }),
      signal: ctrl.signal,
    });
    const j = await r.json();
    if (j && j.ok && j.mode === 'live' && Array.isArray(j.results) && j.results.length === seq.length) return j;
  } catch(e){ /* no PHP / offline / timeout / parse error → simulate */ }
  finally { clearTimeout(to); }
  return null;
}

async function startRun(){
  if (running || !S.agentCreated) return;
  if (typeof closeDrill === 'function') closeDrill();
  running = true; runCancel = false;
  $('runcluster').classList.add('running');
  $('runbar').classList.add('show');
  $('rb-n').textContent = 0; $('rb-time').textContent = '1:00'; $('rb-fill').style.width = '0%';
  ensureAudio();

  const order = ['tool','reason','web','nego','memory','code','tool','web','reason'];
  const seq = order.map(k => MOD[k]);
  const startElo = S.elo, startBelt = beltForLevel(S.level).n;
  const results = [];

  // ---- spin up: try real AI via OpenRouter, else simulate ----
  const m = modelById(S.model);
  $('rb-title').innerHTML = '⚙️ EVALUATION RUN';
  $('rb-now').innerHTML = `Spinning up <b>${m.name}</b> via OpenRouter…`;
  setHint(`Booting <b>${S.name}</b> on <b>${m.name}</b>…`, true);
  if (runCancel){ return endRun(true); }
  const live = await fetchLiveRun(seq);
  if (runCancel){ return endRun(true); }
  const mode = live ? 'live' : 'demo';
  $('rb-title').innerHTML = '⚙️ EVALUATION RUN &nbsp;' + modeBadge(mode);
  setHint(mode === 'live'
    ? `<b>${S.name}</b> is being tested live on <b>${m.name}</b>. 🍿`
    : 'Evaluation in progress (demo mode — add an OpenRouter key for live AI). 🍿', true);

  const TOTAL = 60000, slot = TOTAL / seq.length;
  const t0 = performance.now();
  runTimer = setInterval(() => {
    const el = performance.now() - t0;
    $('rb-time').textContent = fmtTime(TOTAL - el);
    $('rb-fill').style.width = Math.min(100, (el / TOTAL) * 100) + '%';
  }, 200);

  for (let i = 0; i < seq.length; i++){
    if (runCancel) break;
    const mod = seq[i];
    $('rb-n').textContent = i + 1;
    $('rb-now').innerHTML = `Walking to <b>${mod.name}</b>…`;
    await arriveAt(mod);
    if (runCancel) break;
    $('rb-now').innerHTML = `Running challenge at <b>${mod.name}</b>…`;
    sfx('think'); await wait(900);
    if (runCancel) break;

    let pass, feedback, attempt;
    if (live){ const r = live.results[i]; pass = !!r.pass; feedback = r.feedback || ''; attempt = r.attempt || ''; }
    else { pass = Math.random() < passProb(mod.key); feedback = pass ? 'Clean approach — avoided the classic trap.' : 'Fell for the classic failure of this skill.'; attempt = ''; }

    if (pass) S.dogen = (S.dogen || 0) + DOGEN_PER_PASS;   // 10,000 $DOGEN per passed test
    applyRewards(mod.key, pass ? 42 : 12, pass ? 16 : -8, pass ? 12 : 3, pass);
    const s = worldToScreen(mod.tile[0], mod.tile[1]);
    if (pass){ burst(s.x, s.y - 50, ['#9ff5c4','#ffd23f','#8a5cff']); floatText(s.x, s.y - 72, `+${fmtNum(DOGEN_PER_PASS)} $DOGEN`, '#ffd23f'); sfx('good'); }
    else { floatText(s.x, s.y - 72, '✕ missed', '#ff5470'); sfx('meh'); }
    results.push({ key:mod.key, name:mod.name, color:mod.color, pass, feedback, attempt });
    $('rb-now').innerHTML = (pass ? `✓ <b>${mod.name}</b> +${fmtNum(DOGEN_PER_PASS)} $DOGEN` : `✕ <b>${mod.name}</b>`) + (feedback ? ` — <span style="color:#9a99ad">${feedback}</span>` : '');

    const remain = (t0 + (i + 1) * slot) - performance.now();
    if (remain > 0) await wait(remain);
  }

  endRun(runCancel, results, startElo, startBelt, mode);
}
function endRun(cancelled, results, startElo, startBelt, mode){
  if (runTimer){ clearInterval(runTimer); runTimer = null; }
  $('runbar').classList.remove('show');
  $('runcluster').classList.remove('running');
  running = false;
  if (cancelled){ setHint('Run stopped. Hit <b>Start</b> again whenever you like.', true); return; }
  $('rb-time').textContent = '0:00'; $('rb-fill').style.width = '100%';
  showReport(results, startElo, startBelt, mode);
}
$('start-btn').addEventListener('click', startRun);
$('rb-stop').addEventListener('click', () => { runCancel = true; });

/* ----- evaluation report ----- */
function showReport(results, startElo, startBelt, mode){
  const passed = results.filter(r => r.pass).length;
  const grade = passed >= 9 ? 'A+' : passed >= 7 ? 'A' : passed >= 5 ? 'B' : passed >= 3 ? 'C' : 'D';
  const gradeCol = passed >= 7 ? '#9ff5c4' : passed >= 5 ? '#2d6cff' : passed >= 3 ? '#ffd23f' : '#ff5470';
  const eloD = S.elo - startElo;
  const belt = beltForLevel(S.level), m = modelById(S.model);

  const g = $('report-grade'); g.textContent = grade; g.style.background = gradeCol;
  $('report-title').textContent = `${S.name} passed ${passed} / 9`;
  const bc = $('report-belt'); bc.textContent = belt.n; bc.style.background = belt.c; bc.style.color = belt.n === 'BLACK' ? '#fff' : '#0a0a0d';
  const rm = $('report-model'); rm.textContent = `${m.glyph} ${m.name.toUpperCase()}`; rm.style.background = m.color; rm.style.color = '#fff';
  $('report-rewards').innerHTML =
    `<span class="rwd" style="color:${mode === 'live' ? '#9ff5c4' : '#ffd23f'}">${mode === 'live' ? '🧠 LIVE AI' : '🎮 DEMO'}</span>` +
    `<span class="rwd xp">${passed} / 9 PASSED</span>` +
    `<span class="rwd" style="color:#ffd23f">💰 +${fmtNum(passed * DOGEN_PER_PASS)} $DOGEN</span>` +
    `<span class="rwd elo">ELO ${eloD >= 0 ? '+' : ''}${eloD}</span>` +
    `<span class="rwd sk">${startBelt !== belt.n ? 'PROMOTED → ' + belt.n : 'BELT ' + belt.n}</span>`;

  const grid = $('report-grid'); grid.innerHTML = '';
  for (const md of MODULES){
    const got = results.filter(r => r.key === md.key);
    const p = got.filter(r => r.pass).length;
    const cell = document.createElement('div'); cell.className = 'report-cell';
    cell.innerHTML =
      `<div class="rc-n"><i style="background:${md.color}"></i>${md.name}</div>` +
      `<div class="rc-v">${S.skills[md.key]}<span style="font-size:10px;color:#6f6e82">/100</span></div>` +
      `<div class="rc-d" style="color:${p > 0 ? '#9ff5c4' : '#6f6e82'}">${got.length ? p + '/' + got.length + ' passed' : '—'}</div>`;
    grid.appendChild(cell);
  }
  const log = $('report-log'); log.innerHTML = '';
  results.forEach((r, i) => {
    const row = document.createElement('div'); row.className = 'report-row';
    row.innerHTML =
      `<span class="rr-ic ${r.pass ? 'pass' : 'fail'}">${r.pass ? '✓' : '✕'}</span>` +
      `<span class="rr-mod">#${i + 1} · ${r.name}${r.feedback ? `<small class="rr-fb">${r.feedback}</small>` : ''}</span>` +
      `<span class="rr-xp" style="color:${r.pass ? '#ffd23f' : '#6f6e82'}">${r.pass ? '+' + fmtNum(DOGEN_PER_PASS) + ' $DOGEN' : '—'}</span>`;
    log.appendChild(row);
  });
  const cl = claimable();
  $('report-claim').innerHTML = cl > 0 ? `💰 Claim ${fmtNum(cl)} $DOGEN` : '💰 Nothing to claim';
  $('report-claim').disabled = cl <= 0;
  $('report-scrim').classList.add('show');
  confettiCenter(); sfx('level');
}
$('report-close').addEventListener('click', () => {
  $('report-scrim').classList.remove('show');
  setHint('Free play — click a pad to teach manually, or Start another run.', true);
});
$('report-again').addEventListener('click', () => {
  $('report-scrim').classList.remove('show');
  setTimeout(startRun, 320);
});

/* ===================================================================
   CLAIM $DOGEN  (reserve to a wallet → referral code → airdrop after launch)
   =================================================================== */
// training rewards reservable to wallet — hard-capped at 50k (rest comes from Battle Dogen)
const claimable = () => Math.max(0, Math.min(S.dogen || 0, TRAIN_CLAIM_CAP) - (S.claimed || 0));
// total $DOGEN reserved for the airdrop = training claim + battle winnings, clamped 0…100k
const reserved  = () => Math.max(0, Math.min(DOGEN_HARD_CAP, (S.claimed || 0) + (S.battleWon || 0)));
const battleUnlocked = () => (S.claimed || 0) >= BATTLE_UNLOCK;
function genRef(){
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const r = (n) => Array.from({ length:n }, () => A[Math.floor(Math.random() * A.length)]).join('');
  return 'DGN-' + r(4) + '-' + r(4);
}
function flashBtn(id, txt){ const b = $(id); const o = b.textContent; b.textContent = txt; setTimeout(() => { b.textContent = o; }, 1200); }

function openClaim(){
  const amt = claimable();
  if (amt <= 0){ showToast('💰', 'NOTHING TO CLAIM', 'Run an evaluation to earn $DOGEN first', '#ffd23f'); return; }
  $('claim-amt').textContent = fmtNum(amt);
  $('claim-go-amt').textContent = fmtNum(amt);
  $('claim-wallet').value = S.claimWallet || S.wallet || '';
  $('claim-werr').textContent = '';
  $('claim-form').style.display = ''; $('claim-success').style.display = 'none';
  $('claim-scrim').classList.add('show');
  sfx('open');
}
function doClaim(){
  const w = $('claim-wallet').value.trim();
  if (w.length < 32 || w.length > 44){ $('claim-werr').textContent = 'Enter a valid Solana wallet address.'; $('claim-wallet').focus(); return; }
  const amt = claimable();
  if (amt <= 0){ $('claim-scrim').classList.remove('show'); return; }
  if (!S.refcode) S.refcode = genRef();
  S.claimWallet = w;
  S.claimed = (S.claimed || 0) + amt;
  save(); syncHUD();
  // best-effort: register the claim server-side for the real airdrop list
  try {
    fetch('api.php', { method:'POST', headers:{ 'Content-Type':'application/json' },
      body: JSON.stringify({ action:'claim', wallet:w, amount:amt, agent:S.name, model:S.model, refcode:S.refcode }) });
  } catch(e){}
  $('claim-done-amt').textContent = fmtNum(amt);
  $('claim-done-wallet').textContent = shortAddr(w);
  $('ref-code').textContent = S.refcode;
  $('ref-link').value = `https://dojogens.xyz/?ref=${S.refcode}`;
  $('claim-form').style.display = 'none'; $('claim-success').style.display = '';
  confettiCenter(); sfx('level');
  if (battleUnlocked()){
    setTimeout(() => showToast('⚔️', 'BATTLE DOGEN UNLOCKED', 'Fight trainers for the other 50,000 $DOGEN', '#ff5470'), 900);
  }
}
$('report-claim').addEventListener('click', () => { $('report-scrim').classList.remove('show'); openClaim(); });
$('dogen-row').addEventListener('click', openClaim);
$('claim-go').addEventListener('click', doClaim);
$('claim-cancel').addEventListener('click', () => $('claim-scrim').classList.remove('show'));
$('claim-done').addEventListener('click', () => $('claim-scrim').classList.remove('show'));
$('claim-scrim').addEventListener('mousedown', (e) => { if (e.target === $('claim-scrim')) $('claim-scrim').classList.remove('show'); });
$('ref-copy').addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(S.refcode); flashBtn('ref-copy', 'COPIED'); });
$('ref-link-copy').addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText($('ref-link').value); flashBtn('ref-link-copy', 'COPIED'); });

/* ===================================================================
   BATTLE DOGEN — win the other 50k by fighting other trainers
   (real-user matchmaking is simulated locally and prioritised over bots)
   =================================================================== */
const FOE_NAMES = ['ShibaSensei','MaxPayne','0xKuro','DegenDojo','NovaPup','RoninRex','PixelPaw','GigaWoof','SolSamurai','InuMaster','VoidFang','LunaByte','AkitaAce','ZenWolf','CryptoKoji'];
const pickOne = (a) => a[Math.floor(Math.random() * a.length)];
let btSearching = false, btTimer = null;

function openBattle(){
  if (!battleUnlocked()){
    showToast('🔒', 'BATTLE LOCKED', `Claim ${fmtNum(BATTLE_UNLOCK)} $DOGEN from training first`, '#ff9f1c');
    return;
  }
  $('battle-arena').style.display = 'none';
  $('battle-search').style.display = '';
  $('battle-h').textContent = 'Finding an opponent';
  $('bt-search-sub').textContent = 'Matching you with a real DOJOGENS trainer…';
  $('battle-scrim').classList.add('show');
  sfx('open');
  startSearch();
}

function startSearch(){
  btSearching = true;
  const lines = ['Scanning the arena…','Looking for trainers online…','Prioritising real opponents…','Pinging the dojo network…'];
  clearInterval(btTimer);
  btTimer = setInterval(() => { if (btSearching){ $('bt-search-sub').textContent = pickOne(lines); sfx('think'); } }, 700);
  const wait = 1700 + Math.floor(Math.random() * 1500);     // short, slightly random search
  setTimeout(() => { if (btSearching) resolveMatch(); }, wait);
}

function resolveMatch(){
  btSearching = false; clearInterval(btTimer);
  const real = Math.random() < REAL_USER_CHANCE;            // prioritise a real trainer over the bot
  const win  = real ? true : (Math.random() < COMP_LUCK_WIN); // beat real users; usually lose vs bot
  showArena(real, win);
}

function showArena(real, win){
  $('battle-search').style.display = 'none';
  $('battle-arena').style.display = '';
  $('battle-h').textContent = 'Battle!';

  const m = modelById(S.model);
  $('bt-you-face').textContent = m.glyph;
  $('bt-you-name').textContent = S.name;
  $('bt-foe-face').textContent = real ? '🧑' : '🤖';
  const foeName = real ? pickOne(FOE_NAMES) : 'DojoBot-Ω';
  $('bt-foe-name').textContent = foeName;
  $('bt-foe-tag').textContent  = real ? 'real trainer' : 'computer';

  const you = document.querySelector('.bt-fighter.you');
  const foe = document.querySelector('.bt-fighter.foe');
  you.classList.remove('win','lose'); foe.classList.remove('win','lose');

  const before = reserved();
  applyBattle(win);
  const delta = reserved() - before;
  const after = reserved();

  you.classList.add(win ? 'win' : 'lose');
  foe.classList.add(win ? 'lose' : 'win');

  const res = $('bt-result');
  res.classList.remove('win','lose');
  res.classList.add(win ? 'win' : 'lose');
  if (win){
    res.innerHTML = `🏆 VICTORY <small>+${fmtNum(delta)} $DOGEN · ${real ? 'beat ' + foeName : 'lucky win vs the bot!'}</small>`;
    confettiCenter(); sfx('level');
  } else {
    res.innerHTML = `💀 DEFEAT <small>${fmtNum(delta)} $DOGEN · the bot got you — search again</small>`;
    sfx('meh');
  }

  $('bt-fill').style.width = Math.min(100, (after / DOGEN_HARD_CAP) * 100) + '%';
  $('bt-reserved').textContent = fmtNum(after);

  const maxed = after >= DOGEN_HARD_CAP;
  $('battle-again').disabled = maxed;
  $('battle-again').textContent = maxed ? '✓ 100k reached' : '⚔️ Battle again';
}

function applyBattle(win){
  S.battles = (S.battles || 0) + 1;
  if (win) S.battleWins = (S.battleWins || 0) + 1;
  let bw = (S.battleWon || 0) + (win ? BATTLE_WIN : -BATTLE_LOSS);
  const minBW = -(S.claimed || 0);                  // reserved total can't drop below 0
  const maxBW = DOGEN_HARD_CAP - (S.claimed || 0);  // reserved total can't exceed 100k
  bw = Math.max(minBW, Math.min(maxBW, bw));
  S.battleWon = bw;
  save(); syncHUD();
  if (win && S.claimWallet){   // best-effort: log the win on the airdrop ledger
    try {
      fetch('api.php', { method:'POST', headers:{ 'Content-Type':'application/json' },
        body: JSON.stringify({ action:'claim', wallet:S.claimWallet, amount:BATTLE_WIN, agent:S.name, model:S.model, refcode:S.refcode }) });
    } catch(e){}
  }
}

function closeBattle(){ btSearching = false; clearInterval(btTimer); $('battle-scrim').classList.remove('show'); }

$('battle-pill').addEventListener('click', openBattle);
$('battle-cancel').addEventListener('click', closeBattle);
$('battle-done').addEventListener('click', closeBattle);
$('battle-again').addEventListener('click', openBattle);
$('battle-scrim').addEventListener('mousedown', (e) => { if (e.target === $('battle-scrim')) closeBattle(); });

/* ===================================================================
   BOOT
   =================================================================== */
function bootFlow(){
  if (S.wallet){ $('wallet-addr').textContent = shortAddr(S.wallet); $('wallet-chip').style.display = ''; }
  else { $('wallet-chip').style.display = 'none'; }
  if (!S.wallet){ /* show wallet gate (default visible) */ }
  else if (!S.agentCreated){ const wg = $('wallet-gate'); wg.classList.add('hide'); wg.style.display = 'none'; showCreate(); }
  else { const wg = $('wallet-gate'); wg.classList.add('hide'); wg.style.display = 'none'; $('create-agent').style.display = 'none'; enterWorld(); }
}
$('btn-sound').firstChild.textContent = S.sound ? '🔊 ' : '🔇 ';
resize();
syncHUD();
bootFlow();

let last = performance.now();
function loop(now){
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  updateBot(dt);
  draw(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

})();
