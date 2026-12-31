const $=id=>document.getElementById(id), app=$('app'), C=window.CFG||{};
let D=null, S=[], store=null, TAG=null, ME='', editing=false, demo=!!window.DEMO;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const day=864e5, dt=s=>new Date(s), dm=s=>s?dmy(isoOf(dt(s))):'';   /* every date on the screen is DD/MM/YYYY (יעל 29/12/2026) */
const today=()=>new Date(new Date().toDateString());
const old=f=>!!f.upd&&(Date.now()-dt(f.upd))/day>14, soon=f=>!!f.meet&&dt(f.meet)>=today()&&(dt(f.meet)-Date.now())/day<=14;
const miss='<span class="miss">חסר</span>', v=x=>x?esc(x):miss;
const hm=d=>d.toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'});
const meet=f=>{const d=dt(f.meet);return 'יום '+['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'][d.getDay()]+' '+dm(f.meet)+' ב-'+hm(d)};
const nis=n=>n==null||n===''?miss:Number(n).toLocaleString('he-IL')+' ₪';
const WAIT=['משרד','לקוח','יועץ','ועדה'], CST=['','הצעה','אושר','הסכם נחתם','סיים'], GST=['לבדוק','ידוע','טופל'], LINES=['תכנון ואגרות','בנייה','גנטיקה','הלבשה'];
const F={all:['משפחות בתכנון',()=>true],soon:['פגישות בשבועיים הקרובים',soon],office:['מחכות לפעולה שלנו',f=>f.wait=='משרד'],old:['בלי עדכון מעל שבועיים',old]};
// Payments come from Odoo by a scheduled job (D.pay); nothing here edits them
const pays=f=>D.pay?.fams?.[f.id]||[], isOpen=p=>p.state=='פתוחה'||p.state=='שולמה חלקית', owes=f=>pays(f).some(isOpen);
/* Dates that people typed inside a text are shown as DD/MM/YYYY too, when the year is there (יעל 29/12/2026). Display only: fields, links,
   buttons and file names are not touched, and nothing is saved. A date without a year stays as typed: 5.8 can also be metres. */
const TYPED=/(?<![\d.\/-])(?:(\d{1,2})([.\/])(\d{1,2})\2(20\d\d)|(20\d\d)-(\d\d)-(\d\d))(?!\d|[.\/-]\d)/g;
function fullDates(root){
  const fix=n=>{if(n.parentElement?.closest('a,button,textarea,script,style,bdi,[contenteditable]'))return;
    const t=n.data.replace(TYPED,(all,d,_,m,y,y2,m2,d2)=>{d=(d||d2).padStart(2,'0');m=(m||m2).padStart(2,'0');return +m>=1&&+m<=12&&+d>=1&&+d<=31?`${d}/${m}/${y||y2}`:all});if(t!==n.data)n.data=t};
  if(root.nodeType===3)return fix(root);if(root.nodeType!==1)return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())fix(w.currentNode)}
