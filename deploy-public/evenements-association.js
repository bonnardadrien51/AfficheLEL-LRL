const DATA_URL="agenda.json";
const ASSOCIATIONS={lel:{name:"L’établi ludique",calendars:["Partenaire","Animation","Marché / Expo"],logo:"img/logo-etabli.svg",color:"#7e9eea",className:"lel"},lrl:{name:"Le Raffut Ludique",calendars:["Soirée au chapeau","Soirée adhérents"],logo:"img/logo-raffut.svg",color:"#facb55",className:"lrl"}};
let allEvents=[];
function esc(v){return String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function dateFr(d){return d.toLocaleDateString("fr-FR",{weekday:"long",day:"2-digit",month:"long",year:"numeric"});}
function hourFr(d){return d.getMinutes()===0?d.getHours()+"h":d.getHours()+"h"+String(d.getMinutes()).padStart(2,"0");}
function norm(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();}
function assoc(e){return Object.values(ASSOCIATIONS).find(a=>a.calendars.includes(e.calendar))||ASSOCIATIONS.lel;}
function place(e){const c=e.campaign||{},m=String(c.affichage_lieu||"3"),x=String(c.lieu||"").trim(),y=String(e.location||"").trim();if(m==="0")return "";if(m==="1")return x;if(m==="2")return y;if(!x)return y;if(!y)return x;const a=norm(x),b=norm(y);return a===b||a.includes(b)||b.includes(a)?(x.length>=y.length?x:y):x+" – "+y;}
function poster(f,id){return f+"?id="+encodeURIComponent(id||"");}
function renderEvent(e){
 const a=assoc(e),c=e.campaign||{},s=new Date(e.start),z=e.end?new Date(e.end):null,t=String(c.titre||e.title||"Événement").trim(),sub=String(c.sous_titre||"").trim(),loc=place(e),st=String(c.statut||"").trim(),logo=String(c.logo||"").trim(),reg=String(c.lien_inscription||"").trim(),hasReg=/^https?:\/\//i.test(reg),photo=Boolean(String(c.image||"").trim()),buttons=new URLSearchParams(location.search).get("bouton")==="1";
 const card=document.createElement("article");card.className="eventItem "+a.className+(photo?" has-photo":" no-photo");card.style.setProperty("--association-color",a.color);
 const visual=photo?'<img class="eventImage" src="'+esc(c.image)+'" alt="" loading="lazy">':'<div class="eventImageEmpty"><img src="'+esc(a.logo)+'" alt="'+esc(a.name)+'"></div>';
 let h='<div class="eventVisual">'+visual+'</div><div class="eventMain"><div class="eventAssociation">'+esc(a.name)+'</div><div class="eventDate">'+esc(dateFr(s))+'</div><h2>'+esc(t)+'</h2>';
 if(sub)h+='<div class="eventSubtitle">'+esc(sub)+'</div>';
 h+='<div class="eventMeta"><span>🕐 '+esc(hourFr(s))+(z?' – '+esc(hourFr(z)):'')+'</span>'+(loc?'<span>📍 '+esc(loc)+'</span>':'')+'</div>';
 if(c.tarif)h+='<div class="eventInfo">💶 '+esc(c.tarif)+'</div>';if(c.inscription)h+='<div class="eventInfo">💬 '+esc(c.inscription)+'</div>';if(st)h+='<div class="eventStatus">'+esc(st)+'</div>';
 if(hasReg)h+='<div class="posterButtons"><a class="posterBtn primary" href="'+esc(reg)+'" target="_blank" rel="noopener noreferrer">Réserver</a></div>';
 if(buttons)h+='<div class="posterButtons"><a class="posterBtn primary" href="'+poster("affiche.html",e.uid)+'" target="_blank">🖥️ Affiche</a><a class="posterBtn" href="'+poster("affiche-carre-evenement.html",e.uid)+'" target="_blank">⬜ Carré Facebook</a><a class="posterBtn" href="'+poster("affiche-facebook-evenement.html",e.uid)+'" target="_blank">📘 Facebook</a></div>';
 h+='</div>'+(logo?'<div class="eventSideLogo"><img src="'+esc(logo)+'" alt=""></div>':'');card.innerHTML=h;return card;
}
function applyFilter(f){
 document.querySelectorAll(".agendaFilter").forEach(b=>{const on=b.dataset.filter===f;b.classList.toggle("active",on);b.setAttribute("aria-pressed",on?"true":"false");});
 const list=document.getElementById("eventsList"),empty=document.getElementById("empty");list.replaceChildren();const rows=allEvents.filter(e=>f==="all"||assoc(e).className===f);rows.forEach(e=>list.appendChild(renderEvent(e)));
 empty.style.display=rows.length?"none":"block";empty.textContent=f==="lel"?"Aucun événement à venir pour L’établi ludique.":f==="lrl"?"Aucun événement à venir pour Le Raffut Ludique.":"Aucun événement à venir pour les deux associations.";
 document.getElementById("eventCount").textContent=rows.length+(rows.length>1?" événements à venir":" événement à venir");
}
async function loadAssociationEvents(){const loading=document.getElementById("loading"),error=document.getElementById("error");try{const r=await fetch(DATA_URL+"?t="+Date.now(),{cache:"no-store"});if(!r.ok)throw new Error("agenda.json inaccessible ("+r.status+")");const j=await r.json(),now=Date.now(),allowed=new Set(Object.values(ASSOCIATIONS).flatMap(a=>a.calendars));allEvents=(Array.isArray(j.events)?j.events:[]).filter(e=>allowed.has(e.calendar)).filter(e=>e.start&&Number.isFinite(new Date(e.start).getTime())).filter(e=>new Date(e.start).getTime()>=now).sort((a,b)=>new Date(a.start)-new Date(b.start));loading.style.display="none";applyFilter("all");}catch(err){console.error(err);loading.style.display="none";error.style.display="block";error.textContent="Impossible de charger les événements. "+err.message;}}
document.addEventListener("DOMContentLoaded",()=>{document.querySelectorAll(".agendaFilter").forEach(b=>b.addEventListener("click",()=>applyFilter(b.dataset.filter)));loadAssociationEvents();});