<?php
/* Vesting Europa: doorgeefluik voor samen spelen.
 *
 * Dit bestand kent het spel niet. Het geeft alleen berichten door tussen spelers die met dezelfde code in een kamer zitten.
 * Het spel zelf draait in de browser van wie de kamer opent (de gastheer).
 *
 * Werkt op gewone shared hosting met PHP 7.4 of nieuwer. Geen database en niets instellen: uploaden is genoeg.
 * Kamers staan in de tijdelijke map van de server en verdwijnen vanzelf na drie uur stilte (een kwartier als er nooit iemand bij kwam).
 * Er worden geen IP-adressen, cookies of andere gegevens van spelers bewaard, alleen de naam die een speler zelf invult.
 *
 * Een kamer is een map k<nummer>; dat nummer is niet te raden en krijgt alleen wie binnen is. De code van zes tekens is er alleen om
 * binnen te komen: het bestand c<hash van de code> wijst naar de kamer. Stuurt de gastheer iemand weg, dan komt er een nieuwe code.
 * Elke speler schrijft alleen zijn eigen bestanden, dus spelers zitten elkaar nooit in de weg:
 *   kamer.json     wie er in de kamer zitten; sleutels en code staan er alleen als hash in
 *   p<nr>          laatste teken van leven (de tijd van het bestand) met wat de anderen van je zien
 *   x<nr>          eerste en laatste bericht dat er van deze speler nog ligt
 *   m<nr>-<teller> één bericht
 *   s<nr>, slot    sloten: twee aanvragen tegelijk van dezelfde speler wachten op elkaar
 * Hetzelfde protocol staat in tools/server.js (voor thuis en voor de tests).
 */
declare(strict_types=1);

const VERSIE = 1;
const MAX_KAMERS = 100;            // tegelijk open op deze website
const MAX_SPELERS = 4;             // per kamer, met de gastheer erbij
const MAX_KEER = 60;               // zo vaak mag er iemand bij een kamer komen
const MAX_STIL = 10800;            // seconden zonder teken van leven: de kamer wordt opgeruimd
const MAX_LEEG = 900;              // idem voor een kamer waar nog nooit iemand bij kwam
const MAX_DICHT = 300;             // zo lang horen de gasten nog dat de gastheer is gestopt
const MAX_BODY = 1600000;          // grootste aanvraag in bytes
const MAX_LIGT = 4000000;          // zoveel bytes mogen er van de gastheer blijven liggen
const MAX_LIGT_GAST = 262144;      // en van een gast
const MAX_BERICHTEN = 400;         // en zoveel berichten per speler
const MAX_PER_KEER = 200;          // zoveel berichten per aanvraag
const MAX_NR = 1000000000;         // hoogste berichtnummer
const MAX_LEES = 1200000;          // zoveel bytes per antwoord; is er meer, dan komt dat bij de volgende keer
const MIN_VRIJ = 100000000;        // zoveel schijfruimte blijft altijd vrij voor de rest van de website
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // geen I, O, 0 en 1: die lijken op elkaar