new MutationObserver(l=>{for(const m of l)for(const n of m.addedNodes)fullDates(n)}).observe(document.body,{childList:true,subtree:true});
const dmy=s=>s?s.split('-').reverse().join('/'):'';
/* An invoice number: a link to its copy in the project's folder (D-024); until there is one, to the PDF in Odoo. Through Odoo's sign-in page, which passes on at once whoever is signed in (the bare file address answers "not found" to the others). */
const invNo=p=>{const t=`<bdi dir="ltr">${esc(p.no)}</bdi>`,u=D.pay?.odoo,c=p.copy?.[1];
 if(/^https:\/\/[\w-]+\.sharepoint\.com\//.test(c||''))return `<a class="inv" href="${esc(c)}" target="_blank" rel="noopener noreferrer" title="פתיחת קובץ החשבונית">${t}</a>`;
 return Number.isInteger(p.file)&&/^https:\/\/[\w.-]+$/.test(u||'')?`<a class="inv" href="${u}/web/login?redirect=${encodeURIComponent(`/web/content/${p.file}?download=false`)}" target="_blank" rel="noopener noreferrer" title="פתיחת קובץ החשבונית באודו (צריך כניסה לאודו)">${t}</a>`:t};
const payAge=()=>!D.pay?'<p>החשבוניות עוד לא נקראו מאודו.</p>':(Date.now()-dt(D.pay.at))/36e5>60?`<p class="miss">החשבוניות לא עודכנו מאודו מאז ${dm(D.pay.at)}. ייתכן שחסרים תשלומים.</p>`:'';
F.owe=['עם חשבונית פתוחה',owes];
const ST0={f:'all',s:null,q:'',wait:'',pro:'',exec:'',mark:'',sort:'',cf:{}};let st={...ST0};
// a name with a remark in brackets and the same name without it are the same person
const proN=n=>(n||'').replace(/\(.*?\)/g,'').split(',')[0].trim();
const stage=f=>f.stage==null?(f.track||'לאימות'):S[f.stage];
const cls=(f,i)=>f.stage==null?'':i<f.stage?'d':i==f.stage?'c':'';
let tt;function toast(t,e,hold){$('toast').innerHTML=`<div class="msg ${e?'e':''}">${esc(t)}</div>`;clearTimeout(tt);if(!hold)tt=setTimeout(()=>$('toast').innerHTML='',e?9000:3500)}

/* ---------- sorting and filtering by clicking a column title (home, costs) ----------
   column = [key, title, value(s) shown in the filter, value to sort by (null goes last), words for the two directions, style] ; s.sort = key or -key, s.cf = {key: chosen values} */
const AZ=['א עד ת','ת עד א'],NUM=['מהקטן לגדול','מהגדול לקטן'],DAY=['מהמוקדם למאוחר','מהמאוחר למוקדם'];
const HCOL=[['name','משפחה',f=>f.name,f=>f.name,AZ],['stage','שלב',f=>stage(f),f=>f.stage,['מההתחלה לסוף','מהסוף להתחלה']],['next','הצעד הבא',f=>f.next||'חסר',f=>f.next||null,AZ],['wait','אצל מי',f=>f.wait||'חסר',f=>f.wait||null,AZ],
 ['exec','צפי יציאה לביצוע',f=>monthY(execM(f))||'לא נקבע',f=>execM(f)||null,DAY],['upd','עדכון אחרון',f=>old(f)?'ישן, מעל שבועיים':'בשבועיים האחרונים',f=>f.upd||null,DAY]];
const arr=x=>Array.isArray(x)?x:[x],by1=(a,b)=>typeof a=='string'?a.localeCompare(b,'he',{numeric:true}):a-b;
const colH=(cols,cls)=>`<div class="hd hh ${cls||''}">${cols.map(c=>`<button type="button" data-col="${c[0]}" aria-haspopup="dialog">${c[1]}<i aria-hidden="true"></i></button>`).join('')}</div>`;
const colFit=(cols,s,f)=>cols.every(c=>!s.cf[c[0]]||arr(c[2](f)).some(x=>s.cf[c[0]].includes(x)));
function colSort(cols,s,l){const k=s.sort.replace('-',''),c=cols.find(c=>c[0]==k),d=s.sort[0]=='-'?-1:1;if(!c)return l;
 return l.map(f=>[c[3](f),f]).sort(([a,f],[b,g])=>a==null||b==null?(a==null)-(b==null)||by1(f.name,g.name):d*by1(a,b)||by1(f.name,g.name)).map(x=>x[1])}
function colMark(cols,s){for(const c of cols){const b=app.querySelector(`[data-col=${c[0]}]`),so=s.sort.replace('-','')==c[0],fl=!!s.cf[c[0]];b.classList.toggle('on',so||fl);b.lastChild.textContent=(so?(s.sort[0]=='-'?'↓':'↑'):'▾')+(fl?' ●':'');b.setAttribute('aria-label',c[1]+(so?', ממוין '+c[4][+(s.sort[0]=='-')]:'')+(fl?', מסונן':'')+'. מיון וסינון')}}
function colWire(cols,s,redraw){const m=$('cm');app.querySelectorAll('[data-col]').forEach(b=>b.onclick=()=>{const c=cols.find(c=>c[0]==b.dataset.col),k=c[0],S1=s(),vals=[...new Set(colSort([c],{sort:k},D.fams).flatMap(f=>arr(c[2](f))))];
  m.innerHTML=`<b>${c[1]}</b><div class="so">${c[4].map((t,i)=>`<button type="button" data-so="${i?'-':''}${k}" aria-pressed="${S1.sort==(i?'-':'')+k}">${i?'↓':'↑'} ${t}</button>`).join('')}</div>${vals.length>8?'<input type="search" id="cmq" placeholder="חיפוש ברשימה" aria-label="חיפוש ברשימה">':''}
  <div class="vs">${vals.map((v,i)=>`<label><input type="checkbox" value="${i}" ${S1.cf[k]?.includes(v)?'checked':''}><span>${esc(v)}</span></label>`).join('')}</div><button type="button" class="lnk" id="cmx">ניקוי העמודה</button>`;
  m.querySelectorAll('[data-so]').forEach(x=>x.onclick=()=>{const t=s();t.sort=t.sort==x.dataset.so?'':x.dataset.so;m.hidePopover();redraw()});
  m.querySelectorAll('[type=checkbox]').forEach(x=>x.onchange=()=>{const t=s(),on=[...m.querySelectorAll('[type=checkbox]:checked')].map(y=>vals[+y.value]),cf={...t.cf};if(on.length)cf[k]=on;else delete cf[k];t.cf=cf;redraw()});
  if($('cmq'))$('cmq').oninput=e=>m.querySelectorAll('.vs label').forEach((l,i)=>l.hidden=!vals[i].includes(e.target.value.trim()));
  $('cmx').onclick=()=>{const t=s(),cf={...t.cf};delete cf[k];t.cf=cf;if(t.sort.replace('-','')==k)t.sort='';m.hidePopover();redraw()};
  m.showPopover();const r=b.getBoundingClientRect(),w=m.offsetWidth;m.style.left=Math.max(8,Math.min(r.right-w,innerWidth-w-8))+'px';m.style.top=Math.max(8,Math.min(r.bottom+4,innerHeight-m.offsetHeight-8))+'px'})}
addEventListener('scroll',()=>{const m=$('cm');if(m.matches(':popover-open')&&innerWidth>800)m.hidePopover()});

/* ---------- costs (D-017): every project in one table, and the same picture in short on the main screen. Amounts as in the family's own budget tab ---------- */
const PARTS=[['תכנון ואגרות','תכנון ואגרות','var(--ink)'],['בנייה','בינוי','var(--steel)'],['הלבשה','הלבשה','#B8C2D3'],['גנטיקה','גנטיקה','var(--red)']];
const srcB=f=>{const c=calcSum(f,'calcB');return c.qua!=null||f.budget.quanto['בנייה']!=null?'לפי קוואנטו':c.est!=null?'לפי אפיון':plan(f,'בנייה')!=null?'סכום כללי':''};
function costOf(f){const v=Object.fromEntries(PARTS.map(([l])=>[l,plan(f,l)])),k=Object.values(v).filter(x=>x!=null),no=PARTS.slice(0,3).filter(([l])=>v[l]==null).map(x=>x[1]),has=pays(f).length>0,open=has?openOf(f):null,paid=has?paidOf(f):null,b=v['תכנון ואגרות'];
 const tags=[];if(b!=null&&paid+open>b)tags.push('חריגה בתכנון');if(open>0)tags.push('חשבונית פתוחה');tags.push(!k.length?'אין תקציב':no.length?'תקציב חלקי':'תקציב מלא');
 return {v,tot:k.length?cent(k.reduce((a,b)=>a+b,0)):null,no,open,paid,act:calcSum(f,'calcB').paid,tags,
  /* D-020: how far the planning got (finished stages) against how much of the planning budget went out (paid and open invoices) */
  prog:f.stage==null?null:f.stage/S.length,used:b>0&&has?(paid+open)/b:null,left:b!=null&&has?r2(b-paid-open):null}}
const TAGC={'חריגה בתכנון':'r','חשבונית פתוחה':'w','תקציב מלא':'ok'},plain=x=>`<bdi dir="ltr"${x<-.5?' class="neg"':''}>${x<-.5?'\u2212':''}${Math.abs(Math.round(x)).toLocaleString('en-US')}</bdi>`;
const mini=c=>{const w=(x,k)=>!x?'':`<i style="width:${Math.min(100,x*100).toFixed(1)}%;background:var(--${k})"></i>`,t=x=>Math.round(x*100)+'%';
 return `<span class="mini">${w(c.prog,'go')}${w(c.used,'red')}<span class="sub">${c.prog==null?'השלב לא נקבע':t(c.prog)}${c.used!=null?' מול '+t(c.used):c.v['תכנון ואגרות']==null?', אין תקציב תכנון':', אין חשבוניות'}</span></span>`}
function eco(l,title){const c=l.map(costOf),t=n=>sumBy(c,x=>x.v[n]),tot=sumBy(c,x=>x.tot),n=c.filter(x=>x.tot!=null).length,open=sumBy(c,x=>x.open),paid=sumBy(c,x=>x.paid),P=PARTS.map(p=>[...p,t(p[0])]).filter(p=>p[3]!=null);
 return `<div class="eh"><h2>${title}</h2>${cur==='costs'?'':'<button type="button" class="btn g" id="ecob">לפירוט לפי משפחה</button>'}</div><div class="eg"><div><span class="sub">סה"כ תקציב ידוע</span><b class="et">${tot==null?'עוד אין':nis0(tot)}</b><span class="sub">${n==l.length?`ל${n==1?'משפחה אחת':'כל '+n+' המשפחות'}`:`ל-${n} מתוך ${l.length} משפחות`}</span></div>
 <div class="ep">${tot?`<div class="eb" aria-hidden="true">${P.filter(p=>p[3]>0).map(p=>`<i style="flex:${p[3]};background:${p[2]}"></i>`).join('')}</div>`:''}<ul>${P.map(p=>`<li><i style="background:${p[2]}"></i>${p[1]}<b>${nis0(p[3])}</b></li>`).join('')}</ul></div>
 <div><span class="sub">שולם לפי אודו</span><b>${paid==null?'אין חשבוניות':nis0(paid)}</b></div><div><span class="sub">פתוח לתשלום</span><b class="${open?'miss':''}">${open==null?'אין חשבוניות':nis0(open)}</b></div></div>`}
let sc={sort:'',cf:{}},goTab='';
const amt=(k,t,fn)=>[k,t,f=>fn(costOf(f))==null?'חסר':'יש סכום',f=>fn(costOf(f)),NUM];
function costs(){const gen=D.fams.some(f=>plan(f,'גנטיקה')!=null),P=PARTS.filter(p=>gen||p[0]!='גנטיקה');
 const TC=['tag','מצב',f=>costOf(f).tags,f=>['חריגה בתכנון','חשבונית פתוחה','אין תקציב','תקציב חלקי','תקציב מלא'].indexOf(costOf(f).tags[0]),['מה שדורש טיפול קודם','המלאים קודם']],[P0,...PR]=P.map(([l,t],i)=>amt('p'+i,t,c=>c.v[l])),
  cols=[HCOL[0],HCOL[1],TC,['used','התקדם מול נוצל',f=>{const u=costOf(f).used;return u==null?'אין נתון':u>1?'מעל התקציב':u>.8?'מעל 80%':'עד 80%'},f=>costOf(f).used,NUM],P0,amt('left','נשאר בתכנון',c=>c.left),...PR,amt('tot','סה"כ תקציב',c=>c.tot),amt('paid','שולם',c=>c.paid),amt('open','פתוח לתשלום',c=>c.open)];
 app.innerHTML=`<div class="eco" id="eco"></div><div class="bar"><span class="cnt" id="cnt"></span><button class="lnk" id="clr">ניקוי המיון והסינון</button><span class="sub">לחיצה על כותרת של עמודה פותחת מיון וסינון.</span></div><div class="mkey"><span><i style="background:var(--go)"></i>התקדם: שלבי תכנון שהסתיימו</span><span><i style="background:var(--red)"></i>נוצל מתקציב התכנון</span></div><div class="list cost ${gen?'g5':''}">${colH(cols)}<div id="rows"></div></div>
 <p class="sub">"נוצל" הוא מה ששולם ומה שפתוח לתשלום, מתוך התקציב של תכנון ואגרות. ירוק: נשאר בתקציב. אדום: חריגה, או חשבונית שעוד לא שולמה.</p><p class="sub">כל הסכומים בשקלים, כוללים מע"מ ומגיעים מלשונית "תקציב" של כל משפחה. "שולם" ו"פתוח לתשלום" הם החשבוניות באודו.</p>${payAge()}${chk()}`;
 const n=(t,x,s)=>`<span class="n"><span class="ml">${t}: </span>${x==null?'<span class="sub">חסר</span>':plain(x)} ${s?`<br><span class="sub">${s}</span>`:''}</span>`;
 const draw=()=>{colMark(cols,sc);const l=colSort(cols,sc,D.fams.filter(f=>colFit(cols,sc,f)).sort((a,b)=>by1(a.name,b.name))),C1=l.map(f=>[f,costOf(f)]),t=fn=>sumBy(C1,x=>fn(x[1])),T1=(h,fn)=>`<span class="n"><span class="ml">${h}: </span>${t(fn)==null?'':plain(t(fn))}</span>`;
  $('eco').innerHTML=eco(l,l.length==D.fams.length?'סטטוס עלויות, כל הפרויקטים':'סטטוס עלויות, הפרויקטים המסוננים');$('cnt').textContent=l.length==D.fams.length?`${l.length} משפחות`:`${l.length} מתוך ${D.fams.length}`;
  const pt=([l,h],c)=>n(h,c.v[l],l=='בנייה'?[srcB(f0),c.act!=null?'בפועל '+plain(c.act):''].filter(Boolean).join('<br>'):'');let f0;
  $('rows').innerHTML=C1.map(([f,c])=>{f0=f;return `<button class="row" data-id="${esc(f.id)}"><span><span class="nm">${esc(f.name)}</span> <span class="sub">${esc(f.id)}</span></span><span>${esc(stage(f))}</span>
   <span>${c.tags.map(x=>`<span class="tag ${TAGC[x]||''}">${x}</span>`).join(' ')}${c.no.length&&c.no.length<3?`<br><span class="sub">חסר: ${c.no.join(', ')}</span>`:''}</span>${mini(c)}${pt(P[0],c)}
   <span class="n"><span class="ml">נשאר בתכנון: </span>${c.left==null?'':c.left>.5?`<span class="pos">${plain(c.left)}</span>`:plain(c.left)}</span>${P.slice(1).map(p=>pt(p,c)).join('')}${n('סה"כ',c.tot)}<span class="n"><span class="ml">שולם: </span>${c.paid==null?'':plain(c.paid)}</span><span class="n"><span class="ml">פתוח: </span>${c.open?`<span class="miss">${plain(c.open)}</span>`:c.open==null?'':'אין'}</span></button>`}).join('')+(l.length?`<div class="row sumr"><span>סה"כ</span><span></span><span></span><span></span>${T1(P[0][1],c=>c.v[P[0][0]])}<span class="n"><span class="ml">נשאר בתכנון: </span>${t(c=>c.left)==null?'':t(c=>c.left)>.5?`<span class="pos">${plain(t(c=>c.left))}</span>`:plain(t(c=>c.left))}</span>${P.slice(1).map(([l,h])=>T1(h,c=>c.v[l])).join('')}${T1('סה"כ',c=>c.tot)}${T1('שולם',c=>c.paid)}${T1('פתוח',c=>c.open)}</div>`:'<p style="padding:20px">אין משפחות שמתאימות לסינון.</p>');
  $('rows').querySelectorAll('button.row').forEach(b=>b.onclick=()=>{goTab='budget';location.hash=b.dataset.id})};
 colWire(cols,()=>sc,draw);$('clr').onclick=()=>{sc={sort:'',cf:{}};draw()};draw()}

/* ---------- home (D-021): the picture of all the projects on one screen. Every number and line opens the detailed place it belongs to ---------- */
const go=p=>{st={...ST0,...p};location.hash='fams'},openF=(id,t)=>{goTab=t;location.hash=id};
/* what needs a person now: [words, the tab where it is handled] */
const need=f=>[late(f)&&['באיחור של '+days(late(f)),'sched'],f.exec&&f.exec<iso().slice(0,7)&&['עבר מועד היציאה לביצוע','sched'],costOf(f).tags.includes('חריגה בתכנון')&&['חריגה בתקציב התכנון','budget']].filter(Boolean);
/* a ring of parts of a whole (D-022): [words, count, colour, light text on it?, data attribute]. The list beside it says the same in words and is what the keyboard reaches */
const pie=(k,h,big,sub,l)=>{const all=l.reduce((a,x)=>a+x[1],0)||1,R=70,C=2*Math.PI*R,used=l.filter(x=>x[1]),gap=used.length>1?2:0;let at=0;
 const arcs=used.map(([t,n,c,w,d])=>{const len=n/all*C,mid=(at+len/2)/R-Math.PI/2,o=at;at+=len;return `<g ${d} data-tip="${esc(t)}"><circle cx="100" cy="100" r="${R}" fill="none" stroke="${c}" stroke-width="44" stroke-dasharray="${len-gap} ${C-len+gap}" stroke-dashoffset="${-o}" transform="rotate(-90 100 100)"/><text x="${(100+R*Math.cos(mid)).toFixed(1)}" y="${(100+R*Math.sin(mid)).toFixed(1)}" fill="${w?'#FFFFFF':'#262E40'}">${n}</text></g>`}).join('');
 return `<section class="hb pie" id="h-${k}"><h2>${h}</h2><div class="pb"><div class="pr"><svg viewBox="0 0 200 200" aria-hidden="true">${arcs}</svg><div><b>${big}</b>${sub}</div></div><ul>${l.map(([t,n,c,,d])=>`<li><button type="button" ${d} data-tip="${esc(t)}" class="${n?'':'z'}"><i style="background:${c}"></i><span>${esc(t)}</span><b>${n}</b></button></li>`).join('')}</ul></div></section>`};
/* the stages go from light to dark as the project moves on; red is only for what waits for the office */
const SHADE=['#D3DAE6','#B4BFD2','#94A3BD','#7086A8','#566A8C','#3D4C69','#262E40'],WCOL={'משרד':['#9C4E3F',1],'לקוח':['#262E40',1],'יועץ':['#7086A8',1],'ועדה':['#B8C2D3',0],'':['#E0D3C1',0]};
/* who is in the slice: shown while the mouse (or the keyboard) is on it. who(element) gives the families */
function tips(who){const tp=$('tip'),hide=()=>tp.hidden=true;hide();
 app.querySelectorAll('.pie [data-tip]').forEach(el=>{const show=(x,y)=>{const l=who(el);tp.innerHTML=`<b>${esc(el.dataset.tip)} (${l.length})</b>${l.length?`<ul>${l.map(f=>`<li>${esc(f.name)}</li>`).join('')}</ul>`:'<div>אין כרגע משפחות</div>'}`;tp.classList.toggle('two',l.length>10);tp.hidden=false;
   const w=tp.offsetWidth,h=tp.offsetHeight;tp.style.left=Math.max(8,Math.min(x+w+24>innerWidth?x-w-14:x+16,innerWidth-w-8))+'px';tp.style.top=Math.max(8,Math.min(y+14,innerHeight-h-8))+'px'};
  el.onpointermove=e=>{if(e.pointerType!='touch')show(e.clientX,e.clientY)};el.onpointerleave=el.onblur=hide;el.onfocus=()=>{if(el.matches(':focus-visible')){const b=el.getBoundingClientRect();show(b.left,b.bottom-8)}}})}
addEventListener('scroll',()=>$('tip').hidden=true);
function home(){const fs=[...D.fams].sort((a,b)=>by1(a.name,b.name)),MAX=5,m0=iso().slice(0,7);
 const line=(f,t,x)=>`<li><button type="button" data-id="${esc(f.id)}" data-go="${t}"><b>${esc(f.name)}</b><span>${x}</span></button></li>`,
  box=(k,h,l,no,all)=>`<section class="hb" id="h-${k}"><h2>${h}</h2>${l.length?`<ul>${l.slice(0,MAX).join('')}</ul>`:`<p class="sub">${no}</p>`}${all&&l.length?`<button type="button" class="lnk" data-all="${k}">${k=='exec'?'לכל המשפחות לפי הצפי':l.length>MAX?`לכל הרשימה (${l.length})`:'לפירוט ברשימת המשפחות'}</button>`:''}</section>`,
  nd=fs.map(f=>[f,need(f)]).filter(x=>x[1].length).sort((a,b)=>b[1].length-a[1].length||late(b[0])-late(a[0])),
  mt=fs.filter(soon).sort((a,b)=>dt(a.meet)-dt(b.meet)),ex=fs.filter(f=>execM(f)>=m0).sort((a,b)=>by1(execM(a),execM(b))),
  wt=[...WAIT,''].map(w=>[w,fs.filter(f=>(f.wait||'')===w).length]).filter(x=>x[0]||x[1]),oth=fs.filter(f=>f.stage==null);
 app.innerHTML=`<div class="hbs p2">${pie('stage','באיזה שלב המשפחות',fs.length,'משפחות',[...S.map((x,i)=>[x,fs.filter(f=>f.stage===i).length,SHADE[Math.min(i,6)],i>2,`data-s="${i}"`]),...(oth.length?[['הליך אחר',oth.length,'#E0D3C1',0,'data-oth']]:[])])}
 ${pie('wait','אצל מי הצעד הבא',wt.find(x=>x[0]=='משרד')[1],'אצלנו',wt.map(([w,n])=>[w||'לא צוין',n,...WCOL[w],`data-w0="${esc(w)}"`]))}</div>
 <div class="nums">${['soon','old','owe'].map(k=>`<button type="button" data-f="${k}"><b>${fs.filter(F[k][1]).length}</b>${F[k][0]}</button>`).join('')}</div>
 <div class="eco" id="eco">${eco(D.fams,'חתך כלכלי, כל הפרויקטים')}</div>
 <div class="hbs p3">${box('need','דורש טיפול',nd.map(([f,n])=>line(f,n[0][1],n.map(x=>x[0]).join(', '))),'אין איחורים או חריגות.',1)}${box('soon','פגישות בשבועיים הקרובים',mt.map(f=>line(f,'status',meet(f))),'אין פגישות בשבועיים הקרובים.',1)}${box('exec','הקרובות ליציאה לביצוע',ex.map(f=>line(f,'sched',execT(f))),'עוד לא נקבע צפי.',1)}</div>${payAge()}`;
 tips(el=>{const d=el.dataset;return fs.filter(f=>d.s!=null?f.stage===+d.s:d.w0!=null?(f.wait||'')===d.w0:f.stage==null)});
 const on=(q,fn)=>app.querySelectorAll(q).forEach(b=>b.onclick=()=>fn(b.dataset));
 on('[data-f]',d=>go({f:d.f}));on('[data-s]',d=>go({s:+d.s}));on('[data-oth]',()=>go({cf:{stage:[...new Set(oth.map(stage))]}}));on('[data-go]',d=>openF(d.id,d.go));on('[data-w0]',d=>go(d.w0?{wait:d.w0}:{cf:{wait:['חסר']}}));
 on('[data-all]',d=>go({need:{mark:'need'},soon:{f:'soon'},exec:{sort:'exec'}}[d.all]));$('ecob').onclick=()=>location.hash='costs'}

/* ---------- all the families: search, filter, sort, add ---------- */
function famsL(){
 app.innerHTML=`<div class="subs" role="group" aria-label="קבוצות">${Object.entries(F).map(([k,[t,fn]])=>`<button type="button" data-f="${k}">${k=='all'?'כל המשפחות':t} (${D.fams.filter(fn).length})</button>`).join('')}</div>
 <div class="bar"><input id="q" type="search" aria-label="חיפוש" placeholder="חיפוש: משפחה, יישוב, יועץ" value="${esc(st.q)}"><span class="cnt" id="cnt"></span><button class="lnk" id="clr">ניקוי הסינון</button><button class="btn g" id="add">הוספת משפחה</button></div>
 <div class="flt" role="group" aria-label="סינון">${FLT().map(([k,l,o])=>`<label>${l}<select data-fl="${k}">${[['','הכול'],...o].map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>`).join('')}</div>
 <div id="addbox"></div><div class="list">${colH(HCOL)}<div id="rows"></div></div>`;
 app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{st.f=b.dataset.f;list()});
 $('q').oninput=()=>{st.q=$('q').value;list()};$('clr').onclick=()=>{st={...ST0};$('q').value='';list()};app.querySelectorAll('[data-fl]').forEach(x=>x.onchange=()=>{st[x.dataset.fl]=x.dataset.fl=='s'?(x.value===''?null:+x.value):x.value;list()});$('add').onclick=addForm;colWire(HCOL,()=>st,list);list();
}
function chk(){const p=D.pay;if(!p)return '';const nm=i=>esc(D.fams.find(f=>f.id==i)?.name||i),n=p.check.length+p.noproj.length;
 return n?`<details class="chk"><summary>לבדיקה באודו (${n})</summary><ul>${p.check.map(c=>`<li>${c.ids.map(nm).join(', ')}: חשבונית ${invNo(c)}, ${nis(c.total)}, לא משויכת לפרויקט</li>`).join('')}${p.noproj.map(i=>`<li>${nm(i)}: אין באודו פרויקט עם המספר ${esc(i)}</li>`).join('')}</ul></details>`:''}
const FLT=()=>[['s','שלב',S.map((x,i)=>[i,x])],['wait','אצל מי',WAIT.map(w=>[w,w])],['pro','איש מקצוע',[...new Set(D.fams.flatMap(f=>f.cons.map(c=>proN(c.name))).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'he')).map(n=>[n,n])],
 ['exec','צפי יציאה לביצוע',[['3','עד 3 חודשים'],['6','עד חצי שנה'],['12','עד שנה'],['x','מעל שנה'],['no','לא נקבע']]],['mark','סימון',[['need','דורש טיפול'],['verify','שלב לאימות'],['late','באיחור'],['sugg','מחכה לאישור']]]];
const execM=f=>f.exec||fc(f)?.end.slice(0,7)||'';
const MARK={need:f=>need(f).length>0,verify:f=>f.verify,late:f=>late(f)>0,sugg:f=>suggs(f).length>0};
function fits(f){const e=execM(f),lim=n=>addM(iso(),n).slice(0,7);
 return colFit(HCOL,st,f)&&F[st.f][1](f)&&(st.s==null||f.stage===st.s)&&(!st.wait||f.wait===st.wait)&&(!st.pro||f.cons.some(c=>proN(c.name)===st.pro))&&(!st.mark||MARK[st.mark](f))
 &&(!st.exec||(st.exec=='no'?!e:!!e&&(st.exec=='x'?e>lim(12):e<=lim(+st.exec))))&&(!st.q||[f.name,f.p1,f.p2,f.addr,f.id,...f.cons.map(c=>c.name)].join(' ').includes(st.q.trim()))}
function list(){
 app.querySelectorAll('[data-fl]').forEach(x=>{x.value=st[x.dataset.fl]??'';x.classList.toggle('on',x.value!=='')});
 app.querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f==st.f));
 colMark(HCOL,st);const r=colSort(HCOL,st,D.fams.filter(fits)
  .sort((a,b)=>(soon(b)-soon(a))||(soon(a)?dt(a.meet)-dt(b.meet):0)||a.name.localeCompare(b.name,'he')));
 $('cnt').textContent=r.length==D.fams.length?`${r.length} משפחות`:`${r.length} מתוך ${D.fams.length}`;
 $('rows').innerHTML=r.map(f=>`<button class="row" data-id="${esc(f.id)}"><span><span class="nm">${esc(f.name)}</span><br><span class="sub">${esc(f.addr)}</span></span>
 <span>${esc(stage(f))} ${f.verify?'<span class="tag">לאימות</span>':''}${late(f)?' <span class="tag r">באיחור</span>':''}<div class="prog" aria-hidden="true">${S.map((_,i)=>`<i class="${cls(f,i)}"></i>`).join('')}</div></span>
 <span>${soon(f)?`<b>פגישה ב${meet(f)}</b><br>`:''}${esc(f.next)}</span><span>${esc(f.wait)}</span><span><span class="ml">צפי יציאה לביצוע: </span>${execT(f)}</span>
 <span><span class="ml">עדכון אחרון: </span>${dm(f.upd)}${old(f)?' <span class="tag r">ישן</span>':''}${owes(f)?' <span class="tag r">חשבונית פתוחה</span>':''}</span></button>`).join('')||'<p style="padding:20px">אין משפחות שמתאימות לסינון.</p>';
 $('rows').querySelectorAll('.row').forEach(b=>b.onclick=()=>location.hash=b.dataset.id);
}
function addForm(){
 editing=true;
 $('addbox').innerHTML=`<form class="box" id="ed"><div class="g2">${inp('id','מספר פרויקט','','required inputmode="numeric" pattern="[0-9]+"')}${inp('name','שם משפחה','','required')}${inp('p1','בן/בת זוג 1')}${inp('p2','בן/בת זוג 2')}${inp('addr','כתובת הנכס')}${inp('t1','טלפון')}</div>${acts('הוספה')}</form>`;
 wire(()=>{$('addbox').innerHTML='';editing=false},g=>({id:null,base:{},patch:{...blank(),...Object.fromEntries(['id','name','p1','p2','addr','t1'].map(k=>[k,g(k)])),upd:new Date().toISOString().slice(0,10)}}),p=>location.hash=p.id);
}
const blank=()=>({id:'',name:'',p1:'',p2:'',addr:'',t1:'',t2:'',m1:'',m2:'',status:'',stage:0,verify:false,track:'',next:'',wait:'משרד',meet:'',budget:{note:'',src:'',plan:{},quanto:{}},cons:[],gen:[],note:''});

