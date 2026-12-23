<?php
// Leaderboard untuk hosting sendiri. Skor disimpan di skor.json (folder harus bisa ditulis).
header('Content-Type: application/json');
header('Cache-Control: no-store');
$file = __DIR__ . '/skor.json';

$fp = fopen($file, 'c+');
if (!$fp) { http_response_code(500); exit('{"error":"tidak bisa membuka file"}'); }
flock($fp, LOCK_EX);
$board = json_decode(stream_get_contents($fp), true) ?: [];

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = json_decode(file_get_contents('php://input', false, null, 0, 500), true);
    if (!is_array($in)) $in = [];
    $name = strtoupper(substr(trim(preg_replace('/[^A-Za-z0-9 _.\-]/', '', (string)($in['name'] ?? ''))), 0, 12));
    $score = filter_var($in['score'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 9999]]);
    if ($name === '' || $score === false) {
        http_response_code(400);
        flock($fp, LOCK_UN);
        exit('{"error":"data tidak valid"}');
    }
    $board[$name] = max($score, $board[$name] ?? 0);
    arsort($board);
    $board = array_slice($board, 0, 100, true);
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, json_encode($board));
}
flock($fp, LOCK_UN);
fclose($fp);

arsort($board);
$rows = [];
foreach (array_slice($board, 0, 10, true) as $n => $s) $rows[] = ['name' => (string)$n, 'score' => $s];
echo json_encode($rows);
