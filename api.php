<?php
// MSIMS - API penjana lesen (license.msims.tech).
// Pelayan TIDAK menyimpan kunci rahsia dalam bentuk terbuka dan tidak boleh menandatangani lesen:
// ia hanya menyimpan salinan kunci yang disulitkan dengan kata laluan pemilik, serta daftar lesen.
declare(strict_types=1);

const KUNCI_AWAM = '30cd0721020cb24125bde8673a55d446e196197ac124e8a88f581788cbaa1af5';
const HOS_DIBENAR = 'license.msims.tech';
const SESI_MAKS = 43200;          // 12 jam
const PENGAWAL = "<?php http_response_code(404); exit; ?>\n";
const AB32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
// Akaun staf: hanya lesen KEKAL, satu lesen bagi satu PC, dalam had ini bagi setiap pengaktifan oleh pemilik.
const HAD_STAF = ['DRON' => 7, 'VRJERUT' => 2];
const HASH_MULA = 'd09eba48ab9b9690a7de61053d49790eb7f20518f939455c50bc51eb022be7ad';   // SHA-256 token sekali guna untuk akaun sementara pertama

function hantar(int $kod, array $d): void
{
    http_response_code($kod);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex, nofollow, noarchive, nosnippet');
    echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// ---------- permintaan ----------
$hos = strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
$setempat = preg_match('/^(localhost|127\.0\.0\.1)(:\d+)?$/', $hos) === 1 && getenv('MSIMS_LESEN_UJI') === '1';
$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
if (!$setempat && $hos !== HOS_DIBENAR) hantar(400, ['ralat' => 'hos']);
if (!$setempat && !$https) hantar(400, ['ralat' => 'https']);
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') hantar(405, ['ralat' => 'kaedah']);
if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'msims-lesen') hantar(403, ['ralat' => 'asal']);
$asal = (string)($_SERVER['HTTP_ORIGIN'] ?? '');
if ($asal !== '' && $asal !== ($https ? 'https' : 'http') . '://' . $hos) hantar(403, ['ralat' => 'asal']);
if (!function_exists('sodium_crypto_sign_verify_detached')) hantar(500, ['ralat' => 'sodium']);

$mentah = file_get_contents('php://input', false, null, 0, 4 * 1024 * 1024);
$masuk = json_decode($mentah === false || $mentah === '' ? '{}' : $mentah, true);
if (!is_array($masuk)) hantar(400, ['ralat' => 'json']);
$aksi = (string)($_GET['a'] ?? '');

// ---------- storan (di luar public_html; setiap fail berpengawal supaya tidak boleh dibaca melalui web) ----------
function dir_data(): string
{
    static $d = null;
    if ($d !== null) return $d;
    $uji = getenv('MSIMS_LESEN_DATA');
    $akar = rtrim((string)($_SERVER['DOCUMENT_ROOT'] ?? __DIR__), '/');
    $calon = $uji ? [$uji] : [dirname($akar) . '/msims_lesen_data', __DIR__ . '/_data'];
    foreach ($calon as $c) {
        if ((is_dir($c) || @mkdir($c, 0700, true)) && is_writable($c)) {
            if (!is_file("$c/.htaccess")) @file_put_contents("$c/.htaccess", "<IfModule mod_authz_core.c>\nRequire all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\nDeny from all\n</IfModule>\n");
            if (!is_dir("$c/sesi")) @mkdir("$c/sesi", 0700);
            return $d = $c;
        }
    }
    hantar(500, ['ralat' => 'storan']);
    return '';
}
function baca(string $n, $lalai)
{
    $p = dir_data() . "/$n.php";
    if (!is_file($p)) return $lalai;
    $s = @file_get_contents($p);
    if ($s === false || strlen($s) < strlen(PENGAWAL)) return $lalai;
    $j = json_decode(substr($s, strlen(PENGAWAL)), true);
    return is_array($j) ? $j : $lalai;
}
function tulis(string $n, array $d): void
{
    $p = dir_data() . "/$n.php";
    $t = dir_data() . "/$n." . bin2hex(random_bytes(6)) . '.tmp.php';
    if (@file_put_contents($t, PENGAWAL . json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX) === false || !@rename($t, $p)) {
        @unlink($t);
        hantar(500, ['ralat' => 'storan']);
    }
}
function dengan_kunci(callable $f)
{
    $fp = fopen(dir_data() . '/kunci.lock', 'c');
    if ($fp === false) hantar(500, ['ralat' => 'storan']);
    flock($fp, LOCK_EX);
    try { return $f(); } finally { flock($fp, LOCK_UN); fclose($fp); }
}

