<?php
/**
 * QeematWise — Save game player (name + email + score) to MySQL on every game completion.
 * Awards the 10% discount code (WISE10) when score >= 500.
 * If MySQL is unavailable on live hosting, logs the error to data/db_error.log
 * and saves the player to data/game_players.csv so no lead is lost.
 */
ini_set('display_errors', '0');
date_default_timezone_set('Asia/Karachi');
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

require_once __DIR__ . '/db.php';

const TARGET_SCORE  = 500;
const DISCOUNT_CODE = 'WISE10';

function respond(int $code, array $payload): void {
    http_response_code($code);
    echo json_encode($payload);
    exit;
}

function str_len(string $s): int {
    return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen($s);
}

function csv_safe(string $v): string {
    return preg_match('/^[=+\-@\t\r]/', $v) ? "'" . $v : $v;
}

function save_csv_fallback(string $name, string $email, int $score, string $code, string $ip): bool {
    $dir = __DIR__ . '/data';
    if (!is_dir($dir) && !@mkdir($dir, 0755, true)) {
        return false;
    }
    $fh = @fopen($dir . '/game_players.csv', 'c+');
    if (!$fh) {
        return false;
    }
    flock($fh, LOCK_EX);
    fseek($fh, 0, SEEK_END);
    if (ftell($fh) === 0) {
        fputcsv($fh, ['name', 'email', 'score', 'discount_code', 'ip', 'played_at'], ',', '"', '\\');
    }
    fputcsv($fh, [
        csv_safe($name),
        csv_safe(strtolower($email)),
        $score,
        $code,
        $ip,
        date('c'),
    ], ',', '"', '\\');
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    return true;
}

function log_db_error(string $message): void {
    $dir = __DIR__ . '/data';
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    @file_put_contents($dir . '/db_error.log', '[' . date('c') . '] ' . $message . PHP_EOL, FILE_APPEND | LOCK_EX);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    respond(405, ['ok' => false, 'message' => 'Method not allowed.']);
}

$score = max(0, (int)($_POST['score'] ?? 0));
$won   = $score >= TARGET_SCORE;

if (!empty($_POST['website'])) {
    respond(200, [
        'ok'      => true,
        'won'     => $won,
        'code'    => $won ? DISCOUNT_CODE : '',
        'message' => $won ? 'Congrats! Your 10% discount code is ready.' : 'Thanks for playing! Your score is saved.',
    ]);
}

$name  = trim((string)($_POST['name'] ?? ''));
$email = trim((string)($_POST['email'] ?? ''));

if (str_len($name) < 2 || str_len($name) > 120) {
    respond(422, ['ok' => false, 'message' => 'Please enter your name (at least 2 characters).']);
}
if ($email === '' || strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(422, ['ok' => false, 'message' => 'Please enter a valid email address.']);
}

$code      = $won ? DISCOUNT_CODE : '';
$ip        = $_SERVER['REMOTE_ADDR'] ?? '';
$emailLow  = strtolower($email);
$savedTo   = 'mysql';

try {
    $pdo = get_db();

    // Use standard SELECT + INSERT/UPDATE (avoids MySQL 8 / MariaDB VALUES() and ANSI_QUOTES issues)
    $check = $pdo->prepare('SELECT `id`, `score`, `discount_code` FROM `game_winners` WHERE `email` = :email LIMIT 1');
    $check->execute([':email' => $emailLow]);
    $existing = $check->fetch();

    if ($existing) {
        $bestScore = max((int)$existing['score'], $score);
        $bestCode  = $code !== '' ? $code : (string)($existing['discount_code'] ?? '');
        $upd = $pdo->prepare('
            UPDATE `game_winners`
            SET `name` = :name,
                `score` = :score,
                `discount_code` = :code,
                `ip` = :ip,
                `created_at` = CURRENT_TIMESTAMP
            WHERE `id` = :id
        ');
        $upd->execute([
            ':name'  => $name,
            ':score' => $bestScore,
            ':code'  => $bestCode,
            ':ip'    => $ip !== '' ? $ip : null,
            ':id'    => (int)$existing['id'],
        ]);
    } else {
        $ins = $pdo->prepare('
            INSERT INTO `game_winners` (`name`, `email`, `score`, `discount_code`, `ip`)
            VALUES (:name, :email, :score, :code, :ip)
        ');
        $ins->execute([
            ':name'  => $name,
            ':email' => $emailLow,
            ':score' => $score,
            ':code'  => $code,
            ':ip'    => $ip !== '' ? $ip : null,
        ]);
    }
} catch (Throwable $e) {
    $savedTo = 'csv';
    log_db_error('score=' . $score . ' email=' . $emailLow . ' | ' . $e->getMessage());
    if (!save_csv_fallback($name, $email, $score, $code, $ip)) {
        respond(500, ['ok' => false, 'message' => 'Could not save your score. Please try again.']);
    }
}

respond(200, [
    'ok'       => true,
    'won'      => $won,
    'code'     => $code,
    'discount' => $won ? '10% OFF' : null,
    'saved_to' => $savedTo,
    'message'  => $won
        ? 'Saved! Your 10% discount code is unlocked below. 🎉'
        : 'Thanks! Your details & score are saved. Try again to reach 500 for 10% OFF!',
]);