/* ---------- forms ---------- */
const inp=(n,l,val='',x='')=>`<label>${l}<input name="${n}" value="${esc(val)}" ${x}></label>`;
const area=(n,l,val='',r=4)=>`<label class="w">${l}<textarea name="${n}" rows="${r}">${esc(val)}</textarea></label>`;
const sel=(n,l,opts,val)=>`<label>${l}<select name="${n}">${opts.map(o=>Array.isArray(o)?o:[o,o||'לא צוין']).map(([k,t])=>`<option value="${esc(k)}" ${String(val??'')===String(k)?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const acts=t=>`<div id="cf"></div><div class="act"><button class="btn" type="submit">${t||'שמירה'}</button><button class="btn g" type="button" id="cancel">ביטול</button></div>`;
const num=x=>{x=String(x).replace(/[,₪\s]/g,'');if(x==='')return null;if(!/^\d+(\.\d+)?$/.test(x))throw new Error('סכום צריך להיות מספר: '+x);return Number(x)};
const NAMES={start:'לו"ז, הזזת שלבים',steps:'לו"ז, תתי-שלבים',first:'אפיון ראשוני',dir:'תיקיית המסמכים בשרפוינט',rep:'סיכום למשפחה',status:'סטטוס',stage:'שלב',verify:'אימות השלב',track:'הליך מיוחד',next:'הצעד הבא',wait:'אצל מי',meet:'פגישה',budget:'תקציב',cons:'יועצים',gen:'גנטיקה',note:'מקור ולבדיקה',p1:'בן/בת זוג 1',p2:'בן/בת זוג 2',addr:'כתובת',t1:'טלפון 1',t2:'טלפון 2',m1:'מייל 1',m2:'מייל 2',name:'שם משפחה',new:'משפחה חדשה',exec:'צפי יציאה לביצוע',sched:'לו"ז, תאריכי סיום',dur:'לו"ז, משך שלבים',began:'לו"ז, תחילת שלב',calcP:'תקציב תכנון',calcB:'תקציב בינוי',calcF:'תקציב הלבשה'};
function show1(k,x){
 if(x==null||x==='')return 'ריק';if(k=='stage')return S[x];if(k=='verify')return x?'לאימות':'אומת';if(k=='meet')return meet({meet:x});if(k=='exec')return monthY(x);if(k=='dur')return Object.entries(x).map(([s,m])=>s+': '+months(m)).join('\n')||'לפי הסטנדרט';if(k=='steps')return Object.entries(x).filter(e=>e[1].length).map(([s,l])=>s+': '+l.map(y=>`${y.n} (${days(y.l)})`).join(', ')).join('\n')||'ריק';if(k=='sched'||k=='began'||k=='start')return Object.entries(x).map(([s,d])=>s+': '+dmy(d)).join('\n')||'ריק';
 if(k=='cons')return x.map(c=>[[c.role,c.name].filter(Boolean).join(': '),c.price!=null?nisT(c.price):'',c.state].filter(Boolean).join(', ')).join('\n')||'ריק';
 if(k=='gen')return x.map(g=>[g.what,g.cost!=null?nisT(g.cost):'',g.state].filter(Boolean).join(', ')).join('\n')||'ריק';
 if(k=='first')return [...FL.filter(l=>x[l[0]]!=null).map(l=>`${l[1]}: ${nisT(x[l[0]])}`),x.note].filter(Boolean).join('\n')||'ריק';
 if(k=='dir')return 'מחוברת';
 if(k=='rep')return [monthY(x.m),x.done,x.next&&'מה הלאה: '+x.next,x.need&&'מה צריך: '+x.need,x.sent&&'סומן כנשלח '+dm(x.sent)].filter(Boolean).join('\n');
 if(k in CALC)return x.map(r=>`${[...new Set([r.g,r.w,r.d])].filter(Boolean).join(' · ')}: ${COL[k].filter(c=>c[2]=='n'&&r[c[0]]!=null).map(c=>c[1]+' '+Number(r[c[0]]).toLocaleString('he-IL')).concat(r.n||[]).join(', ')||'ללא סכום'}`).join('\n')||'ריק';
 if(k=='budget')return [...LINES.filter(l=>x.plan[l]!=null).map(l=>`${l}: ${nisT(x.plan[l])}`),...LINES.filter(l=>x.quanto[l]!=null).map(l=>`${l} לפי קוואנטו: ${nisT(x.quanto[l])}`),x.src,x.note].filter(Boolean).join('\n')||'ריק';
 return String(x);
}
const nisT=n=>Number(n).toLocaleString('he-IL')+' ₪';
function wire(done,make,after){
 const fm=$('ed');$('cancel').onclick=done;fm.querySelector('input,select,textarea')?.focus();
 const go=async force=>{
  const b=fm.querySelector('[type=submit]');let ch;
  try{ch=make(n=>(fm.elements[n]?.value??'').trim(),fm)}catch(e){return toast(e.message,1)}
  ch.force=force;b.disabled=true;b.textContent='בשמירה...';
  try{D=await saveChange(store,ch,ME);TAG=null;editing=false;toast(demo?'נשמר בטיוטה הזו בלבד':'נשמר');after?after(ch.patch):done()}
  catch(e){b.disabled=false;b.textContent='שמירה';
   if(!(e instanceof Conflict))return toast(e.message,1);
   $('cf').innerHTML=`<div class="conf"><b>${esc(e.log?.who||'מישהו אחר')} עדכן/ה את זה בזמן שערכת.</b>${e.fields.map(k=>`<p class="pre">${NAMES[k]}, מה ששמור עכשיו:\n${esc(show1(k,e.theirs[k]))}</p>`).join('')}<button type="button" class="btn" id="mine">לשמור את שלי במקום</button> <button type="button" class="btn g" id="theirs">להשאיר את מה ששמור</button></div>`;
   $('mine').onclick=()=>go(true);$('theirs').onclick=async()=>{await load();editing=false;done()}}
 };
 fm.onsubmit=e=>{e.preventDefault();go(false)};
}

/* ---------- family ---------- */
const consT=f=>f.cons.length?`<div class="scr"><table><thead><tr><th>תפקיד</th><th>שם</th><th>מחיר</th><th>מצב</th></tr></thead><tbody>${f.cons.map(c=>`<tr><td>${esc(c.role)||'<span class="miss">תפקיד חסר</span>'}</td><td>${v(c.name)}</td><td class="n">${c.price==null?'':nis(c.price)}</td><td>${esc(c.state)}</td></tr>`).join('')}</tbody></table></div>`:`<p>${miss}</p>`;
const genSum=f=>{const a=f.gen.filter(g=>g.cost!=null);return a.length?a.reduce((x,g)=>x+g.cost,0):null};
const genT=f=>f.gen.length?`<div class="scr"><table><thead><tr><th>מה נמצא</th><th>עלות משוערת</th><th>מצב</th></tr></thead><tbody>${f.gen.map(g=>`<tr><td>${esc(g.what)}</td><td class="n">${nis(g.cost)}</td><td>${esc(g.state)}</td></tr>`).join('')}</tbody></table></div>`:`<p>${miss}</p>`;
const CALC={calcP:['תכנון','תכנון ואגרות'],calcB:['בינוי','בנייה'],calcF:['הלבשה','הלבשה']}, STG=Object.keys(CALC);
const calcOf=l=>STG.find(k=>CALC[k][1]==l), LN=l=>calcOf(l)?CALC[calcOf(l)][0]:l;
/* the calculator of the stage wins; a general amount typed before it is used only until the calculator has numbers */
const est=(f,l)=>{if(l=='גנטיקה')return genSum(f);const c=calcSum(f,calcOf(l));return (l=='בנייה'?c.est:c.exp)??f.budget.plan[l]??null};
/* after the estimate comes Quanto, and from then on it is the budget; the estimate stays for comparison */
const qua=(f,l)=>(l=='בנייה'?calcSum(f,'calcB').qua:null)??f.budget.quanto[l]??null;
const plan=(f,l)=>qua(f,l)??est(f,l);
const sgn=n=>'\u2066'+(n>0?'+':n<0?'-':'')+Math.abs(Math.round(n)).toLocaleString('en-US')+'\u2069 ₪';
const lines=f=>LINES.filter(l=>l!='גנטיקה'||plan(f,l)!=null);
function budT(f){const L=lines(f),known=L.map(l=>plan(f,l)).filter(x=>x!=null),tot=cent(known.reduce((a,b)=>a+b,0));
 const cs=Object.fromEntries(STG.map(k=>[CALC[k][1],calcSum(f,k)])),c=x=>x==null?'':nis0(x),sum=k=>c(sumBy(Object.values(cs),x=>x[k]));
 return money(f)+`<div class="scr"><table class="wide"><thead><tr><th>שלב</th><th>הערכה</th><th>קוואנטו</th><th>שינוי</th><th>תקציב</th><th>אחוז</th><th>הסכם</th><th>שולם / בפועל</th></tr></thead><tbody>${L.map(l=>{const a=plan(f,l),o=est(f,l),b=qua(f,l),x=cs[l]||{};
  return `<tr><td>${LN(l)}${x.exp==null&&a!=null&&l!='גנטיקה'?'<div class="sub">סכום כללי, בלי פירוט</div>':''}</td><td class="n">${c(o)}</td><td class="n">${l=='בנייה'&&b==null?'<span class="sub">עוד לא</span>':c(b)}</td><td class="n">${o!=null&&b!=null?sgn(b-o):''}</td><td class="n"><b>${a==null?miss:nis0(a)}</b></td><td class="n">${a!=null&&tot?Math.round(a/tot*100)+'%':''}</td><td class="n">${c(x.agr)}</td><td class="n">${c(x.paid)}</td></tr>`}).join('')}</tbody>
 <tfoot><tr><td>${known.length<L.length?'סה"כ ידוע':'סה"כ'}</td><td class="n"></td><td></td><td></td><td class="n">${known.length?nis0(tot):miss}</td><td></td><td class="n">${sum('agr')}</td><td class="n">${sum('paid')}</td></tr></tfoot></table></div>
 ${f.budget.src?`<p class="sub">מקור: ${esc(f.budget.src)}</p>`:''}${f.budget.note?`<p class="pre">${esc(f.budget.note)}</p>`:''}<p class="sub">כל הסכומים כוללים מע"מ. התקציב של כל שלב מגיע מהטבלה שלו. בבינוי, מרגע שיש קוואנטו הוא קובע במקום האפיון.${L.includes('גנטיקה')?' הגנטיקה מחושבת מהעלויות שבלשונית "יועצים".':''}</p>`}
/* key, title, kind (t text, n number), column width in the edit form */
const COL={calcP:[['w','בעל מקצוע / יועץ','t','1.3fr'],['d','תיאור','t','1.7fr'],['e','צפי','n','.8fr'],['a','הסכם','n','.8fr'],['pd','תשלום','n','.8fr'],['n','הערות','t','1.2fr']],
 calcB:[['d','סעיף','t','1.6fr'],['q','מ"ר','n','.6fr'],['up','מחיר למ"ר','n','.8fr'],['e','הערכה','n','.8fr'],['k','קוואנטו','n','.8fr'],['pd','בפועל','n','.8fr'],['n','הערות','t','1.6fr']],
 calcF:[['d','תיאור','t','1.7fr'],['u',"יח'",'t','.6fr'],['q','כמות','n','.5fr'],['up','מחיר יחידה','n','.8fr'],['pd','בפועל','n','.8fr'],['n','הערות','t','1.2fr']]};
/* building: each of its three lists shows only its own columns */
const BC={[BG[0]]:['d','q','up','e','n'],[BG[1]]:['d','k','n'],[BG[2]]:['d','pd','n']},BT={[BG[0]]:'שטח × מחיר למ"ר. אפשר גם להקליד סכום ישר.',[BG[1]]:'מרגע שיש כאן סכום, הוא התקציב במקום האפיון.',[BG[2]]:'מה ששולם או סוכם בפועל.'};
const colOf=(k,g)=>k=='calcB'?COL.calcB.filter(c=>BC[g].includes(c[0])):COL[k], kc=(k,g)=>k=='calcB'?'calcB b'+BG.indexOf(g):k;
const groups=rows=>[...new Set(rows.map(r=>r.g))];
const shown=(c,v)=>v==null?'':c[2]=='n'?Number(v).toLocaleString('en-US',{maximumFractionDigits:2}):v;
const calcR=(k,r)=>`<div class="li cr ${kc(k,r.g)}" data-i="${esc(r.i)}">${colOf(k,r.g).map(c=>`<label class="${c[2]}"><span>${c[1]}</span><input data-c="${c[0]}" value="${esc(shown(c,r[c[0]]))}" ${c[2]=='n'?'inputmode="decimal"':`title="${esc(r[c[0]]||'')}"`} autocomplete="off"></label>${c[0]=='up'&&k=='calcF'?'<div class="sm"><span>סה"כ</span><b data-sum></b></div>':''}`).join('')}<button type="button" class="lnk rm" aria-label="הסרת הסעיף" title="הסרת הסעיף">×</button></div>`;
/* a total under every amount column: q and unit price have none, the finish has one for quantity x price */
const totR=(k,t,g)=>`<div class="cr tr0 ${kc(k,g)}" data-tr="${esc(g??'')}">${colOf(k,g).map((c,i)=>(i?`<div data-tc="${c[2]=='n'&&c[0]!='q'&&c[0]!='up'?c[0]:''}" data-l="${c[1]}"></div>`:`<div>${esc(t)}</div>`)+(c[0]=='up'&&k=='calcF'?'<div data-tc="sum" data-l=\'סה"כ\'></div>':'')).join('')}<div></div></div>`;
/* the table itself is the place to type, like the workbook: no edit button and no form; it saves by itself */
const calcV=k=>f=>{let rows=calcRows(f,k);if(k=='calcB')rows=[...rows,...TPL.calcB.filter(t=>!rows.some(r=>r.g===t.g)).map(t=>rows.some(r=>r.i===t.i)?{...t,i:t.i+'b'}:t)];
 const hd=g=>colOf(k,g).flatMap(c=>c[0]=='up'&&k=='calcF'?[c[1],'סה"כ']:[c[1]]);
 return `<div class="calc" data-k="${k}"><div class="tot"><span class="big" data-tot></span><span class="sv" role="status">מקלידים ישירות בטבלה, והשמירה אוטומטית. סכומים כולל מע"מ.</span></div><p class="miss" data-part></p>
 ${groups([...TPL[k],...rows]).map(g=>`<section class="cg" data-gr="${esc(g)}"><h4>${k=='calcB'?BG.indexOf(g)+1+'. ':''}${esc(g)} <span class="sub">${k=='calcB'?BT[g]:''}</span></h4><div class="cr hd ${kc(k,g)}" aria-hidden="true">${hd(g).map(x=>`<span>${x}</span>`).join('')}<span></span></div>${rows.filter(r=>r.g===g).map(r=>calcR(k,r)).join('')}<button type="button" class="lnk" data-add>${k=='calcB'?'+ הוספת שורה':'הוספת סעיף'}</button>${totR(k,'סה"כ '+g,g)}</section>`).join('')}${k=='calcB'?'':`<div class="all">${totR(k,'סה"כ '+CALC[k][0])}</div>`}</div>`};
let flush=null,pend=0,saving=Promise.resolve();
function calcRead(k,box){let bad=0;const rows=[...box.querySelectorAll('.li.cr')].map(el=>{const r={i:el.dataset.i,g:el.closest('[data-gr]').dataset.gr};
  colOf(k,r.g).forEach(c=>{const x=el.querySelector(`[data-c=${c[0]}]`),v=x.value.trim();x.classList.remove('bad');if(c[2]!='n')r[c[0]]=v;else try{r[c[0]]=num(v)}catch(e){bad++;x.classList.add('bad')}});if(k=='calcB'&&r.q!=null&&r.up!=null)r.e=cent(r.q*r.up);return tidy(r)}).filter(r=>Object.keys(r).some(x=>!['i','g','u'].includes(x)));
 return {rows,bad}}
const calcLive=k=>(f,root)=>{const box=root.querySelector('.calc'),st=(t,e)=>{const x=box.querySelector('.sv');x.textContent=t;x.classList.toggle('miss',!!e)};let base=f[k]??null,timer=0,dirty=false,again=false;
 const upd=()=>{const {rows,bad}=calcRead(k,box),t=calcSum({[k]:rows},k),old=plan({...f,[k]:null},CALC[k][1]);
  box.querySelector('[data-tot]').textContent=`${k=='calcB'?t.qua!=null?'תקציב לפי קוואנטו':t.est!=null?'תקציב לפי האפיון':'תקציב':'צפי'}: ${t.exp==null?'עוד לא מולא':nis0(t.exp)}`+(t.qua!=null&&t.est!=null?` · אפיון: ${nis0(t.est)} · שינוי: ${sgn(t.qua-t.est)}`:'')+(t.agr!=null?` · הסכם: ${nis0(t.agr)}`:'')+(t.paid!=null?` · ${k=='calcP'?'תשלום':'בפועל'}: ${nis0(t.paid)}`:'');
  box.querySelector('[data-part]').textContent=t.exp==null&&old!=null?`עד שהטבלה תמולא, הסיכום משתמש בסכום הכללי שהוזן: ${nis0(old)}.`:'';
  box.querySelectorAll('[data-gr]').forEach(e=>{if(k=='calcB')return;const v=sumBy(rows.filter(r=>r.g===e.dataset.gr),r=>expOf(k,r));e.querySelector('h4 .sub').textContent=v==null?'':nis0(v)+(t.exp?`, ${Math.round(v/t.exp*100)}%`:'')});
  box.querySelectorAll('[data-tr]').forEach(e=>{const l=e.dataset.tr?rows.filter(r=>r.g===e.dataset.tr):rows;e.querySelectorAll('[data-tc]').forEach(x=>{const c=x.dataset.tc,v=c?sumBy(l,r=>c=='sum'?expOf(k,r):r[c]):null;x.textContent=v==null?'':nis0(v)})});
  const by=new Map(rows.map(r=>[r.i,r]));box.querySelectorAll('[data-sum]').forEach(e=>{const r=by.get(e.closest('.li').dataset.i)||{},v=expOf(k,r);e.textContent=v!=null?nis0(v):r.up!=null?'חסרה כמות':r.q!=null?'חסר מחיר':'';e.classList.toggle('miss',v==null)});
  /* area x price fills the amount by itself; without both of them the amount is typed */
  if(k=='calcB')box.querySelectorAll('.li [data-c=q]').forEach(q=>{const li=q.closest('.li'),e=li.querySelector('[data-c=e]'),r=by.get(li.dataset.i)||{},auto=r.q!=null&&r.up!=null;if(auto)e.value=shown(COL.calcB[3],r.e);else if(e.readOnly){e.value='';e.readOnly=false;return again=true}e.readOnly=auto});
  return {rows,bad}};
 const save=()=>{clearTimeout(timer);if(!dirty)return true;const {rows,bad}=calcRead(k,box);if(bad){st('לא נשמר: יש תא עם סכום שאינו מספר',1);return false}
  dirty=false;editing=false;flush=null;const ch={id:f.id,base:{[k]:base},patch:{[k]:rows}};base=rows;f[k]=rows;pend++;st('בשמירה...');
  const go=async()=>{for(let n=0;;n++)try{return await saveChange(store,ch,ME)}catch(e){
    if(e instanceof Conflict){if(ch.force||!confirm(`${e.log?.who||'מישהו אחר'} עדכן/ה את אותו תא בזמן שהקלדת. לשמור את מה שהקלדת?`))throw e;ch.force=true}
    else if(n>=2||e.status==403||e.status==404)throw e;else await new Promise(r=>setTimeout(r,1500))}};
  saving=saving.then(go).then(d=>{D=d;TAG=null;pend--;if(!dirty)st(demo?'נשמר בטיוטה הזו בלבד':'נשמר '+hm(new Date()))},async e=>{pend--;const c=e instanceof Conflict;toast(c?'נשאר מה שהאדם השני שמר':'התקציב לא נשמר: '+e.message,1);
   if(c||!box.isConnected){try{await load();if(!editing)route(1)}catch(_){}}else{base=ch.base[k];dirty=editing=true;flush=save;st('לא נשמר. ננסה שוב בעוד חצי דקה',1);timer=setTimeout(save,30000)}});
  return true};
 const touch=()=>{dirty=editing=true;flush=save;st('יש שינויים שעוד לא נשמרו');clearTimeout(timer);timer=setTimeout(save,3000);upd();if(again){again=false;upd()}};
 box.addEventListener('input',touch);
 box.addEventListener('change',e=>{const c=COL[k].find(c=>c[0]==e.target.dataset.c);if(c?.[2]=='n')try{e.target.value=shown(c,num(e.target.value))}catch(_){}});
 box.addEventListener('focusout',e=>{if(!box.contains(e.relatedTarget))save()});
 box.addEventListener('focusin',e=>{if(e.target.matches('.n input'))e.target.select()});
 box.addEventListener('keydown',e=>{if(e.key!='Enter'||!e.target.dataset.c)return;e.preventDefault();const l=[...box.querySelectorAll(`[data-c=${e.target.dataset.c}]`)];l[l.indexOf(e.target)+(e.shiftKey?-1:1)]?.focus()});
 box.addEventListener('click',e=>{const a=e.target.closest('[data-add]'),d=e.target.closest('.rm');
  if(a){a.insertAdjacentHTML('beforebegin',calcR(k,{g:a.closest('[data-gr]').dataset.gr,i:Date.now().toString(36)+Math.random().toString(36).slice(2,6)}));a.previousElementSibling.querySelector('input').focus()}
  if(d){const el=d.closest('.li'),n=[...el.querySelectorAll('.n input')].some(x=>x.value.trim());if(n&&!confirm('להסיר את הסעיף עם הסכומים שלו?'))return;el.remove();touch()}});
 upd()};
const calcPart=k=>[CALC[k][0],{view:calcV(k),live:calcLive(k)}];
const r2=x=>Math.round(x*100)/100, sum=a=>r2(a.reduce((x,y)=>x+y,0)), nis0=n=>nis(Math.round(n));
const openOf=f=>sum(pays(f).filter(isOpen).map(p=>p.left??p.total)), paidOf=f=>r2(sum(pays(f).map(p=>p.total))-openOf(f));
/* The planning budget against the invoices: a ring (paid, open, left) and what the money was for. Without a budget: the second part only. */
function money(f){
 if(!D.pay)return payAge();
 const b=plan(f,'תכנון ואגרות'),paid=paidOf(f),open=openOf(f),left=b==null?null:r2(b-paid-open),kinds={};
 for(const p of pays(f))for(const [k,a] of p.parts||[])kinds[k]=(kinds[k]||0)+a;
 const ks=Object.entries(kinds).filter(k=>k[1]>0).sort((x,y)=>y[1]-x[1]),top=ks[0]?.[1];
 if(!ks.length&&b==null)return payAge();
 const base=Math.max(b||0,paid+open),R=62,L=2*Math.PI*R,seg=[['שולם',paid,'var(--ink)'],['פתוח לתשלום',open,'var(--red)'],['נותר',Math.max(left,0),'rgba(92,107,137,.3)']];let at=0;
 const pc=b?Math.round(paid/b*100):0,pct=paid>0&&pc<1?'פחות מ-1%':pc+'%',ring=seg.filter(s=>s[1]>0).map(([n,x,c],i,l)=>{const w=x/base*L,gap=l.length>1?2:0,o=`<circle cx="80" cy="80" r="${R}" fill="none" stroke="${c}" stroke-width="24" stroke-dasharray="${Math.max(w-gap,1.5)} ${L}" stroke-dashoffset="${-at}"><title>${n}: ${nis0(x)}</title></circle>`;at+=w;return o}).join('');
 return payAge()+`<div class="money">${b?`<section><h4>תקציב תכנון: ${nis0(b)}</h4><div class="ringbox"><div class="ring"><svg viewBox="0 0 160 160" role="img" aria-label="שולם ${pct} מהתקציב"><g transform="rotate(-90 80 80)">${ring}</g></svg><div><b>${pct}</b>שולם</div></div>
  <ul class="key">${seg.slice(0,2).filter((s,i)=>!i||s[1]>0).map(([n,x,c])=>`<li><i style="background:${c}"></i>${n}<b>${nis0(x)}</b></li>`).join('')}${left<0?`<li class="miss"><i></i>חריגה מהתקציב<b>${nis0(-left)}</b></li>`:`<li><i style="background:${seg[2][2]}"></i>נותר<b>${nis0(left)}</b></li>`}</ul></div></section>`:''}
 ${ks.length?`<section><h4>על מה${open?' (כולל חשבוניות פתוחות)':' שולם'}: ${nis0(paid+open)}</h4><div class="bars">${ks.map(([k,x])=>`<span>${esc(k)}</span><span class="tr"><i style="width:${Math.max(x/top*100,1)}%"></i></span><b>${nis0(x)}</b>`).join('')}</div></section>`:`<section><p>עוד אין חשבוניות לפרויקט הזה באודו.</p></section>`}</div>
 ${b?'<p class="sub">לפי החשבוניות באודו, כולל מע"מ. מה שהמשפחה שילמה ישירות ליועץ או לרשות לא נספר כאן.</p>':'<p class="sub">כדי לראות כמה נותר, ממלאים "תקציב: תכנון ואגרות" בעריכה.</p>'}`;
}
/* ---------- schedule: a target date for each stage, and the month the building is expected to start ---------- */
const MON=['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
const monthY=x=>x?MON[+x.slice(5)-1]+' '+x.slice(0,4):'', iso=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const days=n=>n==1?'יום':n==2?'יומיים':n+' ימים', months=m=>m==1?'חודש':m==2?'חודשיים':m==.5?'חצי חודש':m==1.5?'חודש וחצי':m*2%1?[Math.trunc(m)&&months(Math.trunc(m)),days(Math.round(m%1*30))].filter(Boolean).join(' ו').replace(/ו(\d)/,'ו-$1'):m+' חודשים';
const fc=f=>forecast(f,S,D.log,iso()), late=f=>{const d=fc(f)?.late;return d?Math.round((dt(iso())-dt(d))/day):0};
/* what a person typed wins; otherwise the month in which the schedule ends */
function execT(f){if(f.exec)return esc(monthY(f.exec))+(f.exec<iso().slice(0,7)?' <span class="tag r">עבר המועד</span>':'');
 const c=fc(f);return c?`${esc(monthY(c.end.slice(0,7)))}${c.guess||c.none.length?' <span class="tag">משוער</span>':''}`:'<span class="sub">לא נקבע</span>'}
const schedT=f=>fc(f)?`<div id="tl"></div><details class="chk"><summary>פירוט בטבלה</summary>${schedB(f)}</details>`:schedB(f);
function schedB(f){const c=fc(f),n=late(f);
 if(!c)return `<p>הפרויקט בהליך שלא מופיע בשבעת השלבים, ולכן אין חישוב אוטומטי.</p><p>צפי יציאה לביצוע: ${execT(f)}</p>`;
 return `<p class="big">צפי לסיום התהליך: <b>${dmy(c.end)}</b>${c.guess||c.none.length?' <span class="tag">משוער</span>':''}</p>
 ${c.guess?`<p class="miss">לא ידוע מתי התחיל השלב הנוכחי, ולכן החישוב מתחיל מהיום. כדי לדייק, ממלאים את תאריך ההתחלה בעריכה.</p>`:''}${c.none.length?`<p class="miss">לא נקבע משך ל${c.none.map(esc).join(', ')}, ולכן הזמן הזה לא נכלל בצפי.</p>`:''}
 <div class="scr"><table><thead><tr><th>שלב</th><th>משך</th><th>סיום צפוי</th><th>מצב</th></tr></thead><tbody>${c.rows.map(r=>`<tr${r.state=='now'?' class="cur"':''}><td>${esc(r.s)}</td><td>${r.dur==null?'<span class="sub">לא נקבע</span>':months(r.dur)+(f.dur?.[r.s]!=null?' <span class="tag">תוקן</span>':'')}</td><td class="n">${r.state=='done'&&!r.end?'':dmy(r.end)}${r.man&&!r.skip&&r.state!='done'?' <span class="tag">נקבע ידנית</span>':''}${r.put?` <span class="tag">הוזז, מתחיל ב-${dmy(r.start)}</span>`:''}${r.skip?`<div class="miss">התאריך שהוזן, ${dmy(r.man)}, מוקדם מסיום השלב הקודם ולא נלקח בחשבון</div>`:''}</td>
  <td>${r.state=='done'?'הושלם':r.state=='now'?'השלב הנוכחי'+(r.began?`<div class="sub">התחיל ב-${dmy(r.began)}</div>`:'')+(n?` <span class="tag r">באיחור של ${days(n)}</span>`:''):''}</td></tr>`).join('')}</tbody>
 <tfoot><tr><td colspan="2">צפי יציאה לביצוע</td><td colspan="2">${execT(f)}${f.exec?`<div class="sub">נקבע ידנית. לפי הלו"ז: ${monthY(c.end.slice(0,7))}</div>`:''}</td></tr></tfoot></table></div>`}
/* ---------- the schedule on a time line (D-019): time runs from right to left, like the stages above. Drag a bar to move it, its left edge to change its length ---------- */
const TZ=[1,1.7,2.6,4,7];let tz=2,tlAt={id:''};
const TK=['dur','start','sched','began','steps'],tLast=x=>x.at(-1);
function schedL(f,root){const el=root.querySelector('#tl');if(!el)return;
 let w=Object.fromEntries(TK.map(k=>[k,structuredClone(val(f,k))])),base=structuredClone(w),undo=[],dirty=false,timer=0,rng=null,drag=null;if(tlAt.id!==f.id)tlAt={id:f.id,x:null};
 const cur1=()=>forecast({...f,...w},S,D.log,iso());
 el.innerHTML=`<div class="tlh"><p class="big" id="tle"></p><div class="act top0"><button type="button" class="btn g" data-go="1" aria-label="אחורה בזמן">→</button><button type="button" class="btn g" data-go="0">היום</button><button type="button" class="btn g" data-go="-1" aria-label="קדימה בזמן">←</button><button type="button" class="btn g" data-z="-1" aria-label="הקטנת התצוגה">−</button><button type="button" class="btn g" data-z="1" aria-label="הגדלת התצוגה">+</button><button type="button" class="btn g" id="tlu" disabled>ביטול הזזה</button></div></div><div id="tlw"></div>
 <div class="tls" tabindex="-1"><div class="tlc"></div></div><p class="sub">גוררים פס כדי להזיז אותו, ואת הקצה השמאלי שלו כדי להאריך או לקצר. לחיצה על פס פותחת תאריכים מדויקים. השלבים הבאים זזים בהתאם. <span class="sv" id="tls8" role="status"></span></p>`;
 const sc=el.querySelector('.tls'),box=el.querySelector('.tlc'),say=(t,e)=>{const x=$('tls8');if(x){x.textContent=t;x.classList.toggle('miss',!!e)}};
 const range=c=>{const a=[iso()],b=[c.end,addM(iso(),9)];c.rows.forEach((r,i)=>{const p=span(r,i,c);if(p){a.push(p[0]);b.push(p[1]);stepRows({...f,...w},r.s,p[0]).forEach(x=>{a.push(x.start);b.push(x.end)})}});return [a.sort()[0].slice(0,8)+'01',addM(tLast(b.sort()).slice(0,8)+'01',3)]};
 /* a finished stage has a bar only when both of its dates are known */
 const span=(r,i,c)=>{if(r.state!='done')return [r.start,r.end];const a=w.began?.[r.s],b=r.man||w.began?.[S[i+1]]||(i+1===f.stage?c.rows[i+1].began:'');return a&&b&&b>a?[a,b]:null};
 function draw(){const c=cur1(),P=TZ[tz];if(!drag)rng=range(c);const [A,Z]=rng,W=diffD(A,Z)*P,X=d=>diffD(A,d)*P,t0=iso();
  const mon=[];for(let m=A;m<Z;m=addM(m,1))mon.push(m);
  const bar=(k,a,b,cl,txt,fix)=>`<${fix?'div':'button type="button"'} class="tb ${cl}" data-b="${esc(k)}" style="inset-inline-start:${X(a)}px;width:${Math.max(diffD(a,b)*P,6)}px" ${fix?'':`aria-label="${esc(txt)}, ${dmy(a)} עד ${dmy(b)}. חיצים מזיזים, Shift עם חיצים משנה משך, Enter פותח תאריכים"`} title="${esc(txt)}: ${dmy(a)} עד ${dmy(b)}"><span>${diffD(a,b)*P>176?dm(a)+'–'+dm(b):''}</span>${fix?'':'<i data-e></i>'}</${fix?'div':'button'}>`;
  const row=(l,b,cl='')=>`<div class="tr1 ${cl}"><div class="tlb">${l}</div><div class="tln" style="width:${W}px">${b}</div></div>`;
  let warn=[];const body=c.rows.map((r,i)=>{const p=span(r,i,c),st=p?stepRows({...f,...w},r.s,p[0]):(w.steps[r.s]||[]).map(x=>({...x}));
   return row(`<b>${esc(r.s)}</b><span class="sub">${r.state=='done'?'הושלם':r.dur==null&&!r.man?'<span class="miss">לא נקבע משך</span>':months(monthsOf(r.start,r.end)||0)}${r.state=='now'?' · עכשיו':''}${r.put?' · הוזז':''}${r.state=='now'&&r.due&&r.due<t0?' · <span class="miss">באיחור</span>':''}</span><button type="button" class="lnk ad" data-ad="${i}" title="הוספת תת-שלב" aria-label="הוספת תת-שלב ל${esc(r.s)}">+ תת-שלב</button>`,p?bar('s'+i,p[0],p[1],r.state,r.s,r.state=='done'):'')
   +st.map((x,j)=>{const ov=p&&x.end>p[1]&&r.state!='done';if(ov)warn.push(x.n);return row(`<button type="button" class="lnk" data-op="${i}.${j}">${esc(x.n)}</button><span class="sub">${days(x.l)}${ov?' · <span class="miss">חורג מהשלב</span>':''}</span>`,p?bar(i+'.'+j,x.start,x.end,'step',x.n):'','stp')}).join('')}).join('');
  box.innerHTML=`<div class="tr1 tm"><div class="tlb"></div><div class="tln" style="width:${W}px">${mon.map((m,i)=>`<span style="inset-inline-start:${X(m)}px;width:${diffD(m,addM(m,1))*P}px">${P<2&&i%(P<1.5?3:2)?'':MON[+m.slice(5,7)-1].slice(0,P<4?4:9)+(P<4&&MON[+m.slice(5,7)-1].length>4?"'":'')+(i==0||m.slice(5,7)=='01'||P>=4?' '+m.slice(2,4):'')}</span>`).join('')}</div></div>${body}
  <div class="tll" aria-hidden="true" style="width:${W}px">${mon.map(m=>`<i style="inset-inline-start:${X(m)}px"></i>`).join('')}<i class="now0" style="inset-inline-start:${X(t0)}px"></i><i class="end0" style="inset-inline-start:${X(c.end)}px"></i></div>`;
  $('tle').innerHTML=`צפי לסיום התהליך: <b>${dmy(c.end)}</b>${c.guess||c.none.length?' <span class="tag">משוער</span>':''}`;$('tlu').disabled=!undo.length;
  $('tlw').innerHTML=(c.guess?'<p class="miss">לא ידוע מתי התחיל השלב הנוכחי, ולכן הוא מוצג מהיום. לחיצה על הפס שלו מאפשרת למלא תאריך התחלה.</p>':'')+(f.exec?`<p class="sub">צפי היציאה לביצוע נקבע ידנית ל${monthY(f.exec)}, והזזת שלבים לא משנה אותו. מרוקנים אותו ב"עריכה" כדי שיחושב מהציר.</p>`:'')}
 const toDay=()=>{sc.scrollLeft=-Math.max(0,diffD(rng[0],iso())*TZ[tz]-70)};
 /* what a drag, a key or the dates window does; all of them end here */
 const cut=(o,s)=>{delete o[s]};
 function move(k,n,edge,from=w){w=structuredClone(from);const [i,j]=k.replace('s','').split('.').map(Number),s=S[i],r=forecast({...f,...from},S,D.log,iso()).rows[i],t=iso();if(!n)return;
  if(j!=null&&!isNaN(j)){const x=w.steps[s][j],o=stepRows({...f,...from},s,t)[j];if(edge)x.l=Math.max(1,x.l+n);else x.o=Math.max(0,o.off+n);return}
  if(edge){const e=addD(r.end,n),min=addD(r.start,1),e1=[e,min,...(r.state=='now'?[t]:[])].sort().at(-1);w.dur[s]=monthsOf(r.start,e1);if(w.dur[s]===STD[s])cut(w.dur,s);cut(w.sched,s);return}
  const a=addD(r.start,n);if(r.state=='now'){w.began[s]=a<t?a:t;return}
  if(r.man&&!r.skip){w.dur[s]=monthsOf(r.start,r.end);cut(w.sched,s)}w.start[s]=a>t?a:t}
 const mark=prev=>{if(same(prev,w))return;undo.push(prev);dirty=editing=true;flush=save;say('יש שינויים שעוד לא נשמרו');clearTimeout(timer);timer=setTimeout(save,2000);draw()};
 const save=()=>{clearTimeout(timer);if(!dirty)return true;dirty=false;editing=false;flush=null;const patch=structuredClone(w),b0=base;base=patch;Object.assign(f,structuredClone(patch));pend++;say('בשמירה...');
  saving=saving.then(()=>saveChange(store,{id:f.id,base:b0,patch},ME)).then(d=>{D=d;TAG=null;pend--;if(!dirty)say(demo?'נשמר בטיוטה הזו בלבד':'נשמר '+hm(new Date()));const x=$('nowx');if(x&&cur===f.id)x.innerHTML=execT(f)},
   async e=>{pend--;toast(e instanceof Conflict?'מישהו אחר עדכן את הלו"ז בינתיים. ההזזה האחרונה לא נשמרה':'הלו"ז לא נשמר: '+e.message,1);dirty=editing=false;flush=null;clearTimeout(timer);try{await load();if(el.isConnected||cur===f.id)route(1)}catch(_){say('לא נשמר',1)}});return true};
 function open(k){const m=$('cm'),[i,j]=k.replace('s','').split('.').map(Number),s=S[i],c=cur1(),r=c.rows[i],isS=k[0]!='s',p=span(r,i,c),x=isS?(p?stepRows({...f,...w},s,p[0])[j]:w.steps[s][j]):r,has=!isS||!!p;
  m.innerHTML=`<form><b>${isS?'תת-שלב של '+esc(s):esc(s)}</b>${isS?`<label>שם<input name="n" value="${esc(x.n)}" maxlength="60" required></label>`:''}${p?`<label>התחלה<input type="date" name="a" value="${x.start}" required></label><label>סיום<input type="date" name="b" value="${x.end}" required></label>`:''}<div class="act"><button class="btn" type="submit">עדכון</button><button class="btn g" type="button" data-rs>${isS?'הסרה':'ברירת מחדל'}</button></div></form>`;
  m.querySelector('[data-rs]').onclick=()=>{const prev=w;w=structuredClone(w);if(isS){w.steps[s].splice(j,1);if(!w.steps[s].length)cut(w.steps,s)}else for(const q of ['dur','start','sched'])cut(w[q],s);m.hidePopover();mark(prev)};
  m.querySelector('form').onsubmit=e=>{e.preventDefault();const E=e.target.elements,prev=w,a=E.a?.value,b=E.b?.value,t=iso();
   if(p){if(b<=a)return toast('הסיום צריך להיות אחרי ההתחלה',1);if(!isS&&r.state=='now'&&a>t)return toast('השלב הנוכחי כבר התחיל, ולכן תאריך ההתחלה לא יכול להיות בעתיד',1);if(!isS&&r.state=='next'&&a<t)return toast('שלב שעוד לא התחיל לא יכול להתחיל לפני היום',1);if(isS&&a<p[0])return toast('תת-שלב לא יכול להתחיל לפני השלב שלו',1);if(a<'2015'||b>'2100')return toast('תאריך לא תקין',1)}
   w=structuredClone(w);if(isS){const y=w.steps[s][j];y.n=E.n.value.trim()||y.n;if(p){if(a!==x.start)y.o=diffD(p[0],a);y.l=diffD(a,b)}}
   else{if(a!==r.start){if(r.state=='now')w.began[s]=a;else w.start[s]=a}if(a!==r.start||b!==r.end){w.dur[s]=monthsOf(a,b);if(w.dur[s]===STD[s])cut(w.dur,s);cut(w.sched,s)}}
   m.hidePopover();mark(prev)};
  const at=(el.querySelector(`[data-b="${k}"]`)||el.querySelector(`[data-op="${k}"]`)).getBoundingClientRect();m.showPopover();const W=m.offsetWidth;m.style.left=Math.max(8,Math.min(Math.min(at.right,innerWidth)-W,innerWidth-W-8))+'px';m.style.top=Math.max(8,Math.min(at.bottom+6,innerHeight-m.offsetHeight-8))+'px';if(isS)m.querySelector('[name=n]').select()}
 box.addEventListener('pointerdown',e=>{if(e.button)return;const b=e.target.closest('button.tb');if(!b){if(e.pointerType=='mouse'&&e.target.closest('.tln'))drag={pan:sc.scrollLeft,x:e.clientX};else return}else drag={k:b.dataset.b,edge:e.target.matches('[data-e]'),x:e.clientX,w0:w,n:0};box.setPointerCapture(e.pointerId);if(b)e.preventDefault()});
 box.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(drag.pan!=null){sc.scrollLeft=drag.pan-dx;return}const n=-Math.round(dx/TZ[tz]);if(n===drag.n||(!drag.on&&Math.abs(dx)<5))return;drag.on=1;drag.n=n;move(drag.k,n,drag.edge,drag.w0);draw();box.querySelector(`[data-b="${drag.k}"]`)?.classList.add('mv')});
 const up=e=>{const d=drag;if(!d)return;drag=null;if(d.pan!=null)return;if(e.type=='pointercancel'){w=d.w0;return draw()}if(!d.on)return open(d.k);if(same(d.w0,w))return draw();mark(d.w0)};
 box.addEventListener('pointerup',up);box.addEventListener('pointercancel',up);
 box.addEventListener('click',e=>{const a=e.target.closest('[data-ad]'),o=e.target.closest('[data-op]'),b=e.target.closest('button.tb');if(o)return open(o.dataset.op);if(b&&e.detail===0)return open(b.dataset.b);
  if(a){const i=+a.dataset.ad,s=S[i],prev=w;w=structuredClone(w);(w.steps[s]??=[]).push({i:Date.now().toString(36),n:'תת-שלב חדש',l:14});mark(prev);open(i+'.'+(w.steps[s].length-1))}});
 box.addEventListener('keydown',e=>{const b=e.target.closest('button.tb');if(!b||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const k=b.dataset.b,prev=w;move(k,e.key=='ArrowLeft'?1:-1,e.shiftKey);mark(prev);box.querySelector(`[data-b="${k}"]`)?.focus({preventScroll:true})});
 el.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>+b.dataset.go?sc.scrollBy({left:+b.dataset.go*sc.clientWidth*.5,behavior:'smooth'}):toDay());
 el.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{const mid=(-sc.scrollLeft+sc.clientWidth/2-95)/TZ[tz];tz=Math.max(0,Math.min(TZ.length-1,tz+ +b.dataset.z));draw();sc.scrollLeft=-Math.max(0,mid*TZ[tz]-sc.clientWidth/2+95)});
 $('tlu').onclick=()=>{const p=undo.pop();if(!p)return;const q=w;w=p;mark(q);undo.pop();$('tlu').disabled=!undo.length};
 sc.onscroll=()=>{tlAt.x=sc.scrollLeft};draw();tlAt.x==null?toDay():sc.scrollLeft=tlAt.x}
