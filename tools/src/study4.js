/* =====================================================================
   STUDY v4: spaced-repetition flashcards, quiz modes, cases, statistics
===================================================================== */
const L = () => S.E.learning;
const SK = k => k+"_"+S.edId;                       // per-edition storage key
const dayN = d => Math.floor(new Date((d||today())+"T00:00:00").getTime()/864e5);
const SRS = {
  all(){ return store.get(SK("srs"),{}); },
  save(x){ store.set(SK("srs"),x); },
  card(id){ return this.all()[id] || null; },
  isDue(id){ const c=this.card(id); return !c || c.due<=dayN(); },
  isNew(id){ return !this.card(id); },
  mastered(id){ const c=this.card(id); return !!c && c.int>=21; },
  preview(id, g){ const c=this.card(id)||{ef:2.5,int:0,reps:0}; return this.next(c,g).int; },
  next(c, g){ // g: 0 again, 1 hard, 2 good, 3 easy  (simplified SM-2)
    let {ef=2.5,int=0,reps=0,lapses=0}=c;
    if(g===0){ lapses++; reps=0; int=0; ef=Math.max(1.3,ef-0.2); }
    else if(reps===0){ int = g===1?1 : g===2?1 : 3; reps=1; if(g===3) ef+=0.15; }
    else if(reps===1){ int = g===1?3 : g===2?6 : 9; reps=2; if(g===1) ef=Math.max(1.3,ef-0.15); if(g===3) ef+=0.15; }
    else { const base=Math.max(1,int); int = Math.round(g===1? base*1.2 : g===2? base*ef : base*ef*1.3); reps++; if(g===1) ef=Math.max(1.3,ef-0.15); if(g===3) ef+=0.15; }
    return {ef:Math.round(ef*100)/100,int,reps,lapses,due:dayN()+int,last:today()};
  },
  rate(id,g){ const a=this.all(); a[id]=this.next(a[id]||{},g); this.save(a); }
};
const STAR = {
  all(){ return store.get(SK("star"),{}); },
  has(id){ return !!this.all()[id]; },
  toggle(id){ const a=this.all(); if(a[id]) delete a[id]; else a[id]=1; store.set(SK("star"),a); return !!a[id]; }
};
const QSTAT = {
  all(){ return store.get(SK("qstat"),{}); },
  log(id, ok){ const a=this.all(), s=a[id]||{seen:0,right:0}; s.seen++; if(ok) s.right++; s.last=ok?1:0; s.at=today(); a[id]=s; store.set(SK("qstat"),a); }
};
function studyDay(){ const st=store.get("streak",{last:null,n:0}), t=today(); if(st.last===t) return st;
  const y=new Date(); y.setDate(y.getDate()-1); const ys=y.toISOString().slice(0,10);
  const n = st.last===ys ? st.n+1 : 1; const o={last:t,n,best:Math.max(n,st.best||0)}; store.set("streak",o); return o; }
