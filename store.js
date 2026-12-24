/* Storage. One JSON file; a save is: read the newest file, check that nobody changed the same field, write only if the
   file is still that version (If-Match), otherwise try again. */
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null);
/* Fields added after the first load: a family without them counts as empty, so opening and saving a form changes nothing. */
const DEF={exec:'',sched:{}}, val=(f,k)=>f[k]??DEF[k]??null;
class Conflict extends Error{constructor(fields,theirs,log){super('conflict');this.fields=fields;this.theirs=theirs;this.log=log}}
/* change = {id, base:{field:value before the edit}, patch:{field:new value}, force} ; id=null adds patch as a new family */
function applyChange(doc,ch,who,at){
  doc=structuredClone(doc);
  if(ch.id==null){
    if(doc.fams.some(f=>f.id===ch.patch.id))throw new Error('מספר הפרויקט הזה כבר קיים');
    doc.fams.push(ch.patch);doc.log.push({at,who,id:ch.patch.id,field:'new',old:null,new:ch.patch.name});return doc;
  }
  const f=doc.fams.find(x=>x.id===ch.id);if(!f)throw new Error('המשפחה לא נמצאה בקובץ');
  const keys=Object.keys(ch.patch).filter(k=>!same(ch.patch[k],ch.base[k]));
  const bad=keys.filter(k=>!same(val(f,k),ch.base[k])&&!same(val(f,k),ch.patch[k]));
  if(bad.length&&!ch.force)throw new Conflict(bad,structuredClone(f),doc.log.filter(l=>l.id===ch.id&&bad.includes(l.field)).at(-1));
  for(const k of keys){if(same(val(f,k),ch.patch[k]))continue;doc.log.push({at,who,id:ch.id,field:k,old:val(f,k),new:ch.patch[k]});f[k]=ch.patch[k];f.upd=at.slice(0,10)}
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
if(typeof module!=='undefined')module.exports={applyChange,saveChange,demoStore,graphStore,Conflict};
