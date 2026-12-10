const DATA_URL = "jeux-suivi.json";
const VACANCES_URL = "vacances.json";

function renderTable(container, list){

    if(!list || list.length === 0){
        container.innerHTML = `<div class="empty">Rien à signaler 🎉</div>`;
        return;
    }

    const rows = list.map(j => `
        <tr>
            <td class="thumb">
                <img src="${j.image}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
            </td>
            <td>${j.titre}</td>
            <td>${j.lieu || ""}</td>
            <td><a href="${j.image}" target="_blank" rel="noopener">image</a></td>
            <td><a href="${j.url}" target="_blank" rel="noopener">fiche</a></td>
        </tr>
    `).join("");

    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th></th>
                    <th>Titre</th>
                    <th>Lieu</th>
                    <th>Visuel</th>
                    <th>Fiche</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
    `;

}

function renderInfosTable(container, list){

    if(!list || list.length === 0){
        container.innerHTML = `<div class="empty">Rien à signaler 🎉</div>`;
        return;
    }

    const rows = list.map(j => `
        <tr>
            <td class="thumb">
                <img src="${j.image}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
            </td>
            <td>${j.titre}</td>
            <td>${j.lieu || ""}</td>
            <td>${(j.manquants || []).map(m => `<span class="champBadge">${m}</span>`).join("")}</td>
            <td><a href="${j.url}" target="_blank" rel="noopener">fiche</a></td>
        </tr>
    `).join("");

    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th></th>
                    <th>Titre</th>
                    <th>Lieu</th>
                    <th>Champs manquants</th>
                    <th>Fiche</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
    `;

}

function renderEmplacementGroups(container, groupes){

    if(!groupes || groupes.length === 0){
        container.innerHTML = `<div class="empty">Tous les jeux ont un emplacement 🎉</div>`;
        return;
    }

    container.innerHTML = groupes.map(groupe => `
        <div class="lieuGroup">
            <div class="lieuTitle">${groupe.lieu} (${groupe.jeux.length})</div>
            ${renderTableMarkup(groupe.jeux)}
        </div>
    `).join("");

}

function renderTableMarkup(list){

    if(!list || list.length === 0){
        return `<div class="empty">Rien à signaler 🎉</div>`;
    }

    const rows = list.map(j => `
        <tr>
            <td class="thumb">
                <img src="${j.image}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
            </td>
            <td>${j.titre}</td>
            <td><a href="${j.image}" target="_blank" rel="noopener">image</a></td>
            <td><a href="${j.url}" target="_blank" rel="noopener">fiche</a></td>
        </tr>
    `).join("");

    return `
        <table>
            <thead>
                <tr>
                    <th></th>
                    <th>Titre</th>
                    <th>Visuel</th>
                    <th>Fiche</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
    `;

}

function setupEmplacementFilter(inputId, containerId, groupes){

    const input = document.getElementById(inputId);
    const container = document.getElementById(containerId);

    input.addEventListener("input", () => {

        const q = input.value.trim().toLowerCase();

        const filtered = !q
            ? groupes
            : groupes
                .map(groupe => ({
                    lieu: groupe.lieu,
                    jeux: groupe.jeux.filter(j => j.titre.toLowerCase().includes(q))
                }))
                .filter(groupe => groupe.jeux.length > 0);

        renderEmplacementGroups(container, filtered);

    });

}

function setupFilter(inputId, containerId, list){

    const input = document.getElementById(inputId);
    const container = document.getElementById(containerId);

    input.addEventListener("input", () => {

        const q = input.value.trim().toLowerCase();

        const filtered = q
            ? list.filter(j => j.titre.toLowerCase().includes(q))
            : list;

        renderTable(container, filtered);

    });

}

function setupInfosFilter(inputId, containerId, list){

    const input = document.getElementById(inputId);
    const container = document.getElementById(containerId);

    input.addEventListener("input", () => {

        const q = input.value.trim().toLowerCase();

        const filtered = q
            ? list.filter(j => j.titre.toLowerCase().includes(q))
            : list;

        renderInfosTable(container, filtered);

    });

}