function schedF(f){const from=f.stage??0,s0=S[f.stage];
 return `<div class="g2">${s0?inp('b0',`מתי התחיל השלב הנוכחי (${esc(s0)})`,beganOf(f,S,D.log),'type="date"'):''}${inp('exec','צפי יציאה לביצוע. ריק = לפי הלו"ז',f.exec??'','type="month" placeholder="2027-03"')}</div>
 <p class="sub">משך השלב בחודשים (אפשר חצי, למשל 1.5). תאריך סיום ממלאים רק כדי לקבוע אותו במקום החישוב.</p>
 <div class="dur">${S.map((s,i)=>i<from?'':`<b>${esc(s)}</b>${inp('u'+i,'משך בחודשים',durOf(f,s)??'','inputmode="decimal"')}${inp('d'+i,'תאריך סיום ידני',f.sched?.[s]??'','type="date"')}`).join('')}</div>`}
function schedM(f,g){const from=f.stage??0,s0=S[f.stage],dur={},sched={},began={...f.began};
 S.forEach((s,i)=>{if(i<from){if(f.dur?.[s]!=null)dur[s]=f.dur[s];if(f.sched?.[s])sched[s]=f.sched[s];return}
  const m=g('u'+i).replace(',','.');if(m!==''&&!(+m>=0&&+m<=60))throw new Error(s+': משך צריך להיות מספר חודשים');
  if(m!==''&&+m!==STD[s])dur[s]=+m;const d=day1(g('d'+i),s);if(d)sched[s]=d});
 if(s0){const b=day1(g('b0'),'תחילת השלב');if(b>iso())throw new Error('תאריך ההתחלה של השלב הנוכחי עוד לא הגיע');if(b!==beganOf(f,S,D.log)){if(b)began[s0]=b;else delete began[s0]}}
 return {dur,sched,began,exec:day1(g('exec'),'צפי יציאה לביצוע')}}
