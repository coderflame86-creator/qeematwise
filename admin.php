<?php
/**
 * QeematWise — Simple Admin Panel
 * View Game Players (MySQL + CSV fallback) and Notify-Me Subscribers (CSV), with search & CSV export.
 *
 * Set your password in db_config.php using `'admin_password' => 'your_strong_password'`.
 */
ini_set('display_errors', '0');
date_default_timezone_set('Asia/Karachi');
session_start();

require_once __DIR__ . '/db.php';

const DEFAULT_ADMIN_PASSWORD = 'qeematwise2026';

$cfg = get_db_config();
$adminPassword = (string)($cfg['admin_password'] ?? DEFAULT_ADMIN_PASSWORD);
$usingDefaultPass = ($adminPassword === DEFAULT_ADMIN_PASSWORD);

// Security headers
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

function e(string $s): string {
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function read_csv_rows(string $path): array {
    if (!is_file($path)) return [];
    $rows = [];
    if (($fh = @fopen($path, 'r')) !== false) {
        $headers = fgetcsv($fh, 0, ',', '"', '\\');
        if (is_array($headers)) {
            while (($row = fgetcsv($fh, 0, ',', '"', '\\')) !== false) {
                $item = [];
                foreach ($headers as $i => $h) {
                    $item[$h] = ltrim((string)($row[$i] ?? ''), "'");
                }
                $rows[] = $item;
            }
        }
        fclose($fh);
    }
    return array_reverse($rows);
}

// Handle logout
if (isset($_GET['logout'])) {
    $_SESSION = [];
    session_destroy();
    header('Location: admin.php');
    exit;
}

// Handle login
$loginError = '';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && isset($_POST['password'])) {
    $input = (string)$_POST['password'];
    if (hash_equals($adminPassword, $input)) {
        session_regenerate_id(true);
        $_SESSION['qw_admin_auth'] = true;
        header('Location: admin.php');
        exit;
    }
    $loginError = 'Incorrect password. Please try again.';
}

$isAuthed = !empty($_SESSION['qw_admin_auth']);

// Load data only when authenticated
$players = [];
$dbConnected = false;
$dbError = '';
$subscribers = [];

