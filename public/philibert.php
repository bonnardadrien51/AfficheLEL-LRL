<?php
declare(strict_types=1);
$sent=isset($_GET['sent']); $exists=isset($_GET['exists']); $error=isset($_GET['error']);
?>
<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Inscription remise Philibert — Le Raffut Ludique</title><link href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;padding:24px;background:#0a1330;color:#fff;font-family:"Baloo 2","Segoe UI",Arial,sans-serif;display:flex;align-items:center;justify-content:center}.card{width:min(560px,100%);background:#141c40;border:1px solid #30385f;border-radius:20px;padding:28px;box-shadow:0 15px 40px #0003}h1{margin:0 0 8px;font-size:29px}p{color:#c3cbe3;line-height:1.45}.field{margin:15px 0}.field label{display:block;font-weight:700;margin-bottom:5px}.field input{width:100%;padding:12px;border:0;border-radius:9px;background:#fff;color:#15203b;font:inherit}.consent{display:flex;gap:9px;align-items:flex-start;font-size:13px;color:#c3cbe3;margin:17px 0}.consent input{margin-top:5px}.btn{width:100%;padding:13px;border:0;border-radius:10px;background:#4bd1a0;color:#0a1330;font:800 16px "Baloo 2",Arial,sans-serif;cursor:pointer}.notice{padding:12px;border-radius:9px;background:#173f39;color:#a8f4d8;margin:14px 0}.warn{background:#512d3b;color:#ffd2da}.trap{position:absolute;left:-10000px;opacity:0}a{color:#facb55}
</style></head><body><main class="card"><h1>Remise associative Philibert</h1>
<p>Tu souhaites bénéficier de la remise proposée aux adhérents ? Inscris-toi à l’aide de ce formulaire. Les informations demandées sont utilisées par l’association pour préparer la demande de remise associative auprès de Philibert.</p>
<?php if($sent): ?><div class="notice">Merci ! Ton inscription a bien été prise en compte.</div><?php elseif($exists): ?><div class="notice">Cette adresse e-mail est déjà enregistrée. Si tu souhaites corriger tes informations, contacte l’association.</div><?php elseif($error): ?><div class="notice warn"><?=($_GET['error']==='2'?'Merci d’attendre quelques secondes avant de renvoyer le formulaire.':'Certains renseignements sont manquants ou invalides. Vérifie le formulaire et réessaie.')?></div><?php endif; ?>
<form method="post" action="../agenda-admin/philibert-public.php">
<div class="field"><label for="first_name">Prénom</label><input id="first_name" name="first_name" autocomplete="given-name" required maxlength="80"></div>
<div class="field"><label for="last_name">Nom</label><input id="last_name" name="last_name" autocomplete="family-name" required maxlength="100"></div>
<div class="field"><label for="email">Adresse e-mail</label><input id="email" name="email" type="email" autocomplete="email" required maxlength="190"></div>
<label class="consent"><input type="checkbox" name="consent" value="1" required><span>J’accepte que ces informations soient utilisées pour gérer mon inscription à la remise associative Philibert et transmises à Philibert dans ce seul but.</span></label>
<div class="trap" aria-hidden="true"><label>Ne pas remplir<input name="website" tabindex="-1" autocomplete="off"></label></div>
<button class="btn" type="submit">Envoyer mon inscription</button></form>
<p style="font-size:12px;margin-top:18px">Pour toute demande de correction ou de suppression, contacte l’association.</p></main></body></html>
