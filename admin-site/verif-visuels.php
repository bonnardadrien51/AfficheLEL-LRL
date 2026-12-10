<?php
require __DIR__ . '/auth/guard.php';
?>
<!DOCTYPE html>
<html lang="fr">

<head>

    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Comic+Neue:wght@700&display=swap" rel="stylesheet">

    <title>Suivi des visuels - Le Raffut Ludique</title>

    <style>

        *{ margin:0; padding:0; box-sizing:border-box; }

        body{
            background:#0d4c72;
            color:white;
            font-family:"Segoe UI",Arial,sans-serif;
            min-height:100vh;
            padding:40px 20px;
        }

        #wrapper{
            max-width:1100px;
            margin:auto;
        }

        a{ color:#9EB6F1; }

        h1{
            font-family:"Comic Neue",cursive;
            font-size:32px;
            font-weight:700;
            margin-bottom:6px;
        }

        #subtitle{
            color:rgba(255,255,255,.75);
            font-size:15px;
            margin-bottom:8px;
        }

        #updated{
            color:rgba(255,255,255,.55);
            font-size:13px;
            margin-bottom:30px;
        }

        .section{
            margin-bottom:40px;
        }

        .sectionHeader{
            display:flex;
            align-items:baseline;
            gap:12px;
            margin-bottom:14px;
            padding-bottom:8px;
            border-bottom:1px solid rgba(255,255,255,.15);
        }

        .sectionTitle{
            font-size:18px;
            font-weight:700;
            text-transform:uppercase;
            letter-spacing:.5px;
        }

        .sectionCount{
            font-size:14px;
            font-weight:700;
            padding:2px 10px;
            border-radius:999px;
            background:rgba(255,255,255,.15);
        }

        .searchBox{
            width:100%;
            padding:10px 14px;
            border-radius:10px;
            border:none;
            font-size:14px;
            margin-bottom:14px;
            background:rgba(255,255,255,.1);
            color:white;
        }

        .searchBox::placeholder{ color:rgba(255,255,255,.5); }

        table{
            width:100%;
            border-collapse:collapse;
            background:rgba(255,255,255,.06);
            border-radius:12px;
            overflow:hidden;
        }

        th, td{
            text-align:left;
            padding:10px 14px;
            font-size:14px;
        }

        th{
            background:rgba(255,255,255,.1);
            font-weight:700;
            font-size:12px;
            text-transform:uppercase;
            letter-spacing:.4px;
        }

        tbody tr:nth-child(odd){
            background:rgba(255,255,255,.04);
        }

        td.thumb{
            width:56px;
        }

        td.thumb img{
            width:44px;
            height:44px;
            object-fit:cover;
            border-radius:8px;
            display:block;
            background:rgba(255,255,255,.1);
        }

        .empty{
            padding:30px;
            text-align:center;
            color:rgba(255,255,255,.6);
            font-size:14px;
            background:rgba(255,255,255,.06);
            border-radius:12px;
        }

        .backLink{
            display:inline-block;
            margin-top:10px;
            font-size:14px;
        }

        .lieuGroup{
            margin-bottom:20px;
        }

        .lieuTitle{
            font-size:14px;
            font-weight:700;
            color:rgba(255,255,255,.75);
            margin-bottom:8px;
        }

        .actions{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 18px}
        .actionButton{display:inline-block;padding:11px 16px;border-radius:9px;background:#e8bed4;color:#142033;text-decoration:none;font-weight:700}
        .actionButton.secondary{background:rgba(255,255,255,.13);color:white;border:1px solid rgba(255,255,255,.25)}
        .statusBox{padding:12px 15px;border-radius:10px;background:rgba(255,255,255,.08);margin-bottom:28px;font-size:14px}
        .statusBox.ok{border-left:4px solid #65d69a}
        .statusBox.error{border-left:4px solid #ff8b8b;background:rgba(255,70,70,.12)}
        .vacationItem{padding:12px 14px;margin-bottom:8px;border-radius:9px;background:rgba(255,255,255,.07)}
        .vacationTitle{font-weight:700;margin-bottom:4px}
        .vacationDates{font-size:13px;color:rgba(255,255,255,.7)}
        .champBadge{
            display:inline-block;
            padding:2px 8px;
            margin:2px 4px 2px 0;
            border-radius:999px;
            background:rgba(255,150,90,.25);
            color:#FFC9A6;
            font-size:11px;
            font-weight:700;
        }

    </style>

</head>

<body>

<div id="wrapper">

    <h1>Suivi des visuels de la ludothèque</h1>
    <div id="subtitle">Visuels manquants et jeux pas encore convertis en WebP</div>
    <div id="updated">Chargement...</div>

    <div class="actions">
        <a class="actionButton" href="https://leraffutludique.wixsite.com/besancon/_functions/importjeux" target="_blank" rel="noopener">🎲 Mettre à jour les jeux sur Wix</a>
        <a class="actionButton secondary" href="https://github.com/bonnardadrien51/AfficheLEL-LRL/actions/workflows/update-calendar.yml" target="_blank" rel="noopener">↻ Régénérer le rapport et l’agenda</a>
    </div>

    <div id="connectionStatus" class="statusBox">Vérification de la connexion à la ludothèque…</div>

    <div class="section">
        <div class="sectionHeader">
            <div class="sectionTitle">Périodes de vacances détectées</div>
            <div class="sectionCount" id="countVacances">-</div>
        </div>
        <div id="vacancesList"><div class="empty">Chargement des périodes…</div></div>
    </div>

    <div class="section">
        <div class="sectionHeader">
            <div class="sectionTitle">Visuels manquants</div>
            <div class="sectionCount" id="countManquants">-</div>
        </div>
        <input type="text" class="searchBox" id="searchManquants" placeholder="Filtrer par titre...">
        <div id="tableManquants"></div>
    </div>

    <div class="section">
        <div class="sectionHeader">
            <div class="sectionTitle">Encore en .png</div>
            <div class="sectionCount" id="countPng">-</div>
        </div>
        <input type="text" class="searchBox" id="searchPng" placeholder="Filtrer par titre...">
        <div id="tablePng"></div>
    </div>

    <div class="section">
        <div class="sectionHeader">
            <div class="sectionTitle">Jeux sans emplacement</div>
            <div class="sectionCount" id="countEmplacement">-</div>
        </div>
        <input type="text" class="searchBox" id="searchEmplacement" placeholder="Filtrer par titre...">
        <div id="emplacementGroups"></div>
    </div>

    <div class="section">
        <div class="sectionHeader">
            <div class="sectionTitle">Infos manquantes</div>
            <div class="sectionCount" id="countInfos">-</div>
        </div>
        <input type="text" class="searchBox" id="searchInfos" placeholder="Filtrer par titre...">
        <div id="tableInfos"></div>
    </div>

    <a class="backLink" href="index.html">&larr; Retour aux outils</a>

</div>

<script src="verif-visuels.js?v=20261210-2"></script>

</body>

</html>