const day1=(x,what)=>{if(x&&!/^\d{4}-(0[1-9]|1[0-2])(-\d\d)?$/.test(x))throw new Error(what+': תאריך לא תקין');return x};
/* ---------- proposals from the WhatsApp groups (D.sugg): nothing changes until a person approves ---------- */
const suggs=f=>(D.sugg||[]).filter(s=>D.fams.some(x=>x.id===s.fam)&&(!f||s.fam===f.id)), free=s=>s.key=='next'||s.key=='status';
/* its own screen, opened from the button in the header; the number there is what still waits */
function approvals(){app.innerHTML=suggBox();wireSugg()}
function badge(){const n=D?suggs().length:0,b=$('apr');b.disabled=!D;$('aprn').textContent=n||'';$('aprn').hidden=!n;b.setAttribute('aria-label',n?`דברים לאישור, ${n} פתוחים`:'דברים לאישור, אין פתוחים')}
function suggBox(){const l=suggs().sort((a,b)=>a.fam===b.fam?a.at.localeCompare(b.at):D.fams.find(x=>x.id===a.fam).name.localeCompare(D.fams.find(x=>x.id===b.fam).name,'he'));if(!l.length)return '<section class="sg"><h2>דברים לאישור</h2><p>אין כרגע דברים שמחכים לאישור.</p></section>';
 return `<section class="sg"><h2>דברים לאישור</h2><p class="sub">הצעות לעדכון מתוך קבוצות הוואטסאפ. הנתונים משתנים רק אחרי אישור.</p>${l.map(s=>{const x=D.fams.find(y=>y.id===s.fam);
  return `<div class="s" data-s1="${esc(s.id)}"><div class="tx"><a href="#${esc(x.id)}"><b>${esc(x.name)}</b></a> · ${s.key=='status'?'הוספה לסטטוס':NAMES[s.key]}${s.key=='status'?'':`<div class="sub">רשום היום: ${esc(show1(s.key,val(x,s.key)))}</div>`}
  ${free(s)?`<input aria-label="${NAMES[s.key]}, הצעה" value="${esc(s.new)}">`:`<div class="nw">${esc(show1(s.key,s.new))}</div>`}<div class="sub">${esc(s.by)}, ${dm(s.at)} ${hm(dt(s.at))}: "${esc(s.quote)}"</div></div>
  <div class="ac"><button class="btn" data-ok>אישור</button><button class="btn g" data-no>דחייה</button></div></div>`}).join('')}</section>`}
function wireSugg(){app.querySelectorAll('[data-s1]').forEach(el=>{const s=D.sugg.find(x=>x.id===el.dataset.s1),f=D.fams.find(x=>x.id===s.fam),i=el.querySelector('input');
 if(i)i.oninput=()=>{editing=true};
 const go=async(ok,force)=>{
  if(editing&&!i?.matches(':focus')&&$('ed')&&!leave())return;
  const t=i?i.value.trim():s.new;if(ok&&!t)return toast('ההצעה ריקה',1);
  // a status proposal is a line to add; for the others the value the proposal was based on must still be there
  const patch=!ok?{}:s.key=='status'?{status:[f.status,t].filter(Boolean).join('\n')}:s.key=='stage'?{stage:s.new,track:'',verify:false}:{[s.key]:t};
  const ch={...chg(f,patch),drop:s.id,force};if(ok&&s.key!='status')ch.base[s.key]=s.base;
  el.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{D=await saveChange(store,ch,ok?ME+', הצעה מהוואטסאפ':ME);TAG=null;editing=false;toast(ok?'עודכן':'ההצעה נדחתה');route(1)}
  catch(e){if(e instanceof Conflict&&!confirm('הנתון השתנה מאז ההצעה. רשום היום: '+show1(s.key,e.theirs[s.key])+'. לעדכן בכל זאת?'))e=null;
   if(e instanceof Conflict)return go(ok,true);
   if(e)toast(e.message,1);editing=false;try{await load();route(1)}catch(_){el.querySelectorAll('button').forEach(b=>b.disabled=false)}}};
 el.querySelector('[data-ok]').onclick=()=>go(true);el.querySelector('[data-no]').onclick=()=>go(false)})}
