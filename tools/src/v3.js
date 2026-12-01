/* =====================================================================
   v3: COPD-style patient chart, summary & care plan (EN/AR), dashboard,
   emergency mode, settings, install (PWA) and automatic updates
===================================================================== */
const APP_VERSION = "3.0.0", APP_BUILD = "__BUILD__";
const clinician = () => store.get("clinician", AUTHOR) || AUTHOR;
const isoAdd = (d, days) => { const x = new Date((d||today())+"T00:00:00"); x.setDate(x.getDate()+days); return x.toISOString().slice(0,10); };
const daysSince = d => d ? Math.round((new Date(today()+"T00:00:00") - new Date(d+"T00:00:00"))/864e5) : Infinity;
const ageYears = dob => { if(!dob) return null; const b=new Date(dob+"T00:00:00"), n=new Date(); let a=n.getFullYear()-b.getFullYear(); if(n<new Date(n.getFullYear(),b.getMonth(),b.getDate())) a--; return a; };
const ageGroupLabel = g => g==="adult"?"Adult/adolescent 12+":g==="child"?"Child 6–11":"Child ≤5";
const displayName = p => p.name ? p.name : p.code;
function download(name, text, type){ try{ const b=new Blob([text],{type:type||"application/octet-stream"}); const a=document.createElement("a"); a.href=URL.createObjectURL(b); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();},500); toast("Saved "+name); }catch(e){ toast("Could not save the file"); } }
const csvCell = v => { const s=String(v??""); return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s; };
function visitsCSV(ps){
  const cols=["patient_id","patient","date","type","control","act","acq","exacerbations","ocs_courses","ed_visits","admissions","icu","maintenance_ocs_mg","fev1_pct","fev1_l","fvc_l","pef","eosinophils","feno","ige","step","technique","adherence","comorbidities","plan","next_review"];
  const rows=[cols.join(",")];
  ps.forEach(p=>sortV(p).forEach(v=>rows.push([p.code,displayName(p),v.date,v.type||"routine",P.level(v)[0],v.act,v.acq,v.exac,v.ocs,v.ed,v.adm,v.icu,v.maintOcs,v.fev1,v.fev1L,v.fvcL,v.pef,v.eos,v.feno,v.ige,v.step,v.tech,v.adh,(v.comorb||[]).join("; "),v.plan,v.next].map(csvCell).join(","))));
  return rows.join("\n");
}

/* ---------------- patient store ---------------- */
P.all = () => store.get("patients", []) || [];
P.active = () => P.all().filter(p=>!p.archived);
P.update = (id, fn) => { const ps=P.all(), p=ps.find(x=>x.id===id); if(p){ fn(p); P.save(ps); } return p; };

/* ---------------- demo cohort (fictional) ---------------- */
function demoCohort(){
  const d = m => { const x=new Date(); x.setDate(x.getDate()-Math.round(m*30.4)); return x.toISOString().slice(0,10); };
  const V_ = (m, o) => Object.assign({date:d(m), type:"routine", sc:[0,0,0,0], exac:0, ocs:0, ed:0, adm:0, icu:0, maintOcs:0, tech:"ok", adh:"good", comorb:[], plan:"", next:""}, o);
  const base = (id, o) => Object.assign({id:"demo"+id, demo:true, track:"1", dxConfirmed:true, dxEvidence:"BDR", smoking:"never", ocsCourseMg:200, notes:"Fictional demo patient."}, o);
  return [
    base("01",{code:"DEMO-001", name:"Layla Hassan (demo)", sex:"F", dob:"1994-05-12", age:"adult", actionPlan:d(5), flu:d(2),
      visits:[V_(9,{type:"initial",sc:[1,0,1,0],act:17,fev1:84,step:"2",plan:"As-needed budesonide-formoterol (AIR-only)",next:d(6)}),V_(5,{act:22,fev1:90,step:"2",plan:"Well controlled on AIR-only",next:d(-1)})]}),
    base("02",{code:"DEMO-002", name:"Omar Khalid (demo)", sex:"M", dob:"1981-02-03", age:"adult", track:"2", smoking:"current",
      visits:[V_(7,{type:"initial",sc:[1,1,1,0],act:15,fev1:71,step:"3",tech:"errors",adh:"partial",comorb:["Rhinitis","Smoking"],plan:"Low-dose ICS-LABA + SABA",next:d(4)}),V_(3.5,{sc:[1,1,1,1],act:13,exac:1,ocs:1,fev1:68,step:"3",tech:"errors",adh:"poor",comorb:["Rhinitis","Smoking"],plan:"Technique training; cessation advice",next:d(1)})]}),
    base("03",{code:"DEMO-003", name:"Fatima Idris (demo)", sex:"F", dob:"1969-09-21", age:"adult", actionPlan:d(1), flu:d(1), smoking:"former",
      visits:[V_(6,{type:"routine",sc:[1,1,0,1],act:16,fev1:63,step:"4",eos:420,feno:38,comorb:["Obesity","GERD"],plan:"Medium-dose MART",next:d(3)}),V_(1,{type:"postexac",sc:[1,1,1,1],act:12,exac:1,ocs:1,ed:1,adm:1,fev1:57,step:"4",eos:460,feno:44,comorb:["Obesity","GERD"],plan:"Admitted 2 days; prednisolone 40 mg 5 days",next:isoAdd(today(),7)})]}),
    base("04",{code:"DEMO-004", name:"Yousef Al-Amin (demo)", sex:"M", dob:"1960-11-30", age:"adult", ocsCourseMg:250, biologic:{name:"Mepolizumab", start:d(7)}, actionPlan:d(3), flu:d(2), pneumo:true, smoking:"never",
      visits:[V_(12,{type:"severe",sc:[1,1,1,1],act:11,acq:3.0,exac:2,ocs:2,ed:1,fev1:52,fev1L:1.62,fvcL:2.9,eos:690,feno:41,ige:180,step:"5",maintOcs:7.5,comorb:["Nasal polyps","Sinusitis"],plan:"Severe eosinophilic asthma; start anti-IL-5",next:d(9)}),
              V_(7,{type:"biologic",sc:[1,0,1,1],act:15,acq:2.2,exac:1,ocs:1,fev1:58,eos:620,feno:39,step:"5",maintOcs:7.5,comorb:["Nasal polyps"],plan:"Mepolizumab started",next:d(3)}),
              V_(3,{type:"biologic",sc:[0,0,1,0],act:20,acq:1.2,fev1:66,fev1L:1.98,fvcL:3.05,eos:60,feno:30,step:"5",maintOcs:2.5,comorb:["Nasal polyps"],plan:"Good response; tapering OCS",next:isoAdd(today(),10)})]}),
    base("05",{code:"DEMO-005", name:"Sara Abdelrahman (demo)", sex:"F", dob:"2016-04-08", age:"child", actionPlan:d(4), heightChecked:d(4),
      visits:[V_(8,{type:"initial",sc:[1,1,0,1],act:null,fev1:78,step:"3",comorb:["Rhinitis"],plan:"Low-dose MART (budesonide-formoterol 80/4.5)",next:d(5)}),V_(4,{sc:[0,0,0,0],fev1:88,step:"3",comorb:["Rhinitis"],plan:"Controlled; continue",next:isoAdd(today(),20)})]}),
    base("06",{code:"DEMO-006", name:"Adam Mustafa (demo)", sex:"M", dob:"2022-07-15", age:"pre", track:"-", dxConfirmed:false, dxEvidence:"",
      visits:[V_(2,{type:"initial",sc:[1,1,0,0],step:"2",exac:1,ocs:1,ed:1,plan:"Daily low-dose ICS via spacer + mask",next:d(-0.5)})]}),
    base("07",{code:"DEMO-007", name:"Huda Salih (demo)", sex:"F", dob:"1988-01-19", age:"adult", actionPlan:d(10), smoking:"never",
      visits:[V_(10,{sc:[0,0,0,0],act:23,fev1:92,step:"4",plan:"Medium-dose MART",next:d(7)}),V_(6.5,{sc:[0,0,0,0],act:24,fev1:93,step:"4",plan:"Stable",next:d(3)}),V_(3,{sc:[0,0,0,0],act:24,fev1:95,step:"4",plan:"Controlled 6 months",next:d(-0.3)})]}),
    base("08",{code:"DEMO-008", name:"Ibrahim Nour (demo)", sex:"M", dob:"1955-03-02", age:"adult", smoking:"former", dxEvidence:"BDR",
      visits:[V_(5,{type:"initial",sc:[1,0,1,1],act:16,fev1:61,fev1L:1.71,fvcL:3.15,step:"4",comorb:["OSA","Anxiety/depression"],plan:"Asthma+COPD features: ICS-LABA + LAMA",next:d(2)})]})
  ];
}