// ---------- had cubaan ----------
function ip(): string { return substr((string)($_SERVER['REMOTE_ADDR'] ?? '?'), 0, 64); }
function had_semak(): void
{
    $h = baca('had', []); $kini = time();
    foreach ([ip(), '*'] as $k) {
        $hingga = (int)($h[$k]['kunci'] ?? 0);
        if ($hingga > $kini) hantar(429, ['ralat' => 'had', 'tunggu' => $hingga - $kini]);
    }
}
function had_gagal(): void
{
    dengan_kunci(function () {
        $h = baca('had', []); $kini = time();
        foreach ([[ip(), 8, 900], ['*', 40, 3600]] as $x) {
            $e = $h[$x[0]] ?? ['n' => 0, 't' => $kini, 'kunci' => 0];
            if ($kini - (int)$e['t'] > $x[2]) $e = ['n' => 0, 't' => $kini, 'kunci' => 0];
            $e['n']++;
            if ($e['n'] >= $x[1]) $e = ['n' => 0, 't' => $kini, 'kunci' => $kini + 900];
            $h[$x[0]] = $e;
        }
        foreach ($h as $k => $e) if ($k !== '*' && $kini - (int)$e['t'] > 7200 && (int)$e['kunci'] < $kini) unset($h[$k]);
        tulis('had', $h);
    });
}
function had_berjaya(): void
{
    dengan_kunci(function () { $h = baca('had', []); if (isset($h[ip()])) { unset($h[ip()]); tulis('had', $h); } });
}

// ---------- sesi ----------
ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
ini_set('session.gc_maxlifetime', (string)SESI_MAKS);
session_save_path(dir_data() . '/sesi');
session_name('msimslesen');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => !$setempat, 'httponly' => true, 'samesite' => 'Strict']);
session_start();
function sudah_log(): bool { return isset($_SESSION['log']) && time() - (int)$_SESSION['log'] < SESI_MAKS; }
function peranan(): string { return sudah_log() ? (string)($_SESSION['peranan'] ?? 'pemilik') : ''; }
function wajib_pemilik(): void { if (peranan() !== 'pemilik') hantar(401, ['ralat' => 'sesi']); }
function tamat_sesi(): void { $_SESSION = []; session_destroy(); hantar(401, ['ralat' => 'sesi']); }