function streakNow(){ const st=store.get("streak",{last:null,n:0}); const y=new Date(); y.setDate(y.getDate()-1); const ys=y.toISOString().slice(0,10); return (st.last===today()||st.last===ys)?st.n:0; }
function shuffle(a){ a=a.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function pool(filter, arr){
  if(filter==="all"||!filter) return arr;
  if(filter==="new") return arr.filter(x=>x.tag==="new"+S.edId);
  if(filter==="star") return arr.filter(x=>STAR.has(x.id));
  if(filter==="missed"){ const q=QSTAT.all(); return arr.filter(x=>q[x.id]&&q[x.id].last===0); }
  if(filter==="unseen"){ const q=QSTAT.all(); return arr.filter(x=>!q[x.id]); }
  if(filter==="due") return arr.filter(x=>SRS.isDue(x.id));
  return arr.filter(x=>x.m===filter);
}
const filterLabel = f => ({all:"All modules",new:"What's new "+S.edId,star:"Starred",missed:"Missed last time",unseen:"Not yet answered",due:"Due today"})[f] || (modOf(f)||{title:f}).title;
const filterOpts = (cur, extra) => [["all","All modules"],...extra,["new","What's new "+S.edId]].concat(S.E.meta.modules.map(m=>[m.id,m.title])).map(([v,l])=>`<option value="${v}" ${v===cur?"selected":""}>${esc(l)}</option>`).join("");
const ivl = d => d<1?"<1 day":d===1?"1 day":d<30?d+" days":d<365?Math.round(d/30)+" mo":Math.round(d/365)+" y";

function moduleStats(){
  const cards=L().flashcards, qs=L().mcqs, q=QSTAT.all();
  return S.E.meta.modules.map(m=>{
    const c=cards.filter(x=>x.m===m.id), mq=qs.filter(x=>x.m===m.id);
    const seen=mq.filter(x=>q[x.id]), seenN=seen.reduce((s,x)=>s+q[x.id].seen,0), rightN=seen.reduce((s,x)=>s+q[x.id].right,0);
    return {m, cards:c.length, mastered:c.filter(x=>SRS.mastered(x.id)).length, learned:c.filter(x=>!SRS.isNew(x.id)).length, due:c.filter(x=>SRS.isDue(x.id)&&!SRS.isNew(x.id)).length,
      qs:mq.length, answered:seen.length, acc: seenN?Math.round(100*rightN/seenN):null, topics:prog.modulePct(m.id)};
  });
}
function ring(pct, size, label){ const s=size||76, r=s/2-6, c=2*Math.PI*r, col=pct>=80?"var(--good)":pct>=50?"var(--warn)":pct>0?"var(--bad)":"var(--line)";
  return `<div class="ring" style="width:${s}px;height:${s}px"><svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" aria-hidden="true"><circle cx="${s/2}" cy="${s/2}" r="${r}" fill="none" stroke="var(--surface2)" stroke-width="7"/><circle cx="${s/2}" cy="${s/2}" r="${r}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c*pct/100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${s/2} ${s/2})"/></svg><b>${label??pct+"%"}</b></div>`; }

/* ---------- Study hub ---------- */
V.study = () => {
  const cards=L().flashcards, mcqs=L().mcqs, q=QSTAT.all();
  const due=cards.filter(c=>SRS.isDue(c.id)&&!SRS.isNew(c.id)).length, fresh=cards.filter(c=>SRS.isNew(c.id)).length, mastered=cards.filter(c=>SRS.mastered(c.id)).length;
  const answered=Object.keys(q).length, seenT=Object.values(q).reduce((s,x)=>s+x.seen,0), rightT=Object.values(q).reduce((s,x)=>s+x.right,0);
  const missed=pool("missed",mcqs).length, stars=pool("star",cards).length+pool("star",mcqs).length;
  const ms=moduleStats(), weak=ms.filter(x=>x.acc!==null&&x.answered>=3).sort((a,b)=>a.acc-b.acc).slice(0,3).filter(x=>x.acc<80);
  const hist=store.get(SK("qhist"),[]).slice(-8);
  return shell(`<div class="row sp"><div><span class="eyebrow">Study</span><h1>Learn by doing</h1><p class="muted">${cards.length} flashcards · ${mcqs.length} questions · ${L().cases.length} clinical cases, all referenced to ${esc(edInfo(S.edId).label)}.</p></div></div>
  <div class="stat-strip">
    <div>${ring(cards.length?Math.round(100*mastered/cards.length):0,72)}<span><b>${mastered}</b> cards mastered</span></div>
    <div>${ring(seenT?Math.round(100*rightT/seenT):0,72, seenT?undefined:"—")}<span><b>${answered}/${mcqs.length}</b> questions answered</span></div>
    <div><div class="big-n">${due}</div><span>cards due today</span></div>
    <div><div class="big-n">${streakNow()}<small>🔥</small></div><span>day streak</span></div>
  </div>
  <div class="grid g3" style="margin-top:14px">
    <a class="qt hero-q" href="#study-flash-all"><span class="eyebrow">Flashcards</span><b>${due?`Review ${due} due card${due===1?"":"s"}`:fresh?"Learn new cards":"All caught up"}</b><span>${fresh} new · spaced repetition: cards you know come back later, hard ones sooner.</span></a>
    <a class="qt" href="#study-quiz-all"><span class="eyebrow">Quiz</span><b>Practice questions</b><span>Instant feedback with explanation and GINA reference. Choose module and length.</span></a>
    <a class="qt" href="#study-exam"><span class="eyebrow">Exam mode</span><b>Timed mock exam</b><span>40 questions, 60 minutes, review at the end, score by module.</span></a>
    <a class="qt" href="#study-quiz-missed"><span class="eyebrow">Fix mistakes</span><b>Missed questions (${missed})</b><span>Questions you got wrong last time.</span></a>
    <a class="qt" href="#study-cases"><span class="eyebrow">Cases</span><b>Clinical cases</b><span>${L().cases.length} step-through cases: diagnosis → treatment → follow-up.</span></a>
    <a class="qt" href="#study-quiz-new"><span class="eyebrow">What's new</span><b>${esc(S.edId)} changes</b><span>${pool("new",mcqs).length} questions and ${pool("new",cards).length} cards on this edition's changes.</span></a>
  </div>
  ${weak.length?`<div class="card" style="margin-top:14px"><h3>Focus next</h3><p class="muted" style="font-size:.9rem">Your lowest-scoring modules (at least 3 questions answered):</p><div class="stack" style="gap:8px;margin-top:8px">${weak.map(w=>`<div class="row sp"><span><b>${esc(w.m.title)}</b> <span class="muted">${w.acc}% correct</span></span><span class="row"><a class="btn ghost sm" href="#m-${w.m.id}">Read</a><a class="btn ghost sm" href="#study-flash-${w.m.id}">Cards</a><a class="btn sm" href="#study-quiz-${w.m.id}">Quiz</a></span></div>`).join("")}</div></div>`:""}
  ${stars?`<div class="row" style="margin-top:12px"><a class="btn ghost sm" href="#study-flash-star">★ Starred cards</a><a class="btn ghost sm" href="#study-quiz-star">★ Starred questions</a></div>`:""}
  <div class="section-h"><h2>Progress by module</h2></div>
  <div class="mod-table"><div class="mt-h"><span>Module</span><span>Topics read</span><span>Cards mastered</span><span>Quiz accuracy</span><span></span></div>
  ${ms.map(x=>`<div class="mt-r" style="--mc:var(--c-${x.m.color})"><span class="mt-name"><i class="dot"></i>${esc(x.m.title)}</span>
    <span><span class="bar"><i style="width:${x.topics}%"></i></span><small>${x.topics}%</small></span>
    <span><span class="bar"><i style="width:${x.cards?100*x.mastered/x.cards:0}%;background:var(--good)"></i></span><small>${x.mastered}/${x.cards}</small></span>
    <span><span class="bar"><i style="width:${x.acc||0}%;background:${x.acc===null?"var(--line)":x.acc>=80?"var(--good)":x.acc>=60?"var(--warn)":"var(--bad)"}"></i></span><small>${x.acc===null?"—":x.acc+"%"} · ${x.answered}/${x.qs}</small></span>
    <span class="row" style="gap:6px;justify-content:flex-end">${x.cards?`<a class="btn ghost sm" href="#study-flash-${x.m.id}">Cards</a>`:""}${x.qs?`<a class="btn ghost sm" href="#study-quiz-${x.m.id}">Quiz</a>`:""}</span></div>`).join("")}</div>
  ${hist.length?`<div class="section-h"><h2>Recent quizzes</h2></div><div class="card"><div class="stack" style="gap:6px">${hist.slice().reverse().map(h=>`<div class="row sp" style="font-size:.92rem"><span>${esc(h.date)} · ${esc(h.mode==="exam"?"Exam":"Practice")} · ${esc(filterLabel(h.filter))}</span><b class="num">${h.right}/${h.total} (${Math.round(100*h.right/h.total)}%)</b></div>`).join("")}</div></div>`:""}
  <div class="row" style="margin-top:14px"><button class="btn ghost sm" data-a="resetstudy">Reset study progress for ${esc(S.edId)}</button></div>`);
};

/* ---------- Flashcards ---------- */
V.flash = () => shell(`<div class="crumbs"><a href="#study">Study</a>›<span>Flashcards</span></div><div id="fc"></div>`);
function runFlash(filter){
  const el=$("#fc"), cards=pool(filter,L().flashcards);
  if(!cards.length){ el.innerHTML=`<h1>Flashcards</h1><p class="muted">No cards in “${esc(filterLabel(filter))}” yet.</p><a class="btn ghost" href="#study-flash-all">All cards</a>`; return; }
  const dueOld=shuffle(cards.filter(c=>SRS.isDue(c.id)&&!SRS.isNew(c.id))), fresh=shuffle(cards.filter(c=>SRS.isNew(c.id)));
  let queue=dueOld.concat(fresh.slice(0,Math.max(0,20-dueOld.length))), cram=false;
  if(!queue.length){ cram=true; queue=shuffle(cards).slice(0,20); }
  const total=queue.length; let flipped=false, done=0, tally=[0,0,0,0];
  const head=()=>`<div class="row sp" style="margin-bottom:10px"><h1>Flashcards</h1><select id="fc_f" aria-label="Deck">${filterOpts(filter,[["due","Due today"],["star","Starred"]])}</select></div>`;
  const draw=()=>{
    if(!queue.length){ studyDay();
      el.innerHTML=head()+`<div class="result good"><div class="big">Session complete</div><p>${done} card${done===1?"":"s"} reviewed · Again ${tally[0]} · Hard ${tally[1]} · Good ${tally[2]} · Easy ${tally[3]}</p></div>
      <div class="row" style="margin-top:12px"><button class="btn" data-a="fcmore">Study more (practice mode)</button><a class="btn ghost" href="#study-quiz-${esc(filter)}">Quiz on this deck</a><a class="btn ghost" href="#study">Back to Study</a></div>`;
      bind(); return; }
    const c=queue[0], m=modOf(c.m)||{title:c.m,color:"blue"}, st=STAR.has(c.id), isNew=SRS.isNew(c.id);
    el.innerHTML=head()+`<div class="bar" style="margin:4px 0 12px"><i style="width:${100*done/(done+queue.length)}%"></i></div>
    <div class="row sp" style="margin-bottom:8px;font-size:.88rem"><span class="muted">${cram?"Practice (nothing due)":`${queue.length} left`} · ${isNew?`<span class="pill new">NEW CARD</span>`:"review"}</span><button class="star-btn ${st?"on":""}" data-a="star" aria-pressed="${st}" title="Star this card (S)">${st?"★":"☆"} Star</button></div>
    <div class="flip ${flipped?"is-flipped":""}" id="fc_card" tabindex="0" role="button" aria-label="${flipped?"Answer shown":"Show answer"}" style="--mc:var(--c-${m.color})">
      <div class="flip-in">
        <div class="face front"><span class="eyebrow">${esc(m.title)}${c.tag?` · <span class="pill new">NEW ${esc(S.edId)}</span>`:""}</span><div class="q">${esc(c.q)}</div><span class="muted hint">Tap or press Space to reveal</span></div>
        <div class="face back"><span class="eyebrow">Answer</span><div class="q sm">${esc(c.q)}</div><div class="a">${esc(c.a)}</div><span class="ref">GINA ${esc(S.edId)} · ${esc(c.ref)}</span></div>
      </div></div>
    <div class="grade ${flipped?"":"hide"}" aria-hidden="${!flipped}">${["Again","Hard","Good","Easy"].map((l,g)=>`<button class="g g${g}" data-g="${g}" ${flipped?"":"tabindex=\"-1\""}><b>${l}</b><small>${cram?"":g===0?"soon":ivl(SRS.preview(c.id,g))}</small><kbd>${g+1}</kbd></button>`).join("")}</div>
    ${flipped?"":`<div class="row" style="justify-content:center;margin-top:12px"><button class="btn" data-a="flip">Show answer</button></div>`}
    <p class="muted kbd-hint">Keys: Space flip · 1 Again · 2 Hard · 3 Good · 4 Easy · S star</p>`;
    bind();
  };
  const rate=g=>{ const c=queue.shift(); if(!cram) SRS.rate(c.id,g); tally[g]++; done++; if(g===0) queue.splice(Math.min(queue.length,3),0,c); flipped=false; draw(); };
  const bind=()=>{ const s=$("#fc_f"); if(s) s.onchange=e=>{ location.hash="study-flash-"+e.target.value; }; };
  el.onclick=e=>{ const g=e.target.closest("[data-g]"), a=e.target.closest("[data-a]");
    if(g&&flipped){ rate(+g.dataset.g); return; }
    if(a&&a.dataset.a==="star"){ STAR.toggle(queue[0].id); draw(); return; }
    if(a&&a.dataset.a==="fcmore"){ cram=true; queue=shuffle(cards).slice(0,20); draw(); return; }
    if((a&&a.dataset.a==="flip")||(e.target.closest("#fc_card")&&!flipped)){ flipped=true; draw(); const b=$(".grade .g2"); if(b) b.focus({preventScroll:true}); } };
  const key=e=>{ if(!document.body.contains(el)){ document.removeEventListener("keydown",key); return; } if(/input|select|textarea/i.test(e.target.tagName)) return;
    if(e.key===" "||e.key==="Enter"){ if(!flipped&&queue.length){ e.preventDefault(); flipped=true; draw(); } }
    else if(/^[1-4]$/.test(e.key)&&flipped){ rate(+e.key-1); }
    else if((e.key==="s"||e.key==="S")&&queue.length){ STAR.toggle(queue[0].id); draw(); } };
  document.addEventListener("keydown",key);
  draw();
}

/* ---------- Quiz (practice + exam) ---------- */
V.quiz = () => shell(`<div class="crumbs"><a href="#study">Study</a>›<span>Quiz</span></div><div id="qz"></div>`);
function quizSetup(filter, exam){
  const el=$("#qz"); const n=k=>pool(k,L().mcqs).length;
  const avail=n(filter);
  el.innerHTML=`<span class="eyebrow">${exam?"Exam mode":"Practice"}</span><h1>${exam?"Timed mock exam":"Quiz"}</h1>
  <div class="card stack" style="margin-top:12px;max-width:640px">
    <div class="field"><label for="qz_f">Questions from</label><select id="qz_f">${filterOpts(filter,[["unseen",`Not yet answered (${n("unseen")})`],["missed",`Missed last time (${n("missed")})`],["star",`Starred (${n("star")})`]])}</select></div>
    <div class="field"><label>Mode</label><div class="seg" id="qz_m"><button type="button" data-mode="practice" class="${exam?"":"on"}">Practice · instant feedback</button><button type="button" data-mode="exam" class="${exam?"on":""}">Exam · timed, review at end</button></div></div>
    <div class="field"><label>Number of questions</label><div class="seg" id="qz_n">${[10,20,40].map(k=>`<button type="button" data-n="${k}" class="${k===(exam?40:10)?"on":""}">${k}</button>`).join("")}<button type="button" data-n="999">All</button></div></div>
    <p class="muted" id="qz_av" style="font-size:.88rem">${avail} question${avail===1?"":"s"} available. Answer options are shuffled each time.</p>
    <div class="row"><button class="btn" data-a="qzstart">Start</button><a class="btn ghost" href="#study">Back</a></div></div>`;
  const segs=id=>$$(`#${id} button`).forEach(b=>b.onclick=()=>{ $$(`#${id} button`).forEach(x=>x.classList.toggle("on",x===b)); });
  segs("qz_m"); segs("qz_n");
  $("#qz_f").onchange=e=>{ const k=n(e.target.value); $("#qz_av").textContent=`${k} question${k===1?"":"s"} available. Answer options are shuffled each time.`; };
  el.onclick=e=>{ const a=e.target.closest("[data-a=qzstart]"); if(!a) return;
    const f=$("#qz_f").value, mode=$("#qz_m .on").dataset.mode, cnt=+$("#qz_n .on").dataset.n;
    runQuizSession(f, mode==="exam", cnt); };
}
function runQuizSession(filter, exam, count){
  const el=$("#qz"), all=pool(filter,L().mcqs);
  if(!all.length){ el.innerHTML=`<h1>Quiz</h1><p class="muted">No questions in “${esc(filterLabel(filter))}”.</p><button class="btn ghost" data-a="qzback">Choose again</button>`; el.onclick=e=>{ if(e.target.closest("[data-a=qzback]")) quizSetup("all",exam); }; return; }
  const set=shuffle(all).slice(0,Math.min(count,all.length)).map(q=>{ const order=shuffle(q.o.map((_,k)=>k)); return {q, order, ans:null}; });
  let i=0, t0=Date.now(), limit=exam?Math.round(set.length*90):0, timer=null;
  const fmt=s=>`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;
  const finish=()=>{ clearInterval(timer); studyDay();
    const right=set.filter(x=>x.ans===x.q.a).length, pct=Math.round(100*right/set.length);
    set.forEach(x=>{ if(x.ans!==null) QSTAT.log(x.q.id, x.ans===x.q.a); });
    const h=store.get(SK("qhist"),[]); h.push({date:today(),mode:exam?"exam":"practice",filter,right,total:set.length}); store.set(SK("qhist"),h.slice(-50));
    const byM={}; set.forEach(x=>{ const k=x.q.m; byM[k]=byM[k]||[0,0]; byM[k][1]++; if(x.ans===x.q.a) byM[k][0]++; });
    const wrong=set.filter(x=>x.ans!==x.q.a);
    el.innerHTML=`<h1>${exam?"Exam":"Quiz"} complete</h1>
    <div class="result ${pct>=80?"good":pct>=60?"warn":"bad"}" style="margin-top:12px"><div class="big num">${right} / ${set.length} · ${pct}%</div><p>${esc(filterLabel(filter))}${exam?` · time ${fmt(Math.round((Date.now()-t0)/1000))}`:""} · ${pct>=80?"Excellent":pct>=60?"Good — review the explanations below":"Keep going — read the modules below, then retry the missed questions"}</p></div>
    <div class="card" style="margin-top:12px"><h3>Score by module</h3><div class="stack" style="gap:6px;margin-top:8px">${Object.entries(byM).map(([k,v])=>{const p=Math.round(100*v[0]/v[1]);return `<div class="row sp" style="font-size:.92rem"><a href="#m-${k}">${esc((modOf(k)||{title:k}).title)}</a><span class="num"><b>${v[0]}/${v[1]}</b> <span class="pill ${p>=80?"good":p>=60?"warn":"bad"}">${p}%</span></span></div>`;}).join("")}</div></div>
    ${wrong.length?`<div class="section-h"><h2>Review (${wrong.length})</h2></div><div class="stack">${wrong.map(x=>`<div class="card"><p style="font-weight:600">${esc(x.q.q)}</p>${x.ans!==null?`<p class="wrong-a">Your answer: ${esc(x.q.o[x.ans])}</p>`:`<p class="wrong-a">Not answered</p>`}<p class="right-a">Correct: ${esc(x.q.o[x.q.a])}</p><p style="font-size:.94rem">${esc(x.q.e)}</p><div class="row sp"><span class="ref">GINA ${esc(S.edId)} · ${esc(x.q.ref)}</span><button class="star-btn ${STAR.has(x.q.id)?"on":""}" data-star="${esc(x.q.id)}">${STAR.has(x.q.id)?"★":"☆"} Star</button></div></div>`).join("")}</div>`:""}
    <div class="row" style="margin-top:14px"><button class="btn" data-a="qzagain">New round</button>${wrong.length?`<a class="btn ghost" href="#study-quiz-missed">Retry missed</a>`:""}<a class="btn ghost" href="#study">Back to Study</a></div>`;
    el.onclick=e=>{ const s=e.target.closest("[data-star]"); if(s){ const on=STAR.toggle(s.dataset.star); s.classList.toggle("on",on); s.textContent=(on?"★":"☆")+" Star"; return; }
      if(e.target.closest("[data-a=qzagain]")) quizSetup(filter, exam); };
  };
  const draw=()=>{
    if(i>=set.length){ finish(); return; }
    const x=set[i], q=x.q, shown=!exam&&x.ans!==null, left=exam?Math.max(0,limit-Math.round((Date.now()-t0)/1000)):0;
    el.innerHTML=`<div class="row sp"><h1>${exam?"Exam":"Quiz"}</h1><span class="row" style="gap:8px">${exam?`<span class="pill" id="qz_t">⏱ ${fmt(left)}</span>`:""}<span class="pill">${esc(filterLabel(filter))}</span></span></div>
    <div class="bar" style="margin:10px 0 16px"><i style="width:${100*i/set.length}%"></i></div>
    <div class="card qcard"><div class="row sp"><span class="eyebrow">Question ${i+1} of ${set.length} · ${esc((modOf(q.m)||{title:q.m}).title)}</span><span class="row" style="gap:6px">${q.tag?`<span class="pill new">NEW</span>`:""}<button class="star-btn ${STAR.has(q.id)?"on":""}" data-a="star">${STAR.has(q.id)?"★":"☆"}</button></span></div>
    <p class="qtext">${esc(q.q)}</p>
    ${x.order.map((k,pos)=>{ const cls=shown?(k===q.a?"right":k===x.ans?"wrong":"dim"):(exam&&x.ans===k?"picked":""); return `<button class="opt ${cls}" data-k="${k}" ${shown?"disabled":""}><span class="ol">${String.fromCharCode(65+pos)}</span><span>${esc(q.o[k])}</span></button>`; }).join("")}
    ${shown?`<div class="callout ${x.ans===q.a?"good":"bad"}"><b>${x.ans===q.a?"Correct.":"Not quite."}</b> ${esc(q.e)}<br><span class="ref">GINA ${esc(S.edId)} · ${esc(q.ref)}</span></div>`:""}
    <div class="row sp" style="margin-top:10px">${i>0&&exam?`<button class="btn ghost" data-a="prev">‹ Previous</button>`:"<span></span>"}
      ${shown||exam?`<button class="btn" data-a="next" ${exam&&x.ans===null?"":""}>${i+1<set.length?(exam&&x.ans===null?"Skip ›":"Next ›"):(exam?"Finish exam":"See score")}</button>`:""}</div></div>
    <p class="muted kbd-hint">Keys: A–${String.fromCharCode(64+q.o.length)} answer · Enter next</p>`;
  };
  if(exam){ timer=setInterval(()=>{ if(!document.body.contains(el)){ clearInterval(timer); return; } const left=limit-Math.round((Date.now()-t0)/1000); const t=$("#qz_t"); if(t) t.textContent="⏱ "+fmt(Math.max(0,left)); if(left<=0){ toast("Time is up"); i=set.length; draw(); } },1000); }
  const answer=k=>{ const x=set[i]; if(!exam&&x.ans!==null) return; x.ans=k; draw(); };
  el.onclick=e=>{ const o=e.target.closest("[data-k]"), a=e.target.closest("[data-a]");
    if(o){ answer(+o.dataset.k); return; }
    if(!a) return;
    if(a.dataset.a==="next"){ i++; draw(); }
    else if(a.dataset.a==="prev"){ i=Math.max(0,i-1); draw(); }
    else if(a.dataset.a==="star"){ STAR.toggle(set[i].q.id); draw(); } };
  const key=e=>{ if(!document.body.contains(el)||i>=set.length){ document.removeEventListener("keydown",key); return; } if(/input|select|textarea/i.test(e.target.tagName)) return;
    const x=set[i], k=e.key.toUpperCase().charCodeAt(0)-65;
    if(e.key.length===1&&k>=0&&k<x.order.length){ answer(x.order[k]); }
    else if(e.key==="Enter"&&(exam||x.ans!==null)){ e.preventDefault(); i++; draw(); } };
  document.addEventListener("keydown",key);
  draw();
}
function runQuiz(arg){ if(arg==="exam") quizSetup("all",true); else quizSetup(arg||"all",false); }

/* ---------- Cases ---------- */
V.cases = () => { const done=store.get(SK("casesdone"),{});
  return shell(`<div class="crumbs"><a href="#study">Study</a>›<span>Cases</span></div><h1>Clinical cases</h1><p class="muted">Work through each case step by step. Every decision is explained with its GINA source.</p>
  <div class="grid g3" style="margin-top:14px">${L().cases.map(c=>`<a class="qt" href="#study-case-${c.id}"><span class="eyebrow">${esc(c.tag)}</span><b>${esc(c.title)}</b><span>${c.steps.length} steps${done[c.id]!=null?` · best ${done[c.id]}/${c.steps.length} ✓`:""}</span></a>`).join("")}</div>`); };
V.casePage = () => shell(`<div class="crumbs"><a href="#study">Study</a>›<a href="#study-cases">Cases</a></div><div id="cs"></div>`);
function runCase(id){
  const c=L().cases.find(x=>x.id===id), el=$("#cs"); if(!c){ el.innerHTML="<p>Case not found.</p>"; return; }
  let i=0, ans=null, score=0; const hist=[]; const orders=c.steps.map(s=>shuffle(s.o.map((_,k)=>k)));
  const draw=()=>{
    el.innerHTML=`<span class="eyebrow">${esc(c.tag)}</span><h1>${esc(c.title)}</h1><div class="bar" style="margin:10px 0 14px"><i style="width:${100*i/c.steps.length}%"></i></div>
    <div class="stack case-flow">${hist.map((h,k)=>`<div class="card past"><span class="eyebrow">Step ${k+1}</span><p>${esc(h.s.text)}</p><p class="${h.ok?"right-a":"wrong-a"}"><b>${esc(h.s.o[h.s.a])}</b></p><p class="muted" style="font-size:.9rem">${esc(h.s.e)}</p></div>`).join("")}
    ${i<c.steps.length?(()=>{const s=c.steps[i];return `<div class="card"><span class="eyebrow">Step ${i+1} of ${c.steps.length}</span><p class="qtext">${esc(s.text)}</p>
      ${orders[i].map((k,pos)=>`<button class="opt ${ans!==null?(k===s.a?"right":k===ans?"wrong":"dim"):""}" data-k="${k}" ${ans!==null?"disabled":""}><span class="ol">${String.fromCharCode(65+pos)}</span><span>${esc(s.o[k])}</span></button>`).join("")}
      ${ans!==null?`<div class="callout ${ans===s.a?"good":"bad"}"><b>${ans===s.a?"Correct.":"Better choice: "+esc(s.o[s.a])+"."}</b> ${esc(s.e)}</div><button class="btn" data-a="next">${i+1<c.steps.length?"Continue":"Finish case"}</button>`:""}</div>`;})()
    :`<div class="result ${score===c.steps.length?"good":"warn"}"><div class="big">Case complete · ${score}/${c.steps.length}</div></div><div class="row" style="margin-top:10px"><button class="btn ghost" data-a="redo">Try again</button><a class="btn" href="#study-cases">More cases</a></div>`}</div>`;
  };
  el.onclick=e=>{ const o=e.target.closest("[data-k]"), a=e.target.closest("[data-a]");
    if(o&&ans===null){ ans=+o.dataset.k; if(ans===c.steps[i].a) score++; draw(); }
    else if(a&&a.dataset.a==="next"){ hist.push({s:c.steps[i],ok:ans===c.steps[i].a}); i++; ans=null;
      if(i>=c.steps.length){ const d=store.get(SK("casesdone"),{}); d[c.id]=Math.max(d[c.id]||0,score); store.set(SK("casesdone"),d); studyDay(); } draw(); }
    else if(a&&a.dataset.a==="redo") runCase(id); };
  draw();
}
/* topic self-test block */
function topicSelfTest(t){
  const cards=L().flashcards.filter(c=>c.m===t.module), qs=L().mcqs.filter(q=>q.m===t.module);
  if(!cards.length&&!qs.length) return "";
  const c=shuffle(cards)[0];
  return `<div class="selftest noprint"><div><span class="eyebrow">Test yourself</span>${c?`<details><summary>${esc(c.q)}</summary><p>${esc(c.a)} <span class="ref">${esc(c.ref)}</span></p></details>`:""}</div>
  <div class="row">${cards.length?`<a class="btn ghost sm" href="#study-flash-${t.module}">${cards.length} cards</a>`:""}${qs.length?`<a class="btn sm" href="#study-quiz-${t.module}">${qs.length} questions</a>`:""}</div></div>`;
}
