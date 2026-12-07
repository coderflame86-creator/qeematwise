<?php
/**
 * Qeematwise — "Notify me" endpoint.
 * Saves subscriber emails to data/subscribers.csv (folder is blocked from the web via .htaccess).
 */
ini_set('display_errors', '0');
date_default_timezone_set('Asia/Karachi'); // change to your timezone if needed
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function respond(int $code, bool $ok, string $message): void {
    http_response_code($code);
    echo json_encode(['ok' => $ok, 'message' => $message]);
    exit;
}

// Prevent spreadsheet formula injection when the CSV is opened in Excel.
function csv_safe(string $v): string {
    return preg_match('/^[=+\-@\t\r]/', $v) ? "'" . $v : $v;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    respond(405, false, 'Method not allowed.');
}

// Honeypot: bots fill hidden fields — pretend success.
if (!empty($_POST['website'])) {
    respond(200, true, "You're on the list! 🎉");
}

$email = trim((string)($_POST['email'] ?? ''));
if ($email === '' || strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(422, false, 'Please enter a valid email address.');
}

$allowed   = ['wallets', 'clutches', 'stationery'];
$interests = array_values(array_intersect($allowed, (array)($_POST['interests'] ?? [])));

$dir = __DIR__ . '/data';
if (!is_dir($dir) && !mkdir($dir, 0755, true)) {
    respond(500, false, 'Server error. Please try again later.');
}

$file = $dir . '/subscribers.csv';
$fh = fopen($file, 'c+');
if (!$fh) {
    respond(500, false, 'Server error. Please try again later.');
}

flock($fh, LOCK_EX);
$exists = false;
rewind($fh);
while (($row = fgetcsv($fh, 0, ',', '"', '\\')) !== false) {
    if (isset($row[0]) && strcasecmp(ltrim($row[0], "'"), $email) === 0) {
        $exists = true;
        break;
    }
}

if (!$exists) {
    fseek($fh, 0, SEEK_END);
    if (ftell($fh) === 0) {
        fputcsv($fh, ['email', 'interests', 'subscribed_at', 'ip'], ',', '"', '\\');
    }
    fputcsv($fh, [
        csv_safe($email),
        implode('|', $interests),
        date('c'),
        $_SERVER['REMOTE_ADDR'] ?? '',
    ], ',', '"', '\\');
    fflush($fh);
}

flock($fh, LOCK_UN);
fclose($fh);

respond(200, true, $exists
    ? "You're already on the list — we'll be in touch soon! 💌"
    : "You're on the list! We'll email you the moment we launch. 🎉");
