const $=id=>document.getElementById(id), app=$('app'), C=window.CFG||{};
let D=null, S=[], store=null, TAG=null, ME='', editing=false, demo=!!window.DEMO;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const day=864e5, dt=s=>new Date(s), dm=s=>s?dt(s).toLocaleDateString('he-IL',{day:'numeric',month:'numeric'}):'';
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
const dmy=s=>s?s.split('-').reverse().map(Number).join('.'):'';
const payAge=()=>!D.pay?'<p>החשבוניות עוד לא נקראו מאודו.</p>':(Date.now()-dt(D.pay.at))/36e5>60?`<p class="miss">החשבוניות לא עודכנו מאודו מאז ${dm(D.pay.at)}. ייתכן שחסרים תשלומים.</p>`:'';
F.owe=['עם חשבונית פתוחה',owes];
const ST0={f:'all',s:null,q:'',wait:'',pro:'',exec:'',mark:''};let st={...ST0};
// a name with a remark in brackets and the same name without it are the same person
const proN=n=>(n||'').replace(/\(.*?\)/g,'').split(',')[0].trim();
const stage=f=>f.stage==null?(f.track||'לאימות'):S[f.stage];
const cls=(f,i)=>f.stage==null?'':i<f.stage?'d':i==f.stage?'c':'';
let tt;function toast(t,e,hold){$('toast').innerHTML=`<div class="msg ${e?'e':''}">${esc(t)}</div>`;clearTimeout(tt);if(!hold)tt=setTimeout(()=>$('toast').innerHTML='',e?9000:3500)}

/* ---------- home ---------- */
function home(){
 app.innerHTML=`<div class="tiles">${Object.entries(F).map(([k,[t,fn]])=>`<button class="tile" data-f="${k}"><b>${D.fams.filter(fn).length}</b>${t}</button>`).join('')}</div>
 <div class="pipe">${S.map((s,i)=>{const n=D.fams.filter(f=>f.stage===i).length;return `<button class="st ${n?'':'z'}" data-s="${i}"><b>${n}</b>${esc(s)}</button>`}).join('')}</div>
 <div class="bar"><input id="q" type="search" aria-label="חיפוש" placeholder="חיפוש: משפחה, יישוב, יועץ" value="${esc(st.q)}"><span class="cnt" id="cnt"></span><button class="lnk" id="clr">ניקוי הסינון</button><button class="btn g" id="add">הוספת משפחה</button></div>
 <div class="flt" role="group" aria-label="סינון">${FLT().map(([k,l,o])=>`<label>${l}<select data-fl="${k}">${[['','הכול'],...o].map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select></label>`).join('')}</div>
 <div id="addbox"></div><div class="list"><div class="hd"><span>משפחה</span><span>שלב</span><span>הצעד הבא</span><span>אצל מי</span><span>צפי יציאה לביצוע</span><span>עדכון אחרון</span></div><div id="rows"></div></div>${chk()}`;
 app.querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{st.f=b.dataset.f;list()});
 app.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>{st.s=st.s===+b.dataset.s?null:+b.dataset.s;list()});
 $('q').oninput=()=>{st.q=$('q').value;list()};$('clr').onclick=()=>{st={...ST0};$('q').value='';list()};app.querySelectorAll('[data-fl]').forEach(x=>x.onchange=()=>{st[x.dataset.fl]=x.dataset.fl=='s'?(x.value===''?null:+x.value):x.value;list()});$('add').onclick=addForm;list();
}
function chk(){const p=D.pay;if(!p)return '';const nm=i=>esc(D.fams.find(f=>f.id==i)?.name||i),n=p.check.length+p.noproj.length;
 return payAge()+(n?`<details class="chk"><summary>לבדיקה באודו (${n})</summary><ul>${p.check.map(c=>`<li>${c.ids.map(nm).join(', ')}: חשבונית <bdi dir="ltr">${esc(c.no)}</bdi>, ${nis(c.total)}, לא משויכת לפרויקט</li>`).join('')}${p.noproj.map(i=>`<li>${nm(i)}: אין באודו פרויקט עם המספר ${esc(i)}</li>`).join('')}</ul></details>`:'')}
const FLT=()=>[['s','שלב',S.map((x,i)=>[i,x])],['wait','אצל מי',WAIT.map(w=>[w,w])],['pro','איש מקצוע',[...new Set(D.fams.flatMap(f=>f.cons.map(c=>proN(c.name))).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'he')).map(n=>[n,n])],
 ['exec','צפי יציאה לביצוע',[['3','עד 3 חודשים'],['6','עד חצי שנה'],['12','עד שנה'],['x','מעל שנה'],['no','לא נקבע']]],['mark','סימון',[['verify','שלב לאימות'],['late','באיחור'],['sugg','מחכה לאישור']]]];
