/* Storage. One JSON file; a save is: read the newest file, check that nobody changed the same field, write only if the
   file is still that version (If-Match), otherwise try again. */
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
/* Fields added after the first load: a family without them counts as empty, so opening and saving a form changes nothing. */
const DEF={first:{},dir:'',exec:'',sched:{},dur:{},began:{},start:{},steps:{}}, val=(f,k)=>f[k]??DEF[k]??null;
class Conflict extends Error{constructor(fields,theirs,log){super('conflict');this.fields=fields;this.theirs=theirs;this.log=log}}
/* change = {id, base:{field:value before the edit}, patch:{field:new value}, force} ; id=null adds patch as a new family */
function applyChange(doc,ch,who,at){
  doc=structuredClone(doc);
  if(ch.id==null){
    if(doc.fams.some(f=>f.id===ch.patch.id))throw new Error('מספר הפרויקט הזה כבר קיים');
    doc.fams.push(ch.patch);doc.log.push({at,who,id:ch.patch.id,field:'new',old:null,new:ch.patch.name});return doc;
  }
  // drop = the proposal this change answers (approved with a patch, or rejected with an empty one); two people cannot answer the same one
  if(ch.drop){const n=(doc.sugg||[]).filter(s=>s.id!==ch.drop);if(n.length===(doc.sugg||[]).length)throw new Error('ההצעה הזו כבר טופלה');doc.sugg=n}
  const f=doc.fams.find(x=>x.id===ch.id);if(!f)throw new Error('המשפחה לא נמצאה בקובץ');
  for(const k in TPL)if(ch.patch[k]&&!same(f[k],ch.base[k])){const m=mergeRows(calcRows({[k]:ch.base[k]},k),ch.patch[k],calcRows(f,k),ch.force);if(m)ch={...ch,base:{...ch.base,[k]:f[k]??null},patch:{...ch.patch,[k]:m}}}
  const keys=Object.keys(ch.patch).filter(k=>!same(ch.patch[k],ch.base[k]));
  const bad=keys.filter(k=>!same(val(f,k),ch.base[k])&&!same(val(f,k),ch.patch[k]));
  if(bad.length&&!ch.force)throw new Conflict(bad,structuredClone(f),doc.log.filter(l=>l.id===ch.id&&bad.includes(l.field)).at(-1));
  for(const k of keys){if(same(val(f,k),ch.patch[k]))continue;const e={at,who,id:ch.id,field:k,old:slim(k,val(f,k),ch.patch[k]),new:slim(k,ch.patch[k],val(f,k))};k in TPL?logCalc(doc.log,e):doc.log.push(e);f[k]=ch.patch[k];f.upd=at.slice(0,10)}
  return doc;
}
async function saveChange(store,ch,who){
  for(let i=0;i<5;i++){
    const {doc,tag}=await store.read();
    const next=applyChange(doc,ch,who,new Date().toISOString());
    if(same(next,doc))return doc;
    if(await store.write(next,tag))return next;
    await new Promise(r=>setTimeout(r,150+Math.random()*350*(i+1)));
  }
  throw new Error('הקובץ עסוק כרגע. השינוי לא נשמר, אפשר לנסות שוב בעוד רגע');
}
function graphStore(C,token){
  const url=`https://graph.microsoft.com/v1.0/drives/${C.driveId}/items/${C.itemId}`;
  const call=async(u,o={})=>{const r=await fetch(u,{...o,cache:'no-store',headers:{Authorization:'Bearer '+await token(),...o.headers}});
    if(!r.ok&&r.status!==412&&r.status!==409&&r.status!==423){const e=new Error(r.status===403||r.status===404?'אין לך הרשאה לקובץ הנתונים בשרפוינט':'שגיאה מול שרפוינט ('+r.status+')');e.status=r.status;throw e}return r};
  return {
    async tag(){return (await (await call(url+'?$select=eTag')).json()).eTag},
    async read(){const tag=await this.tag();const doc=await (await call(url+'/content')).json();
      if(doc.schema!==1||!Array.isArray(doc.fams)||!Array.isArray(doc.log))throw new Error('קובץ הנתונים לא תקין');return {doc,tag}},
    async write(doc,tag){return (await call(url+'/content',{method:'PUT',headers:{'If-Match':tag,'Content-Type':'application/json'},body:JSON.stringify(doc,null,1)})).ok}
  };
}
/* ---------- the documents of a family (D-016): its existing folder in SharePoint, with the signed-in person's own permissions ----------
   A place is [item id, path under it]. Nothing here deletes, moves or overwrites: a file whose name exists gets a number. */
