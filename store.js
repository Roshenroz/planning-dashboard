/* Storage. One JSON file; a save is: read the newest file, check that nobody changed the same field, write only if the
   file is still that version (If-Match), otherwise try again. */
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
/* Fields added after the first load: a family without them counts as empty, so opening and saving a form changes nothing. */
const DEF={exec:'',sched:{},dur:{},began:{}}, val=(f,k)=>f[k]??DEF[k]??null;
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
/* The draft: changes stay in this page only. */
function demoStore(doc){let v=1;return {async tag(){return v},async read(){return {doc:structuredClone(doc),tag:v}},async write(d,t){if(t!==v)return false;doc=structuredClone(d);v++;return true}}}
/* ---------- the schedule (D-010): standard length of each stage in months, and what follows from it ---------- */
const STD={'אפיון':1,'תכנון ראשוני':3,'אומדן ותקציב':1,'גרמושקה':1,'ועדה':2,'תכנון מפורט והיתר':4,'הצעת מחיר לביצוע':1.5};
const isoOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
/* 31.1 + a month = the last day of February; half a month = 15 days */
function addM(x,m){const d=new Date(x+'T12:00'),w=Math.trunc(m),n=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+w);d.setDate(Math.min(n,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));d.setDate(d.getDate()+Math.round((m-w)*30));return isoOf(d)}
const durOf=(f,s)=>f.dur?.[s]??STD[s]??null;
/* when the current stage began: typed by a person, otherwise the day the stage was changed in the dashboard */
function beganOf(f,S,log){const s=S[f.stage],l=(log||[]).filter(x=>x.id===f.id&&x.field==='stage').at(-1);return f.began?.[s]||(l&&l.new===f.stage?isoOf(new Date(l.at)):'')}
/* Only what is left: each stage starts when the one before it ends. A date typed for a stage replaces the calculation.
   A stage that is already late ends today at the earliest. guess = the start of the current stage is unknown, so it is counted from today. */
function forecast(f,S,log,today){
  if(f.stage==null)return null;
  let t=today,guess=false,late='';const none=[];
  const rows=S.map((s,i)=>{const man=f.sched?.[s]||'',dur=durOf(f,s);
    if(i<f.stage)return {s,dur,man,end:man,state:'done'};
    if(dur==null&&!man)none.push(s);
    if(i===f.stage){const b=beganOf(f,S,log),due=man||(b&&dur!=null?addM(b,dur):'');guess=!due;if(due&&due<today)late=due;
      t=due?(due>today?due:today):addM(today,dur||0);return {s,dur,man,began:b,due,end:t,state:'now'}}
    const skip=!!man&&man<t;t=man&&!skip?man:addM(t,dur||0);return {s,dur,man,skip,end:t,state:'next'}});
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
 calcB:['מרתף','קומת קרקע',"קומה א'"].map(d=>({g:'בינוי',d})),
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
const cent=x=>Math.round(x*100)/100, calcRows=(f,k)=>f[k]?f[k].map((r,n)=>r.i?r:tidy({i:'x'+n,...r})):TPL[k];
const filled=r=>['q','up','e','k','a','pd'].some(k=>r[k]!=null)||!!r.n;
const expOf=(k,r)=>k==='calcF'?(r.q!=null&&r.up!=null?cent(r.q*r.up):null):r.k??r.e??null;            // Quanto tightens the estimate, line by line
/* null = nothing typed yet, which is not the same as zero */
const sumBy=(rows,fn)=>{const x=rows.map(fn).filter(v=>v!=null);return x.length?cent(x.reduce((a,b)=>a+b,0)):null};
const calcSum=(f,k)=>({exp:sumBy(calcRows(f,k),r=>expOf(k,r)),agr:sumBy(calcRows(f,k),r=>r.a),paid:sumBy(calcRows(f,k),r=>r.pd),est:k==='calcF'?null:sumBy(calcRows(f,k),r=>r.e),qua:calcRows(f,k).some(r=>r.k!=null)?sumBy(calcRows(f,k),r=>r.k??r.e):null});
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
if(typeof module!=='undefined')module.exports={mergeRows,TPL,tidy,calcSum,expOf,forecast,addM,STD,applyChange,saveChange,demoStore,graphStore,Conflict};