ini_set('display_errors', '0');
if (function_exists('set_time_limit')) @set_time_limit(15);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function klaar(array $a): void { echo json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit; }
function nee(string $w, int $http = 200): void { http_response_code($http); klaar(['ok' => 0, 'why' => $w]); }
// is deze map van ons? De tijdelijke map wordt soms door meer websites gedeeld: een ander kan hem klaargezet hebben om mee te lezen
function van_ons(string $m): bool {
  if (DIRECTORY_SEPARATOR === '\\') return true;
  if (function_exists('posix_geteuid')) $ik = posix_geteuid(); else { $t = @tempnam($m, 've'); if ($t === false) return false; $ik = @fileowner($t); @unlink($t); }
  return !is_link($m) && @fileowner($m) === $ik && (((int)@fileperms($m) & 0077) === 0 || @chmod($m, 0700));
}
function map_basis(): string {
  static $basis = null; if ($basis !== null) return $basis;
  // eigen map per website; lukt de tijdelijke map van de server niet, dan naast dit bestand
  $tmp = rtrim(sys_get_temp_dir(), '/\\') . '/vesting-online-' . substr(hash('sha256', __DIR__), 0, 12);
  foreach ([getenv('VE_ONLINE_MAP') ?: null, $tmp, __DIR__ . '/kamers'] as $m) {
    if (!$m) continue;
    if (is_dir($m) || @mkdir($m, 0700, true) || is_dir($m)) if (is_writable($m) && ($m !== $tmp || van_ons($m))) {
      if (strpos($m, __DIR__) === 0 && !is_file($m . '/.htaccess')) { @file_put_contents($m . '/.htaccess', "Require all denied\n"); @file_put_contents($m . '/index.html', ''); }
      return $basis = $m;
    }
  }
  nee('schijf', 500); return '';
}
// eerst helemaal schrijven en dan pas op zijn plek zetten: een lezer ziet nooit een half bestand
function schrijf(string $f, string $s): bool { $t = $f . '.' . bin2hex(random_bytes(4)); if (@file_put_contents($t, $s) !== strlen($s)) { @unlink($t); return false; } if (@rename($t, $f)) return true; @unlink($t); return false; }
function lees(string $f): ?string { $s = @file_get_contents($f); return $s === false ? null : $s; }
function ruimte(string $map): void { $v = function_exists('disk_free_space') ? @disk_free_space($map) : false; if (is_float($v) && $v < MIN_VRIJ) nee('schijf', 500); }
function kamer(string $map): ?array { $s = lees($map . '/kamer.json'); $k = $s === null ? null : json_decode($s, true); return is_array($k) && isset($k['p'], $k['n'], $k['c']) ? $k : null; }
function bewaar(string $map, array $k): bool { return schrijf("$map/kamer.json", (string)json_encode($k, JSON_UNESCAPED_UNICODE)); }
function code_hash(string $code): string { return hash('sha256', 'kamer:' . $code); }
function wijzer(string $hash): string { return map_basis() . '/c' . substr($hash, 0, 32); }   // het bestand dat van een code naar de kamer wijst
// een nieuwe code die naar deze kamer wijst; leeg als het niet lukt
function nieuwe_code(string $id): string {
  for ($i = 0; $i < 20; $i++) {
    $code = ''; for ($j = 0; $j < 6; $j++) $code .= LETTERS[random_int(0, strlen(LETTERS) - 1)];
    $f = wijzer(code_hash($code)); $h = @fopen($f, 'x'); if (!$h) continue;   // x: alleen als die code nog niet in gebruik is
    $ok = fwrite($h, $id) === strlen($id); fclose($h); if ($ok) return $code; @unlink($f); return '';
  }
  return '';
}
function nr($v): int { return is_int($v) && $v > 0 && $v <= MAX_NR ? $v : 0; }
function teller(string $map, int $i): array { $s = lees("$map/x$i"); if ($s === null) return [1, 0]; $a = explode(' ', $s); $e = max(1, nr((int)$a[0])); $l = nr((int)($a[1] ?? 0)); return $l - $e >= MAX_BERICHTEN ? [1, 0] : [$e, $l]; }
function wis(string $map): void { foreach (scandir($map) ?: [] as $f) if ($f !== '.' && $f !== '..') @unlink("$map/$f"); @rmdir($map); }
function naam($s): string { $s = is_string($s) ? preg_replace('/[\x00-\x1F\x7F<>&"\'`\\\\]+/u', '', $s) : ''; $s = trim((string)$s); return preg_match('/^.{1,16}/us', $s, $m) ? trim($m[0]) : 'Speler'; }
// een kamer aanpassen (iemand komt erbij of gaat weg): één tegelijk
function op_slot(string $map, callable $f): void { $h = @fopen("$map/slot", 'c'); if (!$h) nee(is_dir($map) ? 'schijf' : 'weg'); flock($h, LOCK_EX); try { $f(); } finally { flock($h, LOCK_UN); fclose($h); } }
/* Oude kamers wissen; geeft terug hoeveel er open zijn. Een kamer waar nooit iemand bij kwam gaat eerder weg, een gesloten kamer nog
   eerder en die telt niet mee. Is alles bezet, dan maken stille kamers zonder gasten plaats. */
function opruimen(): int {
  $basis = map_basis(); @touch("$basis/opgeruimd"); clearstatcache(); $nu = time(); $open = 0; $leeg = []; $dicht = [];
  foreach (scandir($basis) ?: [] as $d) {
    $m = "$basis/$d"; if (!preg_match('/^[kc][0-9a-f]{32}$/D', $d)) continue;
    if ($d[0] === 'c') { if ($nu - (int)@filemtime($m) > 60 && !is_dir($basis . '/' . (lees($m) ?: 'x'))) @unlink($m); continue; }
    $k = kamer($m); $t = 0; foreach (["$m/p1", "$m/kamer.json", $m] as $f) $t = max($t, (int)@filemtime($f));   // de map zelf telt mee: een kamer die net wordt gemaakt is nog leeg
    $stil = $nu - $t; $gast = $k && $k['n'] > 2; $max = !$k ? 60 : (!empty($k['dicht']) ? MAX_DICHT : ($gast ? MAX_STIL : MAX_LEEG));
    if ($stil > $max) wis($m); elseif ($k && !empty($k['dicht'])) $dicht[$m] = $stil; else { $open++; if (!$gast && $stil > 120) $leeg[$m] = $stil; }
  }
  arsort($dicht); foreach (array_keys($dicht) as $i => $m) if (count($dicht) - $i > MAX_KAMERS) wis($m);
  arsort($leeg); foreach (array_keys($leeg) as $m) if ($open >= MAX_KAMERS) { wis($m); $open--; }
  return $open;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') nee('post', 405);
if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) nee('soort', 415);   // een formulier op een andere website kan dit niet sturen
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_BODY) nee('groot', 413);
$q = json_decode((string)file_get_contents('php://input', false, null, 0, MAX_BODY + 1), true);
if (!is_array($q)) nee('json', 400);
$a = $q['a'] ?? '';