if ($isAuthed) {
    try {
        $pdo = get_db();
        $dbConnected = true;
        $players = $pdo->query(
            'SELECT id, name, email, score, discount_code, ip, created_at FROM game_winners ORDER BY created_at DESC, id DESC'
        )->fetchAll();
    } catch (Throwable $ex) {
        $dbConnected = false;
        $dbError = $ex->getMessage();
    }

    // Also include any CSV fallback players so no lead is ever hidden
    $fallbackPlayers = read_csv_rows(__DIR__ . '/data/game_players.csv');
    if (!empty($fallbackPlayers)) {
        foreach ($fallbackPlayers as $idx => $fp) {
            $players[] = [
                'id'            => 'CSV-' . ($idx + 1),
                'name'          => ($fp['name'] ?? '') . ' [CSV]',
                'email'         => $fp['email'] ?? '',
                'score'         => (int)($fp['score'] ?? 0),
                'discount_code' => $fp['discount_code'] ?? '',
                'ip'            => $fp['ip'] ?? '',
                'created_at'    => $fp['played_at'] ?? '',
            ];
        }
    }

    $lastDbLog = '';
    $logFile = __DIR__ . '/data/db_error.log';
    if (is_file($logFile)) {
        $lines = @file($logFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (!empty($lines)) {
            $lastDbLog = (string)end($lines);
        }
    }

    $subscribers = read_csv_rows(__DIR__ . '/data/subscribers.csv');

    // CSV Export
    if (isset($_GET['export'])) {
        $type = $_GET['export'];
        if ($type === 'players') {
            header('Content-Type: text/csv; charset=utf-8');
            header('Content-Disposition: attachment; filename="qeematwise-game-players-' . date('Y-m-d') . '.csv"');
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Name', 'Email', 'Score', 'Discount Code', 'IP', 'Played At']);
            foreach ($players as $p) {
                fputcsv($out, [$p['id'], $p['name'], $p['email'], $p['score'], $p['discount_code'], $p['ip'], $p['created_at']]);
            }
            fclose($out);
            exit;
        }
        if ($type === 'subscribers') {
            header('Content-Type: text/csv; charset=utf-8');
            header('Content-Disposition: attachment; filename="qeematwise-subscribers-' . date('Y-m-d') . '.csv"');
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Email', 'Interests', 'Subscribed At', 'IP']);
            foreach ($subscribers as $s) {
                fputcsv($out, [$s['email'] ?? '', $s['interests'] ?? '', $s['subscribed_at'] ?? '', $s['ip'] ?? '']);
            }
            fclose($out);
            exit;
        }
    }
}

$tab    = ($_GET['tab'] ?? 'players') === 'subscribers' ? 'subscribers' : 'players';
$search = trim((string)($_GET['q'] ?? ''));
$filter = ($_GET['filter'] ?? 'all') === 'winners' ? 'winners' : 'all';

$winnerCount = 0;
$topScore    = 0;
foreach ($players as $p) {
    $sc = (int)$p['score'];
    if ($sc > $topScore) $topScore = $sc;
    if (!empty($p['discount_code']) || $sc >= 500) $winnerCount++;
}

$filteredPlayers = array_values(array_filter($players, function ($p) use ($search, $filter) {
    if ($filter === 'winners' && empty($p['discount_code']) && (int)$p['score'] < 500) {
        return false;
    }
    if ($search !== '') {
        $hay = strtolower(($p['name'] ?? '') . ' ' . ($p['email'] ?? '') . ' ' . ($p['discount_code'] ?? ''));
        return strpos($hay, strtolower($search)) !== false;
    }
    return true;
}));

$filteredSubs = array_values(array_filter($subscribers, function ($s) use ($search) {
    if ($search === '') return true;
    $hay = strtolower(($s['email'] ?? '') . ' ' . ($s['interests'] ?? ''));
    return strpos($hay, strtolower($search)) !== false;
}));
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="noindex, nofollow">
  <title>QeematWise — Admin Panel</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Poppins:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    :root {
      --plum: #602D44;
      --plum-dark: #431D2F;
      --plum-soft: #F3E9EE;
      --tan: #BB916F;
      --tan-soft: #F5ECE4;
      --bg: #FAF6F2;
      --surface: #FFFFFF;
      --border: rgba(96, 45, 68, 0.14);
      --text: #2B1520;
      --muted: #6E5662;
      --ok: #257D5D;
      --err: #D93B4E;
    }
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Poppins', system-ui, sans-serif;
      background: var(--bg);
      color: var(--text);
      min-height: 100vh;
    }
    h1, h2, h3 { font-family: 'Fredoka', system-ui, sans-serif; color: var(--plum); margin: 0; }
    a { color: inherit; text-decoration: none; }

    /* Login */
    .login-wrap {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 20px;
    }
    .login-card {
      width: 100%;
      max-width: 390px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 22px;
      padding: 32px 28px;
      text-align: center;
      box-shadow: 0 18px 40px rgba(96, 45, 68, 0.1);
    }
    .login-card img { height: 50px; width: auto; margin-bottom: 14px; }
    .login-card p { color: var(--muted); font-size: .88rem; margin: 6px 0 20px; }
    .field {
      width: 100%;
      padding: 12px 16px;
      border-radius: 999px;
      border: 2px solid var(--border);
      font-family: inherit;
      font-size: .95rem;
      outline: none;
      margin-bottom: 12px;
    }
    .field:focus { border-color: var(--plum); }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      font-family: 'Fredoka', system-ui, sans-serif;
      font-weight: 600; font-size: .92rem;
      padding: 10px 20px; border-radius: 999px; border: 0; cursor: pointer;
      background: linear-gradient(135deg, var(--plum), var(--plum-dark));
      color: #fff;
      transition: transform .15s, opacity .15s;
    }
    .btn:hover { transform: translateY(-1px); }
    .btn-ghost {
      background: var(--surface);
      color: var(--plum);
      border: 1px solid var(--border);
    }
    .btn-ghost:hover { background: var(--plum-soft); }
    .err-msg { color: var(--err); font-size: .84rem; font-weight: 500; margin-top: 10px; }

    /* Dashboard */
    .shell { max-width: 1240px; margin: 0 auto; padding: 20px clamp(14px, 3vw, 28px) 48px; }
    .topbar {
      display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px;
      padding: 12px 20px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      box-shadow: 0 8px 24px rgba(96, 45, 68, 0.06);
      margin-bottom: 18px;
    }
    .topbar-left { display: flex; align-items: center; gap: 14px; }
    .topbar-left img { height: 42px; width: auto; }
    .topbar-right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .status-pill {
      font-size: .78rem; font-weight: 600;
      padding: 5px 12px; border-radius: 999px;
      display: inline-flex; align-items: center; gap: 6px;
    }
    .status-ok { background: #E6F6EF; color: var(--ok); }
    .status-err { background: #FDECEF; color: var(--err); }

    .banner {
      padding: 11px 16px; border-radius: 14px; font-size: .84rem; margin-bottom: 16px;
      border: 1px solid transparent;
    }
    .banner-warn { background: #FFF6E5; border-color: #E7C38A; color: #704B14; }
    .banner-err { background: #FDECEF; border-color: #F0B6BE; color: #8A1E2E; }

    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
      gap: 14px;
      margin-bottom: 18px;
    }
    .stat {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 16px 18px;
    }
    .stat small { display: block; color: var(--muted); font-size: .78rem; margin-bottom: 4px; }
    .stat strong { font-family: 'Fredoka', system-ui, sans-serif; font-size: 1.9rem; color: var(--plum); }
    .stat:nth-child(2) strong { color: var(--ok); }
    .stat:nth-child(4) strong { color: #9B714F; }

    .panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 18px;
      padding: 18px;
      box-shadow: 0 8px 24px rgba(96, 45, 68, 0.05);
    }
    .toolbar {
      display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px;
      margin-bottom: 16px;
    }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; }
    .tab {
      padding: 8px 16px; border-radius: 999px;
      font-family: 'Fredoka', system-ui, sans-serif; font-weight: 600; font-size: .92rem;
      background: var(--bg); color: var(--muted); border: 1px solid var(--border);
    }
    .tab.active { background: var(--plum); color: #fff; border-color: var(--plum); }

    .controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .search-input {
      padding: 8px 14px; border-radius: 999px; border: 1px solid var(--border);
      font-family: inherit; font-size: .85rem; outline: none; min-width: 200px;
    }
    .search-input:focus { border-color: var(--plum); }
    .filter-link {
      font-size: .8rem; font-weight: 600; padding: 7px 12px; border-radius: 999px;
      border: 1px solid var(--border); background: var(--bg); color: var(--muted);
    }
    .filter-link.active { background: var(--tan-soft); color: var(--plum); border-color: var(--tan); }

    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: .86rem; }
    th, td { text-align: left; padding: 11px 12px; border-bottom: 1px solid var(--border); }
    th {
      font-family: 'Fredoka', system-ui, sans-serif;
      font-weight: 600; color: var(--plum);
      background: var(--bg);
      white-space: nowrap;
    }
    tr:hover td { background: rgba(243, 233, 238, 0.35); }
    .badge {
      display: inline-block; padding: 2px 9px; border-radius: 999px;
      font-size: .75rem; font-weight: 600;
    }
    .badge-win { background: #E6F6EF; color: var(--ok); }
    .badge-none { background: var(--bg); color: var(--muted); }
    .badge-tag { background: var(--plum-soft); color: var(--plum); margin-right: 4px; }
    .empty { text-align: center; padding: 36px 16px; color: var(--muted); }
  </style>
</head>
<body>
<?php if (!$isAuthed): ?>
  <div class="login-wrap">
    <form class="login-card" method="post" action="admin.php">
      <img src="logo.png" alt="QeematWise">
      <h2>Admin Panel</h2>
      <p>Sign in to view game players, discount winners, and launch subscribers.</p>
      <input type="password" name="password" class="field" placeholder="Admin password" required autofocus>
      <button type="submit" class="btn" style="width:100%">Sign in</button>
      <?php if ($loginError !== ''): ?>
        <div class="err-msg"><?= e($loginError) ?></div>
      <?php endif; ?>
    </form>
  </div>
<?php else: ?>
  <div class="shell">
    <header class="topbar">
      <div class="topbar-left">
        <a href="index.html"><img src="logo.png" alt="QeematWise"></a>
        <h2>Admin Panel</h2>
      </div>
      <div class="topbar-right">
        <span class="status-pill <?= $dbConnected ? 'status-ok' : 'status-err' ?>">
          <?= $dbConnected ? '● MySQL Connected' : '● MySQL Not Connected' ?>
        </span>
        <a href="index.html" class="btn btn-ghost">View Site</a>
        <a href="admin.php?logout=1" class="btn btn-ghost">Logout</a>
      </div>
    </header>

    <?php if ($usingDefaultPass): ?>
      <div class="banner banner-warn">
        <strong>Security reminder:</strong> You are using the default admin password. Set <code>'admin_password'</code> inside <code>db_config.php</code> before going live.
      </div>
    <?php endif; ?>

    <?php if (!$dbConnected): ?>
      <div class="banner banner-err">
        <strong>MySQL connection error:</strong> <?= e($dbError) ?> — Check your credentials in <code>db_config.php</code>. Showing CSV fallback records if any exist.
      </div>
    <?php elseif (!empty($lastDbLog)): ?>
      <div class="banner banner-warn">
        <strong>Last DB log entry (<code>data/db_error.log</code>):</strong> <?= e($lastDbLog) ?>
      </div>
    <?php endif; ?>

    <section class="stats">
      <div class="stat">
        <small>Total Game Players</small>
        <strong><?= count($players) ?></strong>
      </div>
      <div class="stat">
        <small>10% Discount Winners (500+)</small>
        <strong><?= $winnerCount ?></strong>
      </div>
      <div class="stat">
        <small>Notify-Me Subscribers</small>
        <strong><?= count($subscribers) ?></strong>
      </div>
      <div class="stat">
        <small>Highest Score</small>
        <strong><?= $topScore ?></strong>
      </div>
    </section>

    <section class="panel">
      <div class="toolbar">
        <div class="tabs">
          <a href="admin.php?tab=players" class="tab <?= $tab === 'players' ? 'active' : '' ?>">
            🎮 Game Players (<?= count($players) ?>)
          </a>
          <a href="admin.php?tab=subscribers" class="tab <?= $tab === 'subscribers' ? 'active' : '' ?>">
            💌 Notify Subscribers (<?= count($subscribers) ?>)
          </a>
        </div>

        <form class="controls" method="get" action="admin.php">
          <input type="hidden" name="tab" value="<?= e($tab) ?>">
          <?php if ($tab === 'players'): ?>
            <input type="hidden" name="filter" value="<?= e($filter) ?>">
            <a href="admin.php?tab=players&filter=all&q=<?= urlencode($search) ?>" class="filter-link <?= $filter === 'all' ? 'active' : '' ?>">All</a>
            <a href="admin.php?tab=players&filter=winners&q=<?= urlencode($search) ?>" class="filter-link <?= $filter === 'winners' ? 'active' : '' ?>">500+ Winners</a>
          <?php endif; ?>
          <input type="search" name="q" value="<?= e($search) ?>" class="search-input" placeholder="Search name or email…">
          <button type="submit" class="btn btn-ghost">Search</button>
          <a href="admin.php?export=<?= e($tab) ?>" class="btn">⬇ Export CSV</a>
        </form>
      </div>

      <div class="table-wrap">
        <?php if ($tab === 'players'): ?>
          <?php if (empty($filteredPlayers)): ?>
            <div class="empty">No game players recorded yet.</div>
          <?php else: ?>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Score</th>
                  <th>Discount Code</th>
                  <th>IP</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                <?php foreach ($filteredPlayers as $i => $p): ?>
                  <tr>
                    <td><?= $i + 1 ?></td>
                    <td><strong><?= e((string)$p['name']) ?></strong></td>
                    <td><?= e((string)$p['email']) ?></td>
                    <td><strong><?= (int)$p['score'] ?></strong></td>
                    <td>
                      <?php if (!empty($p['discount_code'])): ?>
                        <span class="badge badge-win"><?= e((string)$p['discount_code']) ?> (10% OFF)</span>
                      <?php else: ?>
                        <span class="badge badge-none">—</span>
                      <?php endif; ?>
                    </td>
                    <td><?= e((string)($p['ip'] ?? '')) ?></td>
                    <td><?= e((string)($p['created_at'] ?? '')) ?></td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          <?php endif; ?>
        <?php else: ?>
          <?php if (empty($filteredSubs)): ?>
            <div class="empty">No notify-me subscribers yet.</div>
          <?php else: ?>
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Email</th>
                  <th>Interests</th>
                  <th>Subscribed At</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                <?php foreach ($filteredSubs as $i => $s): ?>
                  <tr>
                    <td><?= $i + 1 ?></td>
                    <td><strong><?= e((string)($s['email'] ?? '')) ?></strong></td>
                    <td>
                      <?php
                        $tags = array_filter(explode('|', (string)($s['interests'] ?? '')));
                        if (empty($tags)) {
                            echo '<span class="badge badge-none">All</span>';
                        } else {
                            foreach ($tags as $tg) {
                                echo '<span class="badge badge-tag">' . e(ucfirst($tg)) . '</span>';
                            }
                        }
                      ?>
                    </td>
                    <td><?= e((string)($s['subscribed_at'] ?? '')) ?></td>
                    <td><?= e((string)($s['ip'] ?? '')) ?></td>
                  </tr>
                <?php endforeach; ?>
              </tbody>
            </table>
          <?php endif; ?>
        <?php endif; ?>
      </div>
    </section>
  </div>
<?php endif; ?>
</body>
</html>
