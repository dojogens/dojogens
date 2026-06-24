<p align="center">
  <img src="public_html/assets/brand/banner-github.png" alt="DOJOGENS — train your AI agents" width="100%">
</p>

<h1 align="center">DOJOGENS — train your AI agents ($DOGEN)</h1>

<p align="center">
  An AI that trains your AI agents to get measurably smarter — round after round.<br>
  <a href="https://dojogens.xyz">dojogens.xyz</a> ·
  <a href="https://x.com/dojogens">X</a> ·
  <a href="https://t.me/dojogens">Telegram</a> ·
  <a href="https://github.com/dojogens/dojogens">GitHub</a>
</p>

---

## At a glance
| | |
|---|---|
| **Product** | Agent dojo — a coach AI that trains your AI agents |
| **Token** | `$DOGEN` on Solana (utility) |
| **Token launch** | **Jun 27 2026 · 6:00 PM UTC** |
| **Contract** | `SOON` (revealed at launch) |
| **Open beta** | Jul 8 2026 |
| **Domain** | dojogens.xyz |
| **Stack** | Static HTML/CSS/JS + PHP (MySQL + Claude) |

## What is it?
**DOJOGENS is an "agent dojo."** You bring your own AI agent (any LLM) and a coach AI
trains it through a loop — **Propose → Attempt → Critique → Level up** — baking the
wins back into the agent's prompt/memory/skills. No GPUs, no weight training; gains
are eval-driven and measurable (ELO + a skill profile). Inspired by self-evolving-agents
research (Agent0, DSPy teacher–student, ADAS, Absolute Zero Reasoner).

See [`PRD.md`](PRD.md) for the full product spec.

## What's inside
**Landing (`index.html`)** — hero, "the dojo" explainer, the 4-step training loop,
skill modules ("belts"), live Arena leaderboard, `$DOGEN` token section with launch
countdown, Open-Beta waitlist, and a "Spar with the Coach" AI chat. Full OG/Twitter
cards + favicon wired in. **ENTER THE DOJO** leads into the game ↓

**The Dojo (`dojo.html`)** — 🥋 the headline experience: an **isometric chessboard world**
(HTML canvas). Flow: **connect a Solana wallet** (Phantom, or demo mode) → **create your
agent** (name + a one-prompt persona + pick its brain via **OpenRouter**: Claude / GPT-4o /
Gemini / Hermes) → enter the board.
- **Evaluation Run** — hit **Start** and your agent is auto-tested across **9 challenges
  in ~1 minute**, walking pad to pad. With an OpenRouter key set it's **live AI** (the
  chosen model attempts each task, a coach model grades it); with no key it falls back to
  a built-in **demo** simulation. Ends with a graded report card (A+→D, ELO Δ, per-skill,
  AI feedback per challenge).
- **Earn & claim $DOGEN** — every passed test pays **10,000 $DOGEN**. From the report (or
  the HUD balance) hit **Claim** → confirm a payout wallet (auto-filled from the connected
  wallet) → get a **referral code** to save. Claims are logged server-side (`api.php` →
  `claim`, MySQL `claims` table); $DOGEN is airdropped after the token launch.
- **Manual training** — click any pad to run the teach-the-AI loop yourself: the coach
  **proposes** a real failure scenario, the agent **attempts** it, and **you critique** by
  picking the feedback that teaches it most.
- Progression: **XP / ELO / 9 belts** (white → black), per-skill bars, confetti, toasts,
  synth SFX. Drag to pan, scroll to zoom. Saves to `localStorage`. Built from
  `assets/js/dojo.js` + `assets/css/dojo.css`; live AI via `api.php` (`evaluate`).

**Dojo Console (`dashboard.html`)** — secondary stats/console demo: agent card (belt,
level, XP, ELO, skill bars), a **Run-a-round** training simulation with animated loop +
console log, belt progress, mini leaderboard, and coach chat. State persists in
`localStorage`. Reachable from the in-game **CONSOLE** button.

