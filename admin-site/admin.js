const GITHUB_OWNER = "bonnardadrien51";
const GITHUB_REPO = "AfficheLEL-LRL";
const OVERRIDES_PATH = "admin/status-overrides.json";
const COMMUNICATION_PATH = "communication/communication.json";
const AGENDA_PATH = "agenda.json";
const AGENDA_LOCAL_PATH = "../agenda/agenda.json";

function getToken(){ return localStorage.getItem("gh_token") || ""; }

function setToken(token){
    if(token) localStorage.setItem("gh_token", token);
    else localStorage.removeItem("gh_token");
    refreshTokenBar();
}

function refreshTokenBar(){
    const token = getToken();
    document.getElementById("tokenStatus").textContent = token ? "Token enregistré ✓" : "Aucun token enregistré";
    document.getElementById("tokenInput").value = "";
}

document.getElementById("tokenSave").addEventListener("click", () => {
    const value = document.getElementById("tokenInput").value.trim();
    if(value){ setToken(value); loadEvents(); }
});

document.getElementById("tokenClear").addEventListener("click", () => setToken(""));

function utf8ToBase64(str){ return btoa(unescape(encodeURIComponent(str))); }
function base64ToUtf8(str){ return decodeURIComponent(escape(atob(str))); }

async function githubGet(path){
    const headers = { "Accept": "application/vnd.github+json" };
    const token = getToken();
    if(token) headers["Authorization"] = "Bearer " + token;

    const response = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${path}?t=${Date.now()}`, {headers});
    if(!response.ok) throw new Error(`Impossible de lire ${path} (code ${response.status})`);
    const data = await response.json();
    return { content: JSON.parse(base64ToUtf8(data.content)), sha: data.sha };
}

async function githubPut(path, newContent, sha, message){
    const token = getToken();
    if(!token) throw new Error("Aucun token GitHub enregistré.");

    const response = await fetch(`https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${path}`, {
        method: "PUT",
        headers: {
            "Accept": "application/vnd.github+json",
            "Authorization": "Bearer " + token,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            message,
            content: utf8ToBase64(JSON.stringify(newContent, null, 2)),
            sha
        })
    });

    if(!response.ok){
        const text = await response.text();
        throw new Error(`Échec de la sauvegarde (code ${response.status}) : ${text}`);
    }
}

function formatDate(value){
    return new Date(value).toLocaleDateString("fr-FR", {
        weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Paris"
    });
}

function formatTime(value){
    return new Date(value).toLocaleTimeString("fr-FR", {
        hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris"
    });
}

function hexToRgba(hex, alpha){
    if(!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return `rgba(255,255,255,${alpha})`;
    const r = parseInt(hex.substring(1,3),16);
    const g = parseInt(hex.substring(3,5),16);
    const b = parseInt(hex.substring(5,7),16);
    return `rgba(${r},${g},${b},${alpha})`;
}

function highlightActive(card, status){
    card.querySelectorAll(".statusButtons button").forEach(button => {
        button.classList.toggle("active", button.dataset.status === status);
    });
}

async function setStatus(uid, newStatus, card){
    if(!uid){ showError(card, "Cet événement n'a pas de UID Google Calendar."); return; }
    card.classList.add("saving");
    try{
        const {content, sha} = await githubGet(OVERRIDES_PATH);
        if(newStatus) content[uid] = {statut:newStatus};
        else delete content[uid];
        await githubPut(OVERRIDES_PATH, content, sha, "🔧 Mise à jour statut événement");
        highlightActive(card, newStatus);
    }catch(error){
        console.error(error);
        showError(card, error.message);
    }finally{
        card.classList.remove("saving");
    }
}

async function saveCommunication(uid, card){
    if(!uid){ showError(card, "Impossible d'enregistrer : UID manquant."); return; }
    const communication = communicationContent[uid] || {
        uid,
        type: "facebook_instagram",
        publie: false,
        post: "",
        hashtags: ""
    };

    communication.post = card.querySelector(".communicationText").value.trim();
    communication.hashtags = card.querySelector(".communicationHashtags").value.trim();
    communication.publie = card.querySelector(".communicationPublished").checked;

    const dateInput = card.querySelector(".communicationDate").value;
    communication.date_publication = dateInput || "";

    card.classList.add("saving");
    try{
        const {content, sha} = await githubGet(COMMUNICATION_PATH);
        content.posts = Array.isArray(content.posts) ? content.posts : [];

        const index = content.posts.findIndex(p => p.uid === uid);
        const existing = index >= 0 ? content.posts[index] : {};
        const updated = {...existing, ...communication};

        if(index >= 0) content.posts[index] = updated;
        else content.posts.push(updated);

        await githubPut(COMMUNICATION_PATH, content, sha, "📣 Mise à jour communication événement");
        communicationContent[uid] = updated;
        setCommunicationMessage(card, "Communication enregistrée ✓");
    }catch(error){
        console.error(error);
        showError(card, error.message);
    }finally{
        card.classList.remove("saving");
    }
}

function copyCommunication(card){
    const text = card.querySelector(".communicationText").value.trim();
    const hashtags = card.querySelector(".communicationHashtags").value.trim();
    const full = hashtags ? `${text}\n\n${hashtags}` : text;

    navigator.clipboard.writeText(full).then(() => {
        setCommunicationMessage(card, "Post copié dans le presse-papiers ✓");
    }).catch(() => {
        const textarea = card.querySelector(".communicationText");
        textarea.focus();
        textarea.select();
        document.execCommand("copy");
        setCommunicationMessage(card, "Post copié ✓");
    });
}

function setCommunicationMessage(card, message){
    const element = card.querySelector(".communicationMessage");
    if(element){
        element.textContent = message;
        clearTimeout(element._timer);
        element._timer = setTimeout(() => element.textContent = "", 3500);
    }
}

function showError(card, message){
    const oldError = card.querySelector(".errorMsg");
    if(oldError) oldError.remove();
    const error = document.createElement("div");
    error.className = "errorMsg";
    error.textContent = message;
    card.appendChild(error);
}

function escapeHtml(value){
    return String(value || "").replace(/[&<>'"]/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;","\"":"&quot;"}[char]));
}

function createCommunicationSection(event, card){
    const communication = communicationContent[event.uid] || {};
    const section = document.createElement("div");
    section.className = "communicationSection";

    const title = document.createElement("div");
    title.className = "communicationTitle";
    title.innerHTML = "📣 Communication réseaux sociaux";
    section.appendChild(title);

    const textarea = document.createElement("textarea");
    textarea.className = "communicationText";
    textarea.rows = 10;
    textarea.placeholder = "Texte du post Facebook / Instagram…";
    textarea.value = communication.post || "";
    section.appendChild(textarea);

    const hashtags = document.createElement("input");
    hashtags.className = "communicationHashtags";
    hashtags.type = "text";
    hashtags.placeholder = "Hashtags";
    hashtags.value = communication.hashtags || "";
    section.appendChild(hashtags);

    const controls = document.createElement("div");
    controls.className = "communicationControls";

    const dateLabel = document.createElement("label");
    dateLabel.className = "communicationDateLabel";
    dateLabel.textContent = "Date de publication";

    const date = document.createElement("input");
    date.className = "communicationDate";
    date.type = "date";
    date.value = communication.date_publication || "";
    dateLabel.appendChild(date);
    controls.appendChild(dateLabel);

    const publishedLabel = document.createElement("label");
    publishedLabel.className = "communicationPublishedLabel";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "communicationPublished";
    checkbox.checked = communication.publie === true;
    publishedLabel.appendChild(checkbox);
    publishedLabel.appendChild(document.createTextNode(" Publié"));
    controls.appendChild(publishedLabel);

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "communicationButton copyButton";
    copyButton.textContent = "📋 Copier le post";
    copyButton.addEventListener("click", () => copyCommunication(card));
    controls.appendChild(copyButton);

    const saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.className = "communicationButton saveCommunication";
    saveButton.textContent = "💾 Enregistrer";
    saveButton.addEventListener("click", () => saveCommunication(event.uid, card));
    controls.appendChild(saveButton);

    section.appendChild(controls);

    const message = document.createElement("div");
    message.className = "communicationMessage";
    section.appendChild(message);

    return section;
}

function eventSelectionKey(event){ return event.uid || ((event.start || '') + '|' + (event.title || '') + '|' + (event.location || '')); }
function updateSelectionUI(){
    const count = selectedEventIds.size;
    const label = document.getElementById('selectionCount');
    const button = document.getElementById('downloadZip');
    if(label) label.textContent = count + ' événement' + (count > 1 ? 's' : '') + ' sélectionné' + (count > 1 ? 's' : '');
    if(button) button.disabled = count === 0;
    const multiButton = document.getElementById('generateMultiPoster');
    if(multiButton){
        multiButton.disabled = count < 2;
        multiButton.textContent = count < 2 ? '🖼️ Créer une affiche multi-dates (2 événements minimum)' : '🖼️ Créer une affiche multi-dates';
    }
}

function createEventCard(event, overrides){
    const card = document.createElement("div");
    card.className = "eventCard";
    const campaign = event.campaign || {};

    const currentStatus = (overrides[event.uid] && overrides[event.uid].statut) || campaign.statut || "";

    const header = document.createElement("div");
    header.className = "eventHeader";

    const selectLabel = document.createElement('label');
    selectLabel.className = 'eventSelectLabel';
    selectLabel.title = 'Sélectionner cet événement pour le téléchargement groupé';
    const selectBox = document.createElement('input');
    selectBox.type = 'checkbox';
    selectBox.className = 'eventSelect';
    selectBox.checked = selectedEventIds.has(eventSelectionKey(event));
    selectBox.setAttribute('aria-label', 'Sélectionner ' + (event.title || 'cet événement'));
    selectBox.addEventListener('change', () => {
        const key = eventSelectionKey(event);
        if(selectBox.checked) selectedEventIds.add(key); else selectedEventIds.delete(key);
        updateSelectionUI();
    });
    selectLabel.appendChild(selectBox);
    header.appendChild(selectLabel);

    if(event.icon){
        const icon = document.createElement("img");
        icon.className = "eventIcon";
        icon.src = "../agenda/img/categories/" + event.icon;
        icon.alt = "";
        header.appendChild(icon);
    }

    const main = document.createElement("div");
    main.className = "eventMain";

    const title = document.createElement("div");
    title.className = "eventTitle";
    title.textContent = event.title || "Événement sans titre";
    main.appendChild(title);

    if(campaign.titre){
        const campaignTitle = document.createElement("div");
        campaignTitle.className = "eventCampaign";
        campaignTitle.textContent = campaign.titre;
        main.appendChild(campaignTitle);
    }

    const meta = document.createElement("div");
    meta.className = "eventMeta";
    let metaText = `${formatDate(event.start)} – ${formatTime(event.start)}`;
    if(event.end) metaText += ` → ${formatTime(event.end)}`;
    if(event.location) metaText += ` · ${event.location}`;
    meta.textContent = metaText;
    main.appendChild(meta);

    if(event.label){
        const label = document.createElement("span");
        label.className = "eventLabel";
        label.textContent = event.label;
        label.style.background = hexToRgba(event.color, .25);
        label.style.color = event.color || "white";
        main.appendChild(label);
    }

    header.appendChild(main);
    card.appendChild(header);

    const buttons = document.createElement("div");
    buttons.className = "statusButtons";
    const statuses = [
        {label:"Aucun", value:""},
        {label:"Annulé", value:"Annulé"},
        {label:"Complet", value:"Complet"},
        {label:"Reporté", value:"Reporté"}
    ];

    statuses.forEach(status => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.status = status.value;
        button.textContent = status.label;
        button.addEventListener("click", () => setStatus(event.uid, status.value, card));
        buttons.appendChild(button);
    });
    card.appendChild(buttons);
    highlightActive(card, currentStatus);

    card.appendChild(createCommunicationSection(event, card));
    return card;
}

let allEvents = [];
let visibleEvents = [];
const selectedEventIds = new Set();
let overridesContent = {};
let communicationContent = {};

async function loadEvents(){
    const list = document.getElementById("eventList");
    list.textContent = "Chargement des événements…";

    try{
        const response = await fetch(AGENDA_LOCAL_PATH + "?t=" + Date.now());
        if(!response.ok) throw new Error("Erreur HTTP " + response.status);
        const json = await response.json();
        allEvents = json.events || [];
    }catch(error){
        list.innerHTML = `<div class="emptyMessage">Impossible de charger agenda.json.<br>${escapeHtml(error.message)}</div>`;
        return;
    }

    try{
        const {content} = await githubGet(OVERRIDES_PATH);
        overridesContent = content || {};
    }catch(error){
        console.warn("Lecture des overrides impossible :", error.message);
        overridesContent = {};
    }

    try{
        const {content} = await githubGet(COMMUNICATION_PATH);
        communicationContent = {};
        (content.posts || []).forEach(post => {
            if(post.uid) communicationContent[post.uid] = post;
        });
    }catch(error){
        console.warn("Lecture de la communication impossible :", error.message);
        communicationContent = {};
    }

    populateLabelFilter();
    renderEvents();
}

function populateLabelFilter(){
    const select = document.getElementById("labelFilter");
    const labels = [...new Set(allEvents.map(event => event.label || event.calendar).filter(Boolean))].sort((a,b) => a.localeCompare(b));
    select.innerHTML = `<option value="">Tous les calendriers</option>`;
    labels.forEach(label => {
        const option = document.createElement("option");
        option.value = label;
        option.textContent = label;
        select.appendChild(option);
    });
}

function renderEvents(){
    const list = document.getElementById("eventList");
    const search = document.getElementById("searchInput").value.trim().toLowerCase();
    const label = document.getElementById("labelFilter").value;

    const filtered = allEvents.filter(event => {
        const campaign = event.campaign || {};
        const searchText = [event.title,event.location,event.label,event.calendar,campaign.titre,campaign.lieu].filter(Boolean).join(" ").toLowerCase();
        const matchSearch = !search || searchText.includes(search);
        const eventLabel = event.label || event.calendar || "";
        const matchLabel = !label || eventLabel === label;
        return matchSearch && matchLabel;
    });

    visibleEvents = filtered;
    list.innerHTML = "";
    if(!filtered.length){
        list.innerHTML = `<div class="emptyMessage">Aucun événement ne correspond aux critères.</div>`;
        return;
    }

    filtered.forEach(event => list.appendChild(createEventCard(event, overridesContent)));
    updateSelectionUI();
}

document.getElementById('selectVisible').addEventListener('click', () => { visibleEvents.forEach(event => selectedEventIds.add(eventSelectionKey(event))); renderEvents(); });
document.getElementById('clearSelection').addEventListener('click', () => { selectedEventIds.clear(); renderEvents(); });
function posterImage(url){
    return new Promise(resolve => {
        if(!url || typeof url !== 'string') return resolve(null);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
    });
}
function posterWrap(ctx, text, x, y, maxWidth, lineHeight, maxLines=3){
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    let line = '', lines = [];
    for(const word of words){
        const test = line ? line + ' ' + word : word;
        if(ctx.measureText(test).width > maxWidth && line){
            lines.push(line); line = word;
        }else line = test;
    }
    if(line) lines.push(line);
    if(lines.length > maxLines){
        lines = lines.slice(0,maxLines);
        let last = lines[maxLines-1];
        while(last && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0,-1);
        lines[maxLines-1] = last.trim() + '…';
    }
    lines.forEach((value,i)=>ctx.fillText(value,x,y+i*lineHeight));
    return y + lines.length*lineHeight;
}
function posterDrawImage(ctx,img,x,y,w,h,contain=false){
    if(!img) return;
    const ratio = img.width/img.height;
    let sx=0,sy=0,sw=img.width,sh=img.height;
    if(contain){
        const scale=Math.min(w/img.width,h/img.height);
        const dw=img.width*scale,dh=img.height*scale;
        ctx.drawImage(img,x+(w-dw)/2,y+(h-dh)/2,dw,dh);
    }else{
        if(ratio>w/h){sw=img.height*w/h;sx=(img.width-sw)/2;}
        else{sh=img.width*h/w;sy=(img.height-sh)/2;}
        ctx.drawImage(img,sx,sy,sw,sh,x,y,w,h);
    }
}
async function renderEventPoster(event){
    const canvas=document.createElement('canvas');
    canvas.width=1080; canvas.height=1080;
    const ctx=canvas.getContext('2d');
    if(!ctx) throw new Error('Canvas indisponible dans ce navigateur');
    const campaign=event.campaign || {};
    const [photo,logo,bg,association]=await Promise.all([
        posterImage(campaign.image),posterImage(campaign.logo),posterImage(campaign.fond),
        posterImage((event.icon || '').startsWith('LRL') ? '../agenda/img/logo-raffut.svg' : '../agenda/img/logo-etabli.svg')
    ]);
    ctx.fillStyle='#0a1330';ctx.fillRect(0,0,1080,1080);
    if(bg){posterDrawImage(ctx,bg,0,0,1080,1080);ctx.fillStyle='rgba(6,12,32,.62)';ctx.fillRect(0,0,1080,1080);}
    // Logos en haut
    if(logo){
        ctx.fillStyle=campaign.logo_fond || 'rgba(255,255,255,0.0)';
        if(campaign.logo_fond){ctx.beginPath();ctx.roundRect(65,45,230,150,18);ctx.fill();}
        posterDrawImage(ctx,logo,75,52,210,136,true);
    }
    if(association) posterDrawImage(ctx,association,750,35,260,165,true);
    // Titre principal
    ctx.textAlign='center';ctx.fillStyle='#ffffff';ctx.shadowColor='rgba(0,0,0,.25)';ctx.shadowBlur=5;
    let title=String(campaign.titre || event.title || 'Événement').trim();
    let titleSize=76;
    ctx.font='800 '+titleSize+'px "Baloo 2", "Segoe UI", Arial, sans-serif';
    while(ctx.measureText(title).width>940 && titleSize>42){titleSize-=2;ctx.font='800 '+titleSize+'px "Baloo 2", "Segoe UI", Arial, sans-serif';}
    posterWrap(ctx,title,540,285,940,titleSize*1.08,2);
    const subtitle=String(campaign.sous_titre || '').trim();
    if(subtitle){
        ctx.font='700 42px "Baloo 2", "Segoe UI", Arial, sans-serif';
        posterWrap(ctx,subtitle,540,370,900,48,2);
    }
    ctx.shadowBlur=0;
    // Visuel de l'événement
    const photoY=430,photoX=65,photoSize=360;
    ctx.fillStyle='#1c2b52';ctx.beginPath();ctx.roundRect(photoX,photoY,photoSize,photoSize,24);ctx.fill();
    if(photo){
        ctx.save();ctx.beginPath();ctx.roundRect(photoX,photoY,photoSize,photoSize,24);ctx.clip();
        posterDrawImage(ctx,photo,photoX,photoY,photoSize,photoSize);ctx.restore();
    }else{
        ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.font='700 30px Arial';
        ctx.fillText('Visuel non disponible',photoX+photoSize/2,photoY+190);
    }
    // Informations
    const date=new Date(event.start);
    const end=new Date(event.end);
    const fmtDate=Number.isNaN(date.getTime())?'':date.toLocaleDateString('fr-FR',{day:'2-digit',month:'long',year:'numeric',timeZone:'Europe/Paris'});
    const fmtHour=d=>Number.isNaN(d.getTime())?'':d.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'}).replace(':','h').replace('h00','h');
    const hours=[fmtHour(date),fmtHour(end)].filter(Boolean).join(' – ');
    const location=String(campaign.lieu || event.location || '').trim();
    const lines=[
        ['DATE',fmtDate],
        ['HORAIRES',hours],
        ['LIEU',location],
        ['TARIF',campaign.tarif],
        ['INSCRIPTION',campaign.inscription],
        ['EN LIGNE',campaign.lien_inscription]
    ].filter(x=>String(x[1]||'').trim());
    let y=455;
    ctx.textAlign='left';
    for(const [label,value] of lines){
        if(y>990) break;
        ctx.fillStyle='#8fd5d5';ctx.font='800 24px "Baloo 2",Arial,sans-serif';
        ctx.fillText(label,475,y);
        ctx.fillStyle='#ffffff';ctx.font='700 32px "Baloo 2",Arial,sans-serif';
        y=posterWrap(ctx,String(value),475,y+39,535,38,2)+22;
    }
    const status=String(campaign.statut||'').trim();
    if(status){
        const colors={'annulé':'#c0392b','annule':'#c0392b','complet':'#e08e0b','reporté':'#6c5ce7','reporte':'#6c5ce7'};
        ctx.fillStyle=colors[status.toLowerCase()]||'#c0392b';
        ctx.fillRect(0,1010,1080,70);
        ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.font='800 42px "Baloo 2",Arial,sans-serif';
        ctx.fillText(status.toUpperCase(),540,1058);
    }
    // Bandeau inférieur de marque
    ctx.fillStyle='rgba(143,213,213,.16)';ctx.fillRect(0,1068,1080,12);
    const dataUrl=canvas.toDataURL('image/png');
    if(dataUrl.length<5000) throw new Error('Le rendu de l’affiche est vide');
    return dataUrl;
}

document.getElementById('downloadZip').addEventListener('click', async () => {
    const selected = allEvents.filter(event => selectedEventIds.has(eventSelectionKey(event)));
    if(!selected.length) return;
    const button = document.getElementById('downloadZip');
    const message = document.getElementById('zipMessage');
    button.disabled = true;
    button.textContent = 'Génération des affiches…';
    const rendered = [];
    const failed = [];
    try {
        for(let i=0;i<selected.length;i++){
            const event = selected[i];
            message.textContent = 'Génération de l’affiche ' + (i+1) + '/' + selected.length + ' : ' + (event.title || 'Événement');
            try {
                const image = await renderEventPoster(event);
                rendered.push({title:event.title || 'Evenement',start:event.start || '',image});
            } catch(error) {
                console.error('Affiche non générée pour', event.title, error);
                failed.push((event.title || 'Événement') + ' : ' + error.message);
            }
        }
        if(!rendered.length) throw new Error('Aucune affiche n’a pu être générée. ' + failed.slice(0,3).join(' ; '));
        message.textContent = 'Création du ZIP avec ' + rendered.length + ' affiche(s)…';
        const response = await fetch('telecharger-affiches.php', {
            method:'POST',
            headers:{'Content-Type':'application/json'},
            body:JSON.stringify({events:rendered, failed})
        });
        if(!response.ok) {
            let reason = 'Erreur lors de la création du ZIP (HTTP ' + response.status + ').';
            try { const data = await response.json(); if(data.error) reason = data.error; } catch(_) {}
            throw new Error(reason);
        }
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url; link.download = 'affiches-evenements.zip';
        document.body.appendChild(link); link.click(); link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        message.textContent = 'ZIP téléchargé : ' + rendered.length + ' affiche(s) générée(s)' + (failed.length ? ' ; ' + failed.length + ' échec(s), détaillés dans le ZIP.' : ' ✓');
        message.className = failed.length ? 'zipError' : 'zipSuccess';
    } catch(error) {
        console.error(error);
        message.textContent = error.message || 'Impossible de préparer le ZIP.';
        message.className = 'zipError';
    } finally {
        button.textContent = '⬇ Télécharger les affiches (.ZIP)';
        updateSelectionUI();
    }
});


function formatPosterDate(value){
    const date = new Date(value);
    if(Number.isNaN(date.getTime())) return '';
    const day = date.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Paris'});
    const hour = date.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'}).replace(':','h').replace('h00','h');
    return day.charAt(0).toUpperCase()+day.slice(1) + (hour ? ' · ' + hour : '');
}
function wrapPosterText(ctx,text,x,y,maxWidth,lineHeight,font,maxLines=3){
    ctx.font=font;
    const words=String(text||'').trim().split(/\\s+/).filter(Boolean);
    let lines=[],line='';
    for(const word of words){
        const test=line?line+' '+word:word;
        if(ctx.measureText(test).width>maxWidth && line){lines.push(line);line=word;}else line=test;
    }
    if(line) lines.push(line);
    if(lines.length>maxLines) lines=lines.slice(0,maxLines);
    lines.forEach((value,i)=>ctx.fillText(value,x,y+i*lineHeight));
    return y+lines.length*lineHeight;
}
async function generateMultiDatePoster(){
    const selected=allEvents.filter(event=>selectedEventIds.has(eventSelectionKey(event)));
    if(selected.length<2){alert('Sélectionne au moins deux dates.');return;}
    const titles=[...new Set(selected.map(event=>String(event.title||'').trim()).filter(Boolean))];
    if(titles.length!==1){alert('Pour créer une affiche multi-dates, tous les événements sélectionnés doivent avoir exactement le même titre.\\n\\nTitres sélectionnés : '+titles.join(' / '));return;}
    selected.sort((a,b)=>new Date(a.start)-new Date(b.start));
    const title=String(selected[0].campaign?.titre||selected[0].title||'Événements').trim();
    const locations=[...new Set(selected.map(event=>String(event.campaign?.lieu||event.location||'').trim()).filter(Boolean))];
    const location=locations.length===1?locations[0]:'';
    const canvas=document.createElement('canvas');
    canvas.width=1080;canvas.height=Math.max(1350,620+selected.length*115+(location?130:0));
    const ctx=canvas.getContext('2d');
    if(!ctx){alert('Canvas indisponible dans ce navigateur.');return;}
    ctx.fillStyle='#0a1330';ctx.fillRect(0,0,1080,1350);
    ctx.fillStyle='#facb55';ctx.fillRect(0,0,1080,22);
    const logo=await posterImage('../agenda/img/logo-raffut.svg');
    if(logo) posterDrawImage(ctx,logo,365,48,350,170,true);
    ctx.textAlign='center';ctx.fillStyle='#facb55';
    ctx.font='800 34px "Baloo 2",Arial,sans-serif';
    ctx.fillText('LE RAFFUT LUDIQUE',540,255);
    ctx.fillStyle='#ffffff';
    let titleSize=76;
    ctx.font='800 '+titleSize+'px "Baloo 2",Arial,sans-serif';
    while(ctx.measureText(title).width>940&&titleSize>42){titleSize-=2;ctx.font='800 '+titleSize+'px "Baloo 2",Arial,sans-serif';}
    const titleEnd=wrapPosterText(ctx,title,540,355,940,titleSize*1.12,'800 '+titleSize+'px "Baloo 2",Arial,sans-serif',2);
    ctx.fillStyle='#facb55';ctx.fillRect(120,titleEnd+20,840,5);
    const dates=selected.map(event=>({event,label:formatPosterDate(event.start),end:event.end}));
    const startY=titleEnd+95;
    const available=location?850:940;
    const rowHeight=112;
    const fontSize=dates.length>8?29:dates.length>6?34:40;
    dates.forEach((item,index)=>{
        const y=startY+index*rowHeight;
        if(y>1190)return;
        ctx.fillStyle=index%2===0?'#17254a':'#202d50';
        ctx.beginPath();ctx.roundRect(100,y-42,880,rowHeight-10,18);ctx.fill();
        ctx.fillStyle='#facb55';ctx.textAlign='center';
        ctx.font='800 '+fontSize+'px "Baloo 2",Arial,sans-serif';
        const label=item.label;
        ctx.fillText(label.length>43?label.slice(0,40)+'…':label,540,y+Math.min(18,rowHeight/3));
        if(item.end){
            const s=new Date(item.event.start),e=new Date(item.end);
            const hs=s.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'});
            const he=e.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Paris'});
            if(hs!==he){
                ctx.fillStyle='#ffffff';ctx.font='600 23px "Baloo 2",Arial,sans-serif';
                ctx.fillText('Fin : '+he.replace(':','h'),540,y+Math.min(48,rowHeight/2+20));
            }
        }
    });
    if(location){
        ctx.fillStyle='#ffffff';ctx.font='700 28px "Baloo 2",Arial,sans-serif';
        wrapPosterText(ctx,location,540,canvas.height-90,900,34,'700 28px "Baloo 2",Arial,sans-serif',2);
    }
    ctx.fillStyle='#facb55';ctx.fillRect(0,1328,1080,22);
    const dataUrl=canvas.toDataURL('image/png');
    const panel=document.getElementById('multiPosterPanel');
    const preview=document.getElementById('multiPosterPreview');
    const download=document.getElementById('downloadMultiPoster');
    preview.src=dataUrl;
    download.href=dataUrl;
    download.download='affiche-'+titles[0].normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()+'.png';
    panel.hidden=false;
    panel.scrollIntoView({behavior:'smooth',block:'center'});
}
document.getElementById('generateMultiPoster').addEventListener('click',generateMultiDatePoster);
document.getElementById('closeMultiPoster').addEventListener('click',()=>{document.getElementById('multiPosterPanel').hidden=true;});

document.getElementById("searchInput").addEventListener("input", renderEvents);
document.getElementById("labelFilter").addEventListener("change", renderEvents);

refreshTokenBar();
loadEvents();