/* ---------------- clinical summary engine ---------------- */
const VACC_DUE_DAYS = 365;
function patientFacts(p){
  const vs=sortV(p), l=vs[vs.length-1]||{}, L=P.level(l), ex12=P.within12(p,"exac"), ocs12=P.within12(p,"ocs"), ed12=P.within12(p,"ed")+P.within12(p,"adm"), icu12=P.within12(p,"icu");
  const lastWith = k => [...vs].reverse().find(v=>v[k]!=null&&v[k]!=="");
  const fevV=lastWith("fev1"), actV=lastWith("act")||lastWith("acq"), eosV=lastWith("eos"), fenoV=lastWith("feno");
  const step=+l.step||0, onBio=!!(p.biologic&&p.biologic.name), bioMonths=onBio?(new Date()-new Date(p.biologic.start))/(864e5*30.4):0;
  const oc=P.ocsSeries(p), cumOcs=oc.length?oc[oc.length-1].cum:0;
  return {vs,l,L,ex12,ocs12,ed12,icu12,fevV,actV,eosV,fenoV,step,onBio,bioMonths,cumOcs,age:ageYears(p.dob)};
}
function completeness(p){
  const F=patientFacts(p), items=[];
  const add=(ok,en,ar)=>items.push({ok:!!ok,en,ar});
  add(p.dxConfirmed && p.dxEvidence, "Diagnosis confirmed with an objective test (Box 1-2)", "تأكيد التشخيص باختبار موضوعي");
  add(F.l.date && daysSince(F.l.date)<=365, "Asthma review in the last 12 months", "مراجعة الربو خلال آخر 12 شهرًا");
  add(F.actV, "ACT or ACQ recorded", "تسجيل اختبار ACT أو ACQ");
  add(F.l.step, "Current GINA treatment step recorded", "تسجيل خطوة العلاج الحالية حسب GINA");
  add(F.fevV && daysSince(F.fevV.date)<=730, "Lung function in the last 2 years", "قياس وظائف الرئة خلال آخر سنتين");
  add(F.l.tech, "Inhaler technique checked at last visit", "فحص تقنية استخدام البخاخ في آخر زيارة");
  add(F.l.adh, "Adherence assessed at last visit", "تقييم الالتزام بالعلاج في آخر زيارة");
  add(p.actionPlan && daysSince(p.actionPlan)<=365, "Written asthma action plan given / reviewed (12 months)", "خطة عمل مكتوبة للربو (خلال 12 شهرًا)");
  add(p.smoking, "Smoking / vaping status recorded", "تسجيل حالة التدخين أو السجائر الإلكترونية");
  add(Array.isArray(F.l.comorb), "Comorbidities reviewed", "مراجعة الأمراض المصاحبة");
  if(p.age!=="pre") add(p.flu && daysSince(p.flu)<=VACC_DUE_DAYS, "Influenza vaccine in the last 12 months", "لقاح الإنفلونزا خلال آخر 12 شهرًا");
  add(F.l.next, "Next review scheduled", "تحديد موعد المراجعة القادمة");
  if(F.step>=4 || F.ex12>0) add(F.eosV || F.fenoV, "Type 2 biomarkers (eosinophils / FeNO) measured", "قياس مؤشرات النوع الثاني (الحمضات / FeNO)");
  if(F.onBio) add(F.vs.some(v=>v.date>p.biologic.start && daysSince(p.biologic.start)-daysSince(v.date)>=100), "Biologic response reviewed (≥4 months)", "مراجعة الاستجابة للعلاج البيولوجي (بعد 4 أشهر على الأقل)");
  if(+F.l.maintOcs>0 || F.ocs12>=2) add(p.ocsScreen && daysSince(p.ocsScreen)<=365, "OCS side-effect screening (bone, glucose, eyes) in 12 months", "فحص الآثار الجانبية للكورتيزون الفموي خلال 12 شهرًا");
  if(p.age!=="adult") add(p.heightChecked && daysSince(p.heightChecked)<=365, "Height checked in the last 12 months", "قياس الطول خلال آخر 12 شهرًا");
  const done=items.filter(i=>i.ok).length;
  return {items, done, total:items.length, pct: items.length?Math.round(100*done/items.length):0};
}
function domains(p){
  const F=patientFacts(p), D=[];
  const d=(t,en,ar,sub,subAr)=>D.push({t,en,ar,sub,subAr});
  if(!F.l.date){ d("", "Symptom control","السيطرة على الأعراض","No visits yet","لا توجد زيارات"); return D; }
  d(F.L[1], "Symptom control","السيطرة على الأعراض", F.L[0]+(F.actV&&F.actV.act!=null?` · ACT ${F.actV.act}`:""), ({good:"مسيطر عليه جيدًا",warn:"مسيطر عليه جزئيًا",bad:"غير مسيطر عليه"})[F.L[1]]+(F.actV&&F.actV.act!=null?` · ACT ${F.actV.act}`:""));
  const exT = F.icu12||F.ed12||F.ex12>=2||F.ocs12>=2 ? "bad" : F.ex12 ? "warn" : "good";
  d(exT, "Exacerbation risk","خطر النوبات", `${F.ex12} exacerbation(s), ${F.ocs12} OCS course(s) in 12 mo${F.ed12?`, ${F.ed12} ED/admission`:""}`, `${F.ex12} نوبة، ${F.ocs12} دورة كورتيزون فموي خلال 12 شهرًا`);
  if(F.fevV) d(+F.fevV.fev1<60?"bad":+F.fevV.fev1<80?"warn":"good", "Lung function","وظائف الرئة", `FEV1 ${F.fevV.fev1}% predicted (${fmtDate(F.fevV.date)})`, `FEV1 ‏${F.fevV.fev1}% من المتوقع`);
  else d("warn","Lung function","وظائف الرئة","Not recorded","غير مسجلة");
  d(F.l.tech==="ok"?"good":F.l.tech==="errors"?"bad":"warn", "Inhaler technique","تقنية البخاخ", F.l.tech==="ok"?"Correct":F.l.tech==="errors"?"Errors found":"Not checked", F.l.tech==="ok"?"صحيحة":F.l.tech==="errors"?"توجد أخطاء":"لم تُفحص");
  d(F.l.adh==="good"?"good":F.l.adh==="partial"?"warn":F.l.adh==="poor"?"bad":"warn", "Adherence","الالتزام", F.l.adh||"Not assessed", ({good:"جيد",partial:"جزئي",poor:"ضعيف"})[F.l.adh]||"لم يُقيَّم");
  d("info", "Treatment","العلاج", `GINA Step ${F.l.step||"?"} · ${p.track==="1"?"Track 1":p.track==="2"?"Track 2":"≤5 y"}${F.onBio?" · "+p.biologic.name:""}`, `الخطوة ${F.l.step||"?"} حسب GINA${F.onBio?" · "+p.biologic.name:""}`);
  if(F.eosV||F.fenoV){ const t2=(F.eosV&&+F.eosV.eos>=150)||(F.fenoV&&+F.fenoV.feno>=20); d(t2?"warn":"good","Type 2 markers","مؤشرات النوع الثاني",[F.eosV?`Eos ${F.eosV.eos}/µL`:"",F.fenoV?`FeNO ${F.fenoV.feno} ppb`:""].filter(Boolean).join(" · "),[F.eosV?`الحمضات ${F.eosV.eos}`:"",F.fenoV?`FeNO ${F.fenoV.feno}`:""].filter(Boolean).join(" · ")); }
  const ocsT = +F.l.maintOcs>0||F.cumOcs>=1 ? "bad" : F.cumOcs>=0.5||F.ocs12>=1 ? "warn" : "good";
  d(ocsT, "OCS exposure","التعرض للكورتيزون الفموي", `${F.cumOcs.toFixed(2)} g recorded${+F.l.maintOcs>0?` · maintenance ${F.l.maintOcs} mg/d`:""}`, `${F.cumOcs.toFixed(2)} غرام مسجل`);
  if(p.age!=="pre") d(p.flu&&daysSince(p.flu)<=VACC_DUE_DAYS?"good":"warn","Vaccination","التطعيم", p.flu&&daysSince(p.flu)<=VACC_DUE_DAYS?"Influenza up to date":"Influenza due", p.flu&&daysSince(p.flu)<=VACC_DUE_DAYS?"لقاح الإنفلونزا محدث":"لقاح الإنفلونزا مستحق");
  if(p.age==="adult") d(p.smoking==="current"||p.smoking==="vaping"?"bad":p.smoking?"good":"warn","Smoking","التدخين", p.smoking||"Not recorded", ({never:"لا يدخن",former:"مدخن سابق",current:"مدخن حالي",vaping:"سجائر إلكترونية"})[p.smoking]||"غير مسجل");
  return D;
}
/* prioritised recommendations: P1 act now, P2 this visit, P3 routine */
function recommendations(p){
  const F=patientFacts(p), R=[], l=F.l, step=F.step, kid=p.age!=="adult";
  const r=(pri,en,ar,ref)=>R.push({pri,en,ar,ref});
  if(!l.date){ r(1,"Record a first visit: symptoms, exacerbations, lung function, treatment step.","سجّل الزيارة الأولى: الأعراض والنوبات ووظائف الرئة وخطوة العلاج.","Box 2-1"); return R; }
  if(F.icu12) r(1,"ICU admission in the last 12 months: flag as high risk of fatal asthma; specialist review.","دخول العناية المركزة خلال 12 شهرًا: خطر مرتفع للربو المميت، تُطلب مراجعة اختصاصي.","Box 9-1");
  if(+l.exac>0 || l.type==="postexac") r(1,`After this exacerbation: ICS-containing treatment, ${p.age==="adult"?"MART with ICS-formoterol from Step 4 if ≥12 years, ":""}check triggers, technique and adherence; review within ${F.ed12?"2–7 days of ED/admission":"1–2 weeks"}.`, `بعد هذه النوبة: علاج يحتوي على الكورتيزون المستنشق${p.age==="adult"?" (علاج MART بالبوديزونيد-فورموتيرول من الخطوة 4)":""}، مراجعة المحفزات والتقنية والالتزام، والمتابعة خلال ${F.ed12?"2–7 أيام":"1–2 أسبوع"}.`,"Box 9-5");
  if(F.ocs12>=2 || +l.maintOcs>0) r(1,"≥2 OCS courses/year or maintenance OCS: refer to severe asthma service; assess Type 2 biologic eligibility; OCS stewardship screening.","دورتان أو أكثر من الكورتيزون الفموي سنويًا أو استخدام مستمر: إحالة لعيادة الربو الشديد وتقييم أهلية العلاج البيولوجي وفحص الآثار الجانبية.","Box 3-8, 9-3");
  if(F.fevV && +F.fevV.fev1<60) r(1,"FEV1 <60% predicted: high exacerbation risk; check adherence and technique, consider a 3-month high-dose ICS trial, refer if no improvement.","FEV1 أقل من 60%: خطر مرتفع للنوبات؛ راجع الالتزام والتقنية، وفكّر بتجربة جرعة عالية لمدة 3 أشهر، وأحِل إن لم يتحسن.","Box 3-5");
  if(!p.dxConfirmed || !p.dxEvidence) r(kid&&p.age==="pre"?2:1, p.age==="pre"?"Diagnosis not yet confirmed: check the three criteria (recurrent wheeze, no alternative cause, response to treatment).":"Diagnosis not objectively confirmed: document variable airflow (BDR, PEF variability, challenge) — Box 1-4 if already on ICS.", p.age==="pre"?"التشخيص غير مؤكد: تحقق من المعايير الثلاثة (أزيز متكرر، لا سبب بديل، استجابة للعلاج).":"التشخيص غير مؤكد موضوعيًا: وثّق تغيّر تدفق الهواء (اختبار موسع القصبات أو تغير ذروة الجريان).","Box 1-2, 1-4, 10-2");
  if(F.L[1]!=="good"){
    if(l.tech==="errors"||(l.adh&&l.adh!=="good")) r(2,"Not well controlled: correct inhaler technique and adherence first, review triggers and comorbidities, reassess in 4–6 weeks before stepping up.","غير مسيطر عليه: صحّح تقنية البخاخ والالتزام أولًا، وراجع المحفزات والأمراض المصاحبة، وأعد التقييم خلال 4–6 أسابيع قبل رفع الخطوة.","Box 2-4, 4-7");
    else if(step>=5) r(2,"Uncontrolled at Step 5: phenotype (eosinophils, FeNO, IgE), consider add-on biologic or switch class; minimise OCS.","غير مسيطر عليه في الخطوة 5: حدد النمط (الحمضات، FeNO، IgE) وفكّر بعلاج بيولوجي إضافي أو تغييره، مع تقليل الكورتيزون الفموي.","Box 8-3");
    else r(2,`Consider stepping up to Step ${step+1} as a 2–3-month trial${p.track==="1"?" (MART at the new dose)":""}; return to previous step if no response.`,`فكّر برفع العلاج إلى الخطوة ${step+1} كتجربة لمدة 2–3 أشهر${p.track==="1"?" (MART بالجرعة الجديدة)":""}، والعودة للخطوة السابقة إن لم يستجب.`,"Box 4-6");
  }
  if(l.tech==="errors") r(2,"Inhaler technique errors: demonstrate physically, repeat 2–3 times, recheck in 4–6 weeks.","أخطاء في تقنية البخاخ: اشرح عمليًا وكرر 2–3 مرات وأعد الفحص خلال 4–6 أسابيع.","Box 5-2");
  if(p.track==="2" && (F.ex12>0||F.L[1]!=="good") && p.age==="adult") r(2,"Track 2 with exacerbations or poor control: consider switching to Track 1 (ICS-formoterol reliever / MART).","المسار الثاني مع نوبات أو ضعف السيطرة: فكّر بالانتقال إلى المسار الأول (البوديزونيد-فورموتيرول كمسعف أو MART).","Box 4-6");
  if(F.onBio){ if(F.bioMonths<4) r(2,`${p.biologic.name}: review response at 4 months (${fmtDate(isoAdd(p.biologic.start,122))}).`,`${p.biologic.name}: مراجعة الاستجابة بعد 4 أشهر.`,"Box 8-5"); else r(2,`${p.biologic.name}: review response every 3–6 months (exacerbations, OCS, ACT, FEV1); reduce OCS first if good response.`,`${p.biologic.name}: مراجعة الاستجابة كل 3–6 أشهر، وتقليل الكورتيزون الفموي أولًا عند الاستجابة الجيدة.`,"Box 8-5"); }
  if((step>=4||F.ex12>0) && !F.eosV && !F.fenoV) r(2,"Measure blood eosinophils and FeNO to phenotype (repeat up to 3× on lowest OCS dose).","قِس الحمضات في الدم وFeNO لتحديد النمط (حتى 3 مرات على أقل جرعة كورتيزون).","Box 8-3");
  if(step>=5 && !F.onBio && F.eosV && +F.eosV.eos>=150 && F.ex12>0) r(2,"Type 2-high severe asthma with exacerbations: assess biologic options (anti-IL-5/5R, anti-IL-4Rα, anti-TSLP, anti-IgE if allergic).","ربو شديد من النوع الثاني مع نوبات: قيّم خيارات العلاج البيولوجي.","Box 8-4");
  if(p.smoking==="current"||p.smoking==="vaping") r(2,"Smoking/vaping: cessation support for the patient and household.","التدخين: دعم الإقلاع للمريض وأفراد الأسرة.","Box 3-6");
  const cm=l.comorb||[];
  if(cm.includes("Rhinitis")||cm.includes("Sinusitis")) r(3,"Rhinitis/rhinosinusitis: intranasal corticosteroid; consider allergy testing.","التهاب الأنف/الجيوب: كورتيزون أنفي، وفكّر بفحص الحساسية.","Section 6");
  if(cm.includes("Obesity")) r(3,"Obesity: weight reduction plan with exercise; screen OSA.","السمنة: خطة لإنقاص الوزن مع الرياضة وفحص انقطاع النفس النومي.","Section 6");
  if(cm.includes("GERD")) r(3,"GERD: treat only if symptomatic reflux.","الارتجاع: يُعالج فقط إذا كانت الأعراض موجودة.","Section 6");
  if(cm.includes("Anxiety/depression")) r(3,"Anxiety/depression: screen and refer for psychological support.","القلق/الاكتئاب: فحص وإحالة للدعم النفسي.","Section 6");
  if(cm.includes("OSA")) r(3,"OSA: confirm with sleep study; CPAP.","انقطاع النفس النومي: تأكيد بدراسة النوم وعلاج CPAP.","Section 6");
  if(+l.maintOcs>0 || F.ocs12>=2) if(!(p.ocsScreen && daysSince(p.ocsScreen)<=365)) r(2,"OCS screening due: DEXA, HbA1c, BP, eye check; bone protection; steroid card.","فحص آثار الكورتيزون مستحق: كثافة العظام، السكر التراكمي، الضغط، فحص العين، وحماية العظام.","Box 9-3");
  if(F.L[1]==="good" && F.ex12===0){ const firstGood=(()=>{let k=F.vs.length-1; while(k>=0&&P.level(F.vs[k])[1]==="good"&&!(+F.vs[k].exac)) k--; return F.vs[k+1];})(); if(firstGood && daysSince(firstGood.date)-daysSince(l.date)>=85 && step>1) r(3,"Controlled ≥3 months without exacerbations: consider stepping down (reduce ICS by 25–50%); never stop ICS completely.","مسيطر عليه 3 أشهر أو أكثر بدون نوبات: فكّر بخفض الخطوة (تقليل الكورتيزون المستنشق 25–50%) دون إيقافه كليًا.","Box 4-13"); }
  if(!(p.actionPlan && daysSince(p.actionPlan)<=365)) r(3,"Provide or update a written asthma action plan.","قدّم أو حدّث خطة العمل المكتوبة للربو.","Box 9-2");
  if(p.age!=="pre" && !(p.flu && daysSince(p.flu)<=VACC_DUE_DAYS)) r(3,"Influenza vaccine due; check COVID-19, pneumococcal and RSV per local schedule.","لقاح الإنفلونزا مستحق؛ راجع لقاحات كوفيد والمكورات الرئوية والفيروس المخلوي حسب الجدول المحلي.","p.101");
  if(!F.fevV || daysSince(F.fevV.date)>730) r(3,"Lung function due (spirometry at least every 1–2 years).","قياس وظائف الرئة مستحق (مرة كل 1–2 سنة على الأقل).","Box 2-1");
  if(kid && !(p.heightChecked && daysSince(p.heightChecked)<=365)) r(3,"Check height (at least yearly in children on ICS).","قِس الطول (سنويًا على الأقل للأطفال على الكورتيزون المستنشق).","Box 11-2");
  if(!l.next) r(3,"Book the next review.","حدد موعد المراجعة القادمة.","Box 3-3");
  return R.sort((a,b)=>a.pri-b.pri);
}
function followPlan(p){
  const F=patientFacts(p), out=[], l=F.l;
  const a=(en,ar,when,whenAr)=>out.push({en,ar,when,whenAr});
  if(+l.exac>0||l.type==="postexac") a("Post-exacerbation review","مراجعة ما بعد النوبة",F.ed12?"Within 2–7 days after ED/admission":"Within 1–2 weeks",F.ed12?"خلال 2–7 أيام بعد الطوارئ/التنويم":"خلال 1–2 أسبوع");
  if(F.onBio) a("Biologic response review","مراجعة الاستجابة للعلاج البيولوجي",F.bioMonths<4?"At 4 months after starting":"Every 3–6 months",F.bioMonths<4?"بعد 4 أشهر من البدء":"كل 3–6 أشهر");
  if(+l.maintOcs>0) a("OCS taper review","مراجعة تخفيض الكورتيزون الفموي","Every 2–4 weeks","كل 2–4 أسابيع");
  a("Asthma review","مراجعة الربو",F.L[1]==="good"?"Every 3–12 months while stable":"1–3 months after any treatment change",F.L[1]==="good"?"كل 3–12 شهرًا عند الاستقرار":"بعد 1–3 أشهر من أي تغيير في العلاج");
  a("Spirometry","قياس التنفس","Every 1–2 years (3–6 months after starting ICS)","كل 1–2 سنة");
  if(p.age!=="adult") a("Height","الطول","At least yearly","سنويًا على الأقل");
  a("Technique, adherence, action plan","التقنية والالتزام وخطة العمل","Every visit","في كل زيارة");
  return out;
}

