/* Export to Excel and PDF: choose the data, period, values and columns. Made in the browser, nothing is sent anywhere.
   THE SAME FILE in company-finance, leads-dashboard, planning-dashboard and fleet-dashboard. The source is company-finance; every deploy script refuses a copy that differs.
   Each dashboard describes its own data in export-sets.js:
   {id: {name, cols: [[title, type]], when: the date column or null, dims: [columns to filter and group by], sum: [columns to add up], hide: [columns not marked at first], rows}}
   A column may have a third item, its colour: 'up' (green above zero, red below), 'dn' (red), or row => 'up' | 'dn' | ''. Without it only a sum below zero is red.
   key: one line that explains the colours, written in the file.
   Types: t text, n sum, p percent, i whole number, d date (YYYY-MM-DD), m month (YYYY-MM). */
(function(root){
const MON=['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'],month=m=>m?MON[+m.slice(5,7)-1]+' '+m.slice(0,4):'בלי תאריך',dmy=d=>`${d.slice(8,10)}/${d.slice(5,7)}/${d.slice(0,4)}`;
/* a full date that someone typed inside a text -> DD/MM/YYYY */
const tidy=s=>String(s??'').replace(/(?<![\d.\/*]|\d-)(\d{1,2})[.\/](\d{1,2})[.\/](20\d\d|\d\d)(?![\d.\/*]|-\d)/g,(x,a,b,y)=>+a&&+a<32&&+b&&+b<13?`${a.padStart(2,0)}/${b.padStart(2,0)}/${y.length===2?'20'+y:y}`:x);
/* f = {from, to, pick:{column:[values]}}. With a period chosen, a row without a date is left out */
function filter(set,f={}){const t=set.cols[set.when]?.[1];return set.rows.filter(r=>{const v=set.when==null?null:r[set.when];
  if(f.from&&(!v||(t==='m'?v<f.from.slice(0,7):v<f.from)))return false;if(f.to&&(!v||(t==='m'?v>f.to.slice(0,7):v>f.to)))return false;
  return Object.entries(f.pick||{}).every(([c,vals])=>!vals.length||vals.includes(r[c]))})}
const total=(set,rows)=>set.sum.map(c=>rows.reduce((s,r)=>s+(r[c]||0),0));
/* by: a column to group by, or 'month' for the month of the date */
function summary(set,rows,by){const cols=[[by==='month'?'חודש':by===''||by==null?'':set.cols[by][0],by==='month'?'m':'t'],['שורות','i'],...set.sum.map(c=>{const [h,t,k]=set.cols[c];return typeof k==='string'?[h,t,k]:[h,t]})],g=new Map();
  if(by!==''&&by!=null)for(const r of rows){const k=by==='month'?(r[set.when]||'').slice(0,7):r[by];if(!g.has(k))g.set(k,[]);g.get(k).push(r)}
  const keys=[...g.keys()].sort((a,b)=>by==='month'?(a||'9')<(b||'9')?-1:1:String(a).localeCompare(String(b),'he'));
  return {cols,rows:keys.map(k=>[k===''&&by!=='month'?'ללא':k,g.get(k).length,...total(set,g.get(k))]),foot:['סה"כ',rows.length,...total(set,rows)]}}

/* the colour of one value: 1 green, 2 red, 0 none. A rule that is a function needs the whole row, so it is not used on totals */
const tone=(c,v,r,total)=>{const k=c?.[2];if(!k||v==null||v==='')return 0;if(typeof k==='function')return total?0:({up:1,dn:2})[k(r.src||r)]||0;if(typeof v!=='number'||Math.abs(v)<(c[1]==='p'?.005:.5))return 0;return k==='dn'||v<0?2:1};
const enc=new TextEncoder(),X=s=>String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const col=i=>i<26?String.fromCharCode(65+i):col(Math.floor(i/26)-1)+String.fromCharCode(65+i%26),serial=d=>Math.round(Date.parse(d+'T00:00Z')/864e5)+25569;
const ST={t:0,n:2,d:3,p:4,i:5},BOLD={t:6,n:7,d:6,p:6,i:8,m:6};
/* text is always written as text (inlineStr), so nothing that came from Odoo can run as a formula */
/* styles 0-8 are plain, 9-17 the same in green, 18-26 in red */
function cell(ref,v,t,bold,k=0){const st=(bold?BOLD[t]:ST[t]??0)+9*k;if(v==null||v==='')return t==='m'?cell(ref,month(''),'t',bold):bold?`<c r="${ref}" s="${st}"/>`:'';
  if((t==='n'||t==='p'||t==='i')&&typeof v==='number')return `<c r="${ref}" s="${st}"><v>${t==='p'?Math.round(v*1e4)/1e4:Math.round(v*100)/100}</v></c>`;
  if(t==='d'&&/^\d{4}-/.test(v))return `<c r="${ref}" s="${st}"><v>${serial(v)}</v></c>`;
  return `<c r="${ref}" t="inlineStr" s="${(bold?6:0)+9*k}"><is><t xml:space="preserve">${X(t==='m'&&/^\d{4}-/.test(v)?month(v):v)}</t></is></c>`}
function sheet(s){const n=s.cols.length,all=[...s.rows,...(s.foot?[s.foot]:[])],w=s.cols.map(([h,t],i)=>Math.min(60,Math.max(h.length+4,t==='n'?14:t==='d'?12:t==='m'?14:8,...all.map(r=>['t'].includes(t)?String(r[i]??'').length+2:0))));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((x,i)=>`<col min="${i+1}" max="${i+1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${s.cols.map(([h],i)=>`<c r="${col(i)}1" t="inlineStr" s="1"><is><t>${X(h)}</t></is></c>`).join('')}</row>${all.map((r,k)=>`<row r="${k+2}">${r.map((v,i)=>cell(col(i)+(k+2),v,s.foot&&k===all.length-1&&i===0?'t':s.cols[i][1],s.foot&&k===all.length-1,s.foot&&k===all.length-1&&i===0?0:tone(s.cols[i],v,r,s.foot&&k===all.length-1))).join('')}</row>`).join('')}</sheetData>${s.rows.length&&!s.plain?`<autoFilter ref="A1:${col(n-1)}${s.rows.length+1}"/>`:''}</worksheet>`}
const T=[...Array(256)].map((_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^n>>>1:n>>>1;return n>>>0}),crc=b=>{let c=~0;for(const x of b)c=T[(c^x)&255]^c>>>8;return ~c>>>0};
function zip(files){const out=[],dir=[];let at=0;const le=(...p)=>Uint8Array.from(p.flatMap(([v,n])=>[...Array(n)].map((_,i)=>v>>>8*i&255)));
  for(const [name,text] of files){const f=enc.encode(name),b=enc.encode(text),h=[[20,2],[0x800,2],[0,2],[0,2],[0x21,2],[crc(b),4],[b.length,4],[b.length,4],[f.length,2],[0,2]];
    out.push(le([0x04034b50,4],...h),f,b);dir.push(le([0x02014b50,4],[20,2],...h,[0,2],[0,2],[0,2],[0,4],[at,4]),f);at+=30+f.length+b.length}
  const size=dir.reduce((s,x)=>s+x.length,0),all=[...out,...dir,le([0x06054b50,4],[0,4],[files.length,2],[files.length,2],[size,4],[at,4],[0,2])],r=new Uint8Array(at+size+22);let p=0;for(const x of all){r.set(x,p);p+=x.length}return r}
/* sheets: [{name, cols, rows, foot}] -> the bytes of an .xlsx file, right to left */
function xlsx(sheets){const H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',M='http://schemas.openxmlformats.org/spreadsheetml/2006/main',O='http://schemas.openxmlformats.org/officeDocument/2006/relationships',N='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const xf=(num,font,fill)=>`<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>`;
  return zip([['[Content_Types].xml',`${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${N}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${N}styles+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="${N}worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels',`${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml',`${H}<workbook xmlns="${M}" xmlns:r="${O}"><sheets>${sheets.map((s,i)=>`<sheet name="${X(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels',`${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${O}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="${O}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml',`${H}<styleSheet xmlns="${M}"><numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0;[Red]\\-#,##0"/><numFmt numFmtId="165" formatCode="dd\\/mm\\/yyyy"/><numFmt numFmtId="166" formatCode="#,##0;\\-#,##0"/></numFmts><fonts count="6"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font>${['2F7A4E','9C4E3F'].map(c=>['','<b/>'].map(b=>`<font>${b}<sz val="11"/><color rgb="FF${c}"/><name val="Arial"/></font>`).join('')).join('')}</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1ECE5"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="27">${[0,1,2].map(k=>[[0,0,0],[0,1,2],[k?166:164,0,0],[165,0,0],[9,0,0],[1,0,0],[0,1,2],[k?166:164,1,2],[1,1,2]].map(([n,f,b])=>xf(n,f+2*k,b)).join('')).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sheets.map((s,i)=>[`xl/worksheets/sheet${i+1}.xml`,sheet(s)])])}
/* only the chosen columns */
const cut=(set,rows,on)=>{const k=set.cols.map((_,i)=>i).filter(i=>on.includes(i));return {cols:k.map(i=>set.cols[i]),rows:rows.map(r=>Object.assign(k.map(i=>r[i]),{src:r}))}};

/* ---------- PDF: every page is drawn on a canvas, so Hebrew comes out as on the screen ---------- */
const INK='#262E40',RED='#9C4E3F',GREEN='#2F7A4E',PW=842,PH=595,PM=30,Z=2.2;
const show=(v,t)=>v==null||v===''?t==='m'?month(''):'':t==='d'?/^\d{4}-/.test(v)?dmy(v):String(v):t==='m'?/^\d{4}-/.test(v)?month(v):String(v):typeof v==='number'?t==='p'?Math.round(v*100)+'%':(Math.round(v)<0?'\u2212':'')+Math.abs(Math.round(v)).toLocaleString('he-IL'):String(v);
function pdfFile(pages){const enc=new TextEncoder(),out=[],at=[];let n=0;const add=x=>{const b=typeof x==='string'?enc.encode(x):x;out.push(b);n+=b.length},obj=(...p)=>{at.push(n);add(at.length+' 0 obj\n');p.forEach(add);add('\nendobj\n')};
  add('%PDF-1.4\n');obj('<</Type/Catalog/Pages 2 0 R>>');obj(`<</Type/Pages/Kids[${pages.map((_,i)=>3+i*3+' 0 R').join(' ')}]/Count ${pages.length}>>`);
  pages.forEach((p,i)=>{const k=3+i*3,c=`q ${PW} 0 0 ${PH} 0 0 cm /I Do Q`;obj(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</XObject<</I ${k+2} 0 R>>>>/Contents ${k+1} 0 R>>`);obj(`<</Length ${c.length}>>stream\n${c}\nendstream`);
    obj(`<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpg.length}>>stream\n`,p.jpg,'\nendstream')});
  const x=n;add(`xref\n0 ${at.length+1}\n0000000000 65535 f \n${at.map(a=>String(a).padStart(10,'0')+' 00000 n \n').join('')}trailer<</Size ${at.length+1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);return new Blob(out,{type:'application/pdf'})}
/* the width of every column, and the largest font (9 down to 5.5) at which they fit on the page */
function layout(x,s,font){const W=PW-2*PM,all=[...s.rows,...(s.foot?[s.foot]:[])];
  for(let f=9;;f-=.5){x.font=font(f,1);const head=s.cols.map(([h])=>Math.max(...h.split(' ').map(w=>x.measureText(w).width))+9);x.font=font(f);
    const nat=s.cols.map(([h,t],i)=>Math.max(head[i],...all.map(r=>Math.min(400,x.measureText(show(r[i],t)).width+9)))),txt=s.cols.map(([,t])=>t==='t'),sum=a=>a.reduce((p,q)=>p+q,0);let w=[...nat],room=W-sum(nat);
    if(room<0){const fixed=sum(nat.filter((_,i)=>!txt[i])),ids=nat.map((_,i)=>i).filter(i=>txt[i]).sort((a,b)=>nat[a]-nat[b]);let left=W-fixed,k=ids.length;
      if(left/Math.max(k,1)<48+f*2&&f>5.5)continue;for(const i of ids){w[i]=Math.min(nat[i],Math.max(left/k,24));left-=w[i];k--}const z=sum(w);if(z>W+1){if(f>5.5)continue;w=w.map(v=>v*W/z)}}
    else{const k=txt.filter(Boolean).length;if(k)w=w.map((v,i)=>txt[i]?v+Math.min(room/k,60):v)}
    return {f,w}}}
function wrap(x,s,w){const out=[];for(const p of String(s).split('\n')){let l='';for(let q of p.split(/\s+/)){while(x.measureText(q).width>w){let k=q.length-1;while(k>1&&x.measureText(q.slice(0,k)).width>w)k--;if(l){out.push(l);l=''}out.push(q.slice(0,k));q=q.slice(k)}
    const t=l?l+' '+q:q;if(l&&x.measureText(t).width>w){out.push(l);l=q}else l=t}out.push(l)}while(out.length>1&&!out.at(-1))out.pop();return out}
/* parts: [{title, cols, rows, foot}] */
async function pdf({title,sub,foot,parts}){await document.fonts?.ready;const fam=getComputedStyle(document.body).fontFamily,font=(f,b)=>`${b?700:400} ${f}px ${fam}`,cv=document.createElement('canvas'),x=cv.getContext('2d'),W=PW-PM,done=[];cv.width=Math.round(PW*Z);cv.height=Math.round(PH*Z);let y=0,open=false;
  const text=(s,r,yy,f,c=INK,b=0,ltr=0)=>{x.font=font(f,b);x.fillStyle=c;x.direction=ltr?'ltr':'rtl';x.textAlign='right';x.textBaseline='alphabetic';x.fillText(s,r,yy)};
  const page=()=>{x.setTransform(Z,0,0,Z,0,0);x.fillStyle='#FFFFFF';x.fillRect(0,0,PW,PH);y=PM;open=true},close=async()=>{if(!open)return;text(`עמוד ${done.length+1} · ${foot}`,W,PH-14,8,'#5C6B89');const b=await new Promise(r=>cv.toBlob(r,'image/jpeg',.88));if(!b)throw new Error('הקובץ לא נוצר');done.push({w:cv.width,h:cv.height,jpg:new Uint8Array(await b.arrayBuffer())});open=false};
  page();x.fillStyle=INK;x.fillRect(0,0,PW,52);x.fillStyle=RED;x.fillRect(0,52,PW,3);text(title,W,33,18,'#FFFFFF',1);y=70;x.font=font(9);for(const s of sub)for(const l of wrap(x,s,PW-2*PM)){text(l,W,y,9,'#5C6B89');y+=13}
  for(const s of parts){const {f,w}=layout(x,s,font),lh=f*1.35,row=async(r,kind)=>{x.font=font(f,kind);const c=s.cols.map(([,t],i)=>{const l=wrap(x,kind===1?r[i]:show(r[i],kind===2&&i===0?'t':t),w[i]-8);return l.length>28?[...l.slice(0,27),'…']:l}),h=Math.max(...c.map(l=>l.length))*lh+5;
      if(y+h>PH-28){await close();page();if(kind!==1)await row(s.cols.map(q=>q[0]),1)}
      if(kind){x.fillStyle='#F1ECE5';x.fillRect(PM,y,PW-2*PM,h)}let r0=W;c.forEach((l,i)=>{const k=kind===1||kind===2&&i===0?0:tone(s.cols[i],r[i],r,kind===2),c1=k===1?GREEN:k===2||typeof r[i]==='number'&&r[i]<-.5&&kind!==1?RED:INK;l.forEach((q,n)=>text(q,r0-4,y+lh*(n+.85)+1,f,c1,kind?1:0,typeof r[i]==='number'));r0-=w[i]});y+=h;x.fillStyle='#D9DCE4';x.fillRect(PM,y-.5,PW-2*PM,.5)};
    if(y>PH-110){await close();page()}y+=8;text(s.title,W,y+10,12,RED,1);y+=18;await row(s.cols.map(q=>q[0]),1);for(const r of s.rows)await row(r,0);if(s.foot)await row(s.foot,2);y+=10}
  await close();return pdfFile(done)}

/* ---------- the window ---------- */
const CSS=`#xp{border:0;border-radius:12px;padding:20px 22px;width:min(560px,calc(100vw - 24px));max-width:none;max-height:calc(100dvh - 24px);overflow:auto;color:#262E40;background:#FFFFFF;font:inherit;font-size:16px;line-height:1.5;text-align:start;box-sizing:border-box}#xp *{box-sizing:border-box}#xp::backdrop{background:rgba(38,46,64,.5)}#xp h2{margin:0 0 12px;font-size:20px;color:inherit}
#xp .xf{display:block;margin:0 0 12px}#xp .xf>span{display:block;font-size:14px;color:#5C6B89;margin-bottom:3px}#xp select,#xp input[data-x]{font:inherit;color:inherit;width:100%;min-width:0;max-width:none;height:auto;margin:0;padding:8px 10px;border:1px solid rgba(92,107,137,.55);border-radius:8px;background:#FFFFFF}#xp .x2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}
#xp details{border:1px solid rgba(92,107,137,.55);border-radius:8px;padding:8px 10px;margin:0 0 12px}#xp summary{cursor:pointer;display:list-item}#xp .xo{max-height:190px;overflow:auto;margin-top:6px}#xp .xo label{display:flex;gap:8px;align-items:center;padding:4px 0;font-size:16px;color:inherit}#xp .xo input{width:18px;height:18px;margin:0;flex:none;accent-color:#5C6B89}
#xp p{color:#5C6B89;font-size:14px;margin:0 0 12px}#xp .xa{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}#xp .xa button{font:inherit;color:inherit;cursor:pointer;border-radius:8px;padding:8px 16px;border:1px solid rgba(92,107,137,.55);background:#FFFFFF}#xp .xa .go{background:#262E40;color:#FFFFFF;border-color:#262E40}#xp .xa .go:disabled{opacity:.45;cursor:default}#xp :focus-visible{outline:3px solid #7086A8;outline-offset:2px}`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
/* 5/1/27 or 05.01.2027 -> 2027-01-05; '' when empty, null when it is not a date */
const typed=s=>{s=s.trim();if(!s)return '';const m=s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4}|\d{2})$/);if(!m)return null;const d=`${m[3].length===2?'20'+m[3]:m[3]}-${m[2].padStart(2,0)}-${m[1].padStart(2,0)}`,t=new Date(d+'T00:00Z');return !isNaN(t)&&t.toISOString().slice(0,10)===d?d:null};
/* o = {title, sets, first, asof: text, notes: id => [[name, text]]} */
function open(o){let d=document.getElementById('xp');if(!d){const st=document.createElement('style');st.textContent=CSS;document.head.append(st);d=document.createElement('dialog');d.id='xp';d.dir='rtl';d.setAttribute('aria-labelledby','xph');document.body.append(d)}
  const S=Object.fromEntries(Object.entries(o.sets).map(([k,s])=>[k,{...s,rows:s.rows.map(r=>r.map((v,i)=>s.cols[i][1]==='t'?tidy(v):v))}])),q=s=>d.querySelector(s);let c;
  const start=id=>{c={id,from:'',to:'',pick:{},by:'',on:S[id].cols.map((_,i)=>i).filter(i=>!(S[id].hide||[]).includes(i))}},set=()=>S[c.id],rows=()=>filter(set(),c);
  const box=(dim,list)=>`<details data-dim="${dim}"><summary></summary><div class="xo">${list.map(([v,l,on])=>`<label><input type="checkbox" data-c="${dim}" value="${esc(v)}"${on?' checked':''}><span>${esc(l)}</span></label>`).join('')}</div></details>`;
  const ready=()=>c.from!==null&&c.to!==null&&c.on.length&&rows().length;
  function count(){const s=set();for(const e of d.querySelectorAll('[data-dim]')){const k=e.dataset.dim,n=k==='on'?c.on.length:(c.pick[k]||[]).length;e.firstChild.textContent=k==='on'?`עמודות: ${n} מתוך ${s.cols.length}`:`${s.cols[k][0]}: ${n?n+' נבחרו':'הכול'}`}
    d.querySelectorAll('.go').forEach(b=>b.disabled=!ready());if(c.from===null||c.to===null){q('#xn').textContent='התאריך לא תקין. כותבים יום/חודש/שנה, למשל 31/01/2027.';return}
    const r=rows(),z=summary(s,r,'').foot;q('#xn').textContent=!r.length?'אין שורות שמתאימות לבחירה.':!c.on.length?'צריך לבחור לפחות עמודה אחת.':[r.length===1?'שורה אחת':r.length.toLocaleString('he-IL')+' שורות',...s.sum.slice(0,3).map((k,i)=>`${s.cols[k][0]}: \u2066${show(z[i+2],'n')}\u2069`)].join(' · ')}
  function draw(){const s=set();d.innerHTML=`<h2 id="xph">ייצוא</h2><label class="xf"><span>מה לייצא</span><select data-x="id">${Object.entries(S).map(([k,v])=>`<option value="${k}"${k===c.id?' selected':''}>${esc(v.name)}</option>`).join('')}</select></label>
    ${s.when==null?'':`<div class="x2">${[['from','מתאריך'],['to','עד תאריך']].map(([k,l])=>`<label class="xf"><span>${l}</span><input data-x="${k}" inputmode="numeric" dir="ltr" placeholder="DD/MM/YYYY" maxlength="10" autocomplete="off"></label>`).join('')}</div><p>התקופה היא לפי "${esc(s.cols[s.when][0])}". אפשר להשאיר ריק.</p>`}
    ${s.dims.map(k=>box(k,[...new Set(s.rows.map(r=>r[k]??''))].sort((a,b)=>String(a).localeCompare(String(b),'he')).map(v=>[v,v||'ללא',0]))).join('')}${box('on',s.cols.map(([h],i)=>[i,h,c.on.includes(i)]))}
    <label class="xf"><span>סיכום לפי</span><select data-x="by"><option value="">בלי חלוקה, רק סה"כ</option>${s.dims.map(k=>`<option value="${k}">${esc(s.cols[k][0])}</option>`).join('')}${s.when==null?'':'<option value="month">חודש</option>'}</select></label>
    <p id="xn" aria-live="polite"></p><p>${esc(o.warn||'')} הקובץ לא מוגן בהרשאות: כל מי שמקבל אותו יכול לקרוא אותו.</p><div class="xa"><button type="button" class="go" id="xgo">הורדה לאקסל</button><button type="button" class="go" id="xpdf">הורדה ל-PDF</button><button type="button" id="xno">ביטול</button></div>`;
    q('#xno').onclick=()=>d.close();q('#xgo').onclick=()=>save('xlsx');q('#xpdf').onclick=()=>save('pdf');count()}
  d.onchange=e=>{const t=e.target,k=t.dataset.x;if(k==='id'){start(t.value);return draw()}
    if(k==='from'||k==='to'){c[k]=typed(t.value);if(c[k])t.value=dmy(c[k])}else if(k)c[k]=t.value;
    else if(t.dataset.c){const v=[...d.querySelectorAll(`[data-c="${t.dataset.c}"]:checked`)].map(i=>i.value);if(t.dataset.c==='on')c.on=v.map(Number);else c.pick[t.dataset.c]=v}count()};
  async function save(kind){const s=set(),r=rows(),by=c.by===''||c.by==='month'?c.by:+c.by,z=summary(s,r,by),n=new Date(),day=`${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,0)}-${String(n.getDate()).padStart(2,0)}`;
    const info=[['מה יוצא',s.name],['הנתונים',o.asof],...(s.when==null?[]:[['תקופה',c.from||c.to?`${c.from?'מ-'+dmy(c.from):''} ${c.to?'עד '+dmy(c.to):''}`.trim():'הכול']]),...s.dims.map(k=>[s.cols[k][0],(c.pick[k]||[]).map(v=>v||'ללא').join(', ')||'הכול']),...(s.key?[['צבעים',s.key]]:[]),...(o.notes?.(c.id)||[]),['לשימוש פנימי','הקובץ לא מוגן בהרשאות של הדשבורד. כל מי שמקבל אותו יכול לקרוא אותו.']];
    const file=`${o.title} - ${s.name} - ${dmy(day).replaceAll('/','-')}`.replace(/[\\/:*?"<>|]/g,'')+'.'+kind,main=cut(s,r,c.on);let b;
    d.querySelectorAll('.go').forEach(x=>x.disabled=true);q('#xn').textContent='הקובץ בהכנה…';
    try{if(kind==='xlsx')b=new Blob([xlsx([{name:'נתונים',...main},{name:'סיכום',...z,plain:true},{name:'על הייצוא',cols:[['פרט','t'],['ערך','t']],rows:info,plain:true}])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      else b=await pdf({title:`${o.title}: ${s.name}`,sub:info.slice(1,-1).filter(l=>l[1]!=='הכול').map(([k,v])=>k+': '+v),foot:'לשימוש פנימי',parts:[...(z.rows.length||s.sum.length?[{title:'סיכום',...z}]:[]),{title:'פירוט, '+(r.length===1?'שורה אחת':r.length.toLocaleString('he-IL')+' שורות'),...main}]});
      const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);d.close()}
    catch(e){count();q('#xn').textContent='הייצוא לא הצליח: '+e.message}}
  start(S[o.first]?o.first:Object.keys(S)[0]);draw();d.showModal()}
const E={open,filter,summary,xlsx,cut,month,tidy,typed,show,tone};if(typeof module!=='undefined')module.exports=E;else root.XP=E;
})(globalThis);
