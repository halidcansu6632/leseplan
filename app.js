{
// ---------- Hilfen ----------
const $=id=>document.getElementById(id);
const pad=(n,l=2)=>String(n).padStart(l,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parse=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const days=(a,b)=>Math.round((parse(b)-parse(a))/864e5);
const addDays=(s,n)=>{const d=parse(s);d.setDate(d.getDate()+n);return iso(d)};
const fmt=s=>parse(s).toLocaleDateString('de-DE',{day:'numeric',month:'long',year:'numeric'});
const arNum=n=>String(n).replace(/\d/g,c=>'٠١٢٣٤٥٦٧٨٩'[c]);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>iso(new Date());
const rnd=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return Array.from(a,b=>'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b%56]).join('')};
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const cache={};
const getJSON=u=>cache[u]||(cache[u]=fetch(u).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()}).catch(e=>{delete cache[u];throw e}));
const streakOf=dates=>{const ds=new Set(dates);let d=today(),n=0;if(!ds.has(d))d=addDays(d,-1);while(ds.has(d)){n++;d=addDays(d,-1)}return n};

// ---------- Zustand ----------
const KEY='leseplan';
const fresh=()=>({v:1,t:0,mushaf:'tr',k:{start:today(),done:{}},c:{start:today(),rounds:0,done:{},log:{}},w:{start:today(),cards:{},log:{}}});
let S=Object.assign(fresh(),store.get(KEY,{}));
const P=Object.assign({mode:'both',lang:'de',fs:30,cv:{a:1,o:1,m:0}},store.get(KEY+'-p',{}));
let G=store.get(KEY+'-g',null); // {g,k,name}
const savePrefs=()=>store.set(KEY+'-p',P);
let syncTimer=null;
function save(){S.t=Date.now();store.set(KEY,S);renderToday();if(G&&api){clearTimeout(syncTimer);syncTimer=setTimeout(push,1200)}}

// ---------- Gruppe (Supabase) ----------
const C=window.LESEPLAN_CONFIG||{};
const api=C.supabaseUrl&&C.supabaseKey?async(fn,body)=>{
  const r=await fetch(C.supabaseUrl.replace(/\/$/,'')+'/rest/v1/rpc/'+fn,{method:'POST',headers:{'Content-Type':'application/json',apikey:C.supabaseKey,...(C.supabaseKey.startsWith('eyJ')?{Authorization:'Bearer '+C.supabaseKey}:{})},body:JSON.stringify(body)});
  const txt=await r.text();if(!r.ok){let m=txt;try{m=JSON.parse(txt).message||txt}catch(e){}throw new Error(m)}
  return txt?JSON.parse(txt):null;
}:null;
let syncState='';
function setSync(s){syncState=s;const el=$('sSync');if(el)el.textContent=s}
async function push(){
  if(!G||!api)return;
  try{G.id=await api('khatm_save',{g:G.g,k:G.k,n:G.name,d:S});store.set(KEY+'-g',G);setSync('Mit deiner Gruppe synchronisiert.')}
  catch(e){setSync('Synchronisieren fehlgeschlagen: '+e.message)}
}
async function pull(){
  if(!G||!api)return;
  try{
    const r=await api('khatm_me',{k:G.k});const me=r&&r[0];
    if(me){G.id=me.id;if(me.name)G.name=me.name;store.set(KEY+'-g',G);
      if(me.data&&(me.data.t||0)>(S.t||0)){S=Object.assign(fresh(),me.data);store.set(KEY,S);rerender()}
      else if((S.t||0)>(me.data?.t||0))push();
      setSync('Mit deiner Gruppe synchronisiert.');}
    else push();
  }catch(e){setSync('Gruppe gerade nicht erreichbar: '+e.message)}
}

// ---------- Koran ----------
let meta=null,view=1,tok=0;
const K=()=>S.k;
const kDoneN=()=>Object.keys(K().done).length;
const kNext=()=>{for(let p=1;p<=604;p++)if(!K().done[p])return p;return null};
const kDay=()=>Math.max(1,days(K().start,today())+1);
const kTarget=()=>Math.min(kDay(),604);
const dataDir=()=>'data/'+(S.mushaf==='md'?'md':'tr')+'/';
async function loadMeta(){meta=await getJSON(dataDir()+'meta.json');document.documentElement.style.setProperty('--af',S.mushaf==='md'?'"Amiri Quran",serif':'"Scheherazade New",serif')}
const getPage=async p=>(await getJSON(dataDir()+pad(Math.floor((p-1)/20))+'.json'))[(p-1)%20];

function kStats(){
  const n=kDoneN();
  $('kDay').textContent=Math.min(kDay(),604)+(kDay()>604?'+':'');
  $('kDone').textContent=n;
  $('kStreak').textContent=streakOf(Object.values(K().done));
  $('kEnd').textContent=fmt(addDays(K().start,603));
  $('kBar').style.width=(n/604*100)+'%';
  kGrid();
}
function kGrid(){
  if(!meta)return;
  const t=kTarget(),rows={};
  for(let p=1;p<=604;p++)(rows[meta.j[p-1]]??=[]).push(p);
  $('kGrid').innerHTML=Object.entries(rows).map(([j,ps])=>'<div class="juz"><span>Cüz '+j+'</span><div class="cells">'+ps.map(p=>'<button class="cell'+(K().done[p]?' r':p<=t?' t':'')+(p===view?' cur':'')+'" data-p="'+p+'" aria-label="Seite '+p+(K().done[p]?', gelesen':'')+'" title="Seite '+p+'"></button>').join('')+'</div></div>').join('');
}
async function kShow(p){
  view=Math.min(604,Math.max(1,p||1));
  const my=++tok,nx=kNext(),n=kDoneN(),t=kTarget(),read=K().done[view];
  $('pTitle').textContent='Seite '+view;
  $('kPrev').disabled=view<=1;$('kNext').disabled=view>=604;
  const m=$('kMark');
  if(read){m.textContent='Als ungelesen markieren';m.disabled=false;m.className='';$('kInfo').textContent='Gelesen am '+fmt(read)}
  else if(view===nx){m.textContent='Seite gelesen';m.disabled=false;m.className='go';$('kInfo').textContent=n>=t?'Du liest voraus, heute ist schon erledigt.':'Tag '+(n+1)+' von 604'}
  else{m.textContent='Seite gelesen';m.disabled=true;m.className='go';$('kInfo').textContent='Lies zuerst Seite '+nx+'.'}
  $('kNote').textContent=n>=604?'':(t-n>1&&view===nx)?'Du bist '+(t-n-1)+' Seite'+(t-n>2?'n':'')+' hinter dem Plan. Lies heute einfach etwas mehr.':(n>=t&&view===nx)?'Deine Seite für heute ist gelesen. Du kannst trotzdem schon weiterlesen.':'';
  kGrid();
  $('kText').innerHTML='<div class="loading">Seite wird geladen …</div>';
  try{
    if(!meta){await loadMeta();kGrid()}
    const vs=await getPage(view);
    let wb=null;
    if(P.mode==='wbw'){const ss=[...new Set(vs.map(v=>v[0]))];wb={};await Promise.all(ss.map(async s=>{wb[s]=await getJSON('data/w/'+pad(s,3)+'.json')}))}
    if(my===tok)kRender(vs,wb);
  }catch(e){if(my===tok)$('kText').innerHTML='<div class="loading">Die Seite konnte nicht geladen werden. Bitte prüfe die Verbindung und versuche es erneut.</div>'}
}
function kRender(vs,wb){
  const m=P.mode,tr=P.lang==='tr',L=tr?' lang="tr"':'';
  const names=[...new Set(vs.map(v=>v[0]))].map(s=>meta.s[s-1][0]);
  $('pSub').textContent='Cüz '+meta.j[view-1]+' · '+names.join(', ');
  document.documentElement.style.setProperty('--fs',P.fs+'px');
  let h='',run=[];
  const flush=()=>{if(run.length)h+='<div class="arab">'+run.join(' ')+'</div>';run=[]};
  for(const[s,v,ar,de,trt,sj]of vs){
    const tx=tr?trt:de;
    if(v===1){flush();const sm=meta.s[s-1];
      h+='<div class="sura"><div class="ar">'+esc(sm[1])+'</div><small>Sure '+s+' · '+esc(sm[0])+' · '+sm[2]+' Verse</small></div>';
      if(sm[3])h+=m==='tl'?'<p class="tl" style="text-align:center"'+L+'><i>'+(tr?'Rahman ve Rahim olan Allah\'ın adıyla':'Im Namen Allahs, des Allerbarmers, des Barmherzigen')+'</i></p>':'<div class="bism">بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحٖیمِ</div>';
    }
    const a=esc(ar)+(sj?' <span class="n" title="Secde">۩</span>':'')+' <span class="n">﴿'+arNum(v)+'﴾</span>';
    if(m==='ar')run.push(a);
    else if(m==='tl')h+='<div class="v"><div class="tl"'+L+'><sup>'+s+':'+v+'</sup>'+esc(tx)+'</div></div>';
    else if(m==='wbw'){const ws=(wb[s]&&wb[s][v-1])||[];
      h+='<div class="v"><div class="wbw"><div class="vn">'+arNum(v)+'</div>'+ws.map(w=>'<div><b>'+esc(w[0])+'</b><span lang="tr">'+esc(w[1])+'</span><span>'+esc(w[2])+'</span></div>').join('')+'</div><div class="tl"'+L+'><sup>'+v+'</sup>'+esc(tx)+'</div></div>'}
    else h+='<div class="v"><div class="arab">'+a+'</div><div class="tl"'+L+'><sup>'+v+'</sup>'+esc(tx)+'</div></div>';
  }
  flush();
  if(m==='wbw')h='<p class="sub">Wort für Wort: Türkisch und Englisch unter jedem Wort. Die Wörter sind in Medina-Schreibweise.</p>'+h;
  $('kText').innerHTML=h;
}
function kMark(){
  if(K().done[view]){for(let p=view;p<=604;p++)delete K().done[p];save();kStats();kShow(view);return}
  if(view!==kNext())return;
  K().done[view]=today();save();kStats();
  const nx=kNext();
  if(!nx){$('kText').innerHTML='<div class="done"><div class="ar">صَدَقَ اللّٰهُ الْعَظٖيمُ</div><h3>Hatim vollendet</h3><p class="sub">Du hast alle 604 Seiten gelesen. Möge Allah es annehmen.</p></div>';return}
  kShow(kDoneN()<kTarget()?nx:view);
}
function setMode(m){P.mode=m;savePrefs();modeBtns();kShow(view)}
function modeBtns(){
  [['mAr','ar'],['mBoth','both'],['mWbw','wbw'],['mTl','tl']].forEach(([i,m])=>$(i).setAttribute('aria-pressed',P.mode===m));
  $('lDe').setAttribute('aria-pressed',P.lang==='de');$('lTr').setAttribute('aria-pressed',P.lang==='tr');
}

// ---------- Cevşen ----------
let cev=null;
const CV=()=>S.c;
const cDoneN=()=>Object.keys(CV().done).length;
const cNext5=()=>{const r=[];for(let b=1;b<=100&&r.length<5;b++)if(!CV().done[b])r.push(b);return r};
async function cShow(){
  const n=cDoneN(),td=CV().log[today()]||0;
  $('cRound').textContent=CV().rounds+1;$('cDone').textContent=n;$('cFull').textContent=CV().rounds;
  $('cStreak').textContent=streakOf(Object.keys(CV().log));
  $('cBar').style.width=n+'%';
  const bs=cNext5();
  $('cTitle').textContent='Bâb '+bs[0]+(bs.length>1?'–'+bs[bs.length-1]:'');
  const total=CV().rounds*100+n,behind=(Math.max(1,days(CV().start,today())+1)-1)*5-(total-td);
  $('cNote').textContent=td>=5?'Deine 5 Bâb für heute sind gelesen. Du kannst trotzdem weiterlesen.':behind>0?'Du bist '+behind+' Bâb hinter dem Plan.':'';
  $('cInfo').textContent=td>=5?'Heute gelesen: '+td+' Bâb':'Noch '+(5-td)+' Bâb für heute';
  $('cMark').textContent=bs.length+' Bâb gelesen';
  [['cvA','a'],['cvO','o'],['cvM','m']].forEach(([i,k])=>$(i).setAttribute('aria-pressed',!!P.cv[k]));
  try{if(!cev)cev=await getJSON('data/cevsen.json')}catch(e){$('cText').innerHTML='<div class="loading">Cevşen konnte nicht geladen werden.</div>';return}
  $('cText').innerHTML=bs.map(b=>{const d=cev[b-1],len=Math.max(d.a.length,d.o.length,d.m.length);
    let li='';for(let i=0;i<len;i++)li+='<li>'+(P.cv.a&&d.a[i]?'<div class="arab">'+esc(d.a[i])+'</div>':'')+(P.cv.o&&d.o[i]?'<div class="ok" lang="tr">'+esc(d.o[i])+'</div>':'')+(P.cv.m&&d.m[i]?'<div class="mm" lang="tr">'+esc(d.m[i])+'</div>':'')+'</li>';
    return '<div class="bab"><h4><span>Bâb '+b+'</span><span>'+(b%2?'Dua mit Namen':'Anrufungen')+'</span></h4><ol>'+li+'</ol></div>'}).join('');
}
function cMark(){
  const bs=cNext5(),d=today();
  bs.forEach(b=>CV().done[b]=d);
  CV().log[d]=(CV().log[d]||0)+bs.length;
  let msg='';
  if(cDoneN()>=100){CV().rounds++;CV().done={};msg='Cevşen vollendet! Das war Durchgang '+CV().rounds+'. Es geht wieder bei Bâb 1 los.'}
  save();cShow();if(msg)$('cNote').textContent=msg;
  document.getElementById('v-cevsen').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
}

// ---------- Wörter ----------
let voc=null,queue=[],cur=null,shown=false;
const IV=[0,1,3,7,16,35,90];
const W=()=>S.w;
const wKnown=()=>Object.values(W().cards).filter(c=>c[0]>=1).length;
const newToday=()=>W().log[today()]||0;
function buildQueue(){
  const t=today(),due=Object.entries(W().cards).filter(([i,c])=>c[1]<=t).sort((a,b)=>a[1][1]<b[1][1]?-1:1).map(([i])=>+i);
  const nw=[];for(let i=0;i<voc.length&&nw.length<5-newToday();i++)if(!W().cards[i])nw.push(i);
  queue=[...due,...nw];
}
async function wShow(){
  try{if(!voc)voc=await getJSON('data/vocab.json')}catch(e){$('wCard').innerHTML='<div class="loading">Wörter konnten nicht geladen werden.</div>';return}
  if(!queue.length)buildQueue();
  wStats();wList();
  cur=queue[0];shown=false;
  if(cur==null){$('wCard').innerHTML='<div class="card"><div class="mean">Für heute fertig</div><div class="meta">Morgen kommen 5 neue Wörter und deine Wiederholungen.</div><div class="btns"><button id="wMore">5 weitere neue Wörter</button></div></div>';return}
  wCardRender();
}
function wCardRender(){
  const v=voc[cur],isNew=!W().cards[cur];
  $('wCard').innerHTML='<div class="card"><div class="meta">'+(isNew?'Neues Wort':'Wiederholung')+' · noch '+queue.length+' heute</div><div class="big">'+esc(v[0])+'</div>'+
  (shown?'<div class="mean" lang="tr">'+esc(v[1])+'</div><div class="en">'+esc(v[2])+'</div><div class="meta">Kommt '+v[3]+'-mal im Koran vor, zuerst in Sure '+esc(v[4].split(':').slice(0,2).join(':'))+'</div><div class="btns"><button class="bad" id="wNo">Wusste ich nicht</button><button class="good" id="wYes">Wusste ich</button></div>':
  '<div class="btns"><button class="go" id="wShow">Bedeutung zeigen</button></div>')+'</div>';
}
function wAnswer(ok){
  const t=today(),c=W().cards[cur];
  if(!c)W().log[t]=(W().log[t]||0)+1;
  let box=c?c[0]:0;
  box=ok?Math.min(box+1,6):1;
  W().cards[cur]=[box,ok?addDays(t,IV[box]):t];
  queue.shift();
  if(!ok)queue.push(cur);
  save();wShow();
}
function wStats(){
  const known=Object.entries(W().cards).filter(([i,c])=>c[0]>=1);
  $('wKnown').textContent=known.length;
  $('wCover').textContent=voc?(known.reduce((s,[i])=>s+voc[i][3],0)/77432*100).toFixed(1).replace('.',',')+' %':'0 %';
  $('wDue').textContent=Object.values(W().cards).filter(c=>c[1]<=today()).length;
}
function wList(){
  if(!$('v-woerter2').querySelector('details').open)return;
  const st=i=>{const c=W().cards[i];return !c?'neu':c[0]>=4?'sicher':c[0]>=1?'gelernt':'am Lernen'};
  $('wList').innerHTML=voc.map((v,i)=>'<tr><td>'+(i+1)+'</td><td class="ar">'+esc(v[0])+'</td><td lang="tr">'+esc(v[1])+'</td><td>'+esc(v[2])+'</td><td class="num">'+v[3]+'</td><td>'+st(i)+'</td></tr>').join('');
}

// ---------- Gruppe ----------
const link=q=>{const u=new URL(location.href);u.hash='';u.search=q;return u.toString()};
function summary(d){
  const k=Object.keys(d?.k?.done||{}).length,c=d?.c||{},cb=(c.rounds||0)*100+Object.keys(c.done||{}).length,w=Object.values(d?.w?.cards||{}).filter(x=>x[0]>=1).length;
  const dates=[...Object.values(d?.k?.done||{}),...Object.keys(c.log||{})];
  return{k,cb,cr:c.rounds||0,w,last:dates.sort().pop()};
}
async function gShow(){
  const b=$('gBody');
  if(!api){b.innerHTML='<p>Die Gruppenfunktion ist noch nicht eingerichtet. Dafür braucht die Seite eine kostenlose Supabase-Datenbank. Wie das geht, steht in der Datei <b>ANLEITUNG.md</b>, die bei der Seite dabei ist.</p><p class="sub">Bis dahin wird dein Fortschritt nur in diesem Browser gespeichert.</p>';return}
  const q=new URLSearchParams(location.search),inv=q.get('g');
  if(!G){
    b.innerHTML=(inv?'<p>Du wurdest zu einer Lesegruppe eingeladen. Gib deinen Namen ein, damit die anderen sehen, wer du bist.</p>':'<p>Gründe eine Gruppe und schicke den Einladungslink an Freunde und Familie. Jede Person liest nach ihrem eigenen Plan, und ihr seht gemeinsam, wie weit ihr seid.</p>')+
      '<label>Dein Name <input type="text" id="gName" maxlength="40" autocomplete="nickname"></label><button class="go" id="gJoin">'+(inv?'Gruppe beitreten':'Gruppe gründen')+'</button><p class="sub" id="gErr"></p>';
    $('gJoin').onclick=async()=>{const n=$('gName').value.trim();if(!n){$('gErr').textContent='Bitte gib einen Namen ein.';return}
      G={g:inv&&/^[A-Za-z0-9_-]{8,64}$/.test(inv)?inv:rnd(12),k:rnd(24),name:n};
      try{G.id=await api('khatm_save',{g:G.g,k:G.k,n:G.name,d:S});store.set(KEY+'-g',G);history.replaceState(null,'',link('')+'#gruppe');gShow()}
      catch(e){G=null;$('gErr').textContent='Das hat nicht geklappt: '+e.message}};
    return;
  }
  b.innerHTML='<div class="loading">Gruppe wird geladen …</div>';
  let rows=[];
  try{rows=await api('khatm_group',{g:G.g})||[]}catch(e){b.innerHTML='<p>Die Gruppe ist gerade nicht erreichbar: '+esc(e.message)+'</p>';return}
  const sm=rows.map(r=>({name:r.name,me:G.id?r.id===G.id:r.name===G.name,...summary(r.data)}));
  const tk=sm.reduce((s,r)=>s+r.k,0),tc=sm.reduce((s,r)=>s+r.cb,0),tw=sm.reduce((s,r)=>s+r.w,0);
  sm.sort((a,b)=>b.k-a.k);
  $('gTitle').textContent='Eure Gruppe';$('gSub').textContent=rows.length+' Mitglied'+(rows.length===1?'':'er');
  b.innerHTML='<div class="row" style="gap:28px;margin-bottom:18px"><div><div class="big2">'+tk+'</div><span class="sub">Koranseiten gemeinsam gelesen, das sind '+(tk/604).toFixed(1).replace('.',',')+' Hatim</span></div><div><div class="big2">'+tc+'</div><span class="sub">Bâb Cevşen, also '+(tc/100).toFixed(1).replace('.',',')+' Cevşen</span></div><div><div class="big2">'+tw+'</div><span class="sub">Wörter gelernt</span></div></div>'+
  '<div class="bar" style="margin-bottom:18px" title="Fortschritt zum nächsten gemeinsamen Hatim"><i style="width:'+(tk%604/604*100)+'%"></i></div>'+
  '<div class="scroll"><table><thead><tr><th>Name</th><th class="num">Koran</th><th class="num">Cevşen</th><th class="num">Wörter</th><th>Zuletzt</th></tr></thead><tbody>'+
  sm.map(r=>'<tr'+(r.me?' class="me"':'')+'><td>'+esc(r.name)+(r.me?' (du)':'')+'</td><td class="num">'+r.k+' S.</td><td class="num">'+r.cb+' Bâb</td><td class="num">'+r.w+'</td><td>'+(r.last?esc(r.last===today()?'heute':fmt(r.last)):'–')+'</td></tr>').join('')+'</tbody></table></div>'+
  '<p><button id="gRef">Aktualisieren</button></p><h3 style="margin-top:24px">Freunde einladen</h3><p class="sub">Schicke diesen Link an alle, die mitlesen sollen.</p><div class="copy"><code id="gInv">'+esc(link('?g='+G.g))+'</code><button data-copy="gInv">Kopieren</button></div>'+
  '<h3>Auf einem anderen Gerät weiterlesen</h3><p class="sub">Öffne diesen persönlichen Link auf deinem Handy oder Laptop. Gib ihn nicht weiter, er gehört nur dir.</p><div class="copy"><code id="gMe">'+esc(link('?m='+G.k))+'</code><button data-copy="gMe">Kopieren</button></div>'+
  '<details><summary>Name ändern oder Gruppe verlassen</summary><label>Dein Name <input type="text" id="gRen" maxlength="40" value="'+esc(G.name)+'"></label><button id="gRenB">Speichern</button> <button class="danger" id="gLeave">Gruppe verlassen</button><div class="confirm" id="gConf" hidden>Wirklich austreten? Dein Fortschritt bleibt in diesem Browser.<br><br><button class="danger" id="gLeaveYes">Ja, austreten</button></div></details>';
  $('gRef').onclick=gShow;
  $('gRenB').onclick=async()=>{const n=$('gRen').value.trim();if(n){G.name=n;store.set(KEY+'-g',G);await push();gShow()}};
  $('gLeave').onclick=()=>$('gConf').hidden=false;
  $('gLeaveYes').onclick=async()=>{try{await api('khatm_leave',{k:G.k})}catch(e){}G=null;store.set(KEY+'-g',null);gShow()};
}

// ---------- Heute / Navigation ----------
function renderToday(){
  const nx=kNext(),kt=Object.values(K().done).includes(today())&&kDoneN()>=kTarget();
  $('tK').className=kt?'ok':'';$('tK').querySelector('span').textContent=kDoneN()>=604?'Hatim vollendet':kt?'Heute gelesen':'Heute: Seite '+nx;
  const ct=(CV().log[today()]||0)>=5,bs=cNext5();
  $('tC').className=ct?'ok':'';$('tC').querySelector('span').textContent=ct?'Heute 5 Bâb gelesen':'Heute: Bâb '+bs[0]+'–'+bs[bs.length-1];
  const due=Object.values(W().cards).filter(c=>c[1]<=today()).length,nw=Math.max(0,5-newToday()),wt=!due&&!nw;
  $('tW').className=wt?'ok':'';$('tW').querySelector('span').textContent=wt?'Heute geübt':nw+' neu'+(due?', '+due+' wiederholen':'');
}
const VIEWS=['koran','cevsen','woerter','gruppe','einstellungen'];
function route(){
  const v=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'koran';
  VIEWS.forEach(x=>{$('v-'+x).hidden=x!==v;const y=$('v-'+x+'2');if(y)y.hidden=x!==v});
  document.querySelectorAll('nav.tabs a').forEach(a=>{if(a.getAttribute('href')==='#'+v)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
  if(v==='koran'){kStats();kShow(view)}
  if(v==='cevsen')cShow();
  if(v==='woerter')wShow();
  if(v==='gruppe')gShow();
  if(v==='einstellungen'){$('sMushaf').value=S.mushaf;$('sKStart').value=K().start;$('sCStart').value=CV().start;setSync(syncState||(G?'':'Dein Fortschritt wird in diesem Browser gespeichert.'))}
}
function rerender(){meta=null;loadMeta().then(()=>{renderToday();route()}).catch(()=>route())}

// ---------- Ereignisse ----------
$('mAr').onclick=()=>setMode('ar');$('mBoth').onclick=()=>setMode('both');$('mWbw').onclick=()=>setMode('wbw');$('mTl').onclick=()=>setMode('tl');
$('lDe').onclick=()=>{P.lang='de';savePrefs();modeBtns();kShow(view)};$('lTr').onclick=()=>{P.lang='tr';savePrefs();modeBtns();kShow(view)};
const fs=d=>{P.fs=Math.min(48,Math.max(20,P.fs+d));savePrefs();document.documentElement.style.setProperty('--fs',P.fs+'px')};
$('fMinus').onclick=()=>fs(-3);$('fPlus').onclick=()=>fs(3);
$('kPrev').onclick=()=>kShow(view-1);$('kNext').onclick=()=>kShow(view+1);$('kToday').onclick=()=>kShow(kNext()||604);
$('kMark').onclick=kMark;
$('kGrid').onclick=e=>{const b=e.target.closest('.cell');if(b){kShow(+b.dataset.p);$('v-koran').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}};
[['cvA','a'],['cvO','o'],['cvM','m']].forEach(([i,k])=>$(i).onclick=()=>{P.cv[k]=P.cv[k]?0:1;if(!P.cv.a&&!P.cv.o&&!P.cv.m)P.cv.a=1;savePrefs();cShow()});
$('cMark').onclick=cMark;
$('wCard').onclick=e=>{const id=e.target.id;
  if(id==='wShow'){shown=true;wCardRender()}
  else if(id==='wYes')wAnswer(true);else if(id==='wNo')wAnswer(false);
  else if(id==='wMore'){W().log[today()]=(W().log[today()]||0)-5;queue=[];save();wShow()}};
$('v-woerter2').querySelector('details').ontoggle=()=>{if(voc)wList()};
$('sMushaf').onchange=e=>{S.mushaf=e.target.value;save();meta=null;loadMeta().then(()=>kStats())};
$('sKStart').onchange=e=>{if(e.target.value){K().start=e.target.value;save()}};
$('sCStart').onchange=e=>{if(e.target.value){CV().start=e.target.value;save()}};
let resetWhat=null;
document.querySelectorAll('[data-reset]').forEach(b=>b.onclick=()=>{resetWhat=b.dataset.reset;$('sConfText').textContent='Wirklich den Fortschritt bei '+{k:'Koran',c:'Cevşen',w:'Wörter'}[resetWhat]+' löschen und heute neu beginnen?';$('sConf').hidden=false});
$('sNo').onclick=()=>$('sConf').hidden=true;
$('sYes').onclick=()=>{S[resetWhat]=fresh()[resetWhat];$('sConf').hidden=true;queue=[];save();route()};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-copy]');if(!b)return;
  try{await navigator.clipboard.writeText($(b.dataset.copy).textContent);b.textContent='Kopiert'}catch(err){const r=document.createRange();r.selectNodeContents($(b.dataset.copy));getSelection().removeAllRanges();getSelection().addRange(r);b.textContent='Markiert, bitte kopieren'}
  setTimeout(()=>b.textContent='Kopieren',2500)});