/* ---------------- shared bits ---------------- */
const LUNGS = '<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 6v12M20 18c0 6-8 6-10 14M20 18c0 6 8 6 10 14M14 25c-3 0-5 2-6 4M26 25c3 0 5 2 6 4" stroke="var(--primary)" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>';
function ringSvg(pct, size){ const s=size||64, r=s/2-6, c=2*Math.PI*r, col=pct>=80?"var(--good)":pct>=50?"var(--warn)":"var(--bad)";
  return `<div class="ring" style="width:${s}px;height:${s}px"><svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}"><circle cx="${s/2}" cy="${s/2}" r="${r}" fill="none" stroke="var(--surface2)" stroke-width="7"/><circle cx="${s/2}" cy="${s/2}" r="${r}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c*pct/100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${s/2} ${s/2})"/></svg><b>${pct}%</b></div>`; }
const domHtml = (D, ar) => `<div class="doms">${D.map(x=>`<div class="dom"><span class="ld ${x.t}" aria-hidden="true"></span><span><b>${esc(ar?x.ar:x.en)}</b><span>${esc(ar?x.subAr:x.sub)}</span></span></div>`).join("")}</div>`;
const recHtml = (R, ar, max) => `<div class="recs">${R.slice(0,max||R.length).map(x=>`<div class="rec"><span class="prio p${x.pri}">${ar?["","عاجل","هذه الزيارة","روتيني"][x.pri]:["","P1 · now","P2 · this visit","P3 · routine"][x.pri]}</span><span>${esc(ar?x.ar:x.en)}<small>GINA 2026 · ${esc(x.ref)}</small></span></div>`).join("")||`<p class="muted">${ar?"لا توجد توصيات.":"No open recommendations."}</p>`}</div>`;