const execM=f=>f.exec||fc(f)?.end.slice(0,7)||'';
const MARK={verify:f=>f.verify,late:f=>late(f)>0,sugg:f=>suggs(f).length>0};
function fits(f){const e=execM(f),lim=n=>addM(iso(),n).slice(0,7);
 return F[st.f][1](f)&&(st.s==null||f.stage===st.s)&&(!st.wait||f.wait===st.wait)&&(!st.pro||f.cons.some(c=>proN(c.name)===st.pro))&&(!st.mark||MARK[st.mark](f))
 &&(!st.exec||(st.exec=='no'?!e:!!e&&(st.exec=='x'?e>lim(12):e<=lim(+st.exec))))&&(!st.q||[f.name,f.p1,f.p2,f.addr,f.id,...f.cons.map(c=>c.name)].join(' ').includes(st.q.trim()))}
function list(){
 app.querySelectorAll('[data-fl]').forEach(x=>{x.value=st[x.dataset.fl]??'';x.classList.toggle('on',x.value!=='')});
 app.querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.f==st.f));
 app.querySelectorAll('[data-s]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===String(st.s)));
 const r=D.fams.filter(fits)
  .sort((a,b)=>(soon(b)-soon(a))||(soon(a)?dt(a.meet)-dt(b.meet):0)||a.name.localeCompare(b.name,'he'));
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
const NAMES={dir:'תיקיית המסמכים בשרפוינט',rep:'סיכום למשפחה',status:'סטטוס',stage:'שלב',verify:'אימות השלב',track:'הליך מיוחד',next:'הצעד הבא',wait:'אצל מי',meet:'פגישה',budget:'תקציב',cons:'יועצים',gen:'גנטיקה',note:'מקור ולבדיקה',p1:'בן/בת זוג 1',p2:'בן/בת זוג 2',addr:'כתובת',t1:'טלפון 1',t2:'טלפון 2',m1:'מייל 1',m2:'מייל 2',name:'שם משפחה',new:'משפחה חדשה',exec:'צפי יציאה לביצוע',sched:'לו"ז, תאריכי סיום',dur:'לו"ז, משך שלבים',began:'לו"ז, תחילת שלב',calcP:'תקציב תכנון',calcB:'תקציב בינוי',calcF:'תקציב הלבשה'};
function show1(k,x){
 if(x==null||x==='')return 'ריק';if(k=='stage')return S[x];if(k=='verify')return x?'לאימות':'אומת';if(k=='meet')return meet({meet:x});if(k=='exec')return monthY(x);if(k=='dur')return Object.entries(x).map(([s,m])=>s+': '+months(m)).join('\n')||'לפי הסטנדרט';if(k=='sched'||k=='began')return Object.entries(x).map(([s,d])=>s+': '+dmy(d)).join('\n')||'ריק';
 if(k=='cons')return x.map(c=>[[c.role,c.name].filter(Boolean).join(': '),c.price!=null?nisT(c.price):'',c.state].filter(Boolean).join(', ')).join('\n')||'ריק';
 if(k=='gen')return x.map(g=>[g.what,g.cost!=null?nisT(g.cost):'',g.state].filter(Boolean).join(', ')).join('\n')||'ריק';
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
 ${f.budget.src?`<p class="sub">מקור: ${esc(f.budget.src)}</p>`:''}${f.budget.note?`<p class="pre">${esc(f.budget.note)}</p>`:''}<p class="sub">כל הסכומים כוללים מע"מ. התקציב של כל שלב מגיע מהטבלה שלו. בבינוי, מרגע שיש קוואנטו הוא קובע במקום ההערכה.${L.includes('גנטיקה')?' הגנטיקה מחושבת מהעלויות שבלשונית "יועצים".':''}</p>`}
/* key, title, kind (t text, n number), column width in the edit form */
const COL={calcP:[['w','בעל מקצוע / יועץ','t','1.3fr'],['d','תיאור','t','1.7fr'],['e','צפי','n','.8fr'],['a','הסכם','n','.8fr'],['pd','תשלום','n','.8fr'],['n','הערות','t','1.2fr']],
 calcB:[['d','סעיף','t','1.6fr'],['e','הערכה','n','.8fr'],['k','קוואנטו','n','.8fr'],['pd','בפועל','n','.8fr'],['n','הערות','t','1.6fr']],
 calcF:[['d','תיאור','t','1.7fr'],['u',"יח'",'t','.6fr'],['q','כמות','n','.5fr'],['up','מחיר יחידה','n','.8fr'],['pd','בפועל','n','.8fr'],['n','הערות','t','1.2fr']]};
const groups=rows=>[...new Set(rows.map(r=>r.g))];
const shown=(c,v)=>v==null?'':c[2]=='n'?Number(v).toLocaleString('en-US',{maximumFractionDigits:2}):v;
const calcR=(k,r)=>`<div class="li cr ${k}" data-i="${esc(r.i)}">${COL[k].map(c=>`<label class="${c[2]}"><span>${c[1]}</span><input data-c="${c[0]}" value="${esc(shown(c,r[c[0]]))}" ${c[2]=='n'?'inputmode="decimal"':`title="${esc(r[c[0]]||'')}"`} autocomplete="off"></label>${c[0]=='up'?'<div class="sm"><span>סה"כ</span><b data-sum></b></div>':''}`).join('')}<button type="button" class="lnk rm" aria-label="הסרת הסעיף" title="הסרת הסעיף">×</button></div>`;
/* a total under every amount column: q and unit price have none, the finish has one for quantity x price */
const totR=(k,t,g)=>`<div class="cr tr0 ${k}" data-tr="${esc(g??'')}">${COL[k].map((c,i)=>(i?`<div data-tc="${c[2]=='n'&&c[0]!='q'&&c[0]!='up'?c[0]:''}" data-l="${c[1]}"></div>`:`<div>${esc(t)}</div>`)+(c[0]=='up'?'<div data-tc="sum" data-l=\'סה"כ\'></div>':'')).join('')}<div></div></div>`;
/* the table itself is the place to type, like the workbook: no edit button and no form; it saves by itself */
const calcV=k=>f=>{const rows=calcRows(f,k),hd=COL[k].flatMap(c=>c[0]=='up'?[c[1],'סה"כ']:[c[1]]);
 return `<div class="calc" data-k="${k}"><div class="tot"><span class="big" data-tot></span><span class="sv" role="status">מקלידים ישירות בטבלה, והשמירה אוטומטית. סכומים כולל מע"מ.</span></div><p class="miss" data-part></p>
 ${groups([...TPL[k],...rows]).map(g=>`<section class="cg" data-gr="${esc(g)}"><h4>${k=='calcB'?'סעיפים':esc(g)} <span class="sub"></span></h4><div class="cr hd ${k}" aria-hidden="true">${hd.map(x=>`<span>${x}</span>`).join('')}<span></span></div>${rows.filter(r=>r.g===g).map(r=>calcR(k,r)).join('')}<button type="button" class="lnk" data-add>הוספת סעיף</button>${k=='calcB'?'':totR(k,'סה"כ '+g,g)}</section>`).join('')}<div class="all">${totR(k,'סה"כ '+CALC[k][0])}</div></div>`};
let flush=null,pend=0,saving=Promise.resolve();
function calcRead(k,box){let bad=0;const rows=[...box.querySelectorAll('.li.cr')].map(el=>{const r={i:el.dataset.i,g:el.closest('[data-gr]').dataset.gr};
  COL[k].forEach(c=>{const x=el.querySelector(`[data-c=${c[0]}]`),v=x.value.trim();x.classList.remove('bad');if(c[2]!='n')r[c[0]]=v;else try{r[c[0]]=num(v)}catch(e){bad++;x.classList.add('bad')}});return tidy(r)}).filter(r=>Object.keys(r).some(x=>!['i','g','u'].includes(x)));
 return {rows,bad}}
const calcLive=k=>(f,root)=>{const box=root.querySelector('.calc'),st=(t,e)=>{const x=box.querySelector('.sv');x.textContent=t;x.classList.toggle('miss',!!e)};let base=f[k]??null,timer=0,dirty=false;
 const upd=()=>{const {rows,bad}=calcRead(k,box),t=calcSum({[k]:rows},k),old=plan({...f,[k]:null},CALC[k][1]);
  box.querySelector('[data-tot]').textContent=`${k=='calcB'?'תקציב':'צפי'}: ${t.exp==null?'עוד לא מולא':nis0(t.exp)}`+(t.qua!=null&&t.est!=null?` · הערכה: ${nis0(t.est)} · שינוי: ${sgn(t.qua-t.est)}`:'')+(t.agr!=null?` · הסכם: ${nis0(t.agr)}`:'')+(t.paid!=null?` · ${k=='calcP'?'תשלום':'בפועל'}: ${nis0(t.paid)}`:'');
  const part=t.qua!=null?rows.filter(r=>r.e!=null&&r.k==null).length:0;
  box.querySelector('[data-part]').textContent=part?`${part==1?'לסעיף אחד':'ל-'+part+' סעיפים'} אין עדיין קוואנטו, ושם נספרת ההערכה.`:t.exp==null&&old!=null?`עד שהטבלה תמולא, הסיכום משתמש בסכום הכללי שהוזן: ${nis0(old)}.`:'';
  box.querySelectorAll('[data-gr]').forEach(e=>{const v=sumBy(rows.filter(r=>r.g===e.dataset.gr),r=>expOf(k,r));e.querySelector('h4 .sub').textContent=v==null||k=='calcB'?'':nis0(v)+(t.exp?`, ${Math.round(v/t.exp*100)}%`:'')});
  box.querySelectorAll('[data-tr]').forEach(e=>{const l=e.dataset.tr?rows.filter(r=>r.g===e.dataset.tr):rows;e.querySelectorAll('[data-tc]').forEach(x=>{const c=x.dataset.tc,v=c?sumBy(l,r=>c=='sum'?expOf(k,r):c=='k'&&t.qua!=null?r.k??r.e:r[c]):null;x.textContent=v==null?'':nis0(v)})});
  const by=new Map(rows.map(r=>[r.i,r]));box.querySelectorAll('[data-sum]').forEach(e=>{const r=by.get(e.closest('.li').dataset.i)||{},v=expOf(k,r);e.textContent=v!=null?nis0(v):r.up!=null?'חסרה כמות':r.q!=null?'חסר מחיר':'';e.classList.toggle('miss',v==null)});
  return {rows,bad}};
 const save=()=>{clearTimeout(timer);if(!dirty)return true;const {rows,bad}=calcRead(k,box);if(bad){st('לא נשמר: יש תא עם סכום שאינו מספר',1);return false}
  dirty=false;editing=false;flush=null;const ch={id:f.id,base:{[k]:base},patch:{[k]:rows}};base=rows;f[k]=rows;pend++;st('בשמירה...');
  const go=async()=>{for(let n=0;;n++)try{return await saveChange(store,ch,ME)}catch(e){
    if(e instanceof Conflict){if(ch.force||!confirm(`${e.log?.who||'מישהו אחר'} עדכן/ה את אותו תא בזמן שהקלדת. לשמור את מה שהקלדת?`))throw e;ch.force=true}
    else if(n>=2||e.status==403||e.status==404)throw e;else await new Promise(r=>setTimeout(r,1500))}};
  saving=saving.then(go).then(d=>{D=d;TAG=null;pend--;if(!dirty)st(demo?'נשמר בטיוטה הזו בלבד':'נשמר '+hm(new Date()))},async e=>{pend--;const c=e instanceof Conflict;toast(c?'נשאר מה שהאדם השני שמר':'התקציב לא נשמר: '+e.message,1);
   if(c||!box.isConnected){try{await load();if(!editing)route(1)}catch(_){}}else{base=ch.base[k];dirty=editing=true;flush=save;st('לא נשמר. ננסה שוב בעוד חצי דקה',1);timer=setTimeout(save,30000)}});
  return true};
 const touch=()=>{dirty=editing=true;flush=save;st('יש שינויים שעוד לא נשמרו');clearTimeout(timer);timer=setTimeout(save,3000);upd()};
 box.addEventListener('input',touch);
 box.addEventListener('change',e=>{const c=COL[k].find(c=>c[0]==e.target.dataset.c);if(c?.[2]=='n')try{e.target.value=shown(c,num(e.target.value))}catch(_){}});
 box.addEventListener('focusout',e=>{if(!box.contains(e.relatedTarget))save()});
 box.addEventListener('focusin',e=>{if(e.target.matches('.n input'))e.target.select()});
 box.addEventListener('keydown',e=>{if(e.key!='Enter'||!e.target.dataset.c)return;e.preventDefault();const l=[...box.querySelectorAll(`[data-c=${e.target.dataset.c}]`)];l[l.indexOf(e.target)+(e.shiftKey?-1:1)]?.focus()});
 box.addEventListener('click',e=>{const a=e.target.closest('[data-add]'),d=e.target.closest('.rm');
  if(a){a.insertAdjacentHTML('beforebegin',calcR(k,{i:Date.now().toString(36)+Math.random().toString(36).slice(2,6)}));a.previousElementSibling.querySelector('input').focus()}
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
const days=n=>n==1?'יום':n==2?'יומיים':n+' ימים', months=m=>m==1?'חודש':m==2?'חודשיים':m==.5?'חצי חודש':m==1.5?'חודש וחצי':m+' חודשים';
const fc=f=>forecast(f,S,D.log,iso()), late=f=>{const d=fc(f)?.late;return d?Math.round((dt(iso())-dt(d))/day):0};
/* what a person typed wins; otherwise the month in which the schedule ends */
function execT(f){if(f.exec)return esc(monthY(f.exec))+(f.exec<iso().slice(0,7)?' <span class="tag r">עבר המועד</span>':'');
 const c=fc(f);return c?`${esc(monthY(c.end.slice(0,7)))}${c.guess||c.none.length?' <span class="tag">משוער</span>':''}`:'<span class="sub">לא נקבע</span>'}
function schedT(f){const c=fc(f),n=late(f);
 if(!c)return `<p>הפרויקט בהליך שלא מופיע בשבעת השלבים, ולכן אין חישוב אוטומטי.</p><p>צפי יציאה לביצוע: ${execT(f)}</p>`;
 return `<p class="big">צפי לסיום התהליך: <b>${dmy(c.end)}</b>${c.guess||c.none.length?' <span class="tag">משוער</span>':''}</p>
 ${c.guess?`<p class="miss">לא ידוע מתי התחיל השלב הנוכחי, ולכן החישוב מתחיל מהיום. כדי לדייק, ממלאים את תאריך ההתחלה בעריכה.</p>`:''}${c.none.length?`<p class="miss">לא נקבע משך ל${c.none.map(esc).join(', ')}, ולכן הזמן הזה לא נכלל בצפי.</p>`:''}
 <div class="scr"><table><thead><tr><th>שלב</th><th>משך</th><th>סיום צפוי</th><th>מצב</th></tr></thead><tbody>${c.rows.map(r=>`<tr${r.state=='now'?' class="cur"':''}><td>${esc(r.s)}</td><td>${r.dur==null?'<span class="sub">לא נקבע</span>':months(r.dur)+(f.dur?.[r.s]!=null?' <span class="tag">תוקן</span>':'')}</td><td class="n">${r.state=='done'&&!r.end?'':dmy(r.end)}${r.man&&!r.skip&&r.state!='done'?' <span class="tag">נקבע ידנית</span>':''}${r.skip?`<div class="miss">התאריך שהוזן, ${dmy(r.man)}, מוקדם מסיום השלב הקודם ולא נלקח בחשבון</div>`:''}</td>
  <td>${r.state=='done'?'הושלם':r.state=='now'?'השלב הנוכחי'+(r.began?`<div class="sub">התחיל ב-${dmy(r.began)}</div>`:'')+(n?` <span class="tag r">באיחור של ${days(n)}</span>`:''):''}</td></tr>`).join('')}</tbody>
 <tfoot><tr><td colspan="2">צפי יציאה לביצוע</td><td colspan="2">${execT(f)}${f.exec?`<div class="sub">נקבע ידנית. לפי הלו"ז: ${monthY(c.end.slice(0,7))}</div>`:''}</td></tr></tfoot></table></div>`}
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
 return payAge()+(l.length?`<div class="scr"><table class="pay"><thead><tr><th>תאריך</th><th>עבור</th><th>סכום</th><th>מצב</th></tr></thead><tbody>${l.map(p=>`<tr><td>${dmy(p.date)}</td><td>${p.what.map(esc).join('<br>')}<div class="sub"><bdi dir="ltr">${esc(p.no)}</bdi></div></td><td class="n">${nis(p.total)}</td><td>${isOpen(p)?`<span class="tag r">${esc(p.state)}</span>${p.state=='שולמה חלקית'&&p.left!=null?`<div class="sub">נשאר ${nis(p.left)}</div>`:''}`:esc(p.state)}</td></tr>`).join('')}</tbody>
 <tfoot><tr><td colspan="2">שולם עד היום</td><td class="n">${nis(paid)}</td><td></td></tr>${open?`<tr><td colspan="2">פתוח לתשלום${part?' (לכל היותר)':''}</td><td class="n miss">${nis(open)}</td><td></td></tr>`:''}</tfoot></table></div>`
  :D.pay?(D.pay.noproj.includes(f.id)?`<p>באודו אין פרויקט עם המספר ${esc(f.id)}, ולכן אי אפשר לשייך אליו חשבוניות.</p>`:D.pay.fams[f.id]?'<p>אין חשבוניות לפרויקט הזה באודו.</p>':'<p>משפחה חדשה. החשבוניות ייקראו מאודו בעדכון הבא.</p>'):'')
  +(un.length?`<h3 class="gap">לבדיקה: חשבוניות של הלקוח שלא שויכו לפרויקט באודו</h3><ul>${un.map(c=>`<li>${dmy(c.date)} · ${c.what.map(esc).join(', ')} · ${nis(c.total)} · <bdi dir="ltr">${esc(c.no)}</bdi></li>`).join('')}</ul>`:'')
  +'<p class="sub">מתעדכן לבד מאודו. הסכומים כוללים מע"מ. תיקון חשבונית עושים באודו.</p>';
}
const tel=t=>t?`<a href="tel:${esc(t.replace(/\D/g,''))}"><bdi dir="ltr">${esc(t)}</bdi></a>`:miss, mail=m=>m?`<a href="mailto:${esc(m)}"><bdi dir="ltr">${esc(m)}</bdi></a>`:miss;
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
const famC=f=>`<div class="cds">${card(esc(f.p1||'בן/בת זוג 1'),'',f.t1,f.m1)}${f.p2||f.t2||f.m2?card(esc(f.p2||'בן/בת זוג 2'),'',f.t2,f.m2):''}</div><p>כתובת הנכס: ${v(f.addr)}</p>`;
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
function repDraw(cv,f,r){
 const W=1080,P=72,x=cv.getContext('2d'),F=(s,b)=>`${b?700:400} ${s}px "Ezer Alchemist",Assistant,"Segoe UI",Arial,sans-serif`;
 const go=draw=>{let y=0;x.direction='rtl';x.textAlign='right';x.textBaseline='alphabetic';
  const box=(c,a,b,w,h)=>{if(draw){x.fillStyle=c;x.fillRect(a,b,w,h)}};
  const wrap=(t,w)=>{const o=[];let l='';for(let k of t.split(/\s+/)){while(x.measureText(k).width>w){let n=k.length;while(x.measureText(k.slice(0,n)).width>w)n--;if(l){o.push(l);l=''}o.push(k.slice(0,n));k=k.slice(n)}const j=l?l+' '+k:k;if(x.measureText(j).width>w){o.push(l);l=k}else l=j}if(l)o.push(l);return o};
  const put=(t,s,c,{b=0,in:i=0,lh=1.4}={})=>{x.font=F(s,b);for(const l of wrap(t,W-2*P-i)){y+=s*lh;if(draw){x.fillStyle=c;x.fillText(l,W-P-i,y-s*.3)}}};
  box('#FFFFFF',0,0,W,cv.height);box('#262E40',0,0,W,330);box('#9C4E3F',0,330,W,10);
  y=48;put('רושנרוז · תכנון ביצוע',30,'#F1ECE5');put('משפחת '+f.name,66,'#FFFFFF',{b:1});put('סיכום חודשי, '+monthY(r.m),38,'#F1ECE5');
  y=376;const n=S.length,g=8,w=(W-2*P-g*(n-1))/n;
  if(f.stage!=null){for(let i=0;i<n;i++)box(i<f.stage?'#7086A8':i===f.stage?'#262E40':'#D3D7E0',W-P-(i+1)*w-i*g,y,w,14);y+=28;put('השלב הנוכחי: '+S[f.stage],38,'#262E40',{b:1});put(`שלב ${f.stage+1} מתוך ${n}`,28,'#5C6B89')}
  const sec=(h,l)=>{if(!l.length)return;y+=34;put(h,36,'#9C4E3F',{b:1});y+=4;for(const t of l){const y0=y;put(t,32,'#262E40',{in:30});box('#7086A8',W-P-12,y0+22,12,12);y+=6}};
  sec('מה נעשה החודש',lns(r.done));sec('מה הלאה',lns(r.next));sec('מה אנחנו צריכים מכם',lns(r.need));
  if(r.meet&&soon(f))sec('הפגישה הקרובה',[meet(f)]);
  if(r.exec&&execM(f))sec('צפי יציאה לביצוע',[monthY(execM(f))+(f.exec?'':' (הערכה)')]);
  if(r.bud){const L=lines(f).map(l=>[l,plan(f,l)]).filter(a=>a[1]!=null);if(L.length)sec('תקציב, כולל מע"מ',[...L.map(a=>a[0]+': '+nis0(a[1])),'סה"כ: '+nis0(cent(L.reduce((a,b)=>a+b[1],0)))])}
  y+=44;box('#F1ECE5',0,y,W,110);y+=22;put('יש שאלה? אפשר לכתוב לנו כאן בקבוצה.',30,'#262E40');return Math.max(y+44,900)};
 cv.width=W;cv.height=100;const h=Math.ceil(go(false));cv.height=h;go(true)}
const repL=(f,root)=>{const fm=root.querySelector('#ed'),cv=root.querySelector('#rcv'),r0=repOf(f);
 const get=()=>{const v=n=>fm.elements[n];return {m:v('m').value||r0.m,done:v('done').value.trim(),next:v('next').value.trim(),need:v('need').value.trim(),exec:v('exec').checked,meet:v('meet')?v('meet').checked:r0.meet,bud:v('bud').checked}};
 const draw=()=>repDraw(cv,f,get()),re=()=>{editing=false;route(1)},same0=()=>{const a=get();return ['m','done','next','need','exec','meet','bud'].every(k=>a[k]===r0[k])};
 const body=()=>{const a=get();return {...a,...(same0()&&r0.sent&&{sent:r0.sent,by:r0.by})}};
 draw();document.fonts?.ready.then(()=>cv.isConnected&&draw());
 fm.addEventListener('input',e=>{if(e.target.name==='m'){if(!/^\d{4}-\d\d$/.test(e.target.value))return;if(!editing||confirm('יש שינויים שלא נשמרו. לעבור חודש בלי לשמור?')){repMon=e.target.value;return re()}e.target.value=r0.m;return}editing=true;draw()});
 wire(re,()=>chg(f,{rep:body()}));
 if($('rst'))$('rst').onclick=()=>{const d=fm.elements.done;d.value=[d.value.trim(),f.status].filter(Boolean).join('\n').slice(0,700);editing=true;draw();d.focus()};
 const png=()=>new Promise((y,n)=>cv.toBlob(b=>b?y(b):n(Error('התמונה לא נוצרה')),'image/png')),name=()=>`סיכום ${monthY(get().m)} - משפחת ${f.name}.png`.replace(/[\\/:*?"<>|]/g,' ');
 const down=async()=>{const a=document.createElement('a');a.href=URL.createObjectURL(await png());a.download=name();a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)};
 const after=()=>{repAsk=f.id+get().m;if(editing)fm.requestSubmit();else re()};
 $('rdown').onclick=()=>down().catch(e=>toast(e.message,1));
 $('rsend').onclick=async()=>{if(!get().done&&!confirm('עוד לא נכתב מה נעשה החודש. לשלוח בכל זאת?'))return;draw();
  const wa=(h,l)=>tell(`<h3>${h}</h3><ol>${l.map(x=>`<li>${x}</li>`).join('')}</ol><p><a class="btn" href="https://web.whatsapp.com/" target="_blank" rel="noopener">פתיחת ווטסאפ</a></p>`),grp=`בוחרים את הקבוצה של <b>משפחת ${esc(f.name)}</b>`;
  try{if(matchMedia('(pointer:coarse)').matches){const file=new File([await png()],name(),{type:'image/png'});if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file]})}catch(e){if(e.name==='AbortError')return;throw e}return after()}}
   try{await navigator.clipboard.write([new ClipboardItem({'image/png':png()})]);wa('הסיכום הועתק',['פותחים את הווטסאפ',grp,'לוחצים Ctrl+V, בודקים ושולחים'])}
   catch(e){await down();wa('הסיכום ירד למחשב',['פותחים את הווטסאפ',grp,'מצרפים את התמונה מתיקיית ההורדות, בודקים ושולחים'])}
   after()}catch(e){toast(e.message||'השליחה לא הצליחה',1)}};
 const mark=async()=>{const ch=chg(f,{rep:{...body(),sent:iso(),by:ME}});try{D=await saveChange(store,ch,ME);TAG=null;repAsk='';toast(demo?'נשמר בטיוטה הזו בלבד':'סומן כנשלח');re()}catch(e){toast(e instanceof Conflict?'מישהו עדכן את הסיכום בינתיים. כדאי ללחוץ רענון':e.message,1)}};
 if($('rmark')){$('rmark').onclick=mark;$('rno').onclick=()=>{repAsk='';re()}}};
const T={
 status:['סטטוס',text('status','סטטוס, שורה לכל נושא',7)],
 budget:['תקציב',{subs:[['סיכום',{view:budT,form:f=>`<p class="sub">סכום כללי לשלב ממלאים רק כשאין עדיין פירוט. אחרי שממלאים את הטבלה של השלב, היא קובעת.</p><div class="g2">${STG.map((k,i)=>{const s=calcSum(f,k),e=k=='calcB'?s.est:s.exp;return inp('p'+i,`${CALC[k][0]}: סכום כללי${e!=null?`. לפי הטבלה: ${nis0(e)}`:''}`,f.budget.plan[CALC[k][1]]??'','inputmode="decimal"'+(e!=null?' readonly':''))}).join('')}${inp('qb','קוואנטו: בינוי, סכום כולל'+(calcSum(f,'calcB').qua!=null?'. לפי הטבלה: '+nis0(calcSum(f,'calcB').qua):''),f.budget.quanto['בנייה']??'','inputmode="decimal"'+(calcSum(f,'calcB').qua!=null?' readonly':''))}${inp('qg','קוואנטו: גנטיקה',f.budget.quanto['גנטיקה']??'','inputmode="decimal"')}${inp('src','מקור הסכומים',f.budget.src)}${area('bn','הערות תקציב',f.budget.note)}</div>`,
  make:g=>{const o=e=>Object.fromEntries(e.filter(x=>x[1]!=null));return {budget:{note:g('bn'),src:g('src'),plan:o(STG.map((k,i)=>[CALC[k][1],num(g('p'+i))])),quanto:o([['בנייה',num(g('qb'))],['גנטיקה',num(g('qg'))]])}}}}],...STG.map(calcPart)]}], pay:['תשלומים',{view:payT}],
 sched:['לו"ז',{view:schedT,form:schedF,make:(g,fm,f)=>schedM(f,g)}],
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
 app.innerHTML=`<div class="fix"><div class="top"><div><h2>משפחת ${esc(f.name)}</h2><div>${esc([f.p1,f.p2].filter(Boolean).join(' ו'))}${f.addr?' · '+esc(f.addr):''}</div></div>
 <div>פרויקט ${esc(f.id)}<br>${old(f)?`<span class="tag r">עדכון אחרון ${dm(f.upd)}</span>`:`<span class="sub">עדכון אחרון ${dm(f.upd)}</span>`}</div></div>
 <div class="steps">${S.map((s,i)=>`<div class="${cls(f,i)}">${esc(s)}${i===f.stage&&f.verify?' (לאימות)':''}</div>`).join('')}</div>
 ${f.stage==null?`<p><span class="tag">${esc(f.track||'שלב לאימות')}</span> הפרויקט נמצא בהליך שלא מופיע בשבעת השלבים.</p>`:''}
 <div id="nowbox"><div class="now"><div><span>הצעד הבא</span>${esc(f.next)||'חסר'}</div><div><span>אצל מי</span>${esc(f.wait)||'חסר'}</div>${soon(f)?`<div><span>פגישה</span>${meet(f)}</div>`:''}<div><span>צפי יציאה לביצוע</span>${execT(f)}</div><button class="btn" id="ednow">עדכון שלב וצעד הבא</button></div></div>
 <div class="tabs" role="tablist">${Object.entries(T).map(([k,[t]])=>`<button role="tab" data-t="${k}">${t}</button>`).join('')}<span class="who" aria-hidden="true">משפחת ${esc(f.name)}</span></div></div><div class="pan" id="pan" role="tabpanel"></div>`;froze();
 $('ednow').onclick=()=>{if(!leave())return;show();editing=true;
  $('nowbox').innerHTML=`<form class="box" id="ed"><div class="g2">${sel('stage','שלב',[...S.map((s,i)=>[i,s]),['','הליך אחר']],f.stage??'')}${inp('track','שם ההליך, אם זה הליך אחר',f.track)}${inp('next','הצעד הבא',f.next)}${sel('wait','אצל מי',['',...WAIT],f.wait)}${inp('meet','פגישה',f.meet,'type="datetime-local"')}<label style="align-self:end"><input type="checkbox" name="ok" ${f.verify?'':'checked'}>השלב נכון ואומת</label></div>${acts()}</form>`;
  wire(re,(g,fm)=>chg(f,{stage:g('stage')===''?null:+g('stage'),track:g('stage')===''?g('track'):'',next:g('next'),wait:g('wait'),meet:g('meet'),verify:!fm.elements.ok.checked}))};
 const re=()=>{editing=false;route(1)};
 const show=()=>{const [t,o]=T[tab],ps=o.subs?[o.subs[sub]]:o.parts||[[t,o]];app.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-selected',b.dataset.t==tab));
  $('pan').innerHTML=(o.subs?`<div class="subs" role="group" aria-label="חלקי התקציב">${o.subs.map(([n],i)=>`<button data-sub="${i}" aria-pressed="${i==sub}">${n}</button>`).join('')}</div>`:'')+ps.map(([h,p],i)=>`<section class="pt"><div class="hdr"><h3>${h}</h3>${p.form?`<button class="btn g" id="edit${i||''}">עריכה</button>`:''}</div>${p.view(f)}</section>`).join('');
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
function route(keep){const h=decodeURIComponent(location.hash.slice(1)),f=D.fams.find(x=>x.id==h);if(h!==cur){tab='status';sub=0;cur=h}h==='approvals'?approvals():f?fam(f):home();if(!keep)scrollTo(0,0);nav()}
// The browser's own Back leaves an open edit too: ask first, and on "no" stay on the same screen
addEventListener('hashchange',()=>{if(!D)return;if(!leave()){history.pushState({n:depth()+1},'','#'+encodeURIComponent(cur));return nav()}
 if(history.state?.n==null)history.replaceState({n:pos+1},'');route()});

/* ---------- home, back, refresh, install ---------- */
// Every screen opened here is numbered in the browser history, so Back never goes out to the Microsoft sign-in page
let pos=0;const depth=()=>history.state?.n??0;
$('apr').onclick=()=>{if(cur!=='approvals')location.hash='approvals'};
function nav(){badge();pos=depth();$('home').disabled=!D;$('back').disabled=!D||(!pos&&!cur)}
$('home').onclick=$('ttl').onclick=()=>{if(!D||!leave())return;st={...ST0};cur?location.hash='':route()};
$('back').onclick=()=>{if(!leave())return;pos?history.back():location.hash=''};
$('refresh').onclick=async()=>{if(!D)return location.reload();if(!leave())return;const b=$('refresh');b.disabled=true;b.classList.add('spin');
 try{await load();route(1);toast('הנתונים עודכנו')}catch(e){route(1);toast(e.message||'הרענון לא הצליח',1)}finally{b.disabled=false;b.classList.remove('spin')}};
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
async function load(){if(pend)await saving;const r=await store.read();D=r.doc;TAG=r.tag;S=D.stages;$('asof').textContent=demo?'טיוטה לניסיון: שינויים נשמרים רק עד סגירת הדף':'עודכן '+hm(new Date())}
async function poll(){if(editing||pend||ups||document.hidden||document.activeElement?.closest?.('.calc'))return;try{const t=await store.tag();if(t!==TAG&&!editing){await load();if(!editing)route(1)}}catch(e){$('asof').textContent='אין חיבור לשרפוינט, הנתונים אולי לא עדכניים'}}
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
