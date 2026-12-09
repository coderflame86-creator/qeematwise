<?php
/**
 * QeematWise — Database connection (MySQL via PDO).
 *
 * For LIVE hosting:
 * Create a file named `db_config.php` in this same folder (not tracked by git) with:
 *   <?php
 *   return [
 *       'host' => 'localhost',
 *       'port' => '3306',
 *       'name' => 'your_cpanel_dbname',
 *       'user' => 'your_cpanel_dbuser',
 *       'pass' => 'your_cpanel_dbpass',
 *   ];
 * Or edit the defaults below directly on your live server.
 */

function get_db_config(): array {
    $defaults = [
        'host' => 'localhost',
        'port' => '3306',
        'name' => 'qeematwise',
        'user' => 'root',
        'pass' => '',
    ];
    $overrideFile = __DIR__ . '/db_config.php';
    if (is_file($overrideFile)) {
        $custom = include $overrideFile;
        if (is_array($custom)) {
            return array_merge($defaults, $custom);
        }
    }
    return $defaults;
}

function get_db(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $cfg  = get_db_config();
    $opts = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        $cfg['host'],
        $cfg['port'],
        $cfg['name']
    );

    try {
        // Connect directly to the database first (required on shared/live hosting
        // where the DB user does NOT have CREATE DATABASE permission).
        $pdo = new PDO($dsn, $cfg['user'], $cfg['pass'], $opts);
    } catch (PDOException $e) {
        // Error 1049 = Unknown database (typical on a fresh local XAMPP install).
        $isUnknownDb = (isset($e->errorInfo[1]) && (int)$e->errorInfo[1] === 1049)
            || strpos($e->getMessage(), '1049') !== false;

        if (!$isUnknownDb) {
            throw $e;
        }

        $serverDsn = sprintf('mysql:host=%s;port=%s;charset=utf8mb4', $cfg['host'], $cfg['port']);
        $serverPdo = new PDO($serverDsn, $cfg['user'], $cfg['pass'], $opts);
        $safeName  = str_replace('`', '``', $cfg['name']);
        $serverPdo->exec(
            "CREATE DATABASE IF NOT EXISTS `{$safeName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
        );
        $pdo = new PDO($dsn, $cfg['user'], $cfg['pass'], $opts);
    }

    $pdo->exec('
        CREATE TABLE IF NOT EXISTS `game_winners` (
            `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            `name` VARCHAR(120) NOT NULL,
            `email` VARCHAR(254) NOT NULL,
            `score` INT UNSIGNED NOT NULL,
            `discount_code` VARCHAR(40) NOT NULL DEFAULT \'\',
            `ip` VARCHAR(45) DEFAULT NULL,
            `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY `uniq_email` (`email`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ');

    return $pdo;
}
