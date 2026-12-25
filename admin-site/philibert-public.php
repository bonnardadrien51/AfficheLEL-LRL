<?php
declare(strict_types=1);
session_start();

$dataDir = __DIR__ . '/data';
$dataFile = $dataDir . '/members.json';
if (!is_dir($dataDir)) @mkdir($dataDir, 0750, true);
if (!is_file($dataDir . '/.htaccess')) @file_put_contents($dataDir . '/.htaccess', "Require all denied\n");
if (!is_file($dataFile)) @file_put_contents($dataFile, "[]", LOCK_EX);

function phClean(string $value): string {
    return trim(preg_replace('/\\s+/u', ' ', strip_tags($value)) ?? '');
}
function phLoad(string $file): array {
    $data = json_decode((string)@file_get_contents($file), true);
    return is_array($data) ? $data : [];
}
function phSave(string $file, array $members): bool {
    $json = json_encode(array_values($members), JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
    return $json !== false && file_put_contents($file, $json, LOCK_EX) !== false;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit('Méthode non autorisée.'); }
if (!empty($_POST['website'] ?? '')) { header('Location: ../agenda/philibert.php?sent=1'); exit; }

$first = phClean((string)($_POST['first_name'] ?? ''));
$last = phClean((string)($_POST['last_name'] ?? ''));
$email = strtolower(trim((string)($_POST['email'] ?? '')));
if ($first === '' || $last === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || empty($_POST['consent'])) {
    header('Location: ../agenda/philibert.php?error=1'); exit;
}
if (!empty($_SESSION['philibert_last_submit']) && time() - (int)$_SESSION['philibert_last_submit'] < 15) {
    header('Location: ../agenda/philibert.php?error=2'); exit;
}
$_SESSION['philibert_last_submit'] = time();
$members = phLoad($dataFile);
foreach ($members as $member) {
    if (strtolower((string)($member['email'] ?? '')) === $email) {
        header('Location: ../agenda/philibert.php?exists=1'); exit;
    }
}
$members[] = ['id'=>bin2hex(random_bytes(8)), 'first_name'=>$first, 'last_name'=>$last, 'email'=>$email, 'source'=>'public', 'created_at'=>date(DATE_ATOM)];
if (!phSave($dataFile, $members)) { http_response_code(500); exit('Impossible d’enregistrer la demande. Merci de réessayer plus tard.'); }
header('Location: ../agenda/philibert.php?sent=1'); exit;