// ---------- pengesahan ----------
function b64($s) { $b = is_string($s) ? base64_decode($s, true) : false; return $b === false ? '' : $b; }
function blob_bersih($o)
{
    if (!is_array($o) || ($o['format'] ?? '') !== 'MSIMS-KUNCI-1' || isset($o['rahsia'])) return null;
    $awam = strtolower((string)($o['awam'] ?? ''));
    $e = $o['enc'] ?? null;
    if ($awam !== KUNCI_AWAM || !is_array($e)) return null;
    $iter = $e['iter'] ?? 0;
    if (!is_int($iter) || $iter < 100000 || $iter > 5000000) return null;
    if (strlen(b64($e['garam'] ?? '')) < 8 || strlen(b64($e['iv'] ?? '')) !== 12) return null;
    $data = b64($e['data'] ?? '');
    if (strlen($data) < 32 || strlen($data) > 128) return null;
    return ['format' => 'MSIMS-KUNCI-1', 'awam' => $awam,
        'enc' => ['garam' => (string)$e['garam'], 'iv' => (string)$e['iv'], 'iter' => $iter, 'data' => (string)$e['data']],
        'dicipta' => substr((string)($o['dicipta'] ?? ''), 0, 40)];
}
function b32_nyahkod(string $s): string
{
    $s = strtr(strtoupper($s), ['O' => '0', 'I' => '1', 'L' => '1', '-' => '', ' ' => '', "\r" => '', "\n" => '', "\t" => '']);
    $out = ''; $buf = 0; $bit = 0;
    for ($i = 0, $n = strlen($s); $i < $n; $i++) {
        $v = strpos(AB32, $s[$i]);
        if ($v === false) return '';
        $buf = (($buf << 5) | $v) & 0xFFFF; $bit += 5;
        if ($bit >= 8) { $out .= chr(($buf >> ($bit - 8)) & 0xFF); $bit -= 8; }
    }
    return $out;
}
function lesen_sah(string $kunci, string $id): bool
{
    if (strlen($kunci) > 260 || stripos($kunci, 'MSIMS-') !== 0) return false;
    $b = b32_nyahkod(substr($kunci, 6));
    if (strlen($b) < 89) return false;
    $d = substr($b, 0, 25); $tt = substr($b, 25, 64);
    if (strtoupper(bin2hex(substr($d, 13, 4))) !== $id) return false;
    return sodium_crypto_sign_verify_detached($tt, $d, hex2bin(KUNCI_AWAM));
}
function teks($v, int $n): string
{
    if (!is_scalar($v)) return '';
    $s = trim(preg_replace('/[\x00-\x1F\x7F]/u', ' ', (string)$v) ?? '');
    return function_exists('mb_substr') ? mb_substr($s, 0, $n) : substr($s, 0, $n);
}
function rekod_bersih($r)
{
    if (!is_array($r)) return null;
    $id = strtoupper(teks($r['id'] ?? '', 8));
    $kunci = strtoupper(teks($r['kunci'] ?? '', 260));
    if (!preg_match('/^[0-9A-F]{8}$/', $id) || !lesen_sah($kunci, $id)) return null;
    $jenis = strtoupper(teks($r['jenis'] ?? '', 12));
    return ['dijana' => teks($r['dijana'] ?? '', 40), 'produk' => strtoupper(teks($r['produk'] ?? '', 24)),
        'jenis' => in_array($jenis, ['KEKAL', 'TEMPOH', 'PERCUBAAN', 'TERSUAI'], true) ? $jenis : null,
        'pelanggan' => teks($r['pelanggan'] ?? '', 120), 'idMesin' => teks($r['idMesin'] ?? '', 24), 'tamat' => teks($r['tamat'] ?? '', 12),
        'had' => teks($r['had'] ?? '', 16), 'id' => $id, 'catatan' => teks($r['catatan'] ?? '', 200), 'kunci' => $kunci];
}

function nama_bersih($v)
{
    $n = strtolower(trim(is_string($v) ? $v : ''));
    return preg_match('/^[a-z0-9._-]{3,32}$/', $n) ? $n : null;
}
function rahsia_pelayan(): string   // untuk garam olok-olok, supaya nama pengguna tidak boleh diteka melalui API
{
    return dengan_kunci(function () {
        $r = baca('rahsia', null);
        if (!is_array($r) || strlen(b64($r['k'] ?? '')) !== 32) { $r = ['k' => base64_encode(random_bytes(32))]; tulis('rahsia', $r); }
        return b64($r['k']);
    });
}

