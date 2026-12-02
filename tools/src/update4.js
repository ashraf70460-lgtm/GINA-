/* =====================================================================
   EDITION PACKS: load a new GINA edition inside the app (no rebuild),
   automatic app/guideline update checks, install as an app
===================================================================== */
const APP_VERSION = "4.0.0", APP_BUILD = "__BUILD__";
const PACK_PARTS = ["meta","topics","data","learning","whatsnew"];
const EDB = {
  open(){ return new Promise((res,rej)=>{ if(!window.indexedDB) return rej(new Error("This browser cannot store edition packs"));
    const r=indexedDB.open("gina-editions",1); r.onupgradeneeded=()=>r.result.createObjectStore("packs",{keyPath:"id"}); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); },
  async tx(mode, fn){ const db=await this.open(); return new Promise((res,rej)=>{ const t=db.transaction("packs",mode), s=t.objectStore("packs"), out=fn(s); t.oncomplete=()=>res(out&&out.result!==undefined?out.result:out); t.onerror=()=>rej(t.error); }); },
  all(){ return this.tx("readonly", s=>s.getAll()); },
  put(p){ return this.tx("readwrite", s=>s.put(p)); },
  del(id){ return this.tx("readwrite", s=>s.delete(id)); }
};
/* Validate a pack. Missing data tables are carried over from the installed edition so every tool keeps working. */
function validatePack(obj){
  const errs=[], warns=[];
  if(!obj||typeof obj!=="object") return {errs:["The file is not a JSON object."],warns};
  if(obj.format!=="gina-edition-pack") errs.push("Missing \"format\": \"gina-edition-pack\".");
  const ed=obj.edition||{}, P=obj.parts||{};
  if(!/^\d{4}[a-z0-9.-]*$/i.test(ed.id||"")) errs.push("edition.id must start with the year, e.g. \"2027\".");
  if(!ed.label) errs.push("edition.label is missing (e.g. \"GINA 2027\").");
  PACK_PARTS.forEach(p=>{ if(!P[p]) errs.push(`parts.${p} is missing.`); });
  if(P.meta&&!Array.isArray(P.meta.modules)) errs.push("parts.meta.modules must be a list.");
  if(P.topics){ if(!Array.isArray(P.topics)) errs.push("parts.topics must be a list."); else P.topics.forEach((t,i)=>{ if(!t.id||!t.module||!t.title||!t.summary) errs.push(`Topic ${i+1} needs id, module, title and summary.`); }); }
  if(P.learning){ ["flashcards","mcqs","cases"].forEach(k=>{ if(!Array.isArray(P.learning[k])) errs.push(`parts.learning.${k} must be a list.`); });
    (P.learning.mcqs||[]).forEach(q=>{ if(!Array.isArray(q.o)||typeof q.a!=="number"||q.a>=q.o.length) errs.push(`Question ${q.id||"?"} has an invalid answer index.`); }); }
  if(P.whatsnew&&!Array.isArray(P.whatsnew.items)) errs.push("parts.whatsnew.items must be a list.");
  const cur=S.E&&S.E.data||{};
  const missing=Object.keys(cur).filter(k=>!(P.data||{})[k]);
  if(missing.length) warns.push(`${missing.length} data table${missing.length===1?"":"s"} not in the pack will be carried over from ${S.edId}: ${missing.join(", ")}.`);
  if(P.meta&&Array.isArray(P.meta.modules)&&P.topics){ const ids=new Set(P.meta.modules.map(m=>m.id)); const orphan=(P.topics||[]).filter(t=>!ids.has(t.module)); if(orphan.length) warns.push(`${orphan.length} topic(s) refer to modules not listed in meta.modules.`); }
  if(CFG.editions.some(e=>e.id===ed.id&&!e.local)) warns.push(`Edition ${ed.id} is already built into the app; the built-in copy will be used.`);
  return {errs,warns};
}
function registerPack(p){
  if(CFG.editions.some(e=>e.id===p.id&&!e.local)) return false;
  const base=window.GINA.editions[CFG.editions.find(e=>!e.local).id]||{};
  const parts=JSON.parse(JSON.stringify(p.parts));
  parts.data=Object.assign({}, base.data||{}, parts.data||{});
  window.GINA.editions[p.id]=parts;
  const i=CFG.editions.findIndex(e=>e.id===p.id); const info={id:p.id,label:p.label,released:p.released||"",source:p.source||p.label,folder:"(loaded in this browser)",files:[],local:true};
  if(i>=0) CFG.editions[i]=info; else CFG.editions.push(info);
  return true;
}
async function loadLocalPacks(){
  try{ const packs=await EDB.all(); packs.forEach(registerPack); }catch(e){}
  const want=store.get("activeEd",null);
  if(want&&CFG.editions.some(e=>e.id===want)){ CFG.activeEdition=want; S.edId=want; }
}
function packFromCurrent(){
  const E=window.GINA.editions[S.edId], parts={};
  ["meta","topics","data","learning","whatsnew","consultant","studybank"].forEach(k=>{ if(E[k]) parts[k]=E[k]; });
  const raw=JSON.parse(JSON.stringify(parts)); delete raw.meta._merged;
  return {format:"gina-edition-pack",version:1,edition:{id:S.edId,label:edInfo(S.edId).label,released:edInfo(S.edId).released,source:edInfo(S.edId).source},
    instructions:"To make a new edition: change edition.id/label/released/source, update parts from the new GINA report (see content/SCHEMA.md), then load the file in Update Centre → Load a new edition.",
    parts:raw};
}
function downloadText(name, text, type){ const b=new Blob([text],{type:type||"application/json"}); const a=document.createElement("a"); a.href=URL.createObjectURL(b); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); }