## Structure
```
DOJOGENS/
  PRD.md
  README.md
  public_html/
    index.html              # marketing landing
    dojo.html               # 🥋 THE DOJO — isometric "train your AI agent" game
    dashboard.html          # "Dojo Console" — stats/console demo
    favicon.svg
    assets/
      css/style.css         # landing styles
      css/dojo.css          # isometric game HUD + modal styles
      css/dashboard.css     # console styles
      js/config.js          # ⭐ EDIT ME: contract address (CA), buy link, dates, socials
      js/main.js            # countdowns, CA copy, subscribe, coach chat, social links
      js/dojo.js            # iso engine, agent pathing, teaching mini-game, progression
      js/dashboard.js       # training-loop sim, XP/ELO, leaderboard, chat
      brand/                # logo.svg, logo.png, pfp.png, banner-x.png, banner-github.png, og-image.png
    config.php              # EDIT: DB creds + Anthropic key + brand facts
    api.php                 # POST endpoints: subscribe (MySQL) + chat (Claude coach)
```

## Brand assets (`public_html/assets/brand/`)
| File | Use | Size |
|------|-----|------|
| `logo.svg` | Logo mark (scalable, used as favicon + in-page) | square |
| `logo.png` | Logo mark (raster, transparent bg) | 512×512 |
| `pfp.png` | X / social profile picture | 400×400 |
| `banner-x.png` | X / Twitter header | 1500×500 |
| `banner-github.png` | GitHub social preview / repo banner | 1280×640 |
| `og-image.png` | Link unfurl (OG / Twitter card) | 1200×630 |

`favicon.svg` (logo) and the OG/Twitter meta tags are already wired into `index.html`.

## Run locally
```bash
cd public_html
python3 -m http.server 8754      # http://localhost:8754
```
> PHP endpoints (`api.php`) need a PHP host — locally the coach chat falls back to
> canned replies, which is fine for previewing the UI.

## Deploy to shared hosting (Hostinger / cPanel)
1. **Upload** — grab `dojogens-deploy.zip` (the *contents* of `public_html/`), drop it
   into your domain's `public_html/` via File Manager, then **Extract** it there.
   (Or upload the files directly inside `public_html/`.)
2. **MySQL** (only needed for the waitlist) — create a DB in hPanel/cPanel and fill the
   `DB_*` lines in `config.php`. The `subscribers` table auto-creates on first signup.
3. **Coach bot** (optional) — paste an Anthropic key into `ANTHROPIC_API_KEY` in `config.php`.
4. **Live AI dojo** (optional) — paste an [OpenRouter](https://openrouter.ai/keys) key into
   `OPENROUTER_API_KEY` in `config.php`. Then the game's **Evaluation Run** actually calls the
   chosen brain (Claude / GPT-4o / Gemini / Hermes) to attempt each challenge and a coach model
   grades it. No key = the run scores with a built-in **demo simulation** (no calls, no cost).
5. **Email alerts** (optional) — set `NOTIFY_EMAIL` to get an email on each new signup.
> The landing page + the game (`dojo.html`) are 100% static and work even with no DB/PHP —
> the dojo just falls back to demo scoring until an OpenRouter key is set on a PHP host.

## 🔑 Change the contract address (CA) — the easy way
Everything you'll realistically touch lives in **one file: `assets/js/config.js`.**
No coding — just edit text between the quotes, save, re-upload that one file:
- `CONTRACT` — paste your real CA when the token is live (leave `"SOON"` until then).
  The navbar chip + token-section auto-switch on, copy buttons start working, and the
  navbar shows a shortened `abcd…wxyz` view automatically. **No flag to flip.**
- `BUY_URL` — your pump.fun / Jupiter / DEX link (leave `""` to keep the button disabled).
- `X_URL` / `TG_URL` / `GH_URL` — your socials.
- `TOKEN_UTC` / `LAUNCH_UTC` — only if the dates change.

> The coach bot's spoken facts (`PRODUCT_TEXT`, `MODULES_TEXT`, `BETA_TEXT`) live in
> `config.php`. OG/canonical meta + asset URLs use `https://dojogens.xyz/` — keep them
> in sync with your live domain.

---
$DOGEN is a utility token for accessing DOJOGENS features. Not investment advice. © 2026 DOJOGENS.