const PLAN_DIR='תכנון ביצוע',QUOTES=PLAN_DIR+'/הצעות מחיר';
const DOCS=[['יועצים',QUOTES+'/יועצים'],['הסכם','הסכם לקוח'],['אדריכלות ועיצוב',QUOTES+'/אדריכלות ועיצוב'],['מדידות',QUOTES+'/מודד'],['ספקים',QUOTES+'/ספקים'],['חשבוניות',PLAN_DIR+'/חשבוניות']];
const badName=n=>!n||/["*:<>?\/\\|]/.test(n)||/^~\$|^\.|\.$|_vti_/.test(n)||n.length>120;
function docsApi(C,token,CHUNK=9830400){
  const G=`https://graph.microsoft.com/v1.0/drives/${C.driveId}`,SEL='$select=id,name,size,file,folder,webUrl,lastModifiedDateTime,lastModifiedBy';
  const at=([id,path],tail='')=>`${G}/items/${id}`+(path?`:/${path.split('/').map(encodeURIComponent).join('/')}${tail?':'+tail:''}`:tail);
  const call=async(u,o={})=>{const r=await fetch(u,{...o,cache:'no-store',headers:{Authorization:'Bearer '+await token(),...(o.body&&{'Content-Type':'application/json'}),...o.headers}});
    if(r.ok)return r.json();const e=new Error(r.status===403?'אין לך הרשאה לתיקייה הזו בשרפוינט':r.status===404?'התיקייה לא נמצאה בשרפוינט, או שאין לך הרשאה אליה':r.status===409?'כבר יש כאן תיקייה בשם הזה':r.status===423?'הקובץ פתוח אצל מישהו אחר':'שגיאה מול שרפוינט ('+r.status+')');e.status=r.status;throw e};
  const list=async p=>{let u=at(p,'/children')+'?$top=200&'+SEL,o=[];while(u){const r=await call(u);o=o.concat(r.value);u=r['@odata.nextLink']}return o};
  const soft=p=>list(p).catch(e=>{if(e.status===404)return [];throw e});
  const mk=(p,name)=>call(at(p,'/children'),{method:'POST',body:JSON.stringify({name,folder:{},'@microsoft.graph.conflictBehavior':'fail'})});
  return {list,soft,
    /* the address of exactly this folder; empty when it was not opened yet */
    where:p=>call(at(p)+'?$select=id,webUrl').then(x=>x.webUrl,e=>{if(e.status===404)return '';throw e}),
    /* the six fixed folders, and every other folder that people opened next to them */
    async folders(dir){const [me,top,plan,quo]=await Promise.all([call(at([dir])+'?$select=id,webUrl'),list([dir]),soft([dir,PLAN_DIR]),soft([dir,QUOTES])]);
      const has={'הסכם לקוח':top.find(x=>x.folder&&x.name==='הסכם לקוח')};for(const x of quo)has[QUOTES+'/'+x.name]=x;has[PLAN_DIR+'/חשבוניות']=plan.find(x=>x.folder&&x.name==='חשבוניות');
      const own=plan.filter(x=>x.folder&&x.name!=='הצעות מחיר'&&x.name!=='חשבוניות').concat(quo.filter(x=>x.folder&&!DOCS.some(d=>d[1]===QUOTES+'/'+x.name)));
      return {url:me.webUrl,all:DOCS.map(([name,path])=>({name,at:has[path]?[has[path].id,'']:[dir,path],n:has[path]?.folder?.childCount||0})).concat(own.map(x=>({name:x.name,at:[x.id,''],n:x.folder.childCount,own:true})))}},
    async mkdir(dir,name){try{return await mk([dir,PLAN_DIR],name)}catch(e){if(e.status!==404)throw e;await mk([dir,''],PLAN_DIR);return mk([dir,PLAN_DIR],name)}},
    rename:(id,name)=>call(at([id]),{method:'PATCH',body:JSON.stringify({name})}),
    async find(num){const r=await call(`${G}/root/search(q='${encodeURIComponent(String(num).replace(/'/g,"''"))}')?$top=50&$select=id,name,folder,webUrl`);
      return r.value.filter(x=>x.folder&&x.name.split(/\D+/).includes(String(num))).sort((a,b)=>b.name.includes('הצעה')-a.name.includes('הצעה'))},
    /* in parts, so a large drawing works too. The address of the upload already carries the permission: no token is sent to it */
    async upload([id,path],file,tick){const name=file.name.replace(/["*:<>?\/\\|]/g,' ').trim(),to=[id,(path?path+'/':'')+name];
      if(!file.size)throw new Error('הקובץ ריק');
      const open=()=>call(at(to,'/createUploadSession'),{method:'POST',body:JSON.stringify({item:{'@microsoft.graph.conflictBehavior':'rename'}})});
      if(path){const ps=path.split('/');if(!await call(at([id,path])+'?$select=id').catch(e=>{if(e.status!==404)throw e}))for(let i=0;i<ps.length;i++)await mk([id,ps.slice(0,i).join('/')],ps[i]).catch(e=>{if(e.status!==409)throw e})}
      const s=await open();
      for(let i=0;i<file.size;i+=CHUNK){const end=Math.min(i+CHUNK,file.size);let r;
        for(let n=0;;n++){r=await fetch(s.uploadUrl,{method:'PUT',headers:{'Content-Range':`bytes ${i}-${end-1}/${file.size}`},body:file.slice(i,end)}).catch(()=>null);if(r?.ok||n>1||(r&&r.status<500))break;await new Promise(y=>setTimeout(y,1500))}
        if(!r?.ok)throw new Error('ההעלאה נקטעה');tick?.(end/file.size);if(end===file.size)return r.json()}}
  };
}
/* The draft: changes stay in this page only. */
function demoStore(doc){let v=1;return {async tag(){return v},async read(){return {doc:structuredClone(doc),tag:v}},async write(d,t){if(t!==v)return false;doc=structuredClone(d);v++;return true}}}
/* ---------- the schedule (D-010): standard length of each stage in months, and what follows from it ---------- */
const STD={'אפיון':1,'תכנון ראשוני':3,'אומדן ותקציב':1,'גרמושקה':1,'ועדה':2,'תכנון מפורט והיתר':4,'הצעת מחיר לביצוע':1.5};
const isoOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
/* 31.1 + a month = the last day of February; half a month = 15 days */
function addM(x,m){const d=new Date(x+'T12:00'),w=Math.trunc(m),n=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+w);d.setDate(Math.min(n,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));d.setDate(d.getDate()+Math.round((m-w)*30));return isoOf(d)}
const addD=(x,n)=>{const d=new Date(x+'T12:00');d.setDate(d.getDate()+n);return isoOf(d)},diffD=(a,b)=>Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5);
/* the length between two dates in the unit of the schedule: whole months, and days as parts of 30 (the reverse of addM) */
function monthsOf(a,b){let w=0;while(addM(a,w+1)<=b)w++;return Math.round((w+Math.min(diffD(addM(a,w),b),29)/30)*100)/100}
/* the sub-stages of a stage (D-019): l days long, o days from the start of the stage. Without o: right after the ones before it */
function stepRows(f,s,from){let t=0;return (f.steps?.[s]||[]).map(x=>{const o=x.o??t;t=Math.max(t,o+x.l);return {...x,off:o,start:addD(from,o),end:addD(from,o+x.l)}})}
const durOf=(f,s)=>f.dur?.[s]??STD[s]??null;
/* when the current stage began: typed by a person, otherwise the day the stage was changed in the dashboard */
function beganOf(f,S,log){const s=S[f.stage],l=(log||[]).filter(x=>x.id===f.id&&x.field==='stage').at(-1);return f.began?.[s]||(l&&l.new===f.stage?isoOf(new Date(l.at)):'')}
/* Only what is left: each stage starts when the one before it ends. A date typed for a stage replaces the calculation.
   A stage moved by a person (start, D-019) begins on that date, also while the one before it still runs; those after it follow whichever ends last.
   A stage that is already late ends today at the earliest. guess = the start of the current stage is unknown, so it is counted from today. */
function forecast(f,S,log,today){
  if(f.stage==null)return null;
  let t=today,guess=false,late='';const none=[];
  const rows=S.map((s,i)=>{const man=f.sched?.[s]||'',dur=durOf(f,s);
    if(i<f.stage)return {s,dur,man,end:man,state:'done'};
    if(dur==null&&!man)none.push(s);
    if(i===f.stage){const b=beganOf(f,S,log),due=man||(b&&dur!=null?addM(b,dur):'');guess=!due;if(due&&due<today)late=due;
      t=due?(due>today?due:today):addM(today,dur||0);return {s,dur,man,began:b,due,start:b||today,end:t,state:'now'}}
    const put=f.start?.[s]||'',from=put?(put>today?put:today):t,skip=!!man&&man<from,end=man&&!skip?man:addM(from,dur||0);if(end>t)t=end;return {s,dur,man,skip,put:!!put,start:from,end,state:'next'}});
  return {rows,end:t,guess,late,none};
}
/* ---------- the budget calculators (D-012): the lines of the company's workbook, no amounts. A family without its own copy shows the template ----------
   row: g group, w who, d what, u unit, q quantity, up unit price, e expected, k after Quanto (building), a agreed, pd paid, n note. Empty parts are left out. */
const G=(g,...l)=>l.map(x=>[g,...x.split('|')]);
const TPL={
 calcP:[...G('אפיון','אדריכל|שאלון פרוגרמה','רושנרוז|מילוי שאלון והערכה תקציבית','מודד|מדידה להיתר','אדריכל|פתיחת תיק מידע','אדריכל|בדיקת זכויות','מדידת פנים|'),
  ...G('תכנון ראשוני','אדריכל|הכנת חלופות','קוואנטו|אומדן קוואנטו'),
  ...G('רישוי','אדריכל|הכנת גרמושקה והגשה מקוונת','קונסטרוקציה|הכנת תכנית קונסטרוקציה','יועץ קרקע|דוח קרקע','יועץ סניטריה|נספח סניטרי'),
  ...G('בקרת תכן','לקוח|אגרות','נספח אקוסטיקה|במקרה של בריכה','נספח בטיחות|','נספח נגישות|ליווי ונספח','נספח תנועה|','אישור הג"א|','רושנרוז|התקשרות מעבדה לבדיקות בטון','רושנרוז|התקשרות לפינוי פסולת','יועץ מעליות|'),
  ...G('תכנון מפורט','אדריכל|תכנית חשמל, אינסטלציה, בנייה, הריסה','מעצבת פנים|','יועץ מיזוג אוויר|','יועץ חשמל|','יועץ חשמל חכם|','חימום תת רצפתי|לרוב ייעוץ דרך החברה שנבחרה','הדפסת תכניות|','מתכנן מערכות איטום|','מתכנן בידוד תרמי ואקוסטי|','יועץ תאורה|','יועץ פיקוד העורף|','מתכנן נוף|'),
  ...G('תכנון עיצובי','אדריכל/ מעצבת פנים|מפרט עיצוב והלבשה','אדריכל/ מעצבת פנים|פריסות ריצופים וחיפויים כולל פיקוח','יועץ תאורה|ליווי ופיקוח','יועץ אלומיניום|תכנית אלומיניום','אדריכל/ מעצבת פנים|ליווי לרכישות','אדריכל/ מעצבת פנים|הלבשת הבית'),
  ...G('ביצוע','פיקוח|ליווי, יומיים בשבוע','פיקוח|פיקוח קונסטרוקציה','פיקוח|בדיקת חשמל','פיקוח|בדיקת אינסטלציה','פיקוח|בדיקת טיח','פיקוח|בדיקת איטומים','פיקוח|בדיקת מסירה, דו"ח בדק','מעבדות|בדיקה סונית')].map(([g,w,d])=>({g,w,d})),
 calcB:[...['מרתף','קומת קרקע',"קומה א'"].map(d=>({g:'אפיון בכללי אצבע',d})),{g:'קוואנטו',d:'סכום כולל'},{g:'בפועל',d:'סכום כולל'}],
 calcF:[...G('נגרות','מטבח, ללא עליון|מ"א','מטבח, חלק קירי|מ"א','שיש למטבח|מ"א',"נגרות אומן|קומפ'","ארונות חדרים|יח'","ארון חדר ילדים|יח'","ריהוט סלון|קומפ'","ריהוט פינת אוכל|קומפ'","מטבח חוץ|קומפ'","ריהוט חדר ילדים|קומפ'","שולחן חוץ|קומפ'","ריהוט חדר שינה|קומפ'"),
  ...G('מוצרי חשמל',...['מקרר','מקפיא','תנור','מדיח','טוחן אשפה','כיריים','מיקרוגל','קולט אדים','מכשיר מים','מכונת קפה','מייבש','מכונת כביסה','שואב אבק','טלוויזיה','מערכת סאונד','טלוויזיה לחדר','מערכת מים תת כיורית','מסנן מים','עמדת טעינה לרכב חשמלי','עמדת טעינה, הכנה בלבד','מחמם מגבות','מפיג אדים מהמראה','שואב אבק מרכזי','מיזוג אוויר','מיני מרכזי ומיזוג אוויר','מזגן עילי','דלת חשמלית לחניה (תריס עולה)'].map(x=>x+"|יח'")),
  ...G('גינון',"ראש מערכת|יח'",'פרישת השקיה|מ"ר','גינון למ"ר|מ"ר',"עצים בוגרים|יח'","עצים בינוניים|יח'","עצים קטנים|יח'",'דשא|מ"ר',"תאורת נוף|קומפ'","ייעוץ פיתוח חוץ|יח'",'גינת גג, לא דשא|מ"ר'),
  ...G('תאורה',...['צמוד תקרה','תאורה דקורטיבית','תאורת חוץ שטיפה','תאורת חוץ קירית','מאווררים','תאורת מטבח','מאוורר בפרגולה'].map(x=>x+"|יח'")),
  ...G('וילונות/מקלחון','חלון|מטר רץ','ויטרינה|מטר רץ',...['מקלחונים','ארונות מקלחת/ נגרות אישית','אמבטיה','צילונים','וילונות'].map(x=>x+"|יח'")),
  ...G('מתח נמוך',...['מערכת אבטחה','מערכת מצלמות','מערכת תקשורת','מערכת סאונד'].map(x=>x+"|קומפ'")),
  ...G('מעבר בית',...['הדברה','הובלה',"ביטוח תכולה וצד ג'",'קרטונים','בדק בית','ניקיון'].map(x=>x+"|קומפ'")),
  ...G('תשתית עירונית',...['חשמל','מים','ביוב','בזק/HOT'].map(x=>x+"|קומפ'"))].map(([g,d,u])=>({g,d,u}))};
const RK=['i','g','w','d','u','q','up','e','k','a','pd','n'], tidy=r=>Object.fromEntries(RK.filter(k=>r[k]!=null&&r[k]!=='').map(k=>[k,r[k]]));
for(const k in TPL)TPL[k]=TPL[k].map((r,n)=>tidy({i:'t'+n,...r}));      // i: the line's own id, so that two people can work in one table
const cent=x=>Math.round(x*100)/100, calcRows=(f,k)=>f[k]?(k==='calcB'?splitB:x=>x)(f[k].map((r,n)=>r.i?r:tidy({i:'x'+n,...r}))):TPL[k];
/* building has three lists of its own (D-017). A line saved before that held all three amounts: it is read as up to three lines, and the note goes with Quanto when there is one */
const BG=['אפיון בכללי אצבע','קוואנטו','בפועל'];
function splitB(rows){return rows.flatMap(r=>{if(BG.includes(r.g))return [r];const o=[],{e,k,pd,n,...x}=r;
  if(e!=null||(k==null&&pd==null))o.push({...x,g:BG[0],e});if(k!=null)o.push({...x,i:r.i+'-k',g:BG[1],k});if(pd!=null)o.push({...x,i:r.i+'-p',g:BG[2],pd});
  (o.find(x=>x.k!=null)||o[0]).n=n;return o.map(tidy)}).sort((a,b)=>BG.indexOf(a.g)-BG.indexOf(b.g))}
/* the first estimate for the client (D-018): typed by hand, apart from the budget. The second line includes the first, so the total counts planning once */
const firstSum=x=>{x=x||{};const n=l=>{l=l.filter(v=>v!=null);return l.length?cent(l.reduce((a,b)=>a+b,0)):null};
  return {two:n([x.p,x.fee]),all:n([x.p,x.fee,x.b,x.g,x.f]),none:[['p','תכנון'],['fee','אגרות'],['b','בינוי'],['g','גנטיקה'],['f','הלבשה']].filter(([k])=>x[k]==null).map(a=>a[1])}};
const filled=r=>['q','up','e','k','a','pd'].some(k=>r[k]!=null)||!!r.n;
const expOf=(k,r)=>k==='calcF'?(r.q!=null&&r.up!=null?cent(r.q*r.up):null):r.k??r.e??null;
/* null = nothing typed yet, which is not the same as zero */
const sumBy=(rows,fn)=>{const x=rows.map(fn).filter(v=>v!=null);return x.length?cent(x.reduce((a,b)=>a+b,0)):null};
/* building: Quanto is a list of its own, and once it has an amount it replaces the whole estimate */
const calcSum=(f,k)=>({exp:(k==='calcB'?sumBy(calcRows(f,k),r=>r.k):null)??sumBy(calcRows(f,k),r=>expOf(k,r)),agr:sumBy(calcRows(f,k),r=>r.a),paid:sumBy(calcRows(f,k),r=>r.pd),est:k==='calcF'?null:sumBy(calcRows(f,k),r=>r.e),qua:sumBy(calcRows(f,k),r=>r.k)});
/* the history keeps only the lines that changed, not the whole calculator every time */
const slim=(k,v,other)=>k in TPL&&v?v.filter(r=>!(other||TPL[k]).some(o=>same(o,r))):v;
/* Two people in the same table: cell by cell. mine wins only where the other one did not touch the same cell (or when force) */
function mergeRows(base,mine,theirs,force){
  const by=l=>new Map(l.map(r=>[r.i,r])),B=by(base),M=by(mine),T=by(theirs),out=[];
  for(const t of theirs){const b=B.get(t.i),m=M.get(t.i);
    if(!m){if(!b||!same(t,b))out.push(t);continue}
    const r={};for(const x of RK){const v=same(m[x],b?.[x])?t[x]:m[x];if(!force&&!same(m[x],b?.[x])&&!same(t[x],b?.[x])&&!same(t[x],m[x]))return null;r[x]=v}
    out.push(tidy(r))}
  mine.forEach((m,n)=>{if(T.has(m.i)||(B.has(m.i)&&same(m,B.get(m.i))))return;const at=out.findIndex(r=>r.i===mine[n-1]?.i);out.splice(at<0?out.length:at+1,0,m)});
  return out;
}
/* typing in a table saves every few seconds: one person's changes within half an hour stay one line in the history */
function logCalc(log,e){const p=log.at(-1);
  if(!p||p.id!==e.id||p.field!==e.field||p.who!==e.who||new Date(e.at)-new Date(p.at)>18e5)return log.push(e);
  const ids=(...l)=>new Set(l.flatMap(x=>x||[]).map(r=>r.i)),c=ids(e.old,e.new),had=ids(p.old,p.new),more=(e.old||[]).filter(r=>!had.has(r.i));
  p.new=[...(p.new||[]).filter(r=>!c.has(r.i)),...(e.new||[])];p.old=p.old||more.length?[...(p.old||[]),...more]:null;p.at=e.at}
if(typeof module!=='undefined')module.exports={addD,diffD,monthsOf,stepRows,calcRows,firstSum,mergeRows,TPL,tidy,calcSum,expOf,forecast,addM,STD,applyChange,saveChange,demoStore,graphStore,docsApi,badName,DOCS,Conflict};