addEventListener('hashchange',route);

// ---------- Start ----------
{const q=new URLSearchParams(location.search),m=q.get('m');
  if(m&&api&&/^[A-Za-z0-9_-]{16,64}$/.test(m)){
    api('khatm_me',{k:m}).then(r=>{const me=r&&r[0];if(me){G={g:me.group_code,k:m,name:me.name,id:me.id};store.set(KEY+'-g',G);if(me.data&&me.data.k){S=Object.assign(fresh(),me.data);store.set(KEY,S)}history.replaceState(null,'',link('')+'#gruppe');rerender();setSync('Mit deiner Gruppe synchronisiert.')}}).catch(()=>{});
  }
  if(q.get('g')&&!G&&!location.hash)location.hash='#gruppe';
}
modeBtns();
document.documentElement.style.setProperty('--fs',P.fs+'px');
view=kNext()||604;
renderToday();
route();
pull();
let last=today();
setInterval(()=>{if(today()!==last){last=today();queue=[];renderToday();route()}},60000);
setInterval(()=>{if(G&&api&&location.hash==='#gruppe'&&document.visibilityState==='visible'&&!document.activeElement?.matches('input'))gShow()},60000);
addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){renderToday();if(G)pull();if(location.hash==='#gruppe')gShow()}});
}