function payT(f){
 const l=pays(f),un=(D.pay?.check||[]).filter(c=>c.ids.includes(f.id)),part=l.some(p=>isOpen(p)&&p.left==null);
 const open=openOf(f),paid=paidOf(f);
 return payAge()+(l.length?`<div class="scr"><table class="pay"><thead><tr><th>תאריך</th><th>עבור</th><th>סכום</th><th>מצב</th></tr></thead><tbody>${l.map(p=>`<tr><td>${dmy(p.date)}</td><td>${p.what.map(esc).join('<br>')}<div class="sub">${invNo(p)}</div></td><td class="n">${nis(p.total)}</td><td>${isOpen(p)?`<span class="tag r">${esc(p.state)}</span>${p.state=='שולמה חלקית'&&p.left!=null?`<div class="sub">נשאר ${nis(p.left)}</div>`:''}`:esc(p.state)}</td></tr>`).join('')}</tbody>
 <tfoot><tr><td colspan="2">שולם עד היום</td><td class="n">${nis(paid)}</td><td></td></tr>${open?`<tr><td colspan="2">פתוח לתשלום${part?' (לכל היותר)':''}</td><td class="n miss">${nis(open)}</td><td></td></tr>`:''}</tfoot></table></div>`
  :D.pay?(D.pay.noproj.includes(f.id)?`<p>באודו אין פרויקט עם המספר ${esc(f.id)}, ולכן אי אפשר לשייך אליו חשבוניות.</p>`:D.pay.fams[f.id]?'<p>אין חשבוניות לפרויקט הזה באודו.</p>':'<p>משפחה חדשה. החשבוניות ייקראו מאודו בעדכון הבא.</p>'):'')
  +(un.length?`<h3 class="gap">לבדיקה: חשבוניות של הלקוח שלא שויכו לפרויקט באודו</h3><ul>${un.map(c=>`<li>${dmy(c.date)} · ${c.what.map(esc).join(', ')} · ${nis(c.total)} · ${invNo(c)}</li>`).join('')}</ul>`:'')
  +'<p class="sub">מתעדכן לבד מאודו. הסכומים כוללים מע"מ. לחיצה על מספר חשבונית פותחת את הקובץ, מתיקיית "חשבוניות" של הפרויקט. תיקון חשבונית עושים באודו.</p>';
}
/* a small copy button next to a phone, a mail or an address. .cl keeps the two on one row: a long text wraps beside the button, the button never drops below it */
const cp=(t,w)=>`<button type="button" class="cpy" data-cp="${esc(t)}" data-w="${w}" title="העתקת ה${w}" aria-label="העתקת ה${w}: ${esc(t)}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3"/></svg></button>`;
document.addEventListener('click',async e=>{const b=e.target.closest?.('[data-cp]');if(!b)return;try{await navigator.clipboard.writeText(b.dataset.cp);toast(`ה${b.dataset.w} ${b.dataset.w=='כתובת'?'הועתקה':'הועתק'}`);b.classList.add('ok');setTimeout(()=>b.classList.remove('ok'),1500)}catch(_){toast('ההעתקה לא הצליחה. אפשר לסמן את הטקסט ולהעתיק',1)}});
const tel=t=>t?`<span class="cl"><a href="tel:${esc(t.replace(/\D/g,''))}"><bdi dir="ltr">${esc(t)}</bdi></a>${cp(t,'טלפון')}</span>`:miss, mail=m=>m?`<span class="cl"><a href="mailto:${esc(m)}"><bdi dir="ltr">${esc(m).replace('@','<wbr>@')}</bdi></a>${cp(m,'מייל')}</span>`:miss, adr=a=>`<span class="cl"><span>${esc(a)}</span>${cp(a,'כתובת')}</span>`;
const hist=f=>{const l=D.log.filter(x=>x.id===f.id).reverse();return l.length?`<div class="scr"><table><thead><tr><th>מתי</th><th>מי</th><th>מה</th><th>לפני</th><th>אחרי</th></tr></thead><tbody>${l.map(x=>`<tr><td>${dm(x.at)} ${hm(dt(x.at))}</td><td>${esc(x.who)}</td><td>${NAMES[x.field]||esc(x.field)}</td><td class="pre">${esc(show1(x.field,x.old))}</td><td class="pre">${esc(show1(x.field,x.new))}</td></tr>`).join('')}</tbody></table></div>`:'<p>עוד לא נעשו שינויים.</p>'};
const consRow=(c={})=>`<div class="li cons">${inp('role','תפקיד',c.role)}${inp('nm','שם',c.name)}${inp('price','מחיר לפני מע"מ',c.price??'','inputmode="decimal"')}${sel('state','מצב',CST,c.state)}${inp('tel','טלפון',c.tel,'dir="ltr" inputmode="tel"')}${inp('mail','מייל',c.mail,'type="email" dir="ltr"')}<button type="button" class="lnk del">הסרה</button></div>`;
const genRow=(g={})=>`<div class="li gen">${inp('what','מה נמצא',g.what)}${inp('cost','עלות משוערת',g.cost??'','inputmode="decimal"')}${sel('state','מצב',GST,g.state||'לבדוק')}<button type="button" class="lnk del">הסרה</button></div>`;
const rowsOf=(fm,fn)=>[...fm.querySelectorAll('.li')].map(r=>fn(n=>r.querySelector(`[name=${n}]`).value.trim())).filter(Boolean);
const text=(k,l,r)=>({view:f=>`<div class="pre">${v(f[k])}</div>`,form:f=>`<div class="g2">${area(k,l,f[k],r)}</div>`,make:g=>({[k]:g(k)})});
const simple=ks=>g=>Object.fromEntries(ks.map(k=>[k,g(k)]));
const CONS={view:consT,row:consRow,form:f=>`<div id="rws">${f.cons.map(consRow).join('')}</div><button type="button" class="lnk" id="more">הוספת יועץ</button>`,make:(g,fm)=>({cons:rowsOf(fm,x=>x('role')||x('nm')?{role:x('role'),name:x('nm'),price:num(x('price')),state:x('state'),...(x('tel')&&{tel:x('tel')}),...(x('mail')&&{mail:x('mail')})}:null)})};
const GEN={view:genT,row:genRow,form:f=>`<div id="rws">${f.gen.map(genRow).join('')}</div><button type="button" class="lnk" id="more">הוספת ממצא</button>`,make:(g,fm)=>({gen:rowsOf(fm,x=>x('what')?{what:x('what'),cost:num(x('cost')),state:x('state')}:null)})};
/* The same professional works with several families: a phone or a mail typed once shows for all of them (full names only) */
const proX=(c,k)=>c[k]||(proN(c.name).includes(' ')&&D.fams.flatMap(f=>f.cons).find(x=>x[k]&&proN(x.name)===proN(c.name))?.[k])||'';
/* the WhatsApp picture of a number (D-014), kept as a small image in the data file; only a real jpeg gets in */
const telKey=t=>String(t||'').replace(/\D/g,'').replace(/^(972|0)/,'');
const pic=t=>{const p=D.pics?.[telKey(t)];return typeof p=='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(p)?`<img class="av" src="${p}" alt="" width="56" height="56">`:''};
const card=(h,sub,t,m)=>`<div class="cd">${pic(t)}<b>${h}</b>${sub?`<div class="sub">${sub}</div>`:''}<div>${t?tel(t):'<span class="miss">טלפון חסר</span>'}</div><div>${m?mail(m):'<span class="miss">מייל חסר</span>'}</div></div>`;
const famC=f=>`<div class="cds">${card(esc(f.p1||'בן/בת זוג 1'),'',f.t1,f.m1)}${f.p2||f.t2||f.m2?card(esc(f.p2||'בן/בת זוג 2'),'',f.t2,f.m2):''}</div><p>כתובת הנכס: ${f.addr?adr(f.addr):v(f.addr)}</p>`;
const proC=f=>f.cons.length?`<div class="cds">${f.cons.map(c=>card(c.role?esc(c.role):'<span class="miss">תפקיד חסר</span>',c.name?esc(c.name):'<span class="miss">שם חסר</span>',proX(c,'tel'),proX(c,'mail'))).join('')}</div>`:'<p>עוד לא נרשמו אנשי מקצוע לפרויקט הזה.</p>';
const FAMC={view:famC,
  form:f=>`<div class="g2">${inp('p1','בן/בת זוג 1',f.p1)}${inp('p2','בן/בת זוג 2',f.p2)}${inp('t1','טלפון 1',f.t1,'dir="ltr"')}${inp('t2','טלפון 2',f.t2,'dir="ltr"')}${inp('m1','מייל 1',f.m1,'type="email" dir="ltr"')}${inp('m2','מייל 2',f.m2,'type="email" dir="ltr"')}${inp('addr','כתובת הנכס',f.addr)}${inp('name','שם משפחה',f.name,'required')}</div>`,make:simple(['p1','p2','t1','t2','m1','m2','addr','name'])};
/* ---------- documents (D-016): the family's own folder in SharePoint. Files are opened, renamed and deleted there ---------- */
let docs=null,dc={id:'',path:[]},ups=0;
const FOLD='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5h6l2 2.5h10v10.5H3z"/></svg>';
const kb=n=>n<1048576?Math.max(1,Math.round(n/1024))+' KB':(n/1048576).toFixed(1)+' MB',cnt1=n=>n===0?'ריקה':n===1?'פריט אחד':n+' פריטים';
const web=u=>/^https:\/\//.test(u||'')?esc(u):'#';
async function docL(f,root){
 const el=root.querySelector('#dcs');if(!docs){el.innerHTML='<p>בטיוטה הזו אין חיבור לשרפוינט, ולכן אין כאן מסמכים.</p>';return}
 if(dc.id!==f.id)dc={id:f.id,path:[]};
 const live=()=>el.isConnected,wait=t=>{el.innerHTML=`<p class="sub" role="status">${t}</p>`},go=()=>{if(live())docL(f,root)};
 const fail=e=>{if(!live())return;el.innerHTML=`<p class="miss">${esc(e.message)}</p><div class="act"><button class="btn g" type="button" id="dre">לנסות שוב</button>${dc.path.length?'<button class="btn g" type="button" id="dup">לכל התיקיות</button>':''}</div>`;$('dre').onclick=go;if($('dup'))$('dup').onclick=()=>{dc.path=[];go()}};
 const send=async(to,list)=>{const fs=[...list];if(!fs.length)return;ups++;const bad=[];let ok=0;
  try{for(const x of fs){const say=p=>{toast(`מעלה ${fs.length>1?`${ok+bad.length+1} מתוך ${fs.length}: `:''}${x.name} (${Math.round(p*100)}%)`,0,1)};say(0);try{await docs.upload(to,x,say);ok++}catch(e){bad.push(x.name+': '+e.message)}}}
  finally{ups--}
  bad.length?toast(`${ok?`עלו ${ok}. `:''}לא עלו: ${bad.join(', ')}`,1):toast(ok>1?`${ok} קבצים תויקו`:'הקובץ תויק');if(tab==='docs'&&cur===f.id&&!editing)route(1)};
 const drop=(n,to)=>{n.ondragover=e=>{e.preventDefault();e.stopPropagation();n.classList.add('over')};n.ondragleave=()=>n.classList.remove('over');
  n.ondrop=e=>{e.preventDefault();e.stopPropagation();n.classList.remove('over');if([...e.dataTransfer.items].some(i=>i.webkitGetAsEntry?.()?.isDirectory))return toast('אפשר לגרור קבצים, לא תיקייה שלמה',1);send(to,e.dataTransfer.files)}};
 const ask=(title,v,save)=>{if(!leave())return;editing=true;const box=$('dfm');
  box.innerHTML=`<form id="ed" class="conf"><label>${title}<input name="n" value="${esc(v)}" maxlength="120" autocomplete="off" required></label><div class="act"><button class="btn" type="submit">שמירה</button><button class="btn g" type="button" id="cancel">ביטול</button></div></form>`;
  const fm=$('ed'),i=fm.elements.n;i.focus();i.select();$('cancel').onclick=()=>{editing=false;box.innerHTML=''};
  fm.onsubmit=async e=>{e.preventDefault();const n=i.value.trim();if(badName(n))return toast('שם תיקייה לא יכול לכלול את הסימנים " * : < > ? / \\ | או להתחיל ולהסתיים בנקודה',1);
   const b=fm.querySelector('[type=submit]');b.disabled=true;try{await save(n);editing=false;toast('נשמר');go()}catch(e){b.disabled=false;toast(e.message,1)}}};
 // a family that is not connected yet: look for its folder by the project number, and a person confirms
 if(!val(f,'dir')){wait('מחפשת את תיקיית המשפחה בשרפוינט...');let c;try{c=await docs.find(f.id)}catch(e){return fail(e)}if(!live())return;
  el.innerHTML=c.length?`<p>איזו תיקייה בשרפוינט היא של משפחת ${esc(f.name)}?</p><ul class="fls">${c.map((x,i)=>`<li><button class="btn g" type="button" data-c="${i}">זו התיקייה</button><span class="nm"><a href="${web(x.webUrl)}" target="_blank" rel="noopener">${esc(x.name)}</a><span class="sub">${esc(decodeURIComponent(x.webUrl||'').split('/').slice(-4,-1).join(' / '))}</span></span></li>`).join('')}</ul>`
   :`<p>לא נמצאה בשרפוינט תיקייה עם המספר ${esc(f.id)}. אחרי שפותחים למשפחה תיקייה עם מספר הפרויקט בשם, חוזרים לכאן.</p><button class="btn g" type="button" id="dre">לחפש שוב</button>`;
  if($('dre'))$('dre').onclick=go;
  el.querySelectorAll('[data-c]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{D=await saveChange(store,chg(f,{dir:c[+b.dataset.c].id}),ME);TAG=null;toast('התיקייה חוברה');route(1)}catch(e){b.disabled=false;toast(e instanceof Conflict?'מישהו כבר חיבר תיקייה. כדאי ללחוץ רענון':e.message,1)}});return}
 wait('טוענת מסמכים...');
 if(!dc.path.length){let r;try{r=await docs.folders(f.dir)}catch(e){return fail(e)}if(!live())return;
  el.innerHTML=`<div class="fds">${r.all.map((x,i)=>`<button type="button" class="fd" data-d="${i}">${FOLD}<b>${esc(x.name)}</b><span class="sub">${cnt1(x.n)}</span></button>`).join('')}<button type="button" class="fd new" id="dnew"><b>+ תיקייה חדשה</b></button></div><div id="dfm"></div>
  <p class="sub">אפשר לגרור קובץ ישר על תיקייה. הכול נשמר ב<a href="${web(r.url)}" target="_blank" rel="noopener">תיקיית המשפחה בשרפוינט</a>.</p>`;
  el.querySelectorAll('[data-d]').forEach(b=>{const x=r.all[+b.dataset.d];b.onclick=()=>{if(!leave())return;dc.path=[x];go()};drop(b,x.at)});
  $('dnew').onclick=()=>ask('שם התיקייה החדשה','',async n=>{if(r.all.some(x=>x.name===n))throw Error('כבר יש כאן תיקייה בשם הזה');await docs.mkdir(f.dir,n)});return}
 const here=dc.path.at(-1);let l,url;try{[l,url]=await Promise.all([docs.soft(here.at),docs.where(here.at)])}catch(e){return fail(e)}if(!live())return;
 const dirs=l.filter(x=>x.folder).sort((a,b)=>a.name.localeCompare(b.name,'he')),files=l.filter(x=>!x.folder).sort((a,b)=>b.lastModifiedDateTime.localeCompare(a.lastModifiedDateTime));
 el.innerHTML=`<nav class="crumb" aria-label="מיקום">${['כל התיקיות',...dc.path.map(x=>x.name)].map((n,i,a)=>i<a.length-1?`<button type="button" class="lnk" data-b="${i}">${esc(n)}</button> / `:`<b>${esc(n)}</b>`).join('')}</nav>
 <div class="act top0"><button class="btn" type="button" id="dadd">העלאת קבצים</button><input type="file" id="dfile" multiple hidden>${here.own?'<button class="btn g" type="button" id="dren">שינוי שם התיקייה</button>':''}${url?`<a class="spl" id="dsp" href="${web(url)}" target="_blank" rel="noopener">פתיחת התיקייה "${esc(here.name)}" בשרפוינט</a>`:''}</div><div id="dfm"></div>
 <div class="dz">${l.length?`<ul class="fls">${dirs.map((x,i)=>`<li><span class="ext">${FOLD}</span><span class="nm"><button type="button" class="lnk" data-s="${i}">${esc(x.name)}</button><span class="sub">${cnt1(x.folder.childCount)}</span></span></li>`).join('')}${files.map(x=>`<li><span class="ext">${esc((x.name.match(/\.(\w{1,5})$/)?.[1]||'קובץ').toUpperCase())}</span><span class="nm"><a href="${web(x.webUrl)}" target="_blank" rel="noopener"><bdi>${esc(x.name)}</bdi></a><span class="sub">${dmy(x.lastModifiedDateTime.slice(0,10))}${x.lastModifiedBy?.user?.displayName?', '+esc(x.lastModifiedBy.user.displayName):''} · <bdi>${kb(x.size)}</bdi></span></span></li>`).join('')}</ul>`:'<p>התיקייה ריקה.</p>'}<p class="sub">אפשר גם לגרור לכאן קבצים מהמחשב.</p></div>`;
 el.querySelectorAll('[data-b]').forEach(b=>b.onclick=()=>{if(!leave())return;dc.path=dc.path.slice(0,+b.dataset.b);go()});
 el.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{if(!leave())return;const x=dirs[+b.dataset.s];dc.path=[...dc.path,{name:x.name,at:[x.id,'']}];go()});
 $('dadd').onclick=()=>$('dfile').click();$('dfile').onchange=e=>send(here.at,e.target.files);drop(el.querySelector('.dz'),here.at);
 if($('dren'))$('dren').onclick=()=>ask('השם החדש של התיקייה',here.name,async n=>{await docs.rename(here.at[0],n);here.name=n})}
/* ---------- the monthly summary for the family (D-015) ----------
   Drawn as one picture, so what is seen here is exactly what is sent. Only what a person wrote or ticked goes in; internal fields never do.
   Nothing is sent from here: the button hands the picture to the user's own WhatsApp, and the person picks the group and sends. */
let repAsk='',repMon='';
const repOf=f=>{const m=repMon||iso().slice(0,7);return f.rep?.m===m?f.rep:{m,done:'',next:f.next||'',need:'',exec:!!f.exec,meet:true,bud:false}};
const repV=f=>{const r=repOf(f),t=(n,l,h)=>`<label>${l}<textarea name="${n}" rows="${h}" maxlength="700">${esc(r[n])}</textarea></label>`,c=(n,l)=>`<label class="ck"><input type="checkbox" name="${n}" ${r[n]?'checked':''}>${l}</label>`;
 return `<div class="rep"><form id="ed"><label>חודש<input type="month" name="m" value="${esc(r.m)}" required></label>
 ${t('done','מה נעשה החודש, שורה לכל נושא',5)}${f.status?'<button type="button" class="lnk" id="rst">להביא את שורות הסטטוס לעריכה</button>':''}${t('next','מה הלאה',3)}${t('need','מה אנחנו צריכים מכם',3)}
 <fieldset><legend>להציג גם</legend>${c('exec','צפי יציאה לביצוע')}${soon(f)?c('meet','הפגישה הקרובה'):''}${c('bud','תקציב לפי שלבים')}</fieldset>
 <div id="cf"></div><div class="act"><button class="btn g" type="submit">שמירה</button><button class="btn g" type="button" id="cancel">ביטול השינויים</button></div></form>
 <div><div class="act top0"><button class="btn" type="button" id="rsend">שליחה לווטסאפ</button><button class="btn g" type="button" id="rdown">הורדה</button></div>
 <p class="sub" id="rst8">${r.sent?`סומן כנשלח ב-${dm(r.sent)} על ידי ${esc(r.by||'')}`:'עוד לא סומן כנשלח'}</p>${repAsk===f.id+r.m?'<div class="conf"><b>הסיכום נשלח למשפחה?</b><br><button type="button" class="btn" id="rmark">כן, לסמן כנשלח</button> <button type="button" class="btn g" id="rno">עוד לא</button></div>':''}
 ${f.verify?'<p class="miss">השלב של המשפחה עוד לא אומת. כדאי לאמת לפני השליחה.</p>':''}<canvas id="rcv" role="img" aria-label="תצוגת הסיכום כפי שהמשפחה תראה אותו"></canvas></div></div>`};
const lns=t=>String(t||'').split('\n').map(x=>x.trim()).filter(Boolean);
function repDraw(cv,f,r,first){
 const W=1080,P=72,Z=first?2:1,x=cv.getContext('2d'),F=(s,b)=>`${b?700:400} ${s}px "Ezer Alchemist",Assistant,"Segoe UI",Arial,sans-serif`;
 const go=draw=>{let y=0;x.direction='rtl';x.textAlign='right';x.textBaseline='alphabetic';
  const box=(c,a,b,w,h)=>{if(draw){x.fillStyle=c;x.fillRect(a,b,w,h)}};
  const wrap=(t,w)=>{const o=[];let l='';for(let k of t.split(/\s+/)){while(x.measureText(k).width>w){let n=k.length;while(x.measureText(k.slice(0,n)).width>w)n--;if(l){o.push(l);l=''}o.push(k.slice(0,n));k=k.slice(n)}const j=l?l+' '+k:k;if(x.measureText(j).width>w){o.push(l);l=k}else l=j}if(l)o.push(l);return o};
  const put=(t,s,c,{b=0,in:i=0,lh=1.4}={})=>{x.font=F(s,b);for(const l of wrap(t,W-2*P-i)){y+=s*lh;if(draw){x.fillStyle=c;x.fillText(l,W-P-i,y-s*.3)}}};
  box('#FFFFFF',0,0,W,cv.height);box('#262E40',0,0,W,330);box('#9C4E3F',0,330,W,10);
  y=48;put('רושנרוז · תכנון ביצוע',30,'#F1ECE5');put('משפחת '+f.name,66,'#FFFFFF',{b:1});put(first?'אפיון ראשוני, '+dmy(iso()):'סיכום חודשי, '+monthY(r.m),38,'#F1ECE5');
  y=376;if(first)return firstBody({box,W,P,x,F,draw,put},r);const n=S.length,g=8,w=(W-2*P-g*(n-1))/n;
  if(f.stage!=null){for(let i=0;i<n;i++)box(i<f.stage?'#7086A8':i===f.stage?'#262E40':'#D3D7E0',W-P-(i+1)*w-i*g,y,w,14);y+=28;put('השלב הנוכחי: '+S[f.stage],38,'#262E40',{b:1});put(`שלב ${f.stage+1} מתוך ${n}`,28,'#5C6B89')}
  const sec=(h,l)=>{if(!l.length)return;y+=34;put(h,36,'#9C4E3F',{b:1});y+=4;for(const t of l){const y0=y;put(t,32,'#262E40',{in:30});box('#7086A8',W-P-12,y0+22,12,12);y+=6}};
  sec('מה נעשה החודש',lns(r.done));sec('מה הלאה',lns(r.next));sec('מה אנחנו צריכים מכם',lns(r.need));
  if(r.meet&&soon(f))sec('הפגישה הקרובה',[meet(f)]);
  if(r.exec&&execM(f))sec('צפי יציאה לביצוע',[monthY(execM(f))+(f.exec?'':' (הערכה)')]);
  if(r.bud){const L=lines(f).map(l=>[l,plan(f,l)]).filter(a=>a[1]!=null);if(L.length)sec('תקציב, כולל מע"מ',[...L.map(a=>a[0]+': '+nis0(a[1])),'סה"כ: '+nis0(cent(L.reduce((a,b)=>a+b[1],0)))])}
  y+=44;box('#F1ECE5',0,y,W,110);y+=22;put('יש שאלה? אפשר לכתוב לנו כאן בקבוצה.',30,'#262E40');return Math.max(y+44,900)};
 cv.width=W*Z;cv.height=100;const h=Math.ceil(go(false));cv.height=h*Z;x.scale(Z,Z);go(true)}
/* the picture on the page as a file, a PDF, or on its way to the person's own WhatsApp. Nothing is sent from here */
function outOf(f,cv,name){
 const blob=t=>new Promise((y,n)=>cv.toBlob(b=>b?y(b):n(Error('התמונה לא נוצרה')),t,.93)),png=()=>blob('image/png'),fn=x=>name().replace(/[\\/:*?"<>|]/g,' ')+x;
 const get=(b,n)=>{const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)},down=async()=>get(await png(),fn('.png'));
 const pdf=async()=>{const j=new Uint8Array(await (await blob('image/jpeg')).arrayBuffer()),w=595,h=Math.round(cv.height/cv.width*w),H=Math.max(842,h),c=`q ${w} 0 0 ${h} 0 ${H-h} cm /I Do Q`,out=[],at=[];let n=0;
  const add=x=>{const b=typeof x=='string'?new TextEncoder().encode(x):x;out.push(b);n+=b.length},obj=(...p)=>{at.push(n);add(at.length+' 0 obj\n');p.forEach(add);add('\nendobj\n')};
  add('%PDF-1.4\n');obj('<</Type/Catalog/Pages 2 0 R>>');obj('<</Type/Pages/Kids[3 0 R]/Count 1>>');obj(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${H}]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>`);obj(`<</Length ${c.length}>>stream\n${c}\nendstream`);
  obj(`<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>stream\n`,j,'\nendstream');
  const x=n;add(`xref\n0 6\n0000000000 65535 f \n${at.map(a=>String(a).padStart(10,'0')+' 00000 n \n').join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);get(new Blob(out,{type:'application/pdf'}),fn('.pdf'))};
 const send=async after=>{const what=name().split(/[ ,]/)[0]=='אפיון'?'האפיון':'הסיכום';
  const wa=(h,l)=>tell(`<h3>${h}</h3><ol>${l.map(x=>`<li>${x}</li>`).join('')}</ol><p><a class="btn" href="https://web.whatsapp.com/" target="_blank" rel="noopener">פתיחת ווטסאפ</a></p>`),grp=`בוחרים את הקבוצה של <b>משפחת ${esc(f.name)}</b>`;
  try{if(matchMedia('(pointer:coarse)').matches){const file=new File([await png()],fn('.png'),{type:'image/png'});if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch(e){if(e.name==='AbortError')return;throw e}return after()}}
   try{await navigator.clipboard.write([new ClipboardItem({'image/png':png()})]);wa(what+' הועתק',['פותחים את הווטסאפ',grp,'לוחצים Ctrl+V, בודקים ושולחים'])}
   catch(e){await down();wa(what+' ירד למחשב',['פותחים את הווטסאפ',grp,'מצרפים את התמונה מתיקיית ההורדות, בודקים ושולחים'])}
   after()}catch(e){toast(e.message||'השליחה לא הצליחה',1)}};
 return {down,pdf,send}}
/* ---------- the first estimate for the client (D-018): a quiet part of the budget, five lines and a total, typed by hand and apart from the budget ---------- */
const FL=[['p','תכנון'],['fee','אגרות'],['b','בינוי'],['g','גנטיקה'],['f','הלבשה']];
function firstBody({box,W,P,x,F,draw,put},r){let y=404;const s=firstSum(r),no='טרם הוערך';
 const row=(t,v,sub,big)=>{const h=sub?112:88;if(big){box('#262E40',0,y,W,120);y+=16}
  if(draw){x.fillStyle=big?'#FFFFFF':'#262E40';x.font=F(big?44:36,1);x.fillText(t,W-P,y+56);x.textAlign='left';x.direction='ltr';x.font=F(v==null?30:big?48:38,v!=null);x.fillText(v==null?no:Math.round(v).toLocaleString('en-US')+' ₪',P,y+56);x.textAlign='right';x.direction='rtl';if(sub){x.font=F(26);x.fillStyle='#5C6B89';x.fillText(sub,W-P,y+94)}}
  y+=big?104:h;if(!big){box('#D3D7E0',P,y+8,W-2*P,2);y+=16}};
 row('1. תכנון',r.p);row('2. תכנון + אגרות',r.fee==null?null:s.two,r.fee==null?'':`כולל את התכנון שבסעיף 1, ועוד אגרות: ${Math.round(r.fee).toLocaleString('en-US')} ₪`);row('3. בינוי',r.b);row('4. גנטיקה',r.g);row('5. הלבשה',r.f);
 y+=24;row(s.none.length?'סה"כ עד כה':'סה"כ כל האירוע',s.all,'',1);y+=44;
 const wr=(t,z,c)=>{x.font=F(z);let l='';const o=[];for(const k of t.split(/\s+/)){const j=l?l+' '+k:k;if(l&&x.measureText(j).width>W-2*P){o.push(l);l=k}else l=j}o.push(l);for(const i of o){y+=z*1.4;if(draw){x.fillStyle=c;x.fillText(i,W-P,y-z*.3)}}};
 for(const t of lns(r.note))wr(t,30,'#262E40');y+=14;wr('הערכה ראשונית, כולל מע"מ. הסכומים מתעדכנים ככל שהתכנון מתקדם.',28,'#5C6B89');
 return Math.max(y+50,1300)}
const firstV=f=>{const r=val(f,'first');return `<div class="rep"><form id="ed"><p class="sub">הערכה ראשונה ללקוח, בנפרד מהתקציב: מה שממלאים כאן לא משנה אותו. סכומים כולל מע"מ.</p>${FL.map(([k,l])=>inp(k,l,shown([0,0,'n'],r[k]),'inputmode="decimal" autocomplete="off"')+(k=='fee'?'<p class="fs">תכנון + אגרות<b id="f2"></b></p>':'')).join('')}<p class="fs tt">סה"כ כל האירוע<b id="fa"></b></p>
 <label>הערה שתופיע ללקוח<textarea name="note" rows="2" maxlength="300">${esc(r.note)}</textarea></label><button type="button" class="lnk" id="fbr">למלא את השדות הריקים מהתקציב</button><div id="cf"></div><div class="act"><button class="btn g" type="submit">שמירה</button><button class="btn g" type="button" id="cancel">ביטול השינויים</button></div></form>
 <div><div class="act top0"><button class="btn" type="button" id="fpdf">הורדת PDF ללקוח</button><button class="btn g" type="button" id="fsend">שליחה לווטסאפ</button></div><canvas id="fcv" role="img" aria-label="תצוגת האפיון כפי שהלקוח יראה אותו"></canvas></div></div>`};
const firstL=(f,root)=>{const fm=root.querySelector('#ed'),cv=root.querySelector('#fcv'),re=()=>{editing=false;route(1)};
 const get=strict=>{const o={};for(const [k] of FL)try{const n=num(fm.elements[k].value);if(n!=null)o[k]=n}catch(e){if(strict)throw e}const n=fm.elements.note.value.trim();if(n)o.note=n;return o};
 const draw=()=>{const r=get(),s=firstSum(r);$('f2').textContent=s.two==null?'':nis0(s.two);$('fa').textContent=s.all==null?'':nis0(s.all);repDraw(cv,f,r,true)};
 draw();document.fonts?.ready.then(()=>cv.isConnected&&draw());fm.addEventListener('input',()=>{editing=true;draw()});fm.addEventListener('change',e=>{if(e.target.name!='note')try{e.target.value=shown([0,0,'n'],num(e.target.value))}catch(_){}});
 wire(re,()=>chg(f,{first:get(true)}));
 $('fbr').onclick=()=>{const all=plan(f,'תכנון ואגרות'),fee=sumBy(calcRows(f,'calcP').filter(r=>r.d==='אגרות'),r=>r.e),v={p:all==null?null:cent(all-(fee||0)),fee,b:plan(f,'בנייה'),g:plan(f,'גנטיקה'),f:plan(f,'הלבשה')};let n=0;
  if(fm.elements.p.value.trim()||fm.elements.fee.value.trim())v.p=v.fee=null;      // planning and fees come from one amount: only together
  for(const [k] of FL)if(v[k]!=null&&!fm.elements[k].value.trim()){fm.elements[k].value=shown([0,0,'n'],v[k]);n++}n?(editing=true,draw()):toast('אין בתקציב סכומים לשדות הריקים')};
 const out=outOf(f,cv,()=>`אפיון ראשוני - משפחת ${f.name}`),ready=()=>{let r;try{r=get(true)}catch(e){toast(e.message,1);return false}const s=firstSum(r);if(s.all==null){toast('עוד לא מולאו סכומים',1);return false}draw();return !s.none.length||confirm(`לא מולא: ${s.none.join(', ')}. להמשיך בכל זאת?`)};
 const after=()=>{if(editing)fm.requestSubmit()};
 $('fpdf').onclick=()=>{if(ready())out.pdf().then(after,e=>toast(e.message,1))};$('fsend').onclick=()=>{if(ready())out.send(after)}};
const repL=(f,root)=>{const fm=root.querySelector('#ed'),cv=root.querySelector('#rcv'),r0=repOf(f);
 const get=()=>{const v=n=>fm.elements[n];return {m:v('m').value||r0.m,done:v('done').value.trim(),next:v('next').value.trim(),need:v('need').value.trim(),exec:v('exec').checked,meet:v('meet')?v('meet').checked:r0.meet,bud:v('bud').checked}};
 const draw=()=>repDraw(cv,f,get()),re=()=>{editing=false;route(1)},same0=()=>{const a=get();return ['m','done','next','need','exec','meet','bud'].every(k=>a[k]===r0[k])};
 const body=()=>{const a=get();return {...a,...(same0()&&r0.sent&&{sent:r0.sent,by:r0.by})}};
 draw();document.fonts?.ready.then(()=>cv.isConnected&&draw());
 fm.addEventListener('input',e=>{if(e.target.name==='m'){if(!/^\d{4}-\d\d$/.test(e.target.value))return;if(!editing||confirm('יש שינויים שלא נשמרו. לעבור חודש בלי לשמור?')){repMon=e.target.value;return re()}e.target.value=r0.m;return}editing=true;draw()});
 wire(re,()=>chg(f,{rep:body()}));
 if($('rst'))$('rst').onclick=()=>{const d=fm.elements.done;d.value=[d.value.trim(),f.status].filter(Boolean).join('\n').slice(0,700);editing=true;draw();d.focus()};
 const out=outOf(f,cv,()=>`סיכום ${monthY(get().m)} - משפחת ${f.name}`);
 const after=()=>{repAsk=f.id+get().m;if(editing)fm.requestSubmit();else re()};
 $('rdown').onclick=()=>out.down().catch(e=>toast(e.message,1));
 $('rsend').onclick=async()=>{if(!get().done&&!confirm('עוד לא נכתב מה נעשה החודש. לשלוח בכל זאת?'))return;draw();out.send(after)};
 const mark=async()=>{const ch=chg(f,{rep:{...body(),sent:iso(),by:ME}});try{D=await saveChange(store,ch,ME);TAG=null;repAsk='';toast(demo?'נשמר בטיוטה הזו בלבד':'סומן כנשלח');re()}catch(e){toast(e instanceof Conflict?'מישהו עדכן את הסיכום בינתיים. כדאי ללחוץ רענון':e.message,1)}};
 if($('rmark')){$('rmark').onclick=mark;$('rno').onclick=()=>{repAsk='';re()}}};
const T={
 status:['סטטוס',text('status','סטטוס, שורה לכל נושא',7)],
 budget:['תקציב',{subs:[['סיכום',{view:budT,form:f=>`<p class="sub">סכום כללי לשלב ממלאים רק כשאין עדיין פירוט. אחרי שממלאים את הטבלה של השלב, היא קובעת.</p><div class="g2">${STG.map((k,i)=>{const s=calcSum(f,k),e=k=='calcB'?s.est:s.exp;return inp('p'+i,`${CALC[k][0]}: סכום כללי${e!=null?`. לפי הטבלה: ${nis0(e)}`:''}`,f.budget.plan[CALC[k][1]]??'','inputmode="decimal"'+(e!=null?' readonly':''))}).join('')}${inp('qb','קוואנטו: בינוי, סכום כולל'+(calcSum(f,'calcB').qua!=null?'. לפי הטבלה: '+nis0(calcSum(f,'calcB').qua):''),f.budget.quanto['בנייה']??'','inputmode="decimal"'+(calcSum(f,'calcB').qua!=null?' readonly':''))}${inp('qg','קוואנטו: גנטיקה',f.budget.quanto['גנטיקה']??'','inputmode="decimal"')}${inp('src','מקור הסכומים',f.budget.src)}${area('bn','הערות תקציב',f.budget.note)}</div>`,
  make:g=>{const o=e=>Object.fromEntries(e.filter(x=>x[1]!=null));return {budget:{note:g('bn'),src:g('src'),plan:o(STG.map((k,i)=>[CALC[k][1],num(g('p'+i))])),quanto:o([['בנייה',num(g('qb'))],['גנטיקה',num(g('qg'))]])}}}}],...STG.map(calcPart),['אפיון ראשוני',{view:firstV,live:firstL},'q']]}], pay:['תשלומים',{view:payT}],
 sched:['לו"ז',{view:schedT,live:schedL,form:schedF,make:(g,fm,f)=>schedM(f,g)}],
 cons:['יועצים',{parts:[['יועצים',CONS],['גנטיקה',GEN]]}],
 contact:['פרטי קשר',{parts:[['המשפחה',FAMC],['אנשי מקצוע',{...CONS,view:proC}]]}],
 rep:['סיכום למשפחה',{view:repV,live:repL}],
 note:['מקור ולבדיקה',text('note','מקור ולבדיקה',5)],
 docs:['מסמכים',{view:()=>'<div id="dcs"></div>',live:docL}],
 log:['היסטוריה',{view:hist}]};
let tab='status',sub=0;
/* What stays in place while scrolling: the header, and in a family everything down to the tabs. When that would take more than
   half of the window (small screen, open form) only the tabs stay, with the family's name; on a phone only the header. */
const froz=new ResizeObserver(()=>froze());
function froze(){const h=document.querySelector('header'),x=app.querySelector('.fix'),r=document.documentElement.style,H=h.offsetHeight;let top=H,end=H;
 if(x&&innerWidth>800){const all=x.offsetHeight,t=x.querySelector('.tabs').offsetHeight,big=H+all>innerHeight/2;top=big?H-all+t:H;end=big?H+t:H+all;x.classList.toggle('sm0',big);froz.observe(x)}
 r.setProperty('--hd',H+'px');r.setProperty('--fx',top+'px');r.setProperty('--end',end+'px')}
froz.observe(document.querySelector('header'));addEventListener('resize',froze);
function fam(f){
 app.innerHTML=`<div class="fix"><div class="top"><div><h2>משפחת ${esc(f.name)}</h2><div>${esc([f.p1,f.p2].filter(Boolean).join(' ו'))}${f.addr?' · '+adr(f.addr):''}</div></div>
 <div>פרויקט ${esc(f.id)}<br>${old(f)?`<span class="tag r">עדכון אחרון ${dm(f.upd)}</span>`:`<span class="sub">עדכון אחרון ${dm(f.upd)}</span>`}</div></div>
 <div class="steps">${S.map((s,i)=>`<div class="${cls(f,i)}">${esc(s)}${i===f.stage&&f.verify?' (לאימות)':''}</div>`).join('')}</div>
 ${f.stage==null?`<p><span class="tag">${esc(f.track||'שלב לאימות')}</span> הפרויקט נמצא בהליך שלא מופיע בשבעת השלבים.</p>`:''}
 <div id="nowbox"><div class="now"><div><span>הצעד הבא</span>${esc(f.next)||'חסר'}</div><div><span>אצל מי</span>${esc(f.wait)||'חסר'}</div>${soon(f)?`<div><span>פגישה</span>${meet(f)}</div>`:''}<div><span>צפי יציאה לביצוע</span><b id="nowx" class="nx">${execT(f)}</b></div><button class="btn" id="ednow">עדכון שלב וצעד הבא</button></div></div>
 <div class="tabs" role="tablist">${Object.entries(T).map(([k,[t]])=>`<button role="tab" data-t="${k}">${t}</button>`).join('')}<span class="who" aria-hidden="true">משפחת ${esc(f.name)}</span></div></div><div class="pan" id="pan" role="tabpanel"></div>`;froze();
 $('ednow').onclick=()=>{if(!leave())return;show();editing=true;
  $('nowbox').innerHTML=`<form class="box" id="ed"><div class="g2">${sel('stage','שלב',[...S.map((s,i)=>[i,s]),['','הליך אחר']],f.stage??'')}${inp('track','שם ההליך, אם זה הליך אחר',f.track)}${inp('next','הצעד הבא',f.next)}${sel('wait','אצל מי',['',...WAIT],f.wait)}${inp('meet','פגישה',f.meet,'type="datetime-local"')}<label style="align-self:end"><input type="checkbox" name="ok" ${f.verify?'':'checked'}>השלב נכון ואומת</label></div>${acts()}</form>`;
  wire(re,(g,fm)=>chg(f,{stage:g('stage')===''?null:+g('stage'),track:g('stage')===''?g('track'):'',next:g('next'),wait:g('wait'),meet:g('meet'),verify:!fm.elements.ok.checked}))};
 const re=()=>{editing=false;route(1)};
 const show=()=>{const [t,o]=T[tab],ps=o.subs?[o.subs[sub]]:o.parts||[[t,o]];app.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-selected',b.dataset.t==tab));
  $('pan').innerHTML=(o.subs?`<div class="subs" role="group" aria-label="חלקי התקציב">${o.subs.map(([n,,q],i)=>`<button ${q?'class="q"':''} data-sub="${i}" aria-pressed="${i==sub}">${n}</button>`).join('')}</div>`:'')+ps.map(([h,p],i)=>`<section class="pt"><div class="hdr"><h3>${h}</h3>${p.form?`<button class="btn g" id="edit${i||''}">עריכה</button>`:''}</div>${p.view(f)}</section>`).join('');
  $('pan').querySelectorAll('[data-sub]').forEach(b=>b.onclick=()=>{if(!leave())return;sub=+b.dataset.sub;show()});
  ps.forEach(([h,p],i)=>{if(p.form)$('edit'+(i||'')).onclick=()=>{if(!leave())return;if($('ed'))fam(f);editing=true;$('pan').innerHTML=`<form id="ed"><h3 class="fh">${h}</h3>${p.form(f)}${acts()}</form>`;
   const del=()=>$('pan').querySelectorAll('.del').forEach(b=>b.onclick=()=>b.closest('.li').remove());del();
   if($('more'))$('more').onclick=()=>{$('rws').insertAdjacentHTML('beforeend',p.row());del();$('rws').lastElementChild.querySelector('input').focus()};
   wire(re,(g,fm)=>chg(f,p.make(g,fm,f)))};p.live?.(f,$('pan'))})};
 app.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{if(!leave())return;const o=$('ed');tab=b.dataset.t;o&&!$('pan').contains(o)?fam(f):show()});show();
}
const chg=(f,patch)=>({id:f.id,base:Object.fromEntries(Object.keys(patch).map(k=>[k,val(f,k)])),patch});
function leave(){if(flush?.())return true;if(editing&&!confirm('יש עריכה פתוחה שלא נשמרה. לצאת בלי לשמור?'))return false;editing=false;flush=null;return true}
let cur='';
function route(keep){const h=decodeURIComponent(location.hash.slice(1)),f=D.fams.find(x=>x.id==h);if(h!==cur){tab=goTab||'status';sub=0;cur=h}goTab='';$('tip').hidden=true;if($('cm').matches(':popover-open')&&!keep)$('cm').hidePopover();h==='approvals'?approvals():h==='costs'?costs():h==='fams'?famsL():f?fam(f):home();if(!keep)scrollTo(0,0);nav()}
// The browser's own Back leaves an open edit too: ask first, and on "no" stay on the same screen
addEventListener('hashchange',()=>{if(!D)return;if(!leave()){history.pushState({n:depth()+1},'','#'+encodeURIComponent(cur));return nav()}
 if(history.state?.n==null)history.replaceState({n:pos+1},'');route()});

/* ---------- home, back, refresh, install ---------- */
// Every screen opened here is numbered in the browser history, so Back never goes out to the Microsoft sign-in page
let pos=0;const depth=()=>history.state?.n??0;if(!history.state)history.replaceState({n:0},"");   // the first page is numbered too, so "חזרה" is not offered after coming back to it
$('fms').onclick=()=>{if(!D||!leave())return;st={...ST0};cur==='fams'?route():location.hash='fams'};
$('cst').onclick=()=>{if(cur!=='costs')location.hash='costs'};
$('apr').onclick=()=>{if(cur!=='approvals')location.hash='approvals'};
function nav(){badge();pos=depth();$('home').disabled=$('fms').disabled=$('cst').disabled=$('export').disabled=!D;$('back').disabled=!D||(!pos&&!cur);for(const [b,on] of [['home',!cur],['fms',cur==='fams'||D?.fams.some(f=>f.id==cur)],['cst',cur==='costs']])on?$(b).setAttribute('aria-current','page'):$(b).removeAttribute('aria-current')}
$('home').onclick=$('ttl').onclick=()=>{if(!D||!leave())return;st={...ST0};cur?location.hash='':route()};
$('back').onclick=()=>{if(!leave())return;pos?history.back():location.hash=D.fams.some(f=>f.id==cur)?'fams':''};
$('refresh').onclick=async()=>{if(!D)return location.reload();if(!leave())return;const b=$('refresh');b.disabled=true;b.classList.add('spin');
 try{await load();route(1);toast('הנתונים עודכנו')}catch(e){route(1);toast(e.message||'הרענון לא הצליח',1)}finally{b.disabled=false;b.classList.remove('spin')}};
/* export to Excel or PDF, starting from what is open now */
$('export').onclick=()=>XP.open({title:'תכנון ביצוע',first:cur==='costs'?'costs':'fams',asof:$('asof').textContent,warn:'יש בקובץ פרטים של משפחות.',sets:exportSets(D)});
let ask=null;const installed=()=>['standalone','minimal-ui'].some(m=>matchMedia(`(display-mode:${m})`).matches);
const PIN='כדי שהאייקון יישאר בשורת המשימות: כשהדשבורד פתוח, לחיצה ימנית על האייקון שלו בשורת המשימות ואז "הצמד לשורת המשימות".';
function tell(h){$('dlgt').innerHTML=h;$('dlg').showModal()}
function how(){const u=navigator.userAgent,ol=a=>'<ol>'+a.map(x=>`<li>${x}</li>`).join('')+'</ol>';
 if(/iPhone|iPad/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1))return ol(['פותחים את הדשבורד ב-Safari','לוחצים על כפתור השיתוף','בוחרים "הוספה למסך הבית"']);
 if(/Android/.test(u))return ol(['פותחים את תפריט הדפדפן','בוחרים "הוספה למסך הבית" או "התקנת האפליקציה"']);
 if(/Edg\//.test(u))return ol(['פותחים את תפריט שלוש הנקודות של Edge','בוחרים "אפליקציות" ואז "התקן אתר זה כאפליקציה"',PIN]);
 if(/Chrome\//.test(u))return ol(['פותחים את תפריט שלוש הנקודות של Chrome','בוחרים "העברה, שמירה ושיתוף" ואז "התקנת הדף כאפליקציה"',PIN]);
 return '<p>הדפדפן הזה לא תומך בהתקנה. אפשר לפתוח את הדשבורד ב-Chrome או ב-Edge וללחוץ שם על "התקנה".</p>'}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e});