function editionPanel(){
  const locals=CFG.editions.filter(e=>e.local), vi=store.get("vinfo",null);
  const g=vi&&vi.latest, act=edInfo(CFG.activeEdition), newer=g&&+g.year>parseInt(act.id,10);
  return `<div class="card stack" id="edPanel"><div class="row sp"><h3>New GINA edition</h3>${newer?`<span class="pill warn">${esc(g.title)} available</span>`:`<span class="pill good">Up to date</span>`}</div>
  <p style="font-size:.95rem">${newer?`<b>${esc(g.title)}</b> has been published. The app still teaches ${esc(act.label)} until the new edition is loaded.`:`The app follows <b>${esc(act.label)}</b>. It checks ginasthma.org for a new report every week and shows a banner here when one appears.`}</p>
  <ol class="steps-list">
    <li><b>Automatic (recommended):</b> give the new GINA PDF to Claude and ask: “Update the GINA app to this edition”. It adds a new edition folder; after you approve, the website updates itself and every phone gets an <i>Update now</i> banner.</li>
    <li><b>Immediately, on this device:</b> load an edition pack file (.json). The pack opens at once, the current edition stays as an archive, and you can switch back any time.</li></ol>
  <div class="row"><label class="btn" for="packFile" style="cursor:pointer">Load a new edition file…</label><input type="file" id="packFile" accept=".json,application/json" hidden>
    <button class="btn ghost" data-a="packtpl">Download pack template (${esc(S.edId)})</button><button class="btn ghost" data-a="checkupd">Check for updates now</button>${newer&&g.url?`<a class="btn ghost" href="${esc(g.url)}" target="_blank" rel="noopener">Open GINA website</a>`:""}</div>
  <div id="packMsg"></div>
  ${locals.length?`<div><div class="eyebrow">Editions loaded in this browser</div>${locals.map(e=>`<div class="row sp" style="margin-top:6px"><span><b>${esc(e.label)}</b> <span class="muted">${esc(e.released)}</span></span><span class="row">${CFG.activeEdition===e.id?`<span class="pill good">Active</span><button class="btn ghost sm" data-a="packbuiltin">Use built-in ${esc(CFG.editions.find(x=>!x.local).id)}</button>`:`<button class="btn sm" data-pack-active="${esc(e.id)}">Make active</button>`}<button class="btn ghost sm" data-pack-del="${esc(e.id)}">Remove</button></span></div>`).join("")}</div>`:""}
  <p class="muted" style="font-size:.84rem">App ${APP_VERSION} · build <span class="mono">${esc(APP_BUILD)}</span>${vi?` · last checked ${esc(vi.at)}`:""}. Patients and study progress are never removed by an update.</p></div>`;
}
async function importPack(file){
  const msg=$("#packMsg"); let obj;
  try{ obj=JSON.parse(await file.text()); }catch(e){ msg.innerHTML=`<div class="callout bad">This is not a valid JSON file.</div>`; return; }
  const {errs,warns}=validatePack(obj);
  if(errs.length){ msg.innerHTML=`<div class="callout bad"><b>The pack could not be loaded.</b><ul>${errs.slice(0,12).map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`; return; }
  const p={id:obj.edition.id,label:obj.edition.label,released:obj.edition.released,source:obj.edition.source,parts:obj.parts,loadedAt:new Date().toISOString()};
  try{ await EDB.put(p); }catch(e){ msg.innerHTML=`<div class="callout bad">Could not save the pack: ${esc(e.message)}</div>`; return; }
  registerPack(p);
  const L_=obj.parts.learning;
  msg.innerHTML=`<div class="callout good"><b>${esc(p.label)} loaded.</b> ${obj.parts.topics.length} topics · ${L_.flashcards.length} flashcards · ${L_.mcqs.length} questions · ${L_.cases.length} cases.${warns.length?`<ul>${warns.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}<div class="row" style="margin-top:8px"><button class="btn sm" data-pack-active="${esc(p.id)}">Make ${esc(p.label)} active</button></div></div>`;
}
async function setActiveEdition(id){
  store.set("activeEd", id); CFG.activeEdition=id;
  await switchEdition(id); toast(edInfo(id).label+" is now the active edition");
}

/* ---------- automatic checks: new app build, new GINA report ---------- */
const UPDATER = (() => {
  async function check(manual){
    if(!/^https?:$/.test(location.protocol)){ if(manual) toast("Update checks need the online app"); return; }
    try{
      const r=await fetch("/version.json?ts="+Date.now(),{cache:"no-store"}); if(!r.ok) throw new Error(r.status);
      const v=await r.json(); store.set("vinfo",{at:new Date().toLocaleString(),build:v.build,latest:v.latestKnownGuideline||null});
      const bar=$("#ubar"); let html="";
      if(v.build&&APP_BUILD.indexOf("BUILD")<0&&v.build!==APP_BUILD) html+=`<div class="ub"><span>A new version of the app is ready${v.notes?": "+esc(v.notes):""}. Your patients and progress are kept.</span><button class="btn sm" data-a="reloadapp">Update now</button></div>`;
      const g=v.latestKnownGuideline, act=parseInt(CFG.activeEdition,10);
      if(g&&+g.year>act&&!store.get("dismiss_"+g.year,false)) html+=`<div class="ub warn"><span><b>${esc(g.title||"GINA "+g.year)}</b> is out. This app still follows GINA ${act}.</span><span class="row"><a class="btn sm" href="#updates">How to update</a><button class="btn ghost sm" data-a="dismissg" data-y="${esc(g.year)}">Later</button></span></div>`;
      if(bar) bar.innerHTML=html;
      if(manual){ toast(html?"Update available — see the banner":"You have the latest version"); if(location.hash==="#updates") render(); }
    }catch(e){ if(manual) toast("Could not check for updates (offline?)"); }
  }
  function start(){ check(false); setInterval(()=>check(false),6*3600e3);
    document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible"&&Date.now()-(store.get("vlast",0))>15*60e3){ store.set("vlast",Date.now()); check(false); } }); }
  return {start,check};
})();

/* ---------- install as an app (Android, iPhone, desktop) ---------- */
const INSTALL = (() => {
  let deferred=null; const ua=navigator.userAgent||"";
  const isIos=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1), isSamsung=/SamsungBrowser/i.test(ua), isAndroid=/android/i.test(ua);
  const installed=()=>(window.matchMedia&&matchMedia("(display-mode: standalone)").matches)||navigator.standalone===true;
  const steps=()=>isIos?["Open this page in Safari.","Tap Share (square with an arrow).","Choose “Add to Home Screen”, then “Add”."]
    :isSamsung?["Tap the menu ≡ at the bottom.","Choose “Add page to” → “Home screen”."]
    :isAndroid?["Tap the menu ⋮ at the top right of Chrome.","Choose “Install app” (or “Add to Home screen” → Install)."]
    :["Chrome or Edge: click the install icon at the right of the address bar.","Or menu ⋮ → “Cast, save and share” → “Install page as app”."];
  function refresh(){ const b=$("#installBtn"); if(b) b.hidden=installed()||(!deferred&&!isIos&&!isAndroid); }
  function sheet(){ const bg=document.createElement("div"); bg.className="modal-bg";
    bg.innerHTML=`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="iT"><span class="eyebrow">Install app</span><h2 id="iT" style="margin:6px 0 8px">Add Asthma Mastery to this device</h2><ol class="steps-list">${steps().map(x=>`<li>${esc(x)}</li>`).join("")}</ol><p class="muted" style="font-size:.88rem">It opens full screen with its own icon and works offline.</p><button class="btn" id="iOk" style="margin-top:8px">OK</button></div>`;
    document.body.appendChild(bg); $("#iOk").onclick=()=>bg.remove(); bg.onclick=e=>{ if(e.target===bg) bg.remove(); }; }
  async function install(){ if(deferred){ deferred.prompt(); await deferred.userChoice.catch(()=>{}); deferred=null; refresh(); } else sheet(); }
  function start(){ window.addEventListener("beforeinstallprompt",e=>{ e.preventDefault(); deferred=e; refresh(); });
    window.addEventListener("appinstalled",()=>{ deferred=null; refresh(); toast("Installed"); });
    if("serviceWorker" in navigator&&location.protocol==="https:") navigator.serviceWorker.register("/sw.js").catch(()=>{});
    refresh(); }
  return {start,install};
})();

document.addEventListener("click", async e=>{
  const a=e.target.closest("[data-a]"), pa=e.target.closest("[data-pack-active]"), pd=e.target.closest("[data-pack-del]");
  if(pa){ setActiveEdition(pa.dataset.packActive); return; }
  if(pd){ const id=pd.dataset.packDel; await EDB.del(id).catch(()=>{}); const i=CFG.editions.findIndex(x=>x.id===id&&x.local); if(i>=0) CFG.editions.splice(i,1); delete window.GINA.editions[id];
    if(store.get("activeEd")===id){ store.set("activeEd",null); CFG.activeEdition=CFG.editions.find(x=>!x.local).id; await switchEdition(CFG.activeEdition); } else render(); toast("Edition removed"); return; }
  if(!a) return; const act=a.dataset.a;
  if(act==="install") INSTALL.install();
  else if(act==="checkupd") UPDATER.check(true);
  else if(act==="reloadapp"){ try{ const g=await navigator.serviceWorker.getRegistration(); if(g) await g.update(); }catch(_){} location.reload(); }
  else if(act==="dismissg"){ store.set("dismiss_"+a.dataset.y,true); a.closest(".ub").remove(); }
  else if(act==="packtpl") downloadText(`gina-edition-pack-${S.edId}.json`, JSON.stringify(packFromCurrent(),null,1));
  else if(act==="packbuiltin") setActiveEdition(CFG.editions.find(x=>!x.local).id);
  else if(act==="resetstudy"){ if(a.dataset.sure){ ["srs","star","qstat","qhist","casesdone"].forEach(k=>store.set(SK(k),k==="qhist"?[]:{})); toast("Study progress reset"); render(); } else { a.dataset.sure="1"; a.textContent="Tap again to confirm reset"; a.classList.add("danger"); } }
});
document.addEventListener("change", e=>{ if(e.target.id==="packFile"&&e.target.files[0]) importPack(e.target.files[0]); });
