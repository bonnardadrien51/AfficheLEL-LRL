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
if (!function_exists('curl_init')) jsonError('L’extension cURL est nécessaire pour récupérer les affiches.', 500);

$data = json_decode(file_get_contents('php://input') ?: '', true);
$events = $data['events'] ?? null;
if (!is_array($events) || count($events) < 1) jsonError('Aucun événement sélectionné.');
if (count($events) > 60) jsonError('La sélection est limitée à 60 événements par archive.');

$allowedHosts = ['bonnardadrien51.github.io'];
$maxImageBytes = 20 * 1024 * 1024;
$tmpZip = tempnam(sys_get_temp_dir(), 'affiches_');
if ($tmpZip === false) jsonError('Impossible de préparer le fichier ZIP.', 500);

$zip = new ZipArchive();
if ($zip->open($tmpZip, ZipArchive::OVERWRITE) !== true) {
    @unlink($tmpZip);
    jsonError('Impossible de créer l’archive ZIP.', 500);
}

$added = 0;
$skipped = [];
$usedNames = [];

function safeFilename(string $value): string {
    $value = iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $value) ?: $value;
    $value = preg_replace('/[^A-Za-z0-9_-]+/', '-', $value) ?? 'evenement';
    $value = trim($value, '-_');
    return substr($value !== '' ? $value : 'evenement', 0, 90);
}

foreach ($events as $event) {
    $title = trim((string)($event['title'] ?? 'Événement'));
    $imageUrl = trim((string)($event['image'] ?? ''));
    $start = trim((string)($event['start'] ?? ''));

    if ($imageUrl === '') {
        $skipped[] = $title . ' : aucune affiche renseignée';
        continue;
    }

    $parts = parse_url($imageUrl);
    $host = strtolower((string)($parts['host'] ?? ''));
    if (($parts['scheme'] ?? '') !== 'https' || !in_array($host, $allowedHosts, true) || !empty($parts['user']) || !empty($parts['pass'])) {
        $skipped[] = $title . ' : adresse d’image non autorisée';
        continue;
    }

    $ch = curl_init($imageUrl);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_TIMEOUT => 25,
        CURLOPT_MAXFILESIZE => $maxImageBytes,
        CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
        CURLOPT_USERAGENT => 'LEL-Agenda-Admin/1.0'
    ]);
    $binary = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $contentType = (string)curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
    $curlError = curl_error($ch);
    curl_close($ch);

    if (!is_string($binary) || $status < 200 || $status >= 300 || strlen($binary) > $maxImageBytes) {
        $skipped[] = $title . ' : téléchargement impossible' . ($curlError ? ' (' . $curlError . ')' : '');
        continue;
    }

    $extension = '';
    if (stripos($contentType, 'image/png') === 0) $extension = 'png';
    elseif (stripos($contentType, 'image/jpeg') === 0) $extension = 'jpg';
    elseif (stripos($contentType, 'image/webp') === 0) $extension = 'webp';
    elseif (stripos($contentType, 'image/gif') === 0) $extension = 'gif';
    else {
        $pathExt = strtolower(pathinfo((string)($parts['path'] ?? ''), PATHINFO_EXTENSION));
        if (in_array($pathExt, ['png','jpg','jpeg','webp','gif'], true)) $extension = $pathExt === 'jpeg' ? 'jpg' : $pathExt;
    }

    if ($extension === '') {
        $skipped[] = $title . ' : format d’image non reconnu';
        continue;
    }

    $date = '';
    if ($start !== '') {
        try { $date = (new DateTime($start))->format('Y-m-d') . '-'; } catch (Throwable $e) {}
    }
    $base = $date . safeFilename($title);
    $filename = $base . '.' . $extension;
    $suffix = 2;
    while (isset($usedNames[strtolower($filename)])) $filename = $base . '-' . $suffix++ . '.' . $extension;
    $usedNames[strtolower($filename)] = true;
    $zip->addFromString($filename, $binary);
    $added++;
}

if ($added === 0) {
    $zip->close();
    @unlink($tmpZip);
    $details = $skipped ? ' ' . implode(' ; ', array_slice($skipped, 0, 5)) : '';
    jsonError('Aucune affiche n’a pu être ajoutée à l’archive.' . $details, 422);
}

if ($skipped) {
    $readme = "Affiches téléchargées : {$added}\nÉvénements ignorés : " . count($skipped) . "\n\n" . implode("\n", $skipped) . "\n";
    $zip->addFromString('LIRE-MOI.txt', $readme);
}
$zip->close();

header('Content-Type: application/zip');
header('Content-Disposition: attachment; filename="affiches-evenements.zip"');
header('Content-Length: ' . filesize($tmpZip));
header('X-Affiches-Skipped: ' . count($skipped));
readfile($tmpZip);
@unlink($tmpZip);
exit;