/* ---------------- PATIENT LIST v3 ---------------- */
const PFILT3 = Object.assign({}, PFILT, { archived:["Archived", p=>p.archived] });
V.patients = (filter="all") => {
  const F=PFILT3[filter]||PFILT3.all, q=(store.get("psearch","")||"").toLowerCase();
  const base = filter==="archived" ? P.all() : P.active();
  const ps=base.filter(F[1]).filter(p=>!q||[p.code,p.name].join(" ").toLowerCase().includes(q));
  return shell(`<div class="page-head"><div><span class="eyebrow">Follow-up</span><h1>Patients</h1></div>
  <div class="row"><button class="btn" data-a="add">New patient</button>${P.all().some(p=>p.demo)?"":`<button class="btn ghost" data-a="loaddemo">Load demo patients</button>`}<a class="btn ghost" href="#settings">Backup</a></div></div>
  <div class="row" style="margin-bottom:10px"><input type="text" id="psearch" placeholder="Search by name or ID…" value="${esc(store.get("psearch",""))}" aria-label="Search patients" style="max-width:320px"></div>
  <div class="seg" style="margin-bottom:12px">${Object.entries(PFILT3).map(([k,v])=>`<a href="#patients-${k}" class="${k===filter?"on":""}">${esc(v[0])}</a>`).join("")}</div>
  <div id="addForm" hidden class="card" style="margin-bottom:12px"><h3>New patient</h3><div class="fgrid" style="margin-top:8px">
    <div class="field"><label for="np_code">Patient ID / MRN</label><input id="np_code" type="text" maxlength="24" placeholder="e.g. AM-104"></div>
    <div class="field"><label for="np_name">Name or initials (optional)</label><input id="np_name" type="text" maxlength="60"></div>
    <div class="field"><label for="np_sex">Sex</label><select id="np_sex"><option value="">—</option><option>F</option><option>M</option></select></div>
    <div class="field"><label for="np_dob">Date of birth</label><input id="np_dob" type="date"></div>
    <div class="field"><label for="np_age">Age group</label><select id="np_age"><option value="adult">Adult/adolescent 12+</option><option value="child">Child 6–11</option><option value="pre">Child ≤5</option></select></div>
    <div class="field"><label for="np_track">Track</label><select id="np_track"><option value="1">Track 1 (ICS-formoterol)</option><option value="2">Track 2 (ICS-SABA/SABA)</option><option value="-">Not applicable (≤5 y)</option></select></div>
    <div class="field"><label for="np_dx">Diagnosis confirmed by</label><select id="np_dx"><option value="">Not yet confirmed</option><option>BDR</option><option>PEF variability</option><option>Bronchial challenge</option><option>ICS trial response</option><option>Three criteria (≤5 y)</option></select></div>
    <div class="field"><label for="np_smoke">Smoking</label><select id="np_smoke"><option value="">—</option><option value="never">Never</option><option value="former">Former</option><option value="current">Current</option><option value="vaping">Vaping</option></select></div>
  </div><p class="muted" style="font-size:.84rem">Stored only on this device. Use initials or an ID if you prefer.</p>
  <div class="row" style="margin-top:6px"><button class="btn" data-a="save">Save patient</button><button class="btn ghost" data-a="cancel">Cancel</button></div></div>
  <div class="stack" style="gap:10px">${ps.length?ps.map(p=>{ const vs=sortV(p), last=vs[vs.length-1], f=P.flags(p), c=completeness(p), a=ageYears(p.dob);
    return `<a class="prow3" href="#p-${p.id}"><span class="av">${esc((displayName(p)[0]||"?").toUpperCase())}</span><span style="min-width:0"><b style="font-family:var(--f-display);font-size:1.04rem">${esc(displayName(p))}</b>${p.demo?`<span class="badge-demo">DEMO</span>`:""}${p.archived?`<span class="badge-demo">ARCHIVED</span>`:""}
    <span class="muted" style="display:block;font-size:.84rem">${esc(p.code)}${p.sex?" · "+esc(p.sex):""}${a!=null?" · "+a+" y":""} · ${esc(ageGroupLabel(p.age))} · ${vs.length} visit${vs.length!==1?"s":""} · last ${fmtDate(last&&last.date)}</span>
    <span class="flags" style="margin-top:6px">${f.slice(0,4).map(x=>`<span class="pill ${x[1]}">${esc(x[0])}</span>`).join("")||`<span class="pill good">No flags</span>`}</span></span>${ringSvg(c.pct,48)}</a>`; }).join("")
    : `<div class="card"><p>${P.all().length?"No patients match this view.":"No patients yet. Add your first patient, or load the demo cohort to explore."}</p>${P.all().length?"":`<div class="row" style="margin-top:8px"><button class="btn" data-a="add">Add a patient</button><button class="btn ghost" data-a="loaddemo">Load demo patients</button></div>`}</div>`}</div>`);
};

