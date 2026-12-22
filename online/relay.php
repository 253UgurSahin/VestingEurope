<?php
/* Vesting Europa: doorgeefluik voor samen spelen.
 *
 * Dit bestand kent het spel niet. Het geeft alleen berichten door tussen spelers die met dezelfde code in een kamer zitten.
 * Het spel zelf draait in de browser van wie de kamer opent (de gastheer).
 *
 * Werkt op gewone shared hosting met PHP 7.4 of nieuwer. Geen database en niets instellen: uploaden is genoeg.
 * Kamers staan in de tijdelijke map van de server en verdwijnen vanzelf na drie uur stilte. Er worden geen IP-adressen,
 * cookies of andere gegevens van spelers bewaard, alleen de naam die een speler zelf invult.
 *
 * Elke speler schrijft alleen zijn eigen bestanden (berichten met een oplopend nummer), dus spelers zitten elkaar nooit in de weg:
 *   kamer.json     wie er in de kamer zitten; sleutels staan er alleen als hash in
 *   p<nr>          laatste teken van leven (de tijd van het bestand) met wat de anderen van je zien
 *   x<nr>          eerste en laatste bericht dat er van deze speler nog ligt
 *   m<nr>-<teller> één bericht
 * Hetzelfde protocol staat in tools/server.js (voor thuis en voor de tests).
 */
declare(strict_types=1);

const VERSIE = 1;
const MAX_KAMERS = 200;            // tegelijk open op deze website
const MAX_SPELERS = 4;             // per kamer, met de gastheer erbij
const MAX_STIL = 10800;            // seconden zonder teken van leven: de kamer wordt opgeruimd
const MAX_BODY = 1600000;          // grootste aanvraag in bytes
const MAX_LIGT = [1 => 4000000];   // zoveel bytes mogen er van de gastheer blijven liggen
const MAX_LIGT_GAST = 262144;      // en van een gast
const MAX_LEES = 1200000;          // zoveel bytes per antwoord; is er meer, dan komt dat bij de volgende keer
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // geen I, O, 0 en 1: die lijken op elkaar

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function klaar(array $a): void { echo json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit; }
function nee(string $w, int $http = 200): void { http_response_code($http); klaar(['ok' => 0, 'why' => $w]); }
function map_basis(): string {
  // eigen map per website; lukt de tijdelijke map van de server niet, dan naast dit bestand
  $eigen = substr(hash('sha256', __DIR__), 0, 12);
  foreach ([getenv('VE_ONLINE_MAP') ?: null, rtrim(sys_get_temp_dir(), '/\\') . '/vesting-online-' . $eigen, __DIR__ . '/kamers'] as $m) {
    if (!$m) continue;
    if (is_dir($m) || @mkdir($m, 0700, true) || is_dir($m)) if (is_writable($m)) {
      if (strpos($m, __DIR__) === 0 && !is_file($m . '/.htaccess')) { @file_put_contents($m . '/.htaccess', "Require all denied\n"); @file_put_contents($m . '/index.html', ''); }
      return $m;
    }
  }
  nee('schijf', 500); return '';
}
// eerst helemaal schrijven en dan pas op zijn plek zetten: een lezer ziet nooit een half bestand
function schrijf(string $f, string $s): bool { $t = $f . '.' . bin2hex(random_bytes(4)); if (@file_put_contents($t, $s) !== strlen($s)) { @unlink($t); return false; } if (@rename($t, $f)) return true; @unlink($t); return false; }
function lees(string $f): ?string { $s = @file_get_contents($f); return $s === false ? null : $s; }
function kamer_map(string $code): string { return map_basis() . '/k' . substr(hash('sha256', 'kamer:' . $code), 0, 32); }
function kamer(string $map): ?array { $s = lees($map . '/kamer.json'); $k = $s === null ? null : json_decode($s, true); return is_array($k) && isset($k['p']) ? $k : null; }
function teller(string $map, int $i): array { $s = lees("$map/x$i"); if ($s === null) return [1, 0]; $a = explode(' ', $s); return [(int)$a[0], (int)($a[1] ?? 0)]; }
function wis(string $map): void { foreach (scandir($map) ?: [] as $f) if ($f !== '.' && $f !== '..') @unlink("$map/$f"); @rmdir($map); }
function naam($s): string { $s = is_string($s) ? preg_replace('/[\x00-\x1F\x7F<>&"\'`\\\\]+/u', '', $s) : ''; $s = trim((string)$s); return preg_match('/^.{1,16}/us', $s, $m) ? trim($m[0]) : 'Speler'; }
// een kamer aanpassen (iemand komt erbij of gaat weg): één tegelijk
function op_slot(string $map, callable $f): void { $h = @fopen("$map/slot", 'c'); if (!$h) nee('weg'); flock($h, LOCK_EX); try { $f(); } finally { flock($h, LOCK_UN); fclose($h); } }
function opruimen(string $basis): int {
  $n = 0; foreach (scandir($basis) ?: [] as $d) { if (!preg_match('/^k[0-9a-f]{32}$/', $d)) continue; $t = 0; foreach (["$basis/$d/p1", "$basis/$d/kamer.json"] as $f) $t = max($t, (int)@filemtime($f)); if (time() - $t > MAX_STIL) wis("$basis/$d"); else $n++; }
  return $n;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') nee('post', 405);
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) nee('soort', 415);   // een formulier op een andere website kan dit niet sturen
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_BODY) nee('groot', 413);
$q = json_decode((string)file_get_contents('php://input', false, null, 0, MAX_BODY + 1), true);
if (!is_array($q)) nee('json', 400);
$a = $q['a'] ?? '';

