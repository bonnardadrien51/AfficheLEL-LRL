<?php
declare(strict_types=1);

require_once __DIR__ . '/auth/guard.php';
header('X-Content-Type-Options: nosniff');

function jsonError(string $message, int $status = 400): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') jsonError('Méthode non autorisée.', 405);
if (!class_exists('ZipArchive')) jsonError('La création de fichiers ZIP n’est pas disponible sur cet hébergement (extension ZipArchive).', 500);

$data = json_decode(file_get_contents('php://input') ?: '', true);
$events = $data['events'] ?? null;
$failed = is_array($data['failed'] ?? null) ? $data['failed'] : [];
if (!is_array($events) || count($events) < 1) jsonError('Aucune affiche générée.');
if (count($events) > 20) jsonError('La sélection est limitée à 20 affiches par archive.');

$tmpZip = tempnam(sys_get_temp_dir(), 'affiches_');
if ($tmpZip === false) jsonError('Impossible de préparer le fichier ZIP.', 500);
$zip = new ZipArchive();
if ($zip->open($tmpZip, ZipArchive::OVERWRITE) !== true) {
    @unlink($tmpZip);
    jsonError('Impossible de créer l’archive ZIP.', 500);
}

function safeFilename(string $value): string {
    $value = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $value) ?: $value;
    $value = preg_replace('/[^A-Za-z0-9_-]+/', '-', $value) ?? 'evenement';
    $value = trim($value, '-_');
    return substr($value !== '' ? $value : 'evenement', 0, 90);
}

$added = 0;
$usedNames = [];
foreach ($events as $event) {
    $title = trim((string)($event['title'] ?? 'Événement'));
    $start = trim((string)($event['start'] ?? ''));
    $dataUrl = (string)($event['image'] ?? '');
    if (!preg_match('#^data:image/png;base64,([A-Za-z0-9+/=]+)$#', $dataUrl, $matches)) {
        $failed[] = $title . ' : image générée invalide';
        continue;
    }
    $binary = base64_decode($matches[1], true);
    if (!is_string($binary) || strlen($binary) < 1000 || strlen($binary) > 5 * 1024 * 1024) {
        $failed[] = $title . ' : taille de l’affiche invalide (maximum 5 Mo)';
        continue;
    }
    if (substr($binary, 0, 8) !== "\x89PNG\r\n\x1a\n") {
        $failed[] = $title . ' : le fichier reçu n’est pas un PNG valide';
        continue;
    }
    $date = '';
    if ($start !== '') {
        try { $date = (new DateTime($start))->format('Y-m-d') . '-'; } catch (Throwable $e) {}
    }
    $base = $date . safeFilename($title);
    $filename = $base . '.png';
    $suffix = 2;
    while (isset($usedNames[strtolower($filename)])) $filename = $base . '-' . $suffix++ . '.png';
    $usedNames[strtolower($filename)] = true;
    $zip->addFromString($filename, $binary);
    $added++;
}

if ($added === 0) {
    $zip->close();
    @unlink($tmpZip);
    jsonError('Aucune affiche valide n’a pu être ajoutée à l’archive.', 422);
}

if ($failed) {
    $readme = "Affiches générées : {$added}\nÉvénements en échec : " . count($failed) . "\n\n" . implode("\n", array_map('strval', $failed)) . "\n";
    $zip->addFromString('LIRE-MOI.txt', $readme);
}
$zip->close();

header('Content-Type: application/zip');
header('Content-Disposition: attachment; filename="affiches-evenements.zip"');
header('Content-Length: ' . filesize($tmpZip));
readfile($tmpZip);
@unlink($tmpZip);
exit;