// ---------- akaun staf: pelayan menandatangani lesen kekal dalam had yang ditetapkan ----------
function buang(string $n): void { $p = dir_data() . "/$n.php"; if (is_file($p)) @unlink($p); }
function b32_kod(string $b): string
{
    $s = ''; $buf = 0; $bit = 0;
    for ($i = 0, $n = strlen($b); $i < $n; $i++) {
        $buf = (($buf << 8) | ord($b[$i])) & 0xFFFF; $bit += 8;
        while ($bit >= 5) { $s .= AB32[($buf >> ($bit - 5)) & 31]; $bit -= 5; }
    }
    if ($bit > 0) $s .= AB32[($buf << (5 - $bit)) & 31];
    return $s;
}
function id_mesin_nyahkod($v)   // "XXXX-XXXX-XXXX-XXXX-X" -> [10 bait, teks paparan] atau null
{
    $t = strtr(preg_replace('/[^0-9A-Z]/', '', strtoupper(is_string($v) ? $v : '')) ?? '', ['O' => '0', 'I' => '1', 'L' => '1']);
    if (strlen($t) !== 17) return null;
    $b = b32_nyahkod(substr($t, 0, 16));
    if (strlen($b) !== 10 || AB32[ord(hash('sha256', $b, true)[0]) & 31] !== $t[16]) return null;
    return [$b, substr($t, 0, 4) . '-' . substr($t, 4, 4) . '-' . substr($t, 8, 4) . '-' . substr($t, 12, 4) . '-' . $t[16]];
}
function staf_enc_sah($e): bool
{
    return is_array($e) && strlen(b64($e['garam'] ?? '')) === 16 && strlen(b64($e['iv'] ?? '')) === 12 && strlen(b64($e['data'] ?? '')) === 48;
}
function staf_buka(array $enc, string $kunciHex)   // -> kunci tandatangan (64 bait) atau null
{
    $k = hex2bin($kunciHex); $mentah = b64($enc['data']); $iv = b64($enc['iv']);
    if (function_exists('openssl_decrypt')) $benih = openssl_decrypt(substr($mentah, 0, 32), 'aes-256-gcm', $k, OPENSSL_RAW_DATA, $iv, substr($mentah, 32));
    elseif (function_exists('sodium_crypto_aead_aes256gcm_is_available') && sodium_crypto_aead_aes256gcm_is_available()) $benih = sodium_crypto_aead_aes256gcm_decrypt($mentah, '', $iv, $k);
    else hantar(500, ['ralat' => 'openssl']);
    if (!is_string($benih) || strlen($benih) !== 32) return null;
    $pasang = sodium_crypto_sign_seed_keypair($benih);
    sodium_memzero($benih);
    if (!hash_equals(KUNCI_AWAM, bin2hex(sodium_crypto_sign_publickey($pasang)))) return null;
    return sodium_crypto_sign_secretkey($pasang);
}
function staf_rekod(array $daftar, string $kitar): array
{
    $r = [];
    foreach ($daftar as $x) if (($x['oleh'] ?? '') === 'staf' && ($x['kitar'] ?? '') === $kitar) $r[] = $x;
    return $r;
}
function staf_ringkas(array $s, array $daftar): array
{
    $rekod = staf_rekod($daftar, (string)$s['kitar']); $guna = [];
    foreach (HAD_STAF as $k => $n) $guna[$k] = 0;
    foreach ($rekod as $x) if (isset($guna[$x['produk']])) $guna[$x['produk']]++;
    return ['had' => HAD_STAF, 'guna' => $guna, 'rekod' => $rekod];
}
function wajib_staf(): array    // sesi staf mesti sepadan dengan pengaktifan semasa
{
    if (peranan() !== 'staf') hantar(401, ['ralat' => 'sesi']);
    $s = baca('staf', null);
    if (!is_array($s) || !hash_equals((string)$s['kitar'], (string)($_SESSION['kitar'] ?? ''))) tamat_sesi();
    return $s;
}