if ($a === 'hoi') klaar(['ok' => 1, 'v' => VERSIE]);

if ($a === 'maak') {
  $basis = map_basis(); if (opruimen($basis) >= MAX_KAMERS) nee('druk');
  for ($i = 0; $i < 20; $i++) {
    $code = ''; for ($j = 0; $j < 6; $j++) $code .= LETTERS[random_int(0, strlen(LETTERS) - 1)];
    $map = kamer_map($code); if (!@mkdir($map, 0700)) continue;
    $tok = bin2hex(random_bytes(16));
    if (!schrijf("$map/kamer.json", (string)json_encode(['n' => 2, 'dicht' => 0, 'p' => [1 => ['n' => naam($q['nm'] ?? ''), 'k' => hash('sha256', $tok)]]], JSON_UNESCAPED_UNICODE)) || !schrijf("$map/p1", '{}')) { wis($map); nee('schijf', 500); }
    klaar(['ok' => 1, 'code' => $code, 'tok' => $tok, 'id' => 1]);
  }
  nee('druk');
}

$code = strtoupper((string)(is_string($q['code'] ?? null) ? $q['code'] : ''));
if (!preg_match('/^[' . LETTERS . ']{6}$/', $code)) nee('weg');
$map = kamer_map($code); if (!is_dir($map)) nee('weg');

if ($a === 'mee') {
  $uit = null;
  op_slot($map, function () use ($map, $q, &$uit) {
    $k = kamer($map); if (!$k) { $uit = 'weg'; return; } if (!empty($k['dicht'])) { $uit = 'dicht'; return; }
    // wie al minuten weg is maakt plaats voor een nieuwe speler
    if (count($k['p']) >= MAX_SPELERS) foreach ($k['p'] as $i => $p) if ($i != 1 && time() - (int)@filemtime("$map/p$i") > 120) { unset($k['p'][$i]); break; }
    if (count($k['p']) >= MAX_SPELERS) { $uit = 'vol'; return; }
    $id = (int)$k['n']; $k['n'] = $id + 1; $tok = bin2hex(random_bytes(16)); $k['p'][$id] = ['n' => naam($q['nm'] ?? ''), 'k' => hash('sha256', $tok)];
    if (!schrijf("$map/p$id", '{}') || !schrijf("$map/kamer.json", (string)json_encode($k, JSON_UNESCAPED_UNICODE))) { $uit = 'schijf'; return; }
    $uit = ['ok' => 1, 'tok' => $tok, 'id' => $id];
  });
  is_array($uit) ? klaar($uit) : nee((string)$uit);
}

