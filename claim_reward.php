<?php
/**
 * QeematWise — Save 500-point game winner (name + email) to MySQL and return 10% discount code.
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

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    respond(405, ['ok' => false, 'message' => 'Method not allowed.']);
}

if (!empty($_POST['website'])) {
    respond(200, ['ok' => true, 'code' => DISCOUNT_CODE, 'message' => 'Congrats! Your 10% discount code is ready.']);
}

$name  = trim((string)($_POST['name'] ?? ''));
$email = trim((string)($_POST['email'] ?? ''));
$score = (int)($_POST['score'] ?? 0);

if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
    respond(422, ['ok' => false, 'message' => 'Please enter your name (at least 2 characters).']);
}
if ($email === '' || strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(422, ['ok' => false, 'message' => 'Please enter a valid email address.']);
}
if ($score < TARGET_SCORE) {
    respond(422, ['ok' => false, 'message' => 'Reach ' . TARGET_SCORE . ' points to claim your 10% discount code.']);
}

try {
    $pdo = get_db();
    $stmt = $pdo->prepare('
        INSERT INTO `game_winners` (`name`, `email`, `score`, `discount_code`, `ip`)
        VALUES (:name, :email, :score, :code, :ip)
        ON DUPLICATE KEY UPDATE
            `name` = VALUES(`name`),
            `score` = GREATEST(`score`, VALUES(`score`)),
            `ip` = VALUES(`ip`)
    ');
    $stmt->execute([
        ':name'  => $name,
        ':email' => strtolower($email),
        ':score' => $score,
        ':code'  => DISCOUNT_CODE,
        ':ip'    => $_SERVER['REMOTE_ADDR'] ?? null,
    ]);

    respond(200, [
        'ok'       => true,
        'code'     => DISCOUNT_CODE,
        'discount' => '10% OFF',
        'message'  => 'Saved! Your 10% discount code is unlocked below. 🎉',
    ]);
} catch (Throwable $e) {
    respond(500, ['ok' => false, 'message' => 'Could not save to database. Please try again.']);
}