// ---------- tindakan ----------
if ($aksi === 'status') {
    hantar(200, ['ok' => true, 'log' => sudah_log()]);
}
if ($aksi === 'pra') {      // garam pengesahan bagi nama pengguna (garam olok-olok yang tetap jika nama tidak wujud)
    had_semak();
    $nama = nama_bersih($masuk['nama'] ?? null);
    if ($nama === null) hantar(422, ['ralat' => 'nama']);
    $a = baca('akaun', null); $st = baca('staf', null);
    if (is_array($a) && hash_equals((string)($a['nama'] ?? ''), $nama)) $garam = (string)$a['garam'];
    elseif (is_array($st) && hash_equals((string)($st['nama'] ?? ''), $nama)) $garam = (string)$st['garam'];
    else $garam = base64_encode(substr(hash_hmac('sha256', 'garam|' . $nama, rahsia_pelayan(), true), 0, 16));
    hantar(200, ['ok' => true, 'garam' => $garam]);
}
if ($aksi === 'mula') {     // akaun sementara pertama: hanya apabila belum ada akaun, dan hanya dengan token sekali guna
    had_semak();
    $nama = nama_bersih($masuk['nama'] ?? null); $auth = (string)($masuk['auth'] ?? ''); $garam = (string)($masuk['garam'] ?? '');
    if (!hash_equals(HASH_MULA, hash('sha256', (string)($masuk['token'] ?? '')))) { had_gagal(); hantar(403, ['ralat' => 'token']); }
    if ($nama === null || !preg_match('/^[0-9a-f]{64}$/', $auth) || strlen(b64($garam)) !== 16) hantar(422, ['ralat' => 'data']);
    $ok = dengan_kunci(function () use ($nama, $garam, $auth) {
        if (baca('akaun', null) !== null) return false;
        tulis('akaun', ['v' => 2, 'nama' => $nama, 'garam' => $garam, 'hash' => password_hash($auth, PASSWORD_DEFAULT), 'blob' => null, 'sementara' => true, 'dikemas' => gmdate('c')]);
        return true;
    });
    if (!$ok) hantar(409, ['ralat' => 'sudah']);
    hantar(200, ['ok' => true]);
}
if ($aksi === 'cabaran') {
    had_semak();
    $n = base64_encode(random_bytes(32));
    $_SESSION['cabaran'] = ['n' => $n, 't' => time()];
    hantar(200, ['ok' => true, 'nonce' => $n]);
}
if ($aksi === 'sedia') {   // tetapkan / tukar nama pengguna & kata laluan: hanya pemegang kunci rahsia boleh (tandatangan cabaran)
    had_semak();
    $c = $_SESSION['cabaran'] ?? null; unset($_SESSION['cabaran']);
    $nonce = (string)($masuk['nonce'] ?? ''); $auth = (string)($masuk['auth'] ?? ''); $garam = (string)($masuk['garam'] ?? '');
    $nama = nama_bersih($masuk['nama'] ?? null);
    $blob = blob_bersih($masuk['blob'] ?? null); $tt = b64($masuk['tandatangan'] ?? '');
    if (!is_array($c) || !hash_equals((string)$c['n'], $nonce) || time() - (int)$c['t'] > 300) hantar(400, ['ralat' => 'cabaran']);
    if ($nama === null) hantar(422, ['ralat' => 'nama']);
    $st = baca('staf', null);
    if (is_array($st) && hash_equals((string)$st['nama'], $nama)) hantar(422, ['ralat' => 'nama_sama']);
    if ($blob === null || !preg_match('/^[0-9a-f]{64}$/', $auth) || strlen(b64($garam)) !== 16 || strlen($tt) !== 64) hantar(422, ['ralat' => 'data']);
    $mesej = "MSIMS-LESEN-SEDIA\n$nonce\n$nama\n$auth\n" . $blob['enc']['data'];
    if (!sodium_crypto_sign_verify_detached($tt, $mesej, hex2bin(KUNCI_AWAM))) { had_gagal(); hantar(403, ['ralat' => 'tandatangan']); }
    dengan_kunci(function () use ($nama, $garam, $auth, $blob) {
        tulis('akaun', ['v' => 2, 'nama' => $nama, 'garam' => $garam, 'hash' => password_hash($auth, PASSWORD_DEFAULT), 'blob' => $blob, 'sementara' => false, 'dikemas' => gmdate('c')]);
    });
    had_berjaya();
    session_regenerate_id(true);
    $_SESSION['log'] = time(); $_SESSION['peranan'] = 'pemilik'; unset($_SESSION['kitar']);
    hantar(200, ['ok' => true]);
}
if ($aksi === 'masuk') {
    had_semak();
    $a = baca('akaun', null); $st = baca('staf', null);
    $nama = nama_bersih($masuk['nama'] ?? null); $auth = (string)($masuk['auth'] ?? '');
    $sah = $nama !== null && preg_match('/^[0-9a-f]{64}$/', $auth) === 1;
    $olok = '$2y$10$abcdefghijklmnopqrstuuJ8Gq0s2iZQ9o1b8XvG0rXqkq7p0V1y2';
    // kedua-dua semakan hash sentiasa dijalankan supaya masa jawapan tidak mendedahkan nama pengguna yang wujud
    $pemilikOk = password_verify($sah ? $auth : 'x', is_array($a) ? (string)$a['hash'] : $olok) && $sah && is_array($a) && hash_equals((string)($a['nama'] ?? ''), $nama);
    $stafOk = password_verify($sah ? $auth : 'x', is_array($st) ? (string)$st['hash'] : $olok) && $sah && is_array($st) && hash_equals((string)($st['nama'] ?? ''), $nama);
    if (!$pemilikOk && !$stafOk) { had_gagal(); hantar(401, ['ralat' => 'laluan']); }
    had_berjaya();
    session_regenerate_id(true);
    $_SESSION['log'] = time();
    if ($pemilikOk) {
        $_SESSION['peranan'] = 'pemilik'; unset($_SESSION['kitar']);
        hantar(200, ['ok' => true, 'peranan' => 'pemilik', 'nama' => $a['nama'], 'blob' => $a['blob'] ?? null, 'sementara' => !empty($a['sementara'])]);
    }
    $_SESSION['peranan'] = 'staf'; $_SESSION['kitar'] = (string)$st['kitar'];
    hantar(200, ['ok' => true, 'peranan' => 'staf', 'nama' => $st['nama'], 'garamEnc' => $st['enc']['garam']] + staf_ringkas($st, baca('daftar', [])));
}
if ($aksi === 'keluar') {
    $_SESSION = [];
    session_destroy();
    hantar(200, ['ok' => true]);
}
if ($aksi === 'daftar') {
    wajib_pemilik();
    hantar(200, ['ok' => true, 'rekod' => array_values(baca('daftar', []))]);
}
if ($aksi === 'tambah') {   // satu rekod atau beberapa (pulih sandaran); hanya lesen bertandatangan sah diterima
    wajib_pemilik();
    $senarai = $masuk['rekod'] ?? null;
    if (is_array($senarai) && isset($senarai['id'])) $senarai = [$senarai];
    if (!is_array($senarai) || count($senarai) > 5000) hantar(422, ['ralat' => 'data']);
    $baru = [];
    foreach ($senarai as $r) { $b = rekod_bersih($r); if ($b !== null) $baru[$b['id']] = $b; }
    if (!$baru) hantar(422, ['ralat' => 'data']);
    $tambah = dengan_kunci(function () use ($baru) {
        $d = baca('daftar', []); $ada = []; $n = 0;
        foreach ($d as $r) $ada[$r['id']] = true;
        foreach ($baru as $id => $r) if (!isset($ada[$id])) { array_unshift($d, $r); $n++; }
        if ($n) tulis('daftar', array_slice($d, 0, 50000));
        return $n;
    });
    hantar(200, ['ok' => true, 'tambah' => $tambah, 'diterima' => count($baru)]);
}
if ($aksi === 'staf_info') {    // pemilik: status akaun staf
    wajib_pemilik();
    $st = baca('staf', null);
    if (!is_array($st)) hantar(200, ['ok' => true, 'ada' => false, 'had' => HAD_STAF]);
    $r = staf_ringkas($st, baca('daftar', []));
    hantar(200, ['ok' => true, 'ada' => true, 'nama' => $st['nama'], 'had' => $r['had'], 'guna' => $r['guna'], 'dikemas' => $st['dikemas'] ?? '']);
}
if ($aksi === 'staf_sedia') {   // pemilik: aktifkan akaun staf (had baharu). Perlu sesi pemilik DAN tandatangan kunci rahsia.
    wajib_pemilik();
    had_semak();
    $c = $_SESSION['cabaran'] ?? null; unset($_SESSION['cabaran']);
    $nonce = (string)($masuk['nonce'] ?? ''); $auth = (string)($masuk['auth'] ?? ''); $garam = (string)($masuk['garam'] ?? '');
    $nama = nama_bersih($masuk['nama'] ?? null); $enc = $masuk['enc'] ?? null; $tt = b64($masuk['tandatangan'] ?? '');
    if (!is_array($c) || !hash_equals((string)$c['n'], $nonce) || time() - (int)$c['t'] > 300) hantar(400, ['ralat' => 'cabaran']);
    if ($nama === null) hantar(422, ['ralat' => 'nama']);
    $a = baca('akaun', null);
    if (is_array($a) && hash_equals((string)($a['nama'] ?? ''), $nama)) hantar(422, ['ralat' => 'nama_sama']);
    if (!staf_enc_sah($enc) || !preg_match('/^[0-9a-f]{64}$/', $auth) || strlen(b64($garam)) !== 16 || strlen($tt) !== 64) hantar(422, ['ralat' => 'data']);
    $mesej = "MSIMS-LESEN-STAF\n$nonce\n$nama\n$auth\n" . $enc['data'];
    if (!sodium_crypto_sign_verify_detached($tt, $mesej, hex2bin(KUNCI_AWAM))) { had_gagal(); hantar(403, ['ralat' => 'tandatangan']); }
    dengan_kunci(function () use ($nama, $garam, $auth, $enc) {
        tulis('staf', ['v' => 1, 'nama' => $nama, 'garam' => $garam, 'hash' => password_hash($auth, PASSWORD_DEFAULT),
            'enc' => ['garam' => (string)$enc['garam'], 'iv' => (string)$enc['iv'], 'data' => (string)$enc['data']],
            'kitar' => bin2hex(random_bytes(6)), 'dikemas' => gmdate('c')]);
    });
    hantar(200, ['ok' => true]);
}
if ($aksi === 'staf_buang') {   // pemilik: padam akaun staf dan salinan kunci staf di pelayan
    wajib_pemilik();
    dengan_kunci(function () { buang('staf'); });
    hantar(200, ['ok' => true]);
}
if ($aksi === 'staf_status') {
    $st = wajib_staf();
    hantar(200, ['ok' => true] + staf_ringkas($st, baca('daftar', [])));
}
if ($aksi === 'staf_jana') {    // staf: satu lesen KEKAL bagi satu PC, dalam had
    $st = wajib_staf();
    $produk = strtoupper(teks($masuk['produk'] ?? '', 24));
    if (!isset(HAD_STAF[$produk])) hantar(422, ['ralat' => 'produk']);
    $m = id_mesin_nyahkod($masuk['idMesin'] ?? null);
    if ($m === null) hantar(422, ['ralat' => 'mesin']);
    $kunciEnc = (string)($masuk['enc'] ?? '');
    if (!preg_match('/^[0-9a-f]{64}$/', $kunciEnc)) hantar(422, ['ralat' => 'data']);
    $label = teks($masuk['label'] ?? '', 120);
    $h = dengan_kunci(function () use ($st, $produk, $m, $kunciEnc, $label) {
        $d = baca('daftar', []); $n = 0;
        foreach (staf_rekod($d, (string)$st['kitar']) as $x) {
            if ($x['produk'] !== $produk) continue;
            if ($x['idMesin'] === $m[1]) return ['rekod' => $x, 'ulang' => true];     // PC sama: pulangkan lesen sedia ada
            $n++;
        }
        if ($n >= HAD_STAF[$produk]) return ['ralat' => 'habis'];
        $sk = staf_buka($st['enc'], $kunciEnc);
        if ($sk === null) return ['ralat' => 'kunci'];
        $id = random_bytes(4);
        $mula = 0;   // lesen kekal: tiada tarikh mula, supaya PC luar talian dengan jam yang salah tidak menolaknya
        $data = "\x01" . substr(hash('sha256', 'MSIMS-PRODUK:' . $produk, true), 0, 2) . $m[0] . $id
            . chr(($mula >> 8) & 0xFF) . chr($mula & 0xFF) . "\xFF\xFF" . "\x00\x00\x00" . "\x01";   // tiada tamat, tanpa had, bendera KEKAL
        $tt = sodium_crypto_sign_detached($data, $sk);
        sodium_memzero($sk);
        $r = ['dijana' => gmdate('Y-m-d\TH:i:s\Z'), 'produk' => $produk, 'jenis' => 'KEKAL', 'pelanggan' => $label, 'idMesin' => $m[1],
            'tamat' => 'Tiada', 'had' => 'Tanpa had', 'id' => strtoupper(bin2hex($id)), 'catatan' => 'Dijana oleh staf (' . $st['nama'] . ')',
            'kunci' => 'MSIMS-' . implode('-', str_split(b32_kod($data . $tt), 5)), 'oleh' => 'staf', 'kitar' => (string)$st['kitar']];
        if (!lesen_sah($r['kunci'], $r['id'])) return ['ralat' => 'kunci'];
        array_unshift($d, $r);
        tulis('daftar', array_slice($d, 0, 50000));
        return ['rekod' => $r, 'ulang' => false];
    });
    if (isset($h['ralat'])) hantar($h['ralat'] === 'habis' ? 409 : 403, ['ralat' => $h['ralat']]);
    hantar(200, ['ok' => true, 'lesen' => $h['rekod'], 'ulang' => $h['ulang']] + staf_ringkas($st, baca('daftar', [])));
}
hantar(404, ['ralat' => 'aksi']);
