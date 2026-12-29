/* What this dashboard can export: only what the person who signed in already sees. The window and the files are made by export.js */
/* the figures come from the same functions the page uses (costOf, pays, execM, stage) */
function exportSets(D){
  const F=[...D.fams].sort((a,b)=>a.name.localeCompare(b.name,'he')),day=x=>x?isoOf(dt(x)):'',pay=F.flatMap(f=>pays(f).map(p=>[f,p])).sort((a,b)=>String(b[1].date).localeCompare(String(a[1].date)));
  const S={fams:{name:'משפחות ומצב התכנון',cols:[['צפי יציאה לביצוע','m'],['משפחה','t'],['מספר פרויקט','t'],['שלב','t'],['אצל מי','t'],['הצעד הבא','t'],['מצב','t'],['פגישה הבאה','d'],['עודכן','d'],['כתובת','t'],['בן/בת זוג 1','t'],['טלפון 1','t'],['מייל 1','t'],['בן/בת זוג 2','t'],['טלפון 2','t'],['מייל 2','t']],when:0,dims:[1,3,4],sum:[],hide:[9,10,11,12,13,14,15],
      rows:F.map(f=>[execM(f),f.name,f.id,stage(f)+(f.verify&&f.stage!=null?' (לאימות)':''),f.wait,f.next,f.status,day(f.meet),day(f.upd),f.addr,f.p1,f.t1,f.m1,f.p2,f.t2,f.m2])},
    costs:{name:'תקציב ועלויות לפי משפחה',cols:[['משפחה','t'],['שלב','t'],...PARTS.map(p=>[p[1],'n']),['סה"כ תקציב','n'],['שולם בתכנון','n'],['חשבוניות פתוחות','n'],['סימונים','t']],when:null,dims:[0,1],sum:PARTS.map((_,i)=>i+2).concat([PARTS.length+2,PARTS.length+3,PARTS.length+4]),
      rows:F.map(f=>{const c=costOf(f);return [f.name,stage(f),...PARTS.map(([l])=>c.v[l]),c.tot,c.paid,c.open,c.tags.join(', ')]})},
    cons:{name:'יועצים ואנשי מקצוע',cols:[['משפחה','t'],['תפקיד','t'],['שם','t'],['מחיר','n'],['מצב','t']],when:null,dims:[0,1,2,4],sum:[3],rows:F.flatMap(f=>f.cons.map(c=>[f.name,c.role,c.name,c.price,c.state]))},
    gen:{name:'גנטיקה',cols:[['משפחה','t'],['מה נמצא','t'],['עלות משוערת','n'],['מצב','t']],when:null,dims:[0,3],sum:[2],rows:F.flatMap(f=>f.gen.map(g=>[f.name,g.what,g.cost,g.state]))}};
  if(D.pay)S.pays={name:'חשבוניות לקוח מאודו',cols:[['תאריך','d'],['משפחה','t'],['מספר חשבונית','t'],['עבור','t'],['סכום','n'],['נשאר לתשלום','n'],['מצב','t']],when:0,dims:[1,6],sum:[4,5],
    rows:pay.map(([f,p])=>[p.date,f.name,p.no,(p.what||[]).join('; '),p.total,isOpen(p)?p.left??p.total:0,p.state])};
  return S}
if(typeof module!=='undefined')module.exports=exportSets;