/* ---------------- PATIENT CHART v3 ---------------- */
V.patient = id => {
  const p=P.get(id); if(!p) return shell(`<p>Patient not found. <a href="#patients">Back</a></p>`);
  const vs=sortV(p), Fx=patientFacts(p), c=completeness(p), R=recommendations(p), D=domains(p), oc=P.ocsSeries(p), ctrl=vs.map(v=>({date:v.date,s:P.level(v)[2]})), a=ageYears(p.dob);
  const ch=(title,html,note)=>`<div class="card"><div class="eyebrow">${title}</div>${html}${note?`<p class="muted" style="font-size:.8rem">${note}</p>`:""}</div>`;
  const types=[["routine","Routine follow-up","Control, risk, lung function, step"],["initial","Initial consultation","History, diagnosis, baseline"],["postexac","Post-exacerbation","ED/admission, OCS, triggers"],["severe","Severe asthma clinic","Phenotype, biomarkers, add-ons"],["biologic","Biologic review","Response at 4 months, then 3–6 monthly"]];
  const nextActs = R.filter(r=>r.pri<=2).slice(0,4).map(r=>r.en);
  if(Fx.l.next) nextActs.push(`Next review: ${fmtDate(Fx.l.next)}${Fx.l.next<today()?" (overdue)":""}`);
  return shell(`<div class="crumbs"><a href="#patients">Patients</a>›<span>${esc(displayName(p))}</span></div>
  <div class="card"><div class="pt-head"><span class="pt-ico">${LUNGS}</span><div style="flex:1;min-width:220px">
    <h2>${esc(displayName(p))}${p.demo?`<span class="badge-demo">DEMO</span>`:""}${p.archived?`<span class="badge-demo">ARCHIVED</span>`:""}</h2>
    <div class="muted" style="font-size:.9rem">ID ${esc(p.code)}${p.sex?" · "+esc(p.sex):""}${a!=null?` · ${a} y (${esc(p.dob)})`:""} · ${esc(ageGroupLabel(p.age))}</div>
    <div class="tags"><span class="tag ${Fx.L[1]||""}">${esc(Fx.L[0]||"No visits")}</span>${Fx.l.step?`<span class="tag info">GINA Step ${esc(Fx.l.step)}</span>`:""}<span class="tag">${p.track==="1"?"Track 1 · ICS-formoterol":p.track==="2"?"Track 2":"≤5 years"}</span>${Fx.onBio?`<span class="tag info">${esc(p.biologic.name)}</span>`:""}${Fx.ex12?`<span class="tag ${Fx.ex12>=2?"bad":"warn"}">${Fx.ex12} exacerbation(s) · 12 mo</span>`:""}${+Fx.l.maintOcs>0?`<span class="tag bad">OCS ${esc(Fx.l.maintOcs)} mg/d</span>`:""}${p.smoking?`<span class="tag">${esc(p.smoking)} smoker</span>`.replace("never smoker","never smoked").replace("vaping smoker","vaping"):""}</div></div>
    <div class="row noprint" style="align-items:flex-start">
      <button class="btn sm" data-a="visit">New visit</button>
      <select id="repSel" aria-label="Open a report" style="width:auto"><option value="">Report…</option>${REPORTS.map(r=>`<option value="${r[0]}">${esc(r[1])}</option>`).join("")}</select>
      <a class="btn ghost sm" href="#s-${p.id}-ar" lang="ar">تقرير</a>
      <a class="btn ghost sm" href="#s-${p.id}">PDF</a>
      <button class="btn ghost sm" data-a="pjson">JSON</button><button class="btn ghost sm" data-a="pcsv">CSV</button>
      <button class="btn ghost sm" data-a="edit">Edit</button><button class="btn ghost sm" data-a="archive">${p.archived?"Unarchive":"Archive"}</button><button class="btn ghost sm" data-a="del">Delete</button>
    </div></div></div>
  <div id="delConfirm" hidden class="callout bad"><b>Delete ${esc(displayName(p))} and all visits?</b> This cannot be undone. <div class="row" style="margin-top:8px"><button class="btn danger sm" data-a="delyes">Delete</button><button class="btn ghost sm" data-a="delno">Keep</button></div></div>
  <div id="editForm" hidden class="card" style="margin-top:12px">${editForm3(p)}</div>
  <div id="visitForm" hidden class="card" style="margin-top:12px">${visitForm2(p)}</div>
  <a class="card row" href="#s-${p.id}" style="margin-top:12px;text-decoration:none;color:var(--ink);gap:14px">${ringSvg(c.pct)}<span style="flex:1;min-width:0"><b style="font-family:var(--f-display);font-size:1.08rem;color:var(--primary)">Patient summary &amp; care plan</b><br><span class="muted" style="font-size:.88rem">${c.done}/${c.total} file items done · ${R.filter(r=>r.pri<=2).length} priority recommendation${R.filter(r=>r.pri<=2).length===1?"":"s"}</span></span><span class="btn ghost sm">Summary &amp; PDF</span></a>
  <div class="card" style="margin-top:12px">${domHtml(D)}<p class="muted" style="font-size:.8rem;margin-top:10px">Colours are display conventions based on GINA thresholds. They never replace clinical judgement.</p></div>
  <div class="card" style="margin-top:12px"><h3>Next actions</h3><ul style="margin-top:6px">${nextActs.map(x=>`<li>${esc(x)}</li>`).join("")||"<li>No open actions.</li>"}</ul></div>
  <div class="card noprint" style="margin-top:12px"><h3>New record</h3><div class="rtiles" style="margin-top:10px">${types.map(t=>`<button type="button" class="rtile" data-vtype="${t[0]}"><b>${esc(t[1])}</b><span>${esc(t[2])}</span></button>`).join("")}
    <a class="rtile" href="#tool-plan" style="text-decoration:none;color:inherit"><b>Action plan</b><span>Generate, then mark as given in Edit</span></a></div></div>
  <h3 style="margin:18px 0 10px">Trends</h3>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))">
    ${ch("ACT (5–25)",lineChart(vs,"act",{title:"ACT",min:5,max:25,ticks:[5,10,15,20,25],color:"var(--good)",band:[20,25],bandColor:"var(--good)"}),"Shaded: well controlled (20–25)")}
    ${ch("GINA symptom control (criteria 0–4)",lineChart(ctrl,"s",{title:"control",min:0,max:4,ticks:[0,1,2,3,4],color:"var(--accent)"}),"0 well · 1–2 partly · 3–4 uncontrolled")}
    ${ch("FEV1 % predicted",lineChart(vs,"fev1",{title:"FEV1",min:30,max:110,ticks:[40,60,80,100],unit:"%",color:"var(--primary)",band:[30,60],bandColor:"var(--bad)"}),"Shaded: &lt;60% (high risk)")}
    ${ch("Exacerbations per visit interval",barChart(vs.map(v=>({label:new Date(v.date+"T00:00:00").toLocaleDateString(undefined,{month:"short",year:"2-digit"}),value:+v.exac||0})),{title:"Exacerbations",color:"var(--bad)"}))}
    ${ch("Blood eosinophils (/µL)",lineChart(vs,"eos",{title:"eosinophils",min:0,max:Math.max(800,...vs.map(v=>+v.eos||0)),ticks:[0,150,300,600],color:"var(--c-violet)"}))}
    ${ch("FeNO (ppb)",lineChart(vs,"feno",{title:"FeNO",min:0,max:Math.max(80,...vs.map(v=>+v.feno||0)),ticks:[0,25,50,75],color:"var(--c-cyan)"}))}
    ${ch("Cumulative OCS (g prednisolone)",lineChart(oc,"cum",{title:"cumulative OCS",min:0,max:Math.max(1.2,...oc.map(o=>o.cum)),ticks:[0,0.5,1],color:"var(--c-red)",band:[0.5,Math.max(1.2,...oc.map(o=>o.cum))],bandColor:"var(--warn)"}),"Estimated from courses × "+(p.ocsCourseMg||200)+" mg + maintenance dose × days. Shaded ≥0.5 g.")}
  </div>
  <h3 style="margin:18px 0 10px">Records</h3>
  <div class="stack" style="gap:8px">${vs.slice().reverse().map(v=>{const L=P.level(v), t=(VISIT_TYPES.find(x=>x[0]===v.type)||["","Routine follow-up"])[1];
    return `<div class="vrow"><span class="ld ${L[1]}" aria-hidden="true"></span><span style="min-width:0"><b>${esc(t)}</b><small>${fmtDate(v.date)} · ${esc(L[0])}${v.act!=null&&v.act!==""?` · ACT ${esc(v.act)}`:""}${v.fev1!=null&&v.fev1!==""?` · FEV1 ${esc(v.fev1)}%`:""} · Step ${esc(v.step||"?")}${+v.exac?` · ${esc(v.exac)} exacerbation(s)`:""}${v.plan?" · "+esc(v.plan):""}</small></span><button class="btn ghost sm noprint" data-del-visit="${esc(v.date)}">Remove</button></div>`;}).join("")||`<p class="muted">No records yet. Choose a record type above.</p>`}</div>`);
};
function editForm3(p){
  const sel=(id,opts,val)=>`<select id="${id}">${opts.map(o=>{const [v,l]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${String(val??"")===String(v)?"selected":""}>${esc(l)}</option>`;}).join("")}</select>`;
  const f=(id,l,inner)=>`<div class="field"><label for="${id}">${l}</label>${inner}</div>`;
  return `<h3>Patient details</h3><div class="fgrid" style="margin-top:8px">
  ${f("pe_code","Patient ID / MRN",`<input id="pe_code" type="text" value="${esc(p.code)}">`)}
  ${f("pe_name","Name or initials",`<input id="pe_name" type="text" value="${esc(p.name||"")}">`)}
  ${f("pe_sex","Sex",sel("pe_sex",[["","—"],"F","M"],p.sex))}
  ${f("pe_dob","Date of birth",`<input id="pe_dob" type="date" value="${esc(p.dob||"")}">`)}
  ${f("pe_age","Age group",sel("pe_age",[["adult","Adult/adolescent 12+"],["child","Child 6–11"],["pre","Child ≤5"]],p.age))}
  ${f("pe_track","Track",sel("pe_track",[["1","Track 1"],["2","Track 2"],["-","Not applicable"]],p.track))}
  ${f("pe_dx","Diagnosis confirmed by",sel("pe_dx",[["","Not yet confirmed"],"BDR","PEF variability","Bronchial challenge","ICS trial response","Three criteria (≤5 y)"],p.dxConfirmed?p.dxEvidence||"BDR":""))}
  ${f("pe_smoke","Smoking",sel("pe_smoke",[["","—"],["never","Never"],["former","Former"],["current","Current"],["vaping","Vaping"]],p.smoking))}
  ${f("pe_ap","Action plan given (date)",`<input id="pe_ap" type="date" value="${esc(p.actionPlan||"")}">`)}
  ${f("pe_flu","Influenza vaccine (date)",`<input id="pe_flu" type="date" value="${esc(p.flu||"")}">`)}
  ${f("pe_covid","COVID-19 vaccine (date)",`<input id="pe_covid" type="date" value="${esc(p.covid||"")}">`)}
  ${f("pe_pneumo","Pneumococcal vaccine",sel("pe_pneumo",[["","Not recorded"],["yes","Given"],["no","Not given"]],p.pneumo===true?"yes":p.pneumo===false?"no":""))}
  ${f("pe_bio","Biologic",sel("pe_bio",[["","None"],"Omalizumab","Mepolizumab","Reslizumab","Benralizumab","Depemokimab","Dupilumab","Tezepelumab"],p.biologic&&p.biologic.name))}
  ${f("pe_bios","Biologic start date",`<input id="pe_bios" type="date" value="${esc(p.biologic&&p.biologic.start||"")}">`)}
  ${f("pe_ocsmg","mg prednisolone per OCS course",`<input id="pe_ocsmg" type="number" value="${esc(p.ocsCourseMg||200)}">`)}
  ${f("pe_ocsscr","OCS side-effect screening (date)",`<input id="pe_ocsscr" type="date" value="${esc(p.ocsScreen||"")}">`)}
  ${f("pe_ht","Height checked (date, children)",`<input id="pe_ht" type="date" value="${esc(p.heightChecked||"")}">`)}
  </div><div class="field" style="margin-top:8px"><label for="pe_notes">Notes</label><textarea id="pe_notes">${esc(p.notes||"")}</textarea></div>
  <div class="row" style="margin-top:8px"><button class="btn" data-a="saveedit3">Save details</button><button class="btn ghost" data-a="canceledit">Cancel</button></div>`;
}
function saveEdit3(p){
  const g=id=>$("#"+id).value;
  if(g("pe_code").trim()) p.code=g("pe_code").trim();
  p.name=g("pe_name").trim(); p.sex=g("pe_sex"); p.dob=g("pe_dob"); p.age=g("pe_age"); p.track=g("pe_track");
  p.dxEvidence=g("pe_dx"); p.dxConfirmed=!!p.dxEvidence; p.smoking=g("pe_smoke"); p.actionPlan=g("pe_ap"); p.flu=g("pe_flu"); p.covid=g("pe_covid");
  p.pneumo = g("pe_pneumo")==="yes"?true:g("pe_pneumo")==="no"?false:undefined;
  const bn=g("pe_bio"); p.biologic = bn?{name:bn,start:g("pe_bios")||today()}:null;
  p.ocsCourseMg=+g("pe_ocsmg")||200; p.ocsScreen=g("pe_ocsscr"); p.heightChecked=g("pe_ht"); p.notes=g("pe_notes");
}

/* ---------------- SUMMARY & CARE PLAN (EN / AR) ---------------- */
V.summary = (pid, lang) => {
  const p=P.get(pid); if(!p) return shell(`<p>Patient not found. <a href="#patients">Back</a></p>`);
  const ar = lang==="ar", Fx=patientFacts(p), c=completeness(p), R=recommendations(p), D=domains(p), plan=followPlan(p), l=Fx.l, a=ageYears(p.dob);
  const T = ar ? {title:"ملخص المريض وخطة الرعاية", file:"اكتمال الملف", items:"بنود", clin:"الملخص السريري", dom:"الحالة حسب المجال", rec:"التوصيات حسب الأولوية", fu:"خطة المتابعة", what:"البند", when:"الموعد", by:"الطبيب", date:"التاريخ", id:"رقم المريض", age:"العمر", grp:"الفئة العمرية", foot:"دعم قرار سريري فقط، ولا يغني عن الحكم السريري. مبني على تقرير GINA 2026.", last:"آخر زيارة", step:"خطوة العلاج", ex:"النوبات (12 شهرًا)", ocs:"دورات الكورتيزون الفموي (12 شهرًا)", fev:"FEV1", bio:"العلاج البيولوجي", none:"لا يوجد", done:"مكتمل", miss:"ناقص"}
                 : {title:"Patient summary & care plan", file:"File completeness", items:"items", clin:"Clinical summary", dom:"Status by domain", rec:"Prioritised recommendations", fu:"Follow-up plan", what:"What", when:"When", by:"Clinician", date:"Date", id:"Patient ID", age:"Age", grp:"Age group", foot:"Decision support only; clinical judgement applies. Based on GINA 2026.", last:"Last visit", step:"GINA step", ex:"Exacerbations (12 mo)", ocs:"OCS courses (12 mo)", fev:"FEV1", bio:"Biologic", none:"None", done:"Done", miss:"Missing"};
  const grpAr = {adult:"بالغ/مراهق 12+",child:"طفل 6–11",pre:"طفل 5 سنوات أو أقل"}[p.age];
  return shell(`<div class="crumbs noprint"><a href="#patients">Patients</a>›<a href="#p-${p.id}">${esc(displayName(p))}</a>›<span>Summary</span></div>
  <div class="row noprint" style="margin-bottom:12px"><a class="btn ${ar?"ghost":""} sm" href="#s-${p.id}">English</a><a class="btn ${ar?"":"ghost"} sm" href="#s-${p.id}-ar" lang="ar">العربية</a>
    <button class="btn sm" onclick="window.print()">Print / Save as PDF</button><button class="btn ghost sm" data-a="sumfile" data-lang="${ar?"ar":"en"}">Save report file</button><button class="btn ghost sm" data-copy="sum_main">Copy text</button></div>
  <div class="report-card" id="sum_main" ${ar?'dir="rtl" lang="ar"':""}><div class="pwm" aria-hidden="true">${Array(10).fill(`<span>${AUTHOR}</span>`).join("")}</div>
    <div class="plan-head"><div><div class="eyebrow">${T.title}</div><h2>${esc(displayName(p))}</h2><span class="muted" style="font-size:.86rem">${T.id} ${esc(p.code)}${p.sex?" · "+esc(p.sex):""}${a!=null?` · ${T.age} ${a}`:""} · ${esc(ar?grpAr:ageGroupLabel(p.age))}</span></div>
      <div class="muted" style="font-size:.85rem">${T.date} ${esc(today())}<br>${T.by}: ${esc(clinician())}</div></div>
    <div class="zone"><div class="row" style="gap:14px">${ringSvg(c.pct)}<div><h4 style="margin:0">${T.file}</h4><span class="muted">${c.done}/${c.total} ${T.items}</span></div></div>
      <div style="margin-top:8px">${c.items.map(i=>`<div class="cl"><span class="${i.ok?"chk-done":"chk-miss"}">${i.ok?"✓":"✗"}</span><span>${esc(ar?i.ar:i.en)}</span></div>`).join("")}</div></div>
    <div class="zone"><h4>${T.clin}</h4><table class="tbl">
      <tr><td>${T.last}</td><td>${fmtDate(l.date)}</td><td>${T.step}</td><td>${esc(l.step||"—")}</td></tr>
      <tr><td>ACT / ACQ</td><td>${esc(l.act??"—")} / ${esc(l.acq??"—")}</td><td>${T.fev}</td><td>${Fx.fevV?esc(Fx.fevV.fev1)+"%":"—"}</td></tr>
      <tr><td>${T.ex}</td><td>${Fx.ex12}</td><td>${T.ocs}</td><td>${Fx.ocs12}${+l.maintOcs?` · ${esc(l.maintOcs)} mg/d`:""}</td></tr>
      <tr><td>Eos / FeNO</td><td>${Fx.eosV?esc(Fx.eosV.eos):"—"} / ${Fx.fenoV?esc(Fx.fenoV.feno):"—"}</td><td>${T.bio}</td><td>${Fx.onBio?esc(p.biologic.name)+" ("+fmtDate(p.biologic.start)+")":T.none}</td></tr></table></div>
    <div class="zone"><h4>${T.dom}</h4>${domHtml(D, ar)}</div>
    <div class="zone"><h4>${T.rec}</h4>${recHtml(R, ar)}</div>
    <div class="zone"><h4>${T.fu}</h4><table class="tbl"><thead><tr><th>${T.what}</th><th>${T.when}</th></tr></thead>${plan.map(x=>`<tr><td><b>${esc(ar?x.ar:x.en)}</b></td><td>${esc(ar?x.whenAr:x.when)}</td></tr>`).join("")}</table>
      <p>${ar?"موعد المراجعة القادمة":"Next review booked"}: <b>${fmtDate(l.next)}</b></p></div>
    <div class="plan-foot">${esc(T.foot)} · ${AUTHOR}</div></div>`);
};
function summaryFileHtml(pid, lang){
  const p=P.get(pid), el=$("#sum_main"); if(!p||!el) return "";
  const css=[...document.querySelectorAll("style")].map(s=>s.textContent).join("\n");
  return `<!doctype html><html lang="${lang}" ${lang==="ar"?'dir="rtl"':""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(displayName(p))} — asthma summary</title><style>${css}</style></head><body style="padding:16px;background:#fff">${el.outerHTML}</body></html>`;
}

/* ---------------- DASHBOARD v3 ---------------- */
function timeline(ps){
  const W_=760,H=120,pl=20,pr=20, start=isoAdd(today(),-28), end=isoAdd(today(),56), span=84;
  const x=d=>pl+(W_-pl-pr)*((daysSince(start)-daysSince(d))/span);
  const ev=[]; ps.forEach(p=>{ const l=sortV(p).pop(); if(l&&l.next&&l.next>=start&&l.next<=end) ev.push({d:l.next,p,t:l.next<today()?"bad":"info"}); if(p.biologic&&p.biologic.name){ const r=isoAdd(p.biologic.start,122); if(r>=start&&r<=end) ev.push({d:r,p,t:"warn"}); } });
  const ticks=[]; for(let k=0;k<=span;k+=14) ticks.push(isoAdd(start,k));
  return `<svg class="chart tl" viewBox="0 0 ${W_} ${H}" role="img" aria-label="Reviews timeline">
   <line x1="${pl}" x2="${W_-pr}" y1="60" y2="60" stroke="var(--line)" stroke-width="2"/>
   ${ticks.map(t=>`<line x1="${x(t)}" x2="${x(t)}" y1="54" y2="66" stroke="var(--line)"/><text x="${x(t)}" y="86" text-anchor="middle">${esc(new Date(t+"T00:00:00").toLocaleDateString(undefined,{day:"numeric",month:"short"}))}</text>`).join("")}
   <line x1="${x(today())}" x2="${x(today())}" y1="22" y2="96" stroke="var(--accent)" stroke-width="2" stroke-dasharray="4 3"/><text x="${x(today())}" y="112" text-anchor="middle" style="fill:var(--accent);font-weight:700">today</text>
   ${ev.map((e,i)=>`<a href="#p-${e.p.id}"><circle cx="${x(e.d)}" cy="${60-(i%3)*14-8}" r="7" fill="var(--${e.t==="info"?"primary":e.t})" stroke="var(--surface)" stroke-width="2"><title>${esc(displayName(e.p))}: ${e.t==="warn"?"biologic 4-month review":"review"} ${esc(fmtDate(e.d))}</title></circle></a>`).join("")}
  </svg>${ev.length?"":`<p class="muted" style="font-size:.88rem">No dated reviews in this window.</p>`}`;
}
V.dash = () => {
  const ps=P.active(), E=S.E, td=today(), in14=isoAdd(td,14), h=new Date().getHours();
  const greet = h<12?"Good morning":h<17?"Good afternoon":"Good evening";
  const lv=ps.map(p=>({p,F:patientFacts(p),fl:P.flags(p),R:recommendations(p),c:completeness(p)}));
  const assessed=lv.filter(x=>x.F.l.date), well=assessed.filter(x=>x.F.L[1]==="good").length;
  const k={ total:ps.length, wellPct: assessed.length?Math.round(100*well/assessed.length):null, ex:ps.reduce((s,p)=>s+P.within12(p,"exac"),0), sev:ps.reduce((s,p)=>s+P.within12(p,"ed")+P.within12(p,"adm"),0),
    ocs:lv.filter(x=>x.F.ocs12>=2||+x.F.l.maintOcs>0).length, bio:lv.filter(x=>x.F.onBio).length, overdue:lv.filter(x=>x.F.l.next&&x.F.l.next<td).length, due:lv.filter(x=>x.F.l.next&&x.F.l.next>=td&&x.F.l.next<=in14).length,
    avgFile: lv.length?Math.round(lv.reduce((s,x)=>s+x.c.pct,0)/lv.length):0 };
  const tile=(n,l,f,tone,sub)=>`<a class="kpi ${tone||""}" href="#patients-${f}"><span class="kn num">${n}</span><span class="kl">${esc(l)}</span>${sub?`<span class="ks">${esc(sub)}</span>`:""}</a>`;
  const att=lv.map(x=>({...x, red:x.fl.filter(f=>f[1]==="bad"), amb:x.fl.filter(f=>f[1]==="warn")})).filter(x=>x.red.length||x.amb.length).sort((a,b)=>b.red.length-a.red.length||b.amb.length-a.amb.length).slice(0,6);
  const bundle=[["Written action plan (12 mo)",x=>x.p.actionPlan&&daysSince(x.p.actionPlan)<=365],["Technique checked",x=>x.F.l.tech],["ACT/ACQ recorded",x=>x.F.actV],["Lung function ≤2 years",x=>x.F.fevV&&daysSince(x.F.fevV.date)<=730],["Influenza vaccine (12 mo)",x=>x.p.age==="pre"||(x.p.flu&&daysSince(x.p.flu)<=365)],["Diagnosis confirmed",x=>x.p.dxConfirmed&&x.p.dxEvidence],["Smoking status recorded",x=>x.p.smoking||x.p.age!=="adult"]];
  const ctrl=[["Well controlled","good"],["Partly controlled","warn"],["Uncontrolled","bad"]].map(([l,t])=>({label:l.split(" ")[0], value:lv.filter(x=>x.F.L[0]===l).length, color:`var(--${t})`}));
  const steps=["1","2","3","4","5"].map(s=>({label:"Step "+s, value:lv.filter(x=>String(x.F.l.step)===s).length}));
  const box=store.get("leitner_"+S.edId,{}), mastered=E.learning.flashcards.filter(c=>(box[c.id]||1)>=5).length, ql=store.get("quizlog_"+S.edId,{right:0,total:0}), studied=Object.keys(prog.studied()).length;
  const actsHtml=[["#patients","Patients","Add or open a patient","patients",""],["#emergency","Emergency","Stabilise first, document later","alert","emg"],["#tools","Tools",TOOLS.length+" calculators & algorithms","tools",""],["#learn","Learn",E.meta.modules.length+" GINA 2026 modules","learn",""],["#study-cases","Cases","Step-through clinical cases","study",""],["#study-quiz-all","Quiz","Board-style MCQs","study",""]];
  return shell(`<section class="pulse"><svg class="bg" viewBox="0 0 100 100" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"><path d="M50 5v30M50 35c0 15-22 15-28 40M50 35c0 15 22 15 28 40M32 55c-8 0-14 6-18 12M68 55c8 0 14 6 18 12"/></svg>
    <span class="eyebrow">Clinic pulse · ${esc(new Date().toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long",year:"numeric"}))}</span>
    <h1 style="margin:4px 0 6px">${greet}, ${esc(clinician())}</h1>
    <p>${ps.length?`${ps.length} active patient${ps.length===1?"":"s"} · ${att.filter(x=>x.red.length).length} need${att.filter(x=>x.red.length).length===1?"s":""} urgent attention · ${k.overdue} review${k.overdue===1?"":"s"} overdue`:"No patients yet. Add your first patient, or load the demo cohort to explore the dashboard."}</p>
    <div class="row" style="margin-top:10px"><a class="btn" href="#patients" data-a="addfromdash">Add a patient</a>${P.all().some(p=>p.demo)?"":`<button class="btn ghost" data-a="loaddemo">Load demo patients</button>`}<a class="btn ghost" href="#tool-initial">New consultation</a></div></section>
  <div class="kpis">
    ${tile(k.total,"Active patients","all","","")}
    ${tile(k.wellPct==null?"—":k.wellPct+"%","Well controlled","uncontrolled",k.wellPct==null?"":k.wellPct>=70?"good":"warn","at last visit")}
    ${tile(k.ex,"Exacerbations · 12 mo","exac",k.ex?"warn":"good",k.sev+" ED / admission")}
    ${tile(k.ocs,"OCS burden","ocs",k.ocs?"bad":"good","≥2 courses or maintenance")}
    ${tile(k.bio,"On biologics","bio","","")}
    ${tile(k.overdue,"Reviews overdue","overdue",k.overdue?"bad":"good",k.due+" due in 14 days")}
    ${tile(k.avgFile+"%","File completeness","all",k.avgFile>=80?"good":"warn","average")}
  </div>
  <div class="acts">${actsHtml.map(a=>`<a class="act ${a[4]}" href="${a[0]}"><span class="ai">${ic(a[3]==="alert"?"alert":a[3],18)}</span><b>${esc(a[1])}</b><span>${esc(a[2])}</span></a>`).join("")}</div>
  <div class="dash-grid">
    <section class="card"><div class="row sp"><h3>Needs your attention</h3><span class="muted" style="font-size:.85rem">${att.length} patient${att.length===1?"":"s"}</span></div>
      <div class="stack" style="gap:8px;margin-top:10px">${att.map(x=>`<a class="prow3" href="#p-${x.p.id}" style="box-shadow:none"><span class="ld ${x.red.length?"bad":"warn"}" style="margin:0"></span><span style="min-width:0"><b>${esc(displayName(x.p))}</b>${x.p.demo?`<span class="badge-demo">DEMO</span>`:""}<span class="flags" style="margin-top:5px">${x.red.concat(x.amb).slice(0,3).map(f=>`<span class="pill ${f[1]}">${esc(f[0])}</span>`).join("")}</span></span><span class="muted">›</span></a>`).join("")||`<p class="muted">Nobody flagged.</p>`}</div>
      <p class="muted" style="font-size:.8rem;margin-top:8px">Order: red flags first (exacerbation, OCS burden, FEV1 &lt;60%, ICU), then amber items (control, technique, adherence, overdue review). Each reason is shown; there is no hidden score.</p></section>
    <section class="card"><div class="row sp"><h3>Coming up</h3><span class="muted" style="font-size:.85rem">4 weeks back · 8 weeks ahead</span></div>${timeline(ps)}
      <p class="muted" style="font-size:.8rem">Blue: planned review · red: overdue · amber: biologic 4-month response review (GINA Box 8-5).</p></section>
    <section class="card"><h3>Care bundle</h3><p class="muted" style="font-size:.85rem">% of active patients meeting each GINA-based item</p>
      <div class="stack" style="gap:8px;margin-top:8px">${bundle.map(([l,fn])=>{ const n=lv.filter(fn).length, pc=lv.length?Math.round(100*n/lv.length):0; return `<div><div class="row sp" style="font-size:.9rem"><span>${esc(l)}</span><b class="num">${pc}%</b></div><div class="bar"><i style="width:${pc}%;background:${pc>=80?"var(--good)":pc>=50?"var(--warn)":"var(--bad)"}"></i></div></div>`; }).join("")}</div></section>
    <section class="card"><h3>Control at last visit</h3>${barChart(ctrl,{title:"Control at last visit",color:"var(--primary)"})}<h3 style="margin-top:10px">Current GINA step</h3>${barChart(steps,{title:"Patients by step",color:"var(--accent)"})}</section>
  </div>
  <div class="dash-grid" style="margin-top:14px">
    <section class="card"><div class="row sp"><h3>Learning progress</h3><a href="#study" style="font-size:.85rem">Study</a></div>
      <div class="row" style="gap:22px;margin-top:10px">${[["Topics",Math.round(100*studied/E.topics.length),`${studied}/${E.topics.length}`],["Flashcards",Math.round(100*mastered/E.learning.flashcards.length),`${mastered} mastered`],["Quiz",ql.total?Math.round(100*ql.right/ql.total):0,`${ql.total} answered`]].map(r=>`<div style="text-align:center">${ringSvg(r[1],72)}<div style="font-weight:700;font-size:.9rem;margin-top:4px">${r[0]}</div><div class="muted" style="font-size:.78rem">${r[2]}</div></div>`).join("")}</div></section>
    <a class="hero-card" href="#updates" style="text-decoration:none;min-height:0"><span class="eyebrow">What's new in ${esc(S.edId)}</span><h3>${E.whatsnew.items.length} changes since GINA ${esc(E.whatsnew.previous)}</h3>
      <ul style="margin:0;padding-left:1.1rem;font-size:.9rem">${E.whatsnew.items.slice(0,4).map(w=>`<li>${esc(w.title)}</li>`).join("")}</ul></a>
  </div>`);
};

/* ---------------- EMERGENCY ---------------- */
V.emergency = () => shell(`<section class="emg-hero"><span class="eyebrow" style="color:rgba(255,255,255,.85)">Emergency mode · GINA 2026 Box 9-4, 9-6, 12-5, 12-7</span>
  <h1 style="margin:4px 0">Acute asthma: stabilise first, document later</h1>
  <p>Life-threatening if any of these: start treatment now and call ICU / anaesthesia.</p>
  <div class="lt-list"><span>Drowsy or confused</span><span>Cyanosis</span><span>Silent / quiet chest</span><span>SpO₂ &lt;92% on air</span><span>Unable to speak or drink</span><span>Exhaustion, rising PaCO₂</span></div></section>
  <div class="grid g2">
    <div class="card"><h3>Immediate treatment (≥6 years)</h3><ul>
      <li><b>Anaphylaxis + asthma:</b> IM epinephrine first.</li>
      <li><b>Salbutamol</b> 6–10 puffs + <b>ipratropium</b> 4 puffs by pMDI + spacer (or salbutamol 5 mg + ipratropium 0.25 mg nebulised), up to 3 times, 20–30 min apart. Shake before every puff.</li>
      <li><b>Oxygen</b> only if SpO₂ &lt;92%; target 92–95%.</li>
      <li><b>Systemic corticosteroid:</b> prednisolone 1 mg/kg (max 50 mg) adults; 1–2 mg/kg (max 40 mg) children 6–11.</li>
      <li><b>IV magnesium sulfate</b> 2 g over 20 min if poor response with persistent hypoxaemia.</li>
      <li>Avoid sedation. No routine antibiotics or aminophylline.</li></ul></div>
    <div class="card"><h3>Children ≤5 years</h3><ul>
      <li>Salbutamol 4+ puffs by spacer (or 2.5 mg nebulised), every 20 min up to 3 times.</li>
      <li>Oxygen to keep SpO₂ ≥92%.</li>
      <li>Prednisolone 1–2 mg/kg (max 20 mg &lt;2 y; 30 mg 2–5 y) or dexamethasone 0.3–0.6 mg/kg (max 12 mg).</li>
      <li>Transfer: cyanosis, RR &gt;40, SpO₂ &lt;92%, quiet chest, no response to 3 doses.</li>
      <li>Magnesium 40–50 mg/kg (max 2 g) over 10–20 min if ≥2 years and severe.</li></ul></div>
  </div>
  <h3 style="margin:18px 0 10px">Grade severity</h3><div class="widget" data-w="severity6"></div>
  <h3 style="margin:18px 0 10px">PRAM (2–17 years)</h3><div class="widget" data-w="pram"></div>
  <h3 style="margin:18px 0 10px">Weight-based doses</h3><div class="widget" data-w="ocscalc"></div>
  <div class="row" style="margin-top:14px"><a class="btn ghost" href="#tool-vent">Ventilation helper</a><a class="btn ghost" href="#t-ex-disposition">Discharge / admission criteria</a><a class="btn ghost" href="#t-ex-icu">ICU and ventilation</a></div>`);

/* ---------------- SETTINGS ---------------- */
V.settings = () => {
  const ps=P.all(), theme=store.get("theme","auto")||"auto", vinfo=store.get("vinfo",null);
  return shell(`<div class="page-head"><div><span class="eyebrow">App</span><h1>Settings</h1></div></div>
  <div class="grid g2">
    <div class="card stack"><h3>Clinician</h3>
      <div class="field"><label for="st_name">Name on reports</label><input id="st_name" type="text" value="${esc(clinician())}"></div>
      <div class="row"><button class="btn sm" data-a="saveclin">Save</button></div>
      <p class="muted" style="font-size:.84rem">The watermark “${AUTHOR}” is printed diagonally on every screen and report.</p></div>
    <div class="card stack"><h3>Appearance</h3><div class="seg" data-theme-seg>${[["auto","Auto"],["light","Light"],["dark","Dark"]].map(([v,l])=>`<button type="button" data-th="${v}" class="${theme===v?"on":""}">${l}</button>`).join("")}</div></div>
    <div class="card stack"><h3>Install on this device</h3><div id="instStatus"></div></div>
    <div class="card stack"><h3>Updates</h3>
      <p>App version <b>${APP_VERSION}</b> · build <span class="mono">${esc(APP_BUILD)}</span><br>Guideline: <b>${esc(edInfo(CFG.activeEdition).label)}</b> (${esc(edInfo(CFG.activeEdition).released)})</p>
      <p class="muted" style="font-size:.86rem">The app checks for a newer version when opened, every 6 hours and when you return to it. GitHub checks ginasthma.org every Monday for a new report.</p>
      <div class="row"><button class="btn sm" data-a="checkupd">Check for updates</button><a class="btn ghost sm" href="#updates">Update Centre</a></div><div id="updMsg">${vinfo?`<p class="muted" style="font-size:.84rem">Last check: ${esc(vinfo.at)}</p>`:""}</div></div>
  </div>
  <div class="card stack" style="margin-top:14px"><h3>Patient data</h3>
    <p class="muted" style="font-size:.9rem">${ps.length} patient${ps.length===1?"":"s"} saved in this browser on this device only. Nothing is sent to a server. Save a backup file regularly and to move patients to another device.</p>
    <div class="row"><button class="btn" data-a="bkfile">Save backup file</button><label class="btn ghost" for="bk_file2" style="cursor:pointer">Restore from file</label><input id="bk_file2" type="file" accept=".json,application/json" hidden><button class="btn ghost" data-a="allcsv">Export all visits (CSV)</button></div>
    <div id="bkMsg2"></div>
    <div class="row">${ps.some(p=>p.demo)?`<button class="btn ghost" data-a="rmdemo">Remove demo patients</button>`:`<button class="btn ghost" data-a="loaddemo">Load demo patients</button>`}<button class="btn ghost" data-a="wipe">Erase all patients…</button></div>
    <div id="wipeConfirm" hidden class="callout bad"><b>Erase all ${ps.length} patients from this device?</b> Save a backup first; this cannot be undone. <div class="row" style="margin-top:8px"><button class="btn danger sm" data-a="wipeyes">Erase</button><button class="btn ghost sm" data-a="wipeno">Cancel</button></div></div>
    <p class="muted" style="font-size:.84rem"><a href="#pbackup">Copy/paste backup</a> is still available for devices that cannot save files.</p></div>
  <div class="card" style="margin-top:14px"><h3>About</h3><p>GINA Asthma Mastery — decision support and learning for asthma care, by ${AUTHOR}. Based on ${esc(edInfo(CFG.activeEdition).source)}. Other guidelines and app conventions are labelled.</p>
    <p class="muted" style="font-size:.86rem">Educational and decision-support tool. It does not replace clinical judgement, local guidelines, product information or the official GINA report. Not affiliated with or endorsed by the Global Initiative for Asthma.</p></div>`);
};

/* ---------------- INSTALL (PWA) ---------------- */
const INSTALL = (() => {
  let deferred=null; const ua=navigator.userAgent||"";
  const isIos=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1), isSamsung=/SamsungBrowser/i.test(ua), isAndroid=/android/i.test(ua), isFirefox=/firefox/i.test(ua);
  const installed=()=>window.matchMedia&&matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  const steps=()=> isIos?["Open this page in Safari.","Tap the Share button (square with an arrow).","Choose “Add to Home Screen”, then “Add”."]
    : isSamsung?["Tap the menu (≡) at the bottom.","Choose “Add page to” → “Home screen”.","Open “Asthma Mastery” from your home screen."]
    : isAndroid?["Tap the menu ⋮ at the top right of Chrome.","Choose “Install app” (or “Add to Home screen” → “Install”).","Open “Asthma Mastery” from your home screen or app drawer."]
    : isFirefox?["Firefox on a computer cannot install web apps.","Open this page in Chrome or Edge, then click the install icon in the address bar."]
    : ["Chrome / Edge: click the install icon at the right of the address bar (a screen with an arrow).","Or menu ⋮ → “Cast, save and share” → “Install page as app”."];
  function refresh(){ const b=$("#installBtn"); if(b) b.hidden=installed(); const s=$("#instStatus"); if(s) s.innerHTML = installed()
      ? `<div class="result good"><div class="big">Installed</div><p>You are using the installed app. Open it from your home screen or app list.</p></div>`
      : `<p>Install Asthma Mastery for its own icon, full-screen window and offline use.</p><div class="row"><button class="btn" data-a="install">Install app</button></div><ol class="steps-list">${steps().map(x=>`<li>${esc(x)}</li>`).join("")}</ol>`; }
  function sheet(){ const bg=document.createElement("div"); bg.className="modal-bg";
    bg.innerHTML=`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="iTitle"><span class="eyebrow">Install app</span><h2 id="iTitle" style="margin:6px 0 8px">Add Asthma Mastery to this device</h2><ol class="steps-list">${steps().map(x=>`<li>${esc(x)}</li>`).join("")}</ol><p class="muted" style="font-size:.86rem">Once installed it opens full screen with its own icon and works offline. Long-press the icon on Android for Patients, Emergency and Tools shortcuts.</p><button class="btn" id="iOk" style="margin-top:8px">OK</button></div>`;
    document.body.appendChild(bg); const close=()=>bg.remove(); $("#iOk").onclick=close; bg.addEventListener("click",e=>{ if(e.target===bg) close(); }); }
  async function install(){ if(deferred){ deferred.prompt(); const r=await deferred.userChoice.catch(()=>({outcome:"dismissed"})); deferred=null; if(r.outcome!=="accepted") toast("Install cancelled. You can install later from Settings."); refresh(); } else sheet(); }
  function start(){
    window.addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); deferred=e; refresh(); });
    window.addEventListener("appinstalled", ()=>{ deferred=null; refresh(); toast("Installed. Open “Asthma Mastery” from your home screen."); });
    if("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && location.hostname!=="") navigator.serviceWorker.register("/sw.js").catch(()=>{});
    refresh();
  }
  return {start, install, refresh, installed};
})();

/* ---------------- AUTOMATIC UPDATES ---------------- */
const UPDATER = (() => {
  async function check(manual){
    if(!/^https?:$/.test(location.protocol)) { if(manual) toast("Update check needs the online app"); return; }
    try{
      const r=await fetch("/version.json?ts="+Date.now(),{cache:"no-store"}); if(!r.ok) throw new Error(r.status);
      const v=await r.json(); store.set("vinfo",{at:new Date().toLocaleString(), build:v.build});
      const bar=$("#ubar"); let html="";
      if(v.build && APP_BUILD!=="__BUILD__" && v.build!==APP_BUILD) html+=`<div class="ub"><span>A new version of the app is available (${esc(v.appVersion||"")}). Your patients are kept.</span><button class="btn sm" data-a="reloadapp">Update now</button></div>`;
      const g=v.latestKnownGuideline, cur=v.guideline;
      if(g && cur && +g.year>+cur.year) html+=`<div class="ub warn"><span>${esc(g.title||("GINA "+g.year))} has been published. This app still follows ${esc(cur.id||"GINA "+cur.year)} until its content is reviewed and updated.</span><a class="btn ghost sm" href="${esc(g.url||"https://ginasthma.org/reports/")}" target="_blank" rel="noopener">Open GINA</a></div>`;
      if(bar) bar.innerHTML=html;
      if(manual){ const m=$("#updMsg"); if(m) m.innerHTML=`<p class="callout ${html?"warn":"good"}">${html?"An update is available: see the banner at the top.":"You have the latest version."}</p>`; }
    }catch(e){ if(manual) toast("Could not check for updates (offline?)"); }
  }
  function start(){ check(false); setInterval(()=>check(false), 6*3600e3); document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible"){ const last=store.get("vlast",0); if(Date.now()-last>15*60e3){ store.set("vlast",Date.now()); check(false); } } }); }
  return {start, check};
})();