if ($a === 'hoi') klaar(['ok' => 1, 'v' => VERSIE]);

if ($a === 'maak') {
  $basis = map_basis(); if (opruimen() >= MAX_KAMERS) nee('druk'); ruimte($basis);
  $id = 'k' . bin2hex(random_bytes(16)); $map = "$basis/$id"; $tok = bin2hex(random_bytes(16)); if (!@mkdir($map, 0700)) nee('schijf', 500);
  $code = nieuwe_code($id);
  if ($code !== '' && schrijf("$map/p1", '{}') && bewaar($map, ['n' => 2, 'dicht' => 0, 'c' => code_hash($code), 'p' => [1 => ['n' => naam($q['nm'] ?? ''), 'k' => hash('sha256', $tok)]]])) klaar(['ok' => 1, 'code' => $code, 'kamer' => $id, 'tok' => $tok, 'id' => 1]);
  if ($code !== '') @unlink(wijzer(code_hash($code))); wis($map); nee('schijf', 500);
}

if ($a === 'mee') {
  $code = strtoupper(is_string($q['code'] ?? null) ? $q['code'] : ''); if (!preg_match('/^[' . LETTERS . ']{6}$/D', $code)) nee('weg');
  $basis = map_basis(); if (time() - (int)@filemtime("$basis/opgeruimd") > 600) opruimen();
  $hash = code_hash($code); $id = (string)lees(wijzer($hash)); if (!preg_match('/^k[0-9a-f]{32}$/D', $id) || !is_dir("$basis/$id")) nee('weg');
  $map = "$basis/$id"; $uit = 'weg';
  op_slot($map, function () use ($map, $id, $hash, $q, &$uit) {
    $k = kamer($map); if (!$k || !hash_equals((string)$k['c'], $hash)) return; if (!empty($k['dicht'])) { $uit = 'dicht'; return; }
    // wie al minuten weg is maakt plaats voor een nieuwe speler
    if (count($k['p']) >= MAX_SPELERS) foreach ($k['p'] as $i => $p) if ($i != 1 && time() - (int)@filemtime("$map/p$i") > 120) { unset($k['p'][$i]); break; }
    $nr = (int)$k['n']; if (count($k['p']) >= MAX_SPELERS || $nr > MAX_KEER) { $uit = 'vol'; return; }
    $k['n'] = $nr + 1; $tok = bin2hex(random_bytes(16)); $k['p'][$nr] = ['n' => naam($q['nm'] ?? ''), 'k' => hash('sha256', $tok)];
    $uit = schrijf("$map/p$nr", '{}') && bewaar($map, $k) ? ['ok' => 1, 'kamer' => $id, 'tok' => $tok, 'id' => $nr] : 'schijf';
  });
  is_array($uit) ? klaar($uit) : nee($uit, $uit === 'schijf' ? 500 : 200);
}

// vanaf hier: alleen voor wie in de kamer zit
$id = is_string($q['kamer'] ?? null) ? $q['kamer'] : ''; if (!preg_match('/^k[0-9a-f]{32}$/D', $id)) nee('weg');
$map = map_basis() . '/' . $id; $k = kamer($map); if (!$k) is_dir($map) ? nee('schijf', 500) : nee('weg');
$ik = 0; $hash = hash('sha256', is_string($q['tok'] ?? null) ? $q['tok'] : ''); foreach ($k['p'] as $i => $p) if (hash_equals((string)$p['k'], $hash)) $ik = (int)$i;
if (!$ik) nee('weg');