async function loadSuivi(){

    let data = null;

    try {
        const res = await fetch(DATA_URL + "?t=" + Date.now());
        data = await res.json();
    } catch(err){
        console.error("Erreur chargement jeux-suivi.json :", err);
    }

    const updatedEl = document.getElementById("updated");

    const connectionStatus = document.getElementById("connectionStatus");

    if(!data || !Array.isArray(data.visuelsManquants) || !Array.isArray(data.pngRestants) ||
       !Array.isArray(data.sansEmplacement) || !Array.isArray(data.infosManquantes) ||
       !Number.isFinite(Number(data.total)) || Number(data.total) <= 0){
        updatedEl.textContent = "Rapport indisponible ou incomplet : aucune conclusion ne peut être tirée.";
        connectionStatus.textContent = "⚠️ Connexion/API non confirmée : rapport absent, incomplet ou sans jeux. Lance la régénération des données.";
        connectionStatus.classList.add("error");
        for(const id of ["tableManquants","tablePng","emplacementGroups","tableInfos"]){
            document.getElementById(id).innerHTML = '<div class="empty">Contrôle non disponible — ce résultat ne signifie pas que tout est conforme.</div>';
        }
        loadVacances();
        return;
    }

    updatedEl.textContent =
        `Dernière vérification : ${data.updated || "?"} — ${data.total} jeu(x) au catalogue`;
    connectionStatus.textContent = data.apiOk
        ? `✓ API de la ludothèque contactée avec succès — ${data.total} jeux récupérés.`
        : "⚠️ La connexion à l'API n'est pas confirmée.";
    connectionStatus.classList.add(data.apiOk ? "ok" : "error");

    const manquants = data.visuelsManquants || [];
    const png = data.pngRestants || [];
    const sansEmplacement = data.sansEmplacement || [];
    const infosManquantes = data.infosManquantes || [];

    document.getElementById("countManquants").textContent = manquants.length;
    document.getElementById("countPng").textContent = png.length;
    document.getElementById("countInfos").textContent = infosManquantes.length;

    const totalSansEmplacement = sansEmplacement.reduce(
        (sum, groupe) => sum + groupe.jeux.length, 0
    );
    document.getElementById("countEmplacement").textContent = totalSansEmplacement;

    renderTable(document.getElementById("tableManquants"), manquants);
    renderTable(document.getElementById("tablePng"), png);
    renderEmplacementGroups(document.getElementById("emplacementGroups"), sansEmplacement);
    renderInfosTable(document.getElementById("tableInfos"), infosManquantes);

    setupFilter("searchManquants", "tableManquants", manquants);
    setupFilter("searchPng", "tablePng", png);
    setupEmplacementFilter("searchEmplacement", "emplacementGroups", sansEmplacement);
    setupInfosFilter("searchInfos", "tableInfos", infosManquantes);
    loadVacances();

}

async function loadVacances(){
    const container = document.getElementById("vacancesList");
    const count = document.getElementById("countVacances");
    try{
        const response = await fetch(VACANCES_URL + "?t=" + Date.now());
        if(!response.ok) throw new Error("HTTP " + response.status);
        const data = await response.json();
        const periods = Array.isArray(data.periods) ? data.periods : [];
        count.textContent = periods.length;
        if(!periods.length){
            container.innerHTML = '<div class="empty">Aucune période de vacances détectée dans le calendrier.</div>';
            return;
        }
        const fmt = value => new Date(value).toLocaleDateString("fr-FR", {
            day:"numeric", month:"long", year:"numeric", timeZone:"Europe/Paris"
        });
        container.innerHTML = periods.map(period => {
            const end = new Date(period.end);
            end.setUTCDate(end.getUTCDate() - 1);
            return '<div class="vacationItem">' +
                '<div class="vacationTitle">' + escapeHtml(period.titre || "Vacances") + '</div>' +
                '<div class="vacationDates">Du ' + escapeHtml(fmt(period.start)) +
                ' au ' + escapeHtml(fmt(end.toISOString())) + '</div></div>';
        }).join("");
    }catch(error){
        console.error("Erreur chargement périodes vacances :", error);
        count.textContent = "!";
        container.innerHTML = '<div class="empty">Impossible de charger vacances.json : ' + escapeHtml(error.message) + '</div>';
    }
}

function escapeHtml(value){
    return String(value ?? "").replace(/[&<>'"]/g, c => ({
        "&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;","\"":"&quot;"
    }[c]));
}

loadSuivi();