/* ---------------- v3 events ---------------- */
document.addEventListener("click", e=>{
  const a=e.target.closest("[data-a]"), vt=e.target.closest("[data-vtype]"), th=e.target.closest("[data-th]");
  const r=location.hash.slice(1);
  if(vt && r.startsWith("p-")){ const f=$("#visitForm"); f.hidden=false; const s=$("#v_type"); if(s) s.value=vt.dataset.vtype; f.scrollIntoView({behavior:"smooth",block:"start"}); return; }
  if(th){ const v=th.dataset.th; store.set("theme",v); if(v==="auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme",v); $$("[data-th]").forEach(b=>b.classList.toggle("on",b===th)); updateThemeBtn(); return; }
  if(!a) return; const act=a.dataset.a;
  if(act==="loaddemo"){ const ps=P.all(); if(!ps.some(p=>p.demo)){ P.save(ps.concat(demoCohort())); toast("8 fictional demo patients loaded"); } render(); }
  else if(act==="rmdemo"){ P.save(P.all().filter(p=>!p.demo)); toast("Demo patients removed"); render(); }
  else if(act==="addfromdash"){ e.preventDefault(); location.hash="patients"; setTimeout(()=>{ const f=$("#addForm"); if(f){ f.hidden=false; $("#np_code").focus(); } },80); }
  else if(act==="archive"){ P.update(r.slice(2), p=>{ p.archived=!p.archived; }); toast("Updated"); render(); }
  else if(act==="saveedit3"){ P.update(r.slice(2), saveEdit3); toast("Details saved"); render(); }
  else if(act==="pjson"){ const p=P.get(r.slice(2)); download(`asthma-${p.code}.json`, JSON.stringify(p,null,1), "application/json"); }
  else if(act==="pcsv"){ const p=P.get(r.slice(2)); download(`asthma-${p.code}-visits.csv`, visitsCSV([p]), "text/csv"); }
  else if(act==="allcsv"){ download(`asthma-all-visits-${today()}.csv`, visitsCSV(P.all()), "text/csv"); }
  else if(act==="bkfile"){ download(`asthma-mastery-backup-${today()}.json`, JSON.stringify({app:"gina-asthma-mastery",version:APP_VERSION,exported:new Date().toISOString(),patients:P.all()},null,1), "application/json"); }
  else if(act==="sumfile"){ const m=r.match(/^s-([A-Za-z0-9]+)/); if(m){ const p=P.get(m[1]); download(`asthma-summary-${p.code}-${a.dataset.lang}.html`, summaryFileHtml(m[1], a.dataset.lang), "text/html"); } }
  else if(act==="saveclin"){ store.set("clinician", $("#st_name").value.trim()||AUTHOR); toast("Saved"); render(); }
  else if(act==="wipe"){ $("#wipeConfirm").hidden=false; }
  else if(act==="wipeno"){ $("#wipeConfirm").hidden=true; }
  else if(act==="wipeyes"){ P.save([]); toast("All patients erased"); render(); }
  else if(act==="install"){ INSTALL.install(); }
  else if(act==="checkupd"){ UPDATER.check(true); }
  else if(act==="reloadapp"){ (navigator.serviceWorker&&navigator.serviceWorker.getRegistration?navigator.serviceWorker.getRegistration().then(g=>g&&g.update()):Promise.resolve()).finally(()=>location.reload()); }
});
document.addEventListener("change", e=>{
  if(e.target.id==="repSel" && e.target.value){ location.hash=`r-${location.hash.slice(3)}-${e.target.value}`; }
  if(e.target.id==="bk_file2" && e.target.files[0]){ const fr=new FileReader(); fr.onload=()=>{ const msg=$("#bkMsg2");
    try{ const d=JSON.parse(fr.result); const arr=Array.isArray(d)?d:d.patients; if(!Array.isArray(arr)) throw new Error("No patient list found"); arr.forEach(p=>{ if(!p.id||!p.code||!Array.isArray(p.visits)) throw new Error("A record is missing id, code or visits"); });
      const cur=P.all(), ids=new Set(cur.map(p=>p.id)); P.save(cur.concat(arr.filter(p=>!ids.has(p.id)))); msg.innerHTML=`<div class="callout good">Restored ${arr.filter(p=>!ids.has(p.id)).length} patient(s); ${arr.filter(p=>ids.has(p.id)).length} already present were kept.</div>`;
    }catch(err){ msg.innerHTML=`<div class="callout bad">Could not read that backup: ${esc(err.message)}.</div>`; } }; fr.readAsText(e.target.files[0]); }
});
document.addEventListener("input", e=>{ if(e.target.id==="psearch"){ store.set("psearch", e.target.value); clearTimeout(window.__ps); window.__ps=setTimeout(()=>{ const pos=e.target.selectionStart; render(); const i=$("#psearch"); if(i){ i.focus(); i.setSelectionRange(pos,pos);} },220); } });
function updateThemeBtn(){ const t=store.get("theme","auto")||"auto", l=$("#themeLbl"); if(l) l.textContent = t==="auto"?"Auto theme":t==="dark"?"Dark theme":"Light theme"; }