addEventListener('appinstalled',()=>{ask=null;$('install').hidden=true;if(!/Android/.test(navigator.userAgent))tell(`<h3>הדשבורד הותקן</h3><p>${PIN}</p>`)});
$('install').hidden=demo||installed();
$('install').onclick=async()=>{if(!ask)return tell('<h3>התקנת הדשבורד</h3>'+how());const a=ask;ask=null;a.prompt();await a.userChoice};
addEventListener('beforeunload',e=>{flush?.();if(editing||pend||ups)e.preventDefault()});

/* ---------- start ---------- */
async function load(){if(pend)await saving;const r=await store.read();$('net').textContent='';D=r.doc;TAG=r.tag;S=D.stages;$('asof').textContent=demo?'טיוטה לניסיון: שינויים נשמרים רק עד סגירת הדף':'עודכן '+hm(new Date())}
async function poll(){if(editing||pend||ups||document.hidden||document.activeElement?.closest?.('.calc')||$('cm').matches(':popover-open')||document.querySelector('.tb.mv'))return;try{const t=await store.tag();$('net').textContent='';if(t!==TAG&&!editing){await load();if(!editing)route(1)}}catch(e){$('net').textContent='אין חיבור לשרפוינט, הנתונים אולי לא עדכניים'}}
function gate(m,btn){app.innerHTML=`<div class="box"><p>${esc(m)}</p>${btn?'<button class="btn" id="login">כניסה עם Microsoft</button>':''}</div>`}
async function start(){
 if(demo){store=demoStore(window.DEMO);ME='טיוטה';await load();return route()}
 if(!C.itemId)return gate('הדשבורד עוד לא חובר לקובץ הנתונים.');
 const m=new msal.PublicClientApplication({auth:{clientId:C.clientId,authority:'https://login.microsoftonline.com/'+C.tenantId,redirectUri:C.redirectUri},cache:{cacheLocation:'localStorage'}});
 try{await m.initialize();const r=await m.handleRedirectPromise();if(r?.account)m.setActiveAccount(r.account)}catch(e){return gate('הכניסה לא הצליחה: '+e.message,1),$('login').onclick=()=>m.loginRedirect({scopes:C.scopes})}
 const a=m.getActiveAccount()||m.getAllAccounts()[0];
 if(!a){gate('כדי לראות את הדשבורד נכנסים עם חשבון ה-Microsoft של החברה.',1);$('login').onclick=()=>m.loginRedirect({scopes:C.scopes});return}
 m.setActiveAccount(a);ME=a.name||a.username;$('who').innerHTML=`${esc(ME)} <button class="lnk" id="out">יציאה</button>`;$('out').onclick=()=>m.logoutRedirect();
 const tok=async()=>{try{return (await m.acquireTokenSilent({scopes:C.scopes,account:a})).accessToken}catch(e){if(editing)throw new Error('הכניסה פגה. כדאי להעתיק את מה שנכתב ולרענן את הדף');await m.acquireTokenRedirect({scopes:C.scopes,account:a});throw e}};store=graphStore(C,tok);docs=docsApi(C,tok);
 try{await load();route()}catch(e){return gate(e.message)}
 setInterval(poll,60000);document.addEventListener('visibilitychange',poll);
}
start();
