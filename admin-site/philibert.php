<?php
declare(strict_types=1);
require __DIR__ . '/auth/guard.php';

$dataDir = __DIR__ . '/data';
$dataFile = $dataDir . '/members.json';
if (!is_dir($dataDir)) @mkdir($dataDir, 0750, true);
if (!is_file($dataDir . '/.htaccess')) @file_put_contents($dataDir . '/.htaccess', "Require all denied\n");
if (!is_file($dataFile)) @file_put_contents($dataFile, "[]", LOCK_EX);

function h($value): string { return htmlspecialchars((string)$value, ENT_QUOTES|ENT_SUBSTITUTE, 'UTF-8'); }
function readMembers(string $file): array {
    $data = json_decode((string)@file_get_contents($file), true);
    return is_array($data) ? $data : [];
}
function writeMembers(string $file, array $members): bool {
    $json = json_encode(array_values($members), JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES);
    return $json !== false && file_put_contents($file, $json, LOCK_EX) !== false;
}
function cleanField(string $value): string { return trim(preg_replace('/\\s+/u', ' ', strip_tags($value)) ?? ''); }
function emailExists(array $members, string $email, ?string $except = null): bool {
    foreach ($members as $m) if (($m['id'] ?? '') !== $except && strtolower((string)($m['email'] ?? '')) === $email) return true;
    return false;
}
if (empty($_SESSION['philibert_csrf'])) $_SESSION['philibert_csrf'] = bin2hex(random_bytes(32));
$csrf = $_SESSION['philibert_csrf'];
$message = ''; $error = '';
$members = readMembers($dataFile);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!hash_equals($csrf, (string)($_POST['csrf'] ?? ''))) $error = 'Session expirée. Recharge la page et recommence.';
    else {
        $action = (string)($_POST['action'] ?? '');
        if ($action === 'save') {
            $id = (string)($_POST['id'] ?? '');
            $first = cleanField((string)($_POST['first_name'] ?? ''));
            $last = cleanField((string)($_POST['last_name'] ?? ''));
            $email = strtolower(trim((string)($_POST['email'] ?? '')));
            if ($first === '' || $last === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) $error = 'Prénom, nom et adresse e-mail valide sont obligatoires.';
            elseif (emailExists($members, $email, $id !== '' ? $id : null)) $error = 'Cette adresse e-mail est déjà présente dans la liste.';
            else {
                $found = false;
                foreach ($members as &$member) if (($member['id'] ?? '') === $id && $id !== '') {
                    $member['first_name']=$first; $member['last_name']=$last; $member['email']=$email; $member['updated_at']=date(DATE_ATOM); $found=true; break;
                }
                unset($member);
                if (!$found) $members[] = ['id'=>bin2hex(random_bytes(8)), 'first_name'=>$first, 'last_name'=>$last, 'email'=>$email, 'source'=>'admin', 'created_at'=>date(DATE_ATOM)];
                if (writeMembers($dataFile, $members)) $message = $found ? 'Adhérent modifié.' : 'Adhérent ajouté.';
                else $error = 'Impossible d’enregistrer les modifications.';
            }
        } elseif ($action === 'delete') {
            $id = (string)($_POST['id'] ?? ''); $before = count($members);
            $members = array_values(array_filter($members, fn($m) => ($m['id'] ?? '') !== $id));
            if (count($members) !== $before || writeMembers($dataFile, $members)) $message = 'Inscription supprimée.';
            else $error = 'Suppression impossible.';
        } elseif ($action === 'import' && isset($_FILES['csv']) && $_FILES['csv']['error'] === UPLOAD_ERR_OK) {
            if ($_FILES['csv']['size'] > 2*1024*1024) $error = 'Le fichier dépasse 2 Mo.';
            else {
                $handle = fopen($_FILES['csv']['tmp_name'], 'rb'); $added=0; $skipped=0; $invalid=0;
                if ($handle) {
                    while (($row = fgetcsv($handle, 0, ';')) !== false) {
                        if (count($row) < 3) { $invalid++; continue; }
                        $last=cleanField((string)$row[0]); $first=cleanField((string)$row[1]); $email=strtolower(trim((string)$row[2]));
                        if (strtolower($last)==='nom' && in_array(strtolower($first), ['prénom','prenom'], true)) continue;
                        if ($last==='' || $first==='' || !filter_var($email,FILTER_VALIDATE_EMAIL)) { $invalid++; continue; }
                        if (emailExists($members,$email)) { $skipped++; continue; }
                        $members[]=['id'=>bin2hex(random_bytes(8)),'first_name'=>$first,'last_name'=>$last,'email'=>$email,'source'=>'import','created_at'=>date(DATE_ATOM)]; $added++;
                    }
                    fclose($handle);
                    if (writeMembers($dataFile,$members)) $message=$added.' personne(s) importée(s), '.$skipped.' doublon(s) ignoré(s), '.$invalid.' ligne(s) invalide(s).';
                    else $error='Impossible d’enregistrer le fichier importé.';
                } else $error='Impossible de lire le fichier CSV.';
            }
        } elseif ($action === 'export') {
            $ids=array_flip((array)($_POST['selected'] ?? []));
            $selected=array_values(array_filter($members,fn($m)=>isset($ids[(string)($m['id'] ?? '')])));
            if (!$selected) $error='Sélectionne au moins une personne pour exporter.';
            else {
                header('Content-Type: text/csv; charset=utf-8'); header('Content-Disposition: attachment; filename="LeRaffutLudique_' . date('Y') . '.csv"');
                $out=fopen('php://output','w'); fwrite($out,"\xEF\xBB\xBF");
                foreach($selected as $m) fputcsv($out,[$m['last_name']??'',$m['first_name']??'',$m['email']??''],';');
                fclose($out); exit;
            }
        }
    }
}
usort($members,fn($a,$b)=>strcasecmp((string)($a['last_name']??''),(string)($b['last_name']??'')));
$editId=(string)($_GET['edit']??''); $editing=null;
foreach($members as $m) if(($m['id']??'')===$editId){$editing=$m;break;}
?>
<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Remise Philibert — Administration</title><link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;padding:24px;background:#0a1330;color:#fff;font-family:"Baloo 2","Segoe UI",Arial,sans-serif}.page{max-width:1100px;margin:auto}a{color:#facb55}header{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin-bottom:22px}h1{font-size:30px;margin:0}h2{font-size:21px;margin:0 0 12px}.muted{color:#a9b0cc}.panel{background:#141c40;border:1px solid #30385f;border-radius:15px;padding:18px;margin:16px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}.field label{display:block;font-weight:700;margin-bottom:4px}.field input{width:100%;padding:11px;border:0;border-radius:8px;font:inherit;background:#fff;color:#15203b}.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.btn{display:inline-block;border:0;border-radius:8px;padding:10px 15px;background:#3a4066;color:#fff;text-decoration:none;font:700 14px "Baloo 2",Arial,sans-serif;cursor:pointer}.primary{background:#4bd1a0;color:#0a1330}.danger{background:#a83c52}.notice{padding:11px 14px;border-radius:9px;margin:12px 0;background:#173f39;color:#a8f4d8}.error{background:#512d3b;color:#ffd2da}.tableWrap{overflow:auto}table{width:100%;border-collapse:collapse;min-width:650px}th,td{text-align:left;padding:10px;border-bottom:1px solid #30385f}th{color:#a9b0cc;font-size:13px}.source{font-size:12px;color:#a9b0cc}.rowActions{display:flex;gap:7px;align-items:center}.inline{display:inline}.selectCol{width:34px}@media(max-width:600px){body{padding:13px}h1{font-size:25px}}
</style></head><body><main class="page">
<header><div><h1>Remise associative Philibert</h1><div class="muted">Gestion des adhérents inscrits pour la remise.</div></div><div><a href="dashboard.php">← Administration</a>　<a href="../agenda/philibert.php" target="_blank">Formulaire public ↗</a></div></header>
<?php if($message): ?><div class="notice"><?=h($message)?></div><?php endif; ?><?php if($error): ?><div class="notice error"><?=h($error)?></div><?php endif; ?>
<section class="panel"><h2><?= $editing ? 'Modifier une personne' : 'Ajouter une personne' ?></h2><form method="post"><input type="hidden" name="csrf" value="<?=h($csrf)?>"><input type="hidden" name="action" value="save"><input type="hidden" name="id" value="<?=h($editing['id']??'')?>"><div class="grid">
<div class="field"><label for="first_name">Prénom</label><input id="first_name" name="first_name" required value="<?=h($editing['first_name']??'')?>"></div><div class="field"><label for="last_name">Nom</label><input id="last_name" name="last_name" required value="<?=h($editing['last_name']??'')?>"></div><div class="field"><label for="email">Adresse e-mail</label><input id="email" name="email" type="email" required value="<?=h($editing['email']??'')?>"></div></div><div class="actions"><button class="btn primary" type="submit"><?= $editing?'Enregistrer les modifications':'Ajouter à la liste' ?></button><?php if($editing): ?><a class="btn" href="philibert.php">Annuler</a><?php endif; ?></div></form></section>
<section class="panel"><h2>Importer un fichier CSV</h2><p class="muted">Format : Nom;Prénom;Adresse e-mail — une personne par ligne. Les doublons sont ignorés.</p><form method="post" enctype="multipart/form-data" class="actions"><input type="hidden" name="csrf" value="<?=h($csrf)?>"><input type="hidden" name="action" value="import"><input type="file" name="csv" accept=".csv,text/csv" required><button class="btn" type="submit">Importer le CSV</button></form></section>
<section class="panel"><h2>Liste des personnes (<?=count($members)?>)</h2><?php if(!$members): ?><p class="muted">Aucune personne inscrite pour le moment.</p><?php else: ?>
<form id="exportForm" method="post"><input type="hidden" name="csrf" value="<?=h($csrf)?>"><input type="hidden" name="action" value="export"></form>
<div class="actions" style="margin:0 0 12px"><button class="btn primary" type="submit" form="exportForm">Télécharger la liste au format Philibert (CSV)</button><button class="btn" type="button" id="selectAll">Tout sélectionner</button><button class="btn" type="button" id="unselectAll">Tout désélectionner</button></div>
<p class="muted">Coche les personnes à inclure. Le fichier reprend le format du CSV modèle : Nom;Prénom;Email.</p>
<div class="tableWrap"><table><thead><tr><th class="selectCol"><input type="checkbox" id="masterCheck" aria-label="Tout sélectionner"></th><th>Nom</th><th>Prénom</th><th>Adresse e-mail</th><th>Origine</th><th>Actions</th></tr></thead><tbody>
<?php foreach($members as $m): ?><tr><td><input type="checkbox" class="memberCheck" name="selected[]" value="<?=h($m['id']??'')?>" form="exportForm" aria-label="Sélectionner <?=h(($m['first_name']??'').' '.($m['last_name']??''))?>"></td><td><?=h($m['last_name']??'')?></td><td><?=h($m['first_name']??'')?></td><td><?=h($m['email']??'')?></td><td class="source"><?=h(['public'=>'Formulaire public','admin'=>'Ajout admin','import'=>'Import CSV'][$m['source']??'']??'Ancienne inscription')?></td><td><div class="rowActions"><a href="?edit=<?=rawurlencode((string)$m['id'])?>">Modifier</a><form method="post" onsubmit="return confirm('Supprimer cette inscription ?')"><input type="hidden" name="csrf" value="<?=h($csrf)?>"><input type="hidden" name="action" value="delete"><input type="hidden" name="id" value="<?=h($m['id']??'')?>"><button class="btn danger" type="submit">Supprimer</button></form></div></td></tr><?php endforeach; ?>
</tbody></table></div>
<script>
(function(){
 const checks = Array.from(document.querySelectorAll('.memberCheck'));
 const master = document.getElementById('masterCheck');
 function updateMaster(){ if(master) master.checked = checks.length > 0 && checks.every(c => c.checked); }
 function setAll(value){ checks.forEach(c => c.checked = value); updateMaster(); }
 if(master) master.addEventListener('change', () => setAll(master.checked));
 document.getElementById('selectAll')?.addEventListener('click', () => setAll(true));
 document.getElementById('unselectAll')?.addEventListener('click', () => setAll(false));
 checks.forEach(c => c.addEventListener('change', updateMaster));
})();
</script>
<?php endif; ?></section>
<p class="muted">Les coordonnées sont stockées sur l’hébergement, hors dépôt GitHub. La génération du formulaire officiel Philibert attend la réception de son modèle.</p>
</main></body></html>