// vanaf hier: alleen voor wie in de kamer zit
$k = kamer($map); if (!$k) nee('weg');
$ik = 0; $hash = hash('sha256', is_string($q['tok'] ?? null) ? $q['tok'] : ''); foreach ($k['p'] as $i => $p) if (hash_equals((string)$p['k'], $hash)) $ik = (int)$i;
if (!$ik) nee('weg');

if ($a === 'weg') {   // zelf weggaan; de gastheer kan ook een gast wegsturen, en met de gastheer gaat de kamer dicht
  $wie = $ik === 1 && isset($q['i']) ? (int)$q['i'] : $ik;
  op_slot($map, function () use ($map, $wie) {
    $k = kamer($map); if (!$k) return; if ($wie === 1) $k['dicht'] = 1; else unset($k['p'][$wie]);
    schrijf("$map/kamer.json", (string)json_encode($k, JSON_UNESCAPED_UNICODE));
    foreach (scandir($map) ?: [] as $f) if ($wie === 1 ? $f[0] === 'm' : preg_match('/^(p|x|m)' . $wie . '(-|$)/', $f)) @unlink("$map/$f");
  });
  klaar(['ok' => 1]);
}
if ($a !== 'sync') nee('wat', 400);
if (!empty($k['dicht'])) nee('dicht');

// 1. mijn nieuwe berichten opslaan, en wat iedereen al heeft weggooien
[$eerst, $laatst] = teller($map, $ik); $oud = [$eerst, $laatst];
$weg = isset($q['d']) ? (int)$q['d'] : 0; while ($eerst < $weg && $eerst <= $laatst) @unlink("$map/m$ik-" . $eerst++);
if (!empty($q['o']) && is_array($q['o'])) {
  $ligt = 0; for ($s = $eerst; $s <= $laatst; $s++) $ligt += (int)@filesize("$map/m$ik-$s");
  foreach ($q['o'] as $b) {
    if (!is_array($b) || !is_int($b[0] ?? null) || !is_string($b[1] ?? null) || $b[0] < 1) nee('bericht', 400);
    if ($b[0] <= $laatst) continue;   // dubbel verstuurd na een haperende verbinding
    if (($ligt += strlen($b[1])) > (MAX_LIGT[$ik] ?? MAX_LIGT_GAST)) nee('groot');
    if ($b[0] > $laatst + 1 || $laatst < $eerst) { for ($s = $eerst; $s <= $laatst; $s++) @unlink("$map/m$ik-$s"); $eerst = $b[0]; }
    if (!schrijf("$map/m$ik-" . $b[0], $b[1])) nee('schijf', 500);
    $laatst = $b[0];
  }
}
if ($oud !== [$eerst, $laatst]) schrijf("$map/x$ik", "$eerst $laatst");

// 2. teken van leven, met wat de anderen van mij zien
$zie = json_encode($q['s'] ?? new stdClass(), JSON_UNESCAPED_UNICODE); if (!is_string($zie) || strlen($zie) > 400) $zie = '{}';
if (lees("$map/p$ik") === $zie) @touch("$map/p$ik"); else schrijf("$map/p$ik", $zie);

// 3. berichten van de anderen: de gastheer leest alle gasten, een gast leest de gastheer
$in = []; $meer = 0; $som = 0;
foreach ($ik === 1 ? array_diff(array_keys($k['p']), [1]) : [1] as $j) {
  $j = (int)$j; $van = $ik === 1 ? (int)($q['n'][$j] ?? 0) : (int)($q['n'] ?? 0); [$f, $l] = teller($map, $j);
  for ($s = max($van + 1, $f); $s <= $l; $s++) { if ($som > MAX_LEES) { $meer = 1; break 2; } $b = lees("$map/m$j-$s"); if ($b === null) continue; $som += strlen($b); $in[] = [$j, $s, $b]; }
}

// 4. wie zijn er, en hoelang is het geleden dat ik iets van ze hoorde
clearstatcache(); $wie = [];
foreach ($k['p'] as $i => $p) { $z = $i == $ik ? null : json_decode(lees("$map/p$i") ?? '{}'); $wie[] = [(int)$i, $p['n'], max(0, time() - (int)@filemtime("$map/p$i")), $z]; }
klaar(['ok' => 1, 'i' => $in, 'p' => $wie, 'l' => $laatst] + ($meer ? ['m' => 1] : []));
