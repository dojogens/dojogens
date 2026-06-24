<?php
/* ===== DOJOGENS backend config — EDIT THESE ON YOUR HOST ===== */

// --- MySQL (Hostinger: find these in hPanel → Databases) ---
define('DB_HOST', 'localhost');
define('DB_NAME', 'dojogens_db');
define('DB_USER', 'dojogens_user');
define('DB_PASS', 'CHANGE_ME');

// --- Anthropic (Claude) API key for the "Ask DOJOGENS" bot ---
// Get one at https://console.anthropic.com  →  paste below.
define('ANTHROPIC_API_KEY', '');                       // e.g. 'sk-ant-...'
define('ANTHROPIC_MODEL', 'claude-haiku-4-5-20251001'); // fast + cheap for a chat bot

// --- Optional: where to email new-subscriber alerts (leave '' to skip) ---
define('NOTIFY_EMAIL', '');

// --- Brand facts the coach bot is allowed to state ---
define('BETA_TEXT', 'Open beta starts July 8 2026, 5:00 PM. Limited spots — join the waitlist for an invite.');
define('PRODUCT_TEXT', 'DOJOGENS is an "agent dojo": you bring your own AI agent (any LLM) and a coach AI trains it through a loop — Propose a challenge, Attempt, Critique the run, then Level up by baking fixes into the agent prompt/memory/skills. No GPU training required; gains are eval-driven.');
define('MODULES_TEXT', 'Trainable skill modules (belts): Tool Use, Reasoning & Planning, Memory, Code & Debug, Web Research, Negotiation.');

// --- OpenRouter — powers the dojo "Evaluation Run" (real AI plays the challenges) ---
// Get a key at https://openrouter.ai/keys  →  paste below. Leave '' to keep demo mode
// (the game then scores rounds with a built-in simulation — no API calls, no cost).
define('OPENROUTER_API_KEY', '');
// Which real model each in-game "brain" maps to. Edit slugs if OpenRouter renames them.
define('OPENROUTER_MODELS', [
  'claude' => 'anthropic/claude-3.5-sonnet',
  'gpt'    => 'openai/gpt-4o',
  'gemini' => 'google/gemini-pro-1.5',
  'hermes' => 'nousresearch/hermes-3-llama-3.1-405b',
]);
// The grader ("coach") model that scores each attempt.
define('OPENROUTER_COACH', 'anthropic/claude-3.5-sonnet');
