<?php
/* ===== DOJOGENS — api.php =====
   Endpoints (JSON POST):
     { "action":"subscribe", "email":"..." }
     { "action":"chat", "message":"..." }
*/
header('Content-Type: application/json; charset=utf-8');
require __DIR__ . '/config.php';

function out($arr, $code = 200) { http_response_code($code); echo json_encode($arr); exit; }

$raw = file_get_contents('php://input');
$in  = json_decode($raw, true);
if (!is_array($in)) out(['ok' => false, 'error' => 'Bad request.'], 400);
$action = $in['action'] ?? '';

/* ---------- DB helper (lazy, only when needed) ---------- */
function db() {
  static $pdo = null;
  if ($pdo) return $pdo;
  try {
    $pdo = new PDO(
      'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
      DB_USER, DB_PASS,
      [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
    $pdo->exec("CREATE TABLE IF NOT EXISTS subscribers (
      id INT AUTO_INCREMENT PRIMARY KEY,
      email VARCHAR(190) NOT NULL UNIQUE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      ip VARCHAR(64)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
  } catch (Exception $e) {
    out(['ok' => false, 'error' => 'Database unavailable.'], 500);
  }
  return $pdo;
}

/* ================= SUBSCRIBE ================= */
if ($action === 'subscribe') {
  $email = trim($in['email'] ?? '');
  if (!filter_var($email, FILTER_VALIDATE_EMAIL)) out(['ok' => false, 'error' => 'Enter a valid email.'], 422);
  if (strlen($email) > 190) out(['ok' => false, 'error' => 'Email too long.'], 422);

  try {
    $stmt = db()->prepare('INSERT INTO subscribers (email, ip) VALUES (?, ?)
                           ON DUPLICATE KEY UPDATE email = email');
    $stmt->execute([$email, $_SERVER['REMOTE_ADDR'] ?? '']);
  } catch (Exception $e) {
    out(['ok' => false, 'error' => 'Could not save right now.'], 500);
  }

  if (NOTIFY_EMAIL !== '') {
    @mail(NOTIFY_EMAIL, 'New DOJOGENS subscriber', 'Email: ' . $email, 'From: noreply@dojogens.xyz');
  }
  out(['ok' => true, 'message' => "You're on the list. We'll ping you at launch. 👀"]);
}

/* ================= CHAT (Claude) ================= */
if ($action === 'chat') {
  $msg = trim($in['message'] ?? '');
  if ($msg === '') out(['ok' => false, 'error' => 'Say something first.'], 422);
  if (mb_strlen($msg) > 1000) $msg = mb_substr($msg, 0, 1000);

  if (ANTHROPIC_API_KEY === '') {
    out(['ok' => true, 'reply' => "🥋 Coach here (demo mode — no API key set yet). " . PRODUCT_TEXT . " " . MODULES_TEXT . " " . BETA_TEXT]);
  }

  $system = "You are the DOJOGENS Coach, an AI that helps people train their own AI agents to get smarter. "
    . "Voice: sharp, encouraging dojo-sensei energy, concise (1-3 sentences), practical. Occasionally use the 🥋 emoji. "
    . "What DOJOGENS is: " . PRODUCT_TEXT . " " . MODULES_TEXT . " " . BETA_TEXT . " "
    . "When a user describes a weakness in their agent (e.g. hallucinated tool calls, weak planning, bad memory), respond like a coach: name the likely root cause and suggest ONE concrete drill or eval they could run to fix it. "
    . "Be honest about limits: DOJOGENS tunes prompts, memory and skills via eval loops — it does not fine-tune model weights or train on GPUs. "
    . "If asked something you don't know, say so and point them to the waitlist/docs.";

  $payload = json_encode([
    'model'      => ANTHROPIC_MODEL,
    'max_tokens' => 300,
    'system'     => $system,
    'messages'   => [['role' => 'user', 'content' => $msg]],
  ]);

  $ch = curl_init('https://api.anthropic.com/v1/messages');
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => $payload,
    CURLOPT_TIMEOUT        => 30,
    CURLOPT_HTTPHEADER     => [
      'Content-Type: application/json',
      'x-api-key: ' . ANTHROPIC_API_KEY,
      'anthropic-version: 2023-06-01',
    ],
  ]);
  $resp = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);

  if ($resp === false || $code >= 400) {
    out(['ok' => true, 'reply' => "🥋 Coach's brain is rate-limited rn — try again in a sec. Meanwhile: " . BETA_TEXT]);
  }
  $data = json_decode($resp, true);
  $reply = $data['content'][0]['text'] ?? "🥋 Tell me what your agent struggles with and I'll design a drill.";
  out(['ok' => true, 'reply' => $reply]);
}

/* ================= CLAIM ($DOGEN reward → airdrop list) ================= */
if ($action === 'claim') {
  $wallet  = trim($in['wallet'] ?? '');
  $amount  = (int)($in['amount'] ?? 0);
  $refcode = mb_substr(trim((string)($in['refcode'] ?? '')), 0, 32);
  $agent   = mb_substr(trim((string)($in['agent'] ?? '')), 0, 64);
  $model   = mb_substr(trim((string)($in['model'] ?? '')), 0, 32);
  if (strlen($wallet) < 32 || strlen($wallet) > 44) out(['ok' => false, 'error' => 'Invalid wallet address.'], 422);
  if ($amount <= 0) out(['ok' => false, 'error' => 'Nothing to claim.'], 422);
  if ($amount > 100000) $amount = 100000;   // hard cap per claim — keep in sync with CLAIM_MAX in dojo.js

  try {
    $pdo = db();
    $pdo->exec("CREATE TABLE IF NOT EXISTS claims (
      id INT AUTO_INCREMENT PRIMARY KEY,
      wallet VARCHAR(64) NOT NULL,
      amount INT NOT NULL,
      refcode VARCHAR(32),
      agent VARCHAR(64),
      model VARCHAR(32),
      ip VARCHAR(64),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $stmt = $pdo->prepare('INSERT INTO claims (wallet, amount, refcode, agent, model, ip) VALUES (?, ?, ?, ?, ?, ?)');
    $stmt->execute([$wallet, $amount, $refcode, $agent, $model, $_SERVER['REMOTE_ADDR'] ?? '']);
  } catch (Exception $e) {
    out(['ok' => true, 'stored' => false, 'refcode' => $refcode]);   // client keeps the claim regardless
  }
  out(['ok' => true, 'stored' => true, 'refcode' => $refcode]);
}

/* ================= EVALUATE (OpenRouter — the dojo run) ================= */
if ($action === 'evaluate') {
  $challenges = $in['challenges'] ?? [];
  if (!is_array($challenges) || count($challenges) === 0) out(['ok' => false, 'error' => 'No challenges.'], 422);
  $challenges = array_slice($challenges, 0, 12);                 // hard cap
  $modelId = (string)($in['model'] ?? 'hermes');
  $agent   = mb_substr(trim((string)($in['agentName'] ?? 'Agent')), 0, 40);
  $persona = mb_substr(trim((string)($in['persona'] ?? '')), 0, 600);

  // No key → tell the client to use its built-in simulation (demo mode).
  if (OPENROUTER_API_KEY === '') out(['ok' => true, 'mode' => 'demo', 'reason' => 'no_key']);

  $map  = OPENROUTER_MODELS;
  $slug = $map[$modelId] ?? reset($map);

  // numbered challenge list (shared by both calls)
  $list = '';
  foreach ($challenges as $i => $c) {
    $task = mb_substr(trim((string)($c['task'] ?? '')), 0, 400);
    $mod  = mb_substr(trim((string)($c['module'] ?? '')), 0, 40);
    $list .= ($i + 1) . ". [" . $mod . "] " . $task . "\n";
  }

  // ---- call 1: the chosen model ATTEMPTS every challenge ----
  $attemptSys = "You are \"$agent\", an autonomous AI agent being evaluated in the DOJOGENS dojo."
    . ($persona !== '' ? " Your persona & skills: $persona." : "")
    . " For EACH numbered challenge, give the actual answer/approach you would take — realistic, in character, max 2 sentences each."
    . " Reply with ONLY JSON, no prose: {\"answers\":[{\"n\":1,\"answer\":\"...\"}]} one object per challenge.";
  $attemptTxt = openrouter($slug, $attemptSys, "Challenges:\n" . $list, 700);
  $answers = $attemptTxt ? (extract_json($attemptTxt)['answers'] ?? null) : null;
  if (!is_array($answers)) out(['ok' => true, 'mode' => 'demo', 'reason' => 'attempt_failed']);

  // index answers by n
  $ans = [];
  foreach ($answers as $a) { $n = (int)($a['n'] ?? 0); if ($n) $ans[$n] = mb_substr((string)($a['answer'] ?? ''), 0, 400); }

  // ---- call 2: the COACH grades each attempt ----
  $gradeList = '';
  foreach ($challenges as $i => $c) {
    $n = $i + 1;
    $gradeList .= "$n. TASK: " . trim((string)($c['task'] ?? '')) . "\n   ATTEMPT: " . ($ans[$n] ?? '(no answer)') . "\n";
  }
  $gradeSys = "You are the DOJOGENS Coach — a strict, fair evaluator of AI agents. "
    . "For each item you get the TASK and the agent's ATTEMPT. Decide pass/fail. Pass only if the attempt is correct AND avoids the classic failure for that skill "
    . "(e.g. unit/assumption errors, unsourced confident claims, reward-hacking a test, caving to the first offer, ignoring known memory). "
    . "Reply with ONLY JSON: {\"results\":[{\"n\":1,\"pass\":true,\"score\":0,\"feedback\":\"one short sentence\"}]} score 0-100, feedback <= 15 words.";
  $gradeTxt = openrouter(OPENROUTER_COACH, $gradeSys, $gradeList, 800);
  $graded = $gradeTxt ? (extract_json($gradeTxt)['results'] ?? null) : null;
  if (!is_array($graded)) out(['ok' => true, 'mode' => 'demo', 'reason' => 'grade_failed']);

  $gmap = [];
  foreach ($graded as $g) { $n = (int)($g['n'] ?? 0); if ($n) $gmap[$n] = $g; }

  $results = [];
  foreach ($challenges as $i => $c) {
    $n = $i + 1; $g = $gmap[$n] ?? [];
    $results[] = [
      'module'   => (string)($c['module'] ?? ''),
      'attempt'  => $ans[$n] ?? '',
      'pass'     => (bool)($g['pass'] ?? false),
      'score'    => max(0, min(100, (int)($g['score'] ?? 0))),
      'feedback' => mb_substr((string)($g['feedback'] ?? ''), 0, 160),
    ];
  }
  out(['ok' => true, 'mode' => 'live', 'model' => $slug, 'results' => $results]);
}

/* ---------- OpenRouter chat helper → returns text or null ---------- */
function openrouter($model, $system, $user, $maxTokens = 600) {
  $payload = json_encode([
    'model'       => $model,
    'max_tokens'  => $maxTokens,
    'temperature' => 0.6,
    'messages'    => [
      ['role' => 'system', 'content' => $system],
      ['role' => 'user',   'content' => $user],
    ],
  ]);
  $ch = curl_init('https://openrouter.ai/api/v1/chat/completions');
  curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST           => true,
    CURLOPT_POSTFIELDS     => $payload,
    CURLOPT_TIMEOUT        => 45,
    CURLOPT_HTTPHEADER     => [
      'Content-Type: application/json',
      'Authorization: Bearer ' . OPENROUTER_API_KEY,
      'HTTP-Referer: https://dojogens.xyz',
      'X-Title: DOJOGENS Dojo',
    ],
  ]);
  $resp = curl_exec($ch);
  $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  if ($resp === false || $code >= 400) return null;
  $data = json_decode($resp, true);
  return $data['choices'][0]['message']['content'] ?? null;
}

/* ---------- pull the first {...} JSON object out of a model reply ---------- */
function extract_json($text) {
  $text = trim($text);
  // strip ```json fences if present
  if (preg_match('/```(?:json)?\s*(\{.*\})\s*```/is', $text, $m)) $text = $m[1];
  $start = strpos($text, '{');
  $end   = strrpos($text, '}');
  if ($start === false || $end === false || $end <= $start) return [];
  $json = substr($text, $start, $end - $start + 1);
  $d = json_decode($json, true);
  return is_array($d) ? $d : [];
}

out(['ok' => false, 'error' => 'Unknown action.'], 400);