if ($a === 'weg') {   // zelf weggaan; de gastheer kan ook een gast wegsturen, en met de gastheer gaat de kamer dicht
  $wie = $ik === 1 && isset($q['i']) ? nr($q['i']) : $ik; $code = ''; $goed = true;
  op_slot($map, function () use ($map, $id, $ik, $wie, &$code, &$goed) {
    $k = kamer($map); if (!$k || !isset($k['p'][$wie])) return; $oud = '';
    if ($wie === 1) $k['dicht'] = 1;
    else { unset($k['p'][$wie]); if ($ik === 1 && ($code = nieuwe_code($id)) !== '') { $oud = (string)$k['c']; $k['c'] = code_hash($code); } }   // weggestuurd: met de oude code komt niemand meer binnen
    if (!bewaar($map, $k)) { $goed = false; if ($code !== '') @unlink(wijzer(code_hash($code))); return; }
    if ($oud !== '') @unlink(wijzer($oud));
    foreach (scandir($map) ?: [] as $f) if ($wie === 1 ? $f[0] === 'm' : preg_match('/^[pxms]' . $wie . '(-|$)/', $f)) @unlink("$map/$f");
  });
  if (!$goed) nee('schijf', 500);
  klaar(['ok' => 1] + ($code !== '' ? ['code' => $code] : []));
}
if ($a !== 'sync') nee('wat', 400);
if (!empty($k['dicht'])) nee('dicht');

// 1. mijn nieuwe berichten: eerst alles nakijken en optellen, dan pas iets veranderen. Wat iedereen al heeft (tot d) gaat weg
$slot = @fopen("$map/s$ik", 'c'); if ($slot) flock($slot, LOCK_EX);
[$eerst, $laatst] = teller($map, $ik); $weg = nr($q['d'] ?? 0); $e = $weg > $eerst ? min($weg, $laatst + 1) : $eerst; $l = $laatst; $nieuw = [];
if (!empty($q['o']) && is_array($q['o'])) {
  if (count($q['o']) > MAX_PER_KEER) nee('groot');
  foreach ($q['o'] as $b) {
    $s = is_array($b) ? nr($b[0] ?? 0) : 0; if (!$s || !is_string($b[1] ?? null)) nee('bericht', 400);
    if ($s <= $l) continue;                                      // dubbel verstuurd na een haperende verbinding
    if ($s > $l + 1 || $l < $e) { $nieuw = []; $e = $s; }        // er ligt niets meer, of er zit een gat tussen: hier begint een nieuwe reeks
    $nieuw[$s] = $b[1]; $l = $s;
  }
  $ligt = 0; for ($s = $e; $s <= $laatst; $s++) $ligt += (int)@filesize("$map/m$ik-$s"); foreach ($nieuw as $b) $ligt += strlen($b);
  if ($l - $e + 1 > MAX_BERICHTEN || $ligt > ($ik === 1 ? MAX_LIGT : MAX_LIGT_GAST)) nee('groot');
}
for ($s = $eerst; $s <= $laatst && $s < $e; $s++) @unlink("$map/m$ik-$s");
if ($nieuw) ruimte($map);
$goed = true; foreach ($nieuw as $s => $b) if (!($goed = schrijf("$map/m$ik-$s", $b))) break;
if ($goed && ($e !== $eerst || $l !== $laatst)) $goed = schrijf("$map/x$ik", "$e $l");
if (!$goed) { foreach ($nieuw as $s => $b) @unlink("$map/m$ik-$s"); nee('schijf', 500); }

// 2. teken van leven, met wat de anderen van mij zien
$zie = json_encode($q['s'] ?? new stdClass(), JSON_UNESCAPED_UNICODE); if (!is_string($zie) || strlen($zie) > 400) $zie = '{}';
if (lees("$map/p$ik") === $zie) @touch("$map/p$ik"); else schrijf("$map/p$ik", $zie);
if ($slot) { flock($slot, LOCK_UN); fclose($slot); }

// 3. berichten van de anderen: de gastheer leest alle gasten, een gast leest de gastheer
$in = []; $meer = 0; $som = 0;
foreach ($ik === 1 ? array_diff(array_keys($k['p']), [1]) : [1] as $j) {
  $j = (int)$j; $van = nr($ik === 1 ? (is_array($q['n'] ?? null) ? $q['n'][$j] ?? 0 : 0) : $q['n'] ?? 0); [$f, $t] = teller($map, $j);
  for ($s = max($van + 1, $f); $s <= $t; $s++) { if ($som > MAX_LEES) { $meer = 1; break 2; } $b = lees("$map/m$j-$s"); if ($b === null) continue; $som += strlen($b); $in[] = [$j, $s, $b]; }
}

// 4. wie zijn er, en hoelang is het geleden dat ik iets van ze hoorde
clearstatcache(); $wie = [];
foreach ($k['p'] as $i => $p) { $z = $i == $ik ? null : json_decode(lees("$map/p$i") ?? '{}'); $wie[] = [(int)$i, $p['n'], max(0, time() - (int)@filemtime("$map/p$i")), $z]; }
klaar(['ok' => 1, 'i' => $in, 'p' => $wie, 'l' => $l] + ($meer ? ['m' => 1] : []));
