/* ══════════════════════════════════════════════════════════════════════
   Logistique — fonctions d'un WMS (gestion d'entrepôt)
   plan et emplacements · réception et rangement guidé · moteur de tâches
   et terminal RF · vagues de préparation (FEFO, cheminement) · colisage et
   expédition · lots, DLC, quarantaine, traçabilité · inventaire tournant
   · réapprovisionnement du picking, classification ABC et slotting
   · retours clients. Données fictives.
   ══════════════════════════════════════════════════════════════════════ */
(function(){
const W = X.w = {loc:[],stk:[],lot:{},t:[],rec:[],vg:[],cpt:[],rma:[],col:[],n:{},sel:'',f:{type:'Tous',st:'Tous',op:'Tous'},lf:'Tous',
  prod:{'Lova Andry':{l:148,e:2,h:7.5},'Solo Rabary':{l:121,e:1,h:7},'Jean Rakoto':{l:96,e:3,h:6.5},'Hanta Rasolo':{l:84,e:1,h:6}},prec:{ok:440,tot:450}};
const ZONES = ['Réception','Réserve','Picking','Expédition','Quarantaine'];
const ZC = {Réception:'#455D9C',Réserve:'#575D8F',Picking:'#047857',Expédition:'#AA9E39',Quarantaine:'#BE123C'};
const OPS = ['Lova Andry','Solo Rabary','Jean Rakoto','Hanta Rasolo'];
const TYPES = ['Rangement','Picking','Réappro','Comptage'];
const TODAY = DATE_SYS.date();
const jd = d => Math.round((d-TODAY)/864e5);
const fd = d => d?String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear():'—';
const pd = s => { const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(s).trim()); if(!m) return null; const d=new Date(+m[3],+m[2]-1,+m[1]); return d.getMonth()===+m[2]-1?d:null; };
const addJ = n => new Date(TODAY.getTime()+n*864e5);
const hsh = s => [...s].reduce((a,c)=>a+c.charCodeAt(0),0);
const q1 = s => String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;');
const nid = (p,w) => p+'-'+String((W.n[p]=(W.n[p]||0)+1)+(w||0)).padStart(4,'0');
const alerte = (l,t,m,r) => DB.alertes.unshift({l:l,t:t,m:m,a:'à l\'instant',r:r,u:1});
const hh = () => DATE_SYS.jjmm+' '+heure();

/* ── Données : emplacements ── */
/* Emplacement WMS = emplacement du dépôt (Paramétrage › Dépôts, ext-depots.js) : dépôt, allée (code), travée (rack), niveau, position */
const DEPZ = {Picking:'DEP-VENTE',Réserve:'DEP-RESERVE',Réception:'DEP-RESERVE',Expédition:'DEP-RESERVE',Quarantaine:'DEP-QUAR'};
const mkLoc = (id,zone,all,rack,niv,cap) => W.loc.push({id:id,zone:zone,all:id.split('-')[0],rack:rack,niv:niv,pos:1,cap:cap,bloque:false,dep:DEPZ[zone]||'DEP-RESERVE'});
['A','B','C'].forEach(a=>{ for(let r=1;r<=5;r++) for(let n=1;n<=3;n++) mkLoc('R'+a+'-'+String(r).padStart(2,'0')+'-'+n,'Réserve',a,r,n,400); });
for(let r=1;r<=12;r++) for(let n=1;n<=2;n++) mkLoc('PK-'+String(r).padStart(2,'0')+'-'+n,'Picking','P',r,n,120);
[1,2,3].forEach(i=>{ mkLoc('Q-'+i,'Réception','Q',i,1,1500); mkLoc('EX-'+i,'Expédition','E',i,1,1500); }); [1,2].forEach(i=>mkLoc('QT-'+i,'Quarantaine','X',i,1,300));
const loc = id => W.loc.find(l=>l.id===id);
/* i-ème emplacement (1, 2, 3…) d'une zone, débloqué en priorité, ordonné dépôt › allée › travée › niveau › position ; tourne si i dépasse.
   Remplace les codes en dur (Q-3, EX-1, QT-1…) : les quais et la quarantaine suivent la structure paramétrée du dépôt. */
const zl = (z,i) => { const L=W.loc.filter(l=>l.zone===z).sort((a,b)=>a.dep.localeCompare(b.dep)||a.all.localeCompare(b.all)||a.rack-b.rack||a.niv-b.niv||(a.pos||1)-(b.pos||1)), ok=L.filter(l=>!l.bloque), P=ok.length?ok:L; return P.length?P[((i||1)-1)%P.length].id:null; };
const zlKo = z => { toast('Aucun emplacement « '+z+' »','Créez une allée de zone '+z+' dans Paramétrage › Dépôts','err'); return null; };
window.wmsZoneLoc = zl;
const rowsOf = id => W.stk.filter(r=>r.loc===id);
const qteOf = id => rowsOf(id).reduce((a,r)=>a+r.qte,0);
const art = r => ARTS().find(a=>a.r===r)||{r:r,d:r,c:'',cmup:0,pv:0,q:0,s:0,u:'U'};
const wart = () => ARTS().filter(a=>a.q>0&&a.r.indexOf('SRV')<0);
function addRow(l,a,lot,q){ const r=W.stk.find(x=>x.loc===l&&x.art===a&&x.lot===lot); if(r) r.qte+=q; else W.stk.push({loc:l,art:a,lot:lot,qte:q}); }
function takeRow(l,a,lot,q){ const r=W.stk.find(x=>x.loc===l&&x.art===a&&x.lot===lot); if(!r||r.qte<q) return false; r.qte-=q; if(r.qte<=0) W.stk.splice(W.stk.indexOf(r),1); return true; }
const depZ = z => ({Picking:'DEP-VENTE',Réserve:'DEP-RESERVE',Réception:'DEP-RESERVE',Expédition:'DEP-RESERVE',Quarantaine:'DEP-QUAR'})[z]||'DEP-RESERVE';
function erp(a,d,dep){ const f=ARTS().find(x=>x.r===a); if(f&&f.q!=null) f.q=Math.max(0,f.q+d);
  const m=DB.stkDep[a]=DB.stkDep[a]||{}, cel=k=>m[k]=m[k]||{re:0,en:0,so:0,rs:0};
  if(d>0){ cel(dep||'DEP-RESERVE').re+=d; return; } let reste=-d; (dep?[dep]:[]).concat(['DEP-VENTE','DEP-RESERVE','DEP-IVATO']).forEach(k=>{ if(reste<=0||!m[k]) return; const t=Math.min(m[k].re,reste); m[k].re-=t; reste-=t; }); }
const mvt = (type,doc,dep,a,q,op) => X.mvt.unshift([hh(),type,doc,dep,a,q,op||'WMS']);
const lotSt = l => (W.lot[l]||{}).statut||'Libre';
const lotDlc = l => (W.lot[l]||{}).dlc||null;
const perissable = a => ['Épicerie','Boissons','Hygiène'].includes(art(a).c);
const dispoLot = l => { const d=lotDlc(l); return lotSt(l)==='Libre'&&!(d&&jd(d)<0); };
const reserve = (l,a,lot) => W.t.filter(t=>t.st!=='Terminée'&&t.de===l&&t.art===a&&t.lot===lot).reduce((s,t)=>s+t.qte,0);
const libre = (l,a,lot) => { const r=W.stk.find(x=>x.loc===l&&x.art===a&&x.lot===lot); return r?r.qte-reserve(l,a,lot):0; };

/* ── Stock initial : picking, réserve (deux lots), lots proches de la DLC, quarantaine ── */
const resL = W.loc.filter(l=>l.zone==='Réserve'), pkL = W.loc.filter(l=>l.zone==='Picking');
const pickMin = a => Math.max(2,Math.round(a.s*.4)), pickMax = a => Math.max(6,Math.round(a.s*1.5));
wart().forEach((a,i)=>{ const h=hsh(a.r), per=perissable(a.r), num=a.r.replace(/\D/g,'');
  const la='L26-'+num+'-A', lb='L26-'+num+'-B'; let pk=Math.min(a.q,Math.max(1,Math.round(a.q*.35)));
  if(h%3===0) pk=Math.min(a.q,Math.max(1,Math.floor(pickMin(a)*.6)));
  const res=a.q-pk, r1=Math.ceil(res/2), r2=res-r1, dA=per?addJ(i===2?-5:i===4?12:25+h%90):null, dB=per?new Date(dA.getTime()+(90+h%60)*864e5):null;
  W.lot[la]={art:a.r,dlc:dA,statut:i===2?'Bloqué':'Libre',recu:'02/07/2026',fourn:'Fournisseur '+(h%3+1)}; W.lot[lb]={art:a.r,dlc:dB,statut:i===5?'Quarantaine':'Libre',recu:'30/07/2026',fourn:'Fournisseur '+(h%3+1)};
  if(pk) addRow(pkL[i%pkL.length].id,a.r,la,pk); if(r1) addRow(resL[(i*2)%resL.length].id,a.r,la,r1);
  if(r2) addRow(i===5?zl('Quarantaine',1):resL[(i*2+7)%resL.length].id,a.r,lb,r2); });

/* ── Aides : ABC, picking, suggestion de rangement ── */
const vendu = a => Math.max(1,Math.round(a.s*(3+(hsh(a.r)%9))+((X.tbVentesArt||{})[a.r]||0)));
function abc(){ const L=wart().map(a=>({a:a,v:vendu(a)*a.cmup})).sort((x,y)=>y.v-x.v), tot=L.reduce((s,x)=>s+x.v,0)||1; let c=0; const m={};
  L.forEach((x,i)=>{ c+=x.v; m[x.a.r]={cl:c-x.v<tot*.8?'A':c-x.v<tot*.95?'B':'C',rang:i,v:x.v,vendu:vendu(x.a)}; }); return m; }
const pkRows = a => W.stk.filter(r=>r.art===a&&loc(r.loc).zone==='Picking');
const pkQte = a => pkRows(a).reduce((s,r)=>s+r.qte,0);
const pkLoc = a => (pkRows(a)[0]||{}).loc||null;
function suggere(a,q){ const A=abc()[a]||{cl:'C'}, ok=l=>!l.bloque&&l.cap-qteOf(l.id)>=q;
  const art_=art(a), pk=pkLoc(a); if(pk&&!loc(pk).bloque&&pkQte(a)+q<=pickMax(art_)&&ok(loc(pk))) return {loc:pk,why:'Emplacement de picking sous le maximum'};
  const meme=W.loc.filter(l=>l.zone==='Réserve'&&ok(l)&&W.stk.some(r=>r.loc===l.id&&r.art===a))[0]; if(meme) return {loc:meme.id,why:'Regroupement avec le même article'};
  const libres=W.loc.filter(l=>l.zone==='Réserve'&&ok(l)&&!rowsOf(l.id).length).sort((x,y)=>x.rack-y.rack||x.niv-y.niv||x.all.localeCompare(y.all)); const e=A.cl==='C'?libres[libres.length-1]:libres[0];
  return e?{loc:e.id,why:'Emplacement libre adapté à la classe '+A.cl+(A.cl==='A'?' (proche, niveau bas)':A.cl==='C'?' (éloigné)':'')}:{loc:null,why:'Aucun emplacement libre'}; }
/* FEFO / FIFO : lots non bloqués, non périmés, du plus proche de la DLC au plus lointain. */
function alloc(a,q,fifo){ const c=W.stk.filter(r=>r.art===a&&['Picking','Réserve'].indexOf(loc(r.loc).zone)>=0&&dispoLot(r.lot)&&libre(r.loc,a,r.lot)>0)
    .sort((x,y)=>{ if(fifo) return (W.lot[x.lot].recu||'').localeCompare(W.lot[y.lot].recu||'')||x.lot.localeCompare(y.lot); const dx=lotDlc(x.lot)?lotDlc(x.lot).getTime():9e15, dy=lotDlc(y.lot)?lotDlc(y.lot).getTime():9e15; return dx-dy||(loc(x.loc).zone==='Picking'?-1:1); });
  const picks=[]; let reste=q; c.forEach(r=>{ if(reste<=0) return; const t=Math.min(reste,libre(r.loc,a,r.lot)); picks.push({loc:r.loc,lot:r.lot,qte:t}); reste-=t; }); return {picks:picks,manque:reste}; }
const rangPath = l => { const L=loc(l), z=L.zone==='Picking'?0:L.zone==='Réserve'?1:2, ai=[...String(L.all)].reduce((s,c)=>s*64+c.charCodeAt(0),0); return [z,ai,(ai%2?-1:1)*L.rack,L.niv*100+(L.pos||1)]; };
const cmpPath = (a,b) => { const x=rangPath(a),y=rangPath(b); for(let i=0;i<4;i++) if(x[i]!==y[i]) return x[i]-y[i]; return 0; };
function newTask(o){ const t=Object.assign({id:nid('TSK'),st:'À faire',prio:'Normale',op:OPS[W.t.length%OPS.length],h:hh()},o); W.t.push(t); return t; }

/* ── Réapprovisionnement du picking (min / max) ── */
function genReappro(){ let n=0; wart().forEach(a=>{ const q=pkQte(a.r), mn=pickMin(a); if(q>=mn||!pkLoc(a.r)) return;
    if(W.t.some(t=>t.type==='Réappro'&&t.art===a.r&&t.st!=='Terminée')) return;
    const need=pickMax(a)-q, al=W.stk.filter(r=>r.art===a.r&&loc(r.loc).zone==='Réserve'&&dispoLot(r.lot)&&libre(r.loc,a.r,r.lot)>0).sort((x,y)=>(lotDlc(x.lot)?lotDlc(x.lot).getTime():9e15)-(lotDlc(y.lot)?lotDlc(y.lot).getTime():9e15))[0];
    if(!al) return; newTask({type:'Réappro',ref:'Min '+mn+' / Max '+pickMax(a),art:a.r,lot:al.lot,qte:Math.min(need,libre(al.loc,a.r,al.lot)),de:al.loc,vers:pkLoc(a.r),prio:q===0?'Haute':'Normale'}); n++; }); return n; }

/* ── Réceptions attendues ── */
W.rec = [
  {id:'REC-0201',bc:'BC-2026-000089',fourn:'GRANDS MOULINS DAKAR',quai:zl('Réception',1),date:'14/08',st:'Attendue',l:[{a:'ART-00412',q:100},{a:'ART-01780',q:200}]},
  {id:'REC-0202',bc:'BC-2026-000091',fourn:'SOCIETE HUILERIE SOA',quai:zl('Réception',2),date:'15/08',st:'Attendue',l:[{a:'ART-00087',q:120},{a:'ART-01230',q:300}]},
  {id:'REC-0203',bc:'BC-2026-000092',fourn:'PAPETERIE OCEAN INDIEN',quai:zl('Réception',3),date:'17/08',st:'Attendue',l:[{a:'ART-02001',q:400}]}];
[['BC-2026-000091','SOCIETE HUILERIE SOA','12/08/2026'],['BC-2026-000092','PAPETERIE OCEAN INDIEN','13/08/2026']].forEach(x=>{ if(DB.achats.some(a=>a.n===x[0])) return; const r=W.rec.find(w=>w.bc===x[0]), bc=DB.achats.find(a=>a.n==='BC-2026-000089')||{}, ht=Math.round(r.l.reduce((q,l)=>q+art(l.a).cmup*l.q,0));
  DB.achats.push(Object.assign({},bc,{n:x[0],t:x[1],d:x[2],ht:ht,ttc:Math.round(ht*1.2),e:2,el:'Validé',rel:0})); });
W.n.REC=203; W.n.TSK=0; W.n.VAG=30; W.n.CPT=0; W.n.RMA=0; W.n.COL=0;

/* ── Vagues de préparation ── */
const livOk = n => { try{ return livDe(n); }catch(e){ return null; } };
function creerVague(ids,fifo,quai){ const livs=ids.map(livOk).filter(Boolean);
  const v={id:nid('VAG'),livs:livs.map(l=>l.n),quai:quai,fifo:!!fifo,st:'Libérée',lignes:[],h:hh(),colis:0};
  /* préparation par client et par document : chaque BL (ou commande) a ses propres lignes et ses propres tâches */
  const dk=l=>String(l.date||'').split('/').reverse().join('');
  livs.slice().sort((x,y)=>dk(x).localeCompare(dk(y))||String(x.cl).localeCompare(String(y.cl))||String(x.n).localeCompare(String(y.n))).forEach(l=>{ const L=[];
    l.l.forEach(x=>{ const r=alloc(x[0],x[1],fifo); r.picks.forEach(p=>{ const o={art:x[0],loc:p.loc,lot:p.lot,qte:p.qte,t:null,bl:l.n,cl:l.cl,dt:l.date,cmd:l.cmd||null}; o.t=newTask({type:'Picking',ref:v.id,bl:l.n,cl:l.cl,dt:l.date,cmd:l.cmd||null,art:x[0],lot:p.lot,qte:p.qte,de:p.loc,vers:quai,prio:'Normale'}).id; L.push(o); });
      if(r.manque>0) L.push({art:x[0],loc:null,lot:null,qte:r.manque,manque:true,bl:l.n,cl:l.cl,cmd:l.cmd||null}); });
    L.sort((x,y)=>x.loc&&y.loc?cmpPath(x.loc,y.loc):x.loc?-1:1); L.forEach(o=>v.lignes.push(o)); });
  v.lignes.forEach((l,i)=>l.seq=i+1);
  livs.forEach(l=>l.vague=v.id); W.vg.unshift(v); return v; }
creerVague(['BLV-2026-000318','BLV-2026-000319'],false,zl('Expédition',1));
X.liv.forEach(l=>{ if(l.st>=2||(l.tour&&((X.tour.find(t=>t.id===l.tour)||{}).st>=1))) l.pret=true; });
genReappro();
W.t.slice(0,3).forEach((t,i)=>{ t.op=OPS[i]; });
newTask({type:'Comptage',ref:'Plan classe A',art:'',qte:0,de:'—',vers:'—'});
const vgDe = id => W.vg.find(v=>v.id===id);
/* BL et clients concernés par une tâche (picking : livraisons de la vague qui contiennent l'article) */
function tacheBl(t){ if(t.type!=='Picking') return []; if(t.bl){ const l=livOk(t.bl); return l?[l]:[]; } const v=vgDe(t.ref); if(!v) return []; return v.livs.map(livOk).filter(l=>l&&l.l.some(x=>x[0]===t.art)); }
function majVague(v){ if(v.st==='Libérée'&&v.lignes.filter(l=>l.t).every(l=>W.t.find(t=>t.id===l.t).st==='Terminée')) v.st='Prête à emballer'; }

/* ── Exécution d'une tâche (terminal RF) ── */
function execTask(t){ const op=t.op, ok=takeRow(t.de,t.art,t.lot,t.qte);
  if(!ok) return false; addRow(t.vers,t.art,t.lot,t.qte); t.st='Terminée'; t.fin=hh(); const p=W.prod[op]||(W.prod[op]={l:0,e:0,h:0}); p.l++; p.h+=.05;
  if(t.type==='Rangement'||t.type==='Réappro') mvt('Transfert',t.id,'DEP-RESERVE',t.art,t.qte,op);
  if(t.type==='Picking'){ const v=vgDe(t.ref); if(t.bl&&W.t.filter(x=>x.type==='Picking'&&x.bl===t.bl).every(x=>x.st==='Terminée')){ const l=livOk(t.bl); if(l) l.prepare=true; } if(v) majVague(v); }
  if(t.type==='Rangement'){ const r=W.rec.find(x=>x.id===t.ref); if(r&&W.t.filter(x=>x.ref===r.id&&x.type==='Rangement').every(x=>x.st==='Terminée')) r.st='Terminée'; }
  return true; }
xmodal('w-rf',id=>{ const t=W.t.find(x=>x.id===id), a=art(t.art); return {s:'m',t:'Terminal RF · '+t.type+' '+t.id,b:
  '<div style="max-width:360px;margin:0 auto;border:5px solid #18244F;border-radius:20px;overflow:hidden"><div style="background:#18244F;color:#fff;padding:10px 14px"><b>'+t.type+'</b> · '+esc(t.ref)+(tacheBl(t).length?'<div style="font-size:12px;opacity:.85">'+tacheBl(t).map(l=>l.n+' · '+esc(l.cl)).join('<br>')+'</div>':'')+'<div style="font-size:12px;opacity:.85">'+esc(a.d)+' · lot '+esc(t.lot||'—')+' · <b>'+t.qte+'</b> '+esc(a.u||'U')+'</div></div>'
  +'<div style="padding:12px;background:#F5F7F9;color:#18244F"><div class="f"><label>1 · Aller à l\'emplacement <b>'+esc(t.de)+'</b> : scanner</label><input data-k="s1" placeholder="Code emplacement"></div>'
  +'<div class="f"><label>2 · Scanner l\'article</label><input data-k="s2" placeholder="Code article"></div><div class="f"><label>3 · Quantité prélevée</label><input class="num" data-k="s3" value=""></div>'
  +'<div class="f"><label>4 · Déposer à <b>'+esc(t.vers)+'</b> : scanner</label><input data-k="s4" placeholder="Code emplacement de destination"></div>'
  +'<div style="display:flex;gap:6px;flex-wrap:wrap">'+xbtn('Scanner (bons codes)','rfAuto(\''+id+'\')','s',1)+xbtn('Simuler une erreur','rfErr(\''+id+'\')','g',1)+'</div></div></div>',
  f:xpied(1,'rfOk(\''+id+'\')','Confirmer la tâche')}; });
window.rfAuto = id => { const t=W.t.find(x=>x.id===id), m=mb(); m.querySelector('[data-k=s1]').value=t.de; m.querySelector('[data-k=s2]').value=t.art; m.querySelector('[data-k=s3]').value=t.qte; m.querySelector('[data-k=s4]').value=t.vers; };
window.rfErr = id => { const t=W.t.find(x=>x.id===id), m=mb(); rfAuto(id); m.querySelector('[data-k=s1]').value=(W.loc.find(l=>l.id!==t.de&&l.zone===loc(t.de).zone)||{}).id||'XX-00'; };
window.rfOk = id => { const t=W.t.find(x=>x.id===id), m=mb(), g=k=>m.querySelector('[data-k='+k+']').value.trim().toUpperCase();
  if(g('s1')!==t.de.toUpperCase()){ toast('Emplacement incorrect','Vous êtes en « '+g('s1')+' » : rendez-vous en '+t.de,'err'); if(W.prod[t.op]) W.prod[t.op].e++; return; }
  if(g('s2')!==t.art.toUpperCase()){ toast('Article incorrect','Le code scanné ne correspond pas à '+t.art,'err'); return; }
  if(+g('s3')!==t.qte){ toast('Quantité différente','Quantité attendue : '+t.qte,'err'); return; }
  if(g('s4')!==t.vers.toUpperCase()){ toast('Destination incorrecte','Déposez en '+t.vers,'err'); return; }
  if(!execTask(t)){ toast('Stock insuffisant','Le stock de l\'emplacement a changé','err'); return; }
  xfin(['Tâche terminée',t.id+' · '+t.qte+' × '+art(t.art).d+' → '+t.vers]); };
window.wRf = id => modal('w-rf',id);
window.wExecAuto = id => { const t=W.t.find(x=>x.id===id); if(execTask(t)){ render(); toast('Tâche exécutée',t.id); } else toast('Stock insuffisant','Impossible d\'exécuter','err'); };
window.wAssign = (id,op) => { const t=W.t.find(x=>x.id===id); t.op=op; render(); toast('Tâche assignée',t.id+' → '+op); };
window.wPrio = (id,p) => { W.t.find(x=>x.id===id).prio=p; render(); };
window.wF = (k,v) => { W.f[k]=v; render(); };
window.wLf = v => { W.lf=v; render(); };

/* ── Écrans : helpers ── */
const occMap = () => { const m={}; W.stk.forEach(r=>m[r.loc]=(m[r.loc]||0)+r.qte); return m; };
const hb = (items,suf) => { const mx=Math.max(1,...items.map(i=>i.v)); return items.map(i=>'<div style="margin-bottom:9px"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px"><span>'+esc(i.l)+'</span><b class="mini" style="color:var(--ink)">'+(i.t||F(Math.round(i.v))+(suf||''))+'</b></div><div class="bar"><i style="width:'+(i.v/mx*100).toFixed(1)+'%;background:'+(i.c||'var(--accent)')+'"></i></div></div>').join(''); };
const stT = s => xb(s,{'À faire':'n','En cours':'w','Terminée':'o'}[s]||'n');
const pri = p => p==='Haute'?xb('Haute','d'):p==='Basse'?xb('Basse','n'):'Normale';
const dlcB = l => { const d=lotDlc(l); if(!d) return '<span class="mini">sans DLC</span>'; const j=jd(d); return fd(d)+' '+(j<0?xb('périmé','d'):j<30?xb(j+' j','w'):'<span class="mini">'+j+' j</span>'); };
const vgBadge = s => xb(s,{'Libérée':'i','Prête à emballer':'w','Emballée':'w','Expédiée':'o'}[s]||'n');
const MEN = [['Tableau de bord entrepôt','/logistique/wms'],['Plan de l\'entrepôt','/logistique/entrepot'],['Réception et rangement','/logistique/rangement'],['Tâches et terminal RF','/logistique/taches'],['Vagues de préparation','/logistique/vagues'],['Lots, DLC et traçabilité','/logistique/lots'],['Retours clients','/logistique/retours']];
(function(){ const l=NAV.find(n=>n.id==='logi'); if(!l) return; const P='/logistique/';
  const E=(k,r,ex)=>[k,P+r,(ex||[]).map(x=>P+x)];
  l.sub=[E('Zones et circuits','zones'),E('Véhicules','vehicules'),E('Conducteurs','conducteurs',['collaborateurs']),
    E('Commandes et livraisons','livraisons',['retours','dispatch','capacite']),
    E('Entrepôt (WMS)','wms',['entrepot','rangement','taches','vagues','lots']),
    E('Chargement et sécurité','picking'),E('Encaissement','encaissements',['recouvrement']),E('Paramètres de livraison','parametres')]; l.r=P+'livraisons'; })();
const diffErp = () => wart().filter(a=>W.stk.filter(r=>r.art===a.r).reduce((s,r)=>s+r.qte,0)!==a.q);

/* 1 · Tableau de bord entrepôt */
xscr('/logistique/wms','Tableau de bord entrepôt',['Logistique','Tableau de bord entrepôt'],'STOCK_CONSULTATION',()=>{
  const O=occMap(), zs=ZONES.map(z=>{ const L=W.loc.filter(l=>l.zone===z); return {z:z,cap:L.reduce((s,l)=>s+l.cap,0),oc:L.reduce((s,l)=>s+(O[l.id]||0),0),n:L.length}; });
  const cap=zs.reduce((s,x)=>s+x.cap,0), oc=zs.reduce((s,x)=>s+x.oc,0), ouv=W.t.filter(t=>t.st!=='Terminée'), lotsW=Object.keys(W.lot).filter(l=>W.stk.some(r=>r.lot===l)&&(lotSt(l)!=='Libre'||(lotDlc(l)&&jd(lotDlc(l))<30)));
  const sous=wart().filter(a=>pkLoc(a.r)&&pkQte(a.r)<pickMin(a)), ecarts=diffErp(), recs=W.rec.filter(r=>r.st!=='Terminée'), prec=(W.prec.ok/W.prec.tot*100);
  const alertes=[].concat(sous.slice(0,4).map(a=>['w','Picking sous le minimum : '+a.d+' ('+pkQte(a.r)+' / min '+pickMin(a)+')','/logistique/taches']),
    lotsW.slice(0,4).map(l=>[lotSt(l)!=='Libre'?'d':'w','Lot '+l+' ('+art(W.lot[l].art).d+') : '+(lotSt(l)!=='Libre'?lotSt(l).toLowerCase():'DLC dans '+jd(lotDlc(l))+' j'),'/logistique/lots']),
    ecarts.slice(0,3).map(a=>['i','Écart WMS / ERP : '+a.d+' (ERP '+a.q+' · WMS '+W.stk.filter(r=>r.art===a.r).reduce((s,r)=>s+r.qte,0)+')','/logistique/comptage']),
    X.liv.filter(l=>l.tour&&l.st===1&&!l.pret&&!l.vague).map(l=>['w','Livraison planifiée sans préparation : '+l.n+' ('+l.tour+')','/logistique/picking']),recs.slice(0,2).map(r=>['i','Réception '+r.id+' '+(r.st==='Attendue'?'attendue le '+r.date:r.st.toLowerCase())+' · '+r.fourn,'/logistique/rangement']));
  return xgrid(xkpi('Taux d\'occupation',FQ(Math.round(oc/cap*1000)/10),'%',F(oc)+' / '+F(cap)+' unités')+xkpi('Tâches ouvertes',ouv.length,'',ouv.filter(t=>t.prio==='Haute').length+' prioritaire(s)')
    +xkpi('Réceptions à traiter',recs.length,'',recs.filter(r=>r.st==='Attendue').length+' attendue(s)')+xkpi('Lots à surveiller',lotsW.length,'','DLC < 30 j, bloqués ou en quarantaine')
    +xkpi('Précision d\'inventaire',FQ(Math.round(prec*10)/10),'%','objectif 99 %')+xkpi('Livraisons à préparer',X.liv.filter(l=>l.st===1&&!l.pret&&!l.vague).length,'',X.liv.filter(l=>l.st===1&&!l.pret&&!l.vague&&l.tour).length+' déjà planifiée(s) · '+W.vg.filter(v=>v.st!=='Expédiée').length+' vague(s) en cours')
    +xkpi('Picking sous le minimum',sous.length,'','à réapprovisionner')+xkpi('Écarts WMS / ERP',ecarts.length,'','article(s) à rapprocher')
    +xcard('Occupation par zone',hb(zs.map(x=>({l:x.z+' ('+x.n+' empl.)',v:x.cap?x.oc/x.cap*100:0,t:FQ(Math.round(x.oc/(x.cap||1)*1000)/10)+' %',c:ZC[x.z]}))),'c4')
    +xcard('Tâches ouvertes par type',hb(TYPES.map(t=>({l:t,v:ouv.filter(x=>x.type===t).length,t:ouv.filter(x=>x.type===t).length+' tâche(s)',c:'var(--info)'}))),'c4')
    +xcard('Productivité des opérateurs',xtable(['Opérateur','>Lignes','>Lignes/h','>Erreurs'],Object.keys(W.prod).map(o=>{ const p=W.prod[o]; return [esc(o),p.l,FQ(Math.round(p.l/p.h*10)/10),p.e]; }),'<span>Cumul de la semaine</span>'),'c4')
    +xcard('Alertes de l\'entrepôt',alertes.length?alertes.map(a=>'<div style="display:flex;gap:8px;align-items:center;padding:5px 0;border-bottom:1px solid var(--line);font-size:12.5px">'+xb(a[0]==='d'?'Urgent':a[0]==='w'?'À traiter':'Info',a[0])+'<span style="flex:1">'+esc(a[1])+'</span><a href="#'+a[2]+'">Ouvrir</a></div>').join(''):'<div class="mini">Aucune alerte.</div>','c8')
    +xcard('Flux du jour',[['Réceptions reçues',W.rec.filter(r=>r.st!=='Attendue').length],['Rangements terminés',W.t.filter(t=>t.type==='Rangement'&&t.st==='Terminée').length],['Lignes préparées',W.t.filter(t=>t.type==='Picking'&&t.st==='Terminée').length],['Vagues expédiées',W.vg.filter(v=>v.st==='Expédiée').length],['Retours traités',W.rma.filter(r=>r.dec).length]].map(x=>'<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line)"><span>'+x[0]+'</span><b>'+x[1]+'</b></div>').join(''),'c4'));
},{sub:'Occupation, tâches, lots à surveiller, précision d\'inventaire et productivité',acts:()=>xbtn('Terminal RF',"go('/logistique/taches')",'p')});

/* 2 · Plan de l'entrepôt */
/* Plan générique : dépôt › zone › allée ; travées de gauche à droite, niveaux de bas en haut, positions côte à côte */
function plan(){ const O=occMap(), CW=34,CH=22; let g='', y=6, W_=640;
  const cell=(l,x,yy,w,h)=>{ const p=Math.min(1,(O[l.id]||0)/l.cap), sel=W.sel===l.id; const col=l.bloque?'#D6D9E0':'rgba(46,158,91,'+(.12+p*.7).toFixed(2)+')';
    return '<g style="cursor:pointer" onclick="W.sel=\''+l.id+'\';render()"><rect x="'+x+'" y="'+yy+'" width="'+(w-2)+'" height="'+(h-2)+'" rx="3" fill="'+(l.zone==='Réserve'||l.zone==='Picking'?col:ZC[l.zone]+'33')+'" stroke="'+(sel?'#111':l.bloque?'#999':ZC[l.zone])+'" stroke-width="'+(sel?2.5:1)+'"/><text x="'+(x+(w-2)/2)+'" y="'+(yy+(h-2)/2+3.5)+'" text-anchor="middle" font-size="8.5" fill="#222">'+(l.bloque?'✕':Math.round(p*100)+'%')+'</text><title>'+l.id+' · '+(O[l.id]||0)+'/'+l.cap+(l.bloque?' · bloqué':'')+'</title></g>'; };
  const df=W.f.dep||'Tous', deps=[...new Set(W.loc.map(l=>l.dep))].filter(d=>df==='Tous'||d===df);
  deps.forEach(d=>{ const dd=(DB.depots||[]).find(x=>x.c===d);
    g+='<text x="2" y="'+(y+12)+'" font-size="12.5" font-weight="800" fill="#1b2559">'+esc(d+(dd?' · '+dd.n:''))+'</text>'; y+=22;
    ZONES.forEach(z=>{ const LZ=W.loc.filter(l=>l.dep===d&&l.zone===z); if(!LZ.length) return;
      g+='<text x="6" y="'+(y+10)+'" font-size="11" font-weight="700" fill="'+ZC[z]+'">'+z+'</text>'; y+=16;
      [...new Set(LZ.map(l=>l.all))].forEach(a=>{ const LA=LZ.filter(l=>l.all===a), mT=Math.max(...LA.map(l=>l.rack)), mN=Math.max(...LA.map(l=>l.niv)), mP=Math.max(...LA.map(l=>l.pos||1));
        const cw=mN===1&&mP===1?88:CW, tw=cw*mP+6;
        g+='<text x="6" y="'+(y+CH*mN/2+4)+'" font-size="10" font-weight="700">'+esc(a)+'</text>';
        for(let t=1;t<=mT;t++) for(let n=mN;n>=1;n--) for(let p=1;p<=mP;p++){ const l=LA.find(x=>x.rack===t&&x.niv===n&&(x.pos||1)===p); if(l) g+=cell(l,34+(t-1)*tw+(p-1)*cw,y+(mN-n)*CH,cw,CH); }
        W_=Math.max(W_,34+mT*tw+6); y+=CH*mN+10; }); });
    y+=8; });
  if(!deps.length) return '<div class="mini">Aucun dépôt géré par le WMS. Activez « Géré par le WMS » sur un dépôt dans <a href="#/parametrage/depots">Paramétrage › Dépôts</a>.</div>';
  return '<div style="overflow:auto"><svg viewBox="0 0 '+W_+' '+y+'" style="width:100%;min-width:'+Math.min(W_,900)+'px;height:auto">'+g+'</svg></div><div class="mini">Par dépôt, zone et allée : travées de gauche à droite, niveaux de bas en haut, positions côte à côte · teinte verte : remplissage · ✕ bloqué · cliquez pour voir le contenu. Structure paramétrée dans <a href="#/parametrage/depots">Paramétrage › Dépôts</a>.</div>'; }
xscr('/logistique/entrepot','Plan de l\'entrepôt et emplacements',['Logistique','Plan de l\'entrepôt'],'STOCK_CONSULTATION',()=>{
  const l=loc(W.sel), O=occMap();
  const det=l?'<div class="mini" style="margin-bottom:8px">'+esc(l.dep)+' · '+esc(l.zone)+' · allée '+esc(l.all)+' · travée '+l.rack+' · niveau '+l.niv+' · position '+(l.pos||1)+' · capacité '+l.cap+' unités'+(l.bloque?' · '+xb('bloqué','d'):'')+'</div>'
      +xtable(['Article','Lot','DLC','>Qté'],rowsOf(l.id).map(r=>[esc(art(r.art).d),esc(r.lot),dlcB(r.lot),r.qte]),'<span>'+(O[l.id]||0)+' / '+l.cap+' unités ('+Math.round((O[l.id]||0)/l.cap*100)+' %)</span>')
      +'<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">'+xbtn(l.bloque?'Débloquer':'Bloquer l\'emplacement','wLocBloque(\''+l.id+'\')','s',1)+xbtn('Modifier la capacité','modal(\'w-cap\',\''+l.id+'\')','s',1)+'</div>':'<div class="mini">Sélectionnez un emplacement sur le plan.</div>';
  const zf=W.f.zone||'Tous', df=W.f.dep||'Tous', L=W.loc.filter(x=>(zf==='Tous'||x.zone===zf)&&(df==='Tous'||x.dep===df));
  return xgrid(xkpi('Emplacements',W.loc.length,'',ZONES.length+' zones')+xkpi('Vides',W.loc.filter(x=>!(O[x.id]>0)&&x.zone!=='Quarantaine').length,'','disponibles pour le rangement')+xkpi('Pleins (≥ 90 %)',W.loc.filter(x=>(O[x.id]||0)/x.cap>=.9).length,'','')+xkpi('Bloqués',W.loc.filter(x=>x.bloque).length,'','exclus du rangement')
    +xcard('Plan (vue de dessus)',plan(),'c8')+xcard(l?'Emplacement '+esc(l.id):'Détail de l\'emplacement',det,'c4')
    +xcard('Liste des emplacements','<div class="filters">'+xsel([['Tous','Tous les dépôts']].concat([...new Set(W.loc.map(x=>x.dep))].map(d=>[d,d])),df,'wF(\'dep\',this.value)','200px')+xsel([['Tous','Toutes les zones']].concat(ZONES.map(z=>[z,z])),zf,'wF(\'zone\',this.value)','200px')+'</div>'
      +xtable(['Emplacement','Dépôt','Zone','Allée','>Travée','>Niveau','>Position','>Capacité','>Occupé','Contenu'],L.map(x=>[ '<a href="javascript:void 0" onclick="W.sel=\''+x.id+'\';render()"><b>'+x.id+'</b></a>',x.dep,x.zone,x.all,x.rack,x.niv,x.pos||1,x.cap,(O[x.id]||0),rowsOf(x.id).map(r=>esc(art(r.art).d)).filter((v,i,a)=>a.indexOf(v)===i).join(', ')||'<span class="mini">vide</span>']),'<span>'+L.length+' emplacement(s)</span>'),'c12'));
},{sub:'Dépôts, zones, allées, travées, niveaux et positions ; remplissage et blocage des emplacements',acts:()=>xsel([['Tous','Plan : tous les dépôts']].concat([...new Set(W.loc.map(x=>x.dep))].map(d=>[d,'Plan : '+d])),W.f.dep||'Tous','wF(\'dep\',this.value)','220px')+' '+xbtn('Structurer les emplacements',"go('/parametrage/depots')",'p')});
window.W = W;
window.wLocBloque = id => { const l=loc(id); l.bloque=!l.bloque; render(); toast(l.bloque?'Emplacement bloqué':'Emplacement débloqué',id+(l.bloque?' : exclu des suggestions de rangement':'')); };
xmodal('w-cap',id=>({s:'s',t:'Capacité · '+id,b:fld('Capacité (unités)',loc(id).cap,{req:1,num:1,k:'c'}),f:xpied(1,'wCapOk(\''+id+'\')','Enregistrer')}));
window.wCapOk = id => { const c=Math.round(xnum(mb().querySelector('[data-k=c]').value)), oc=qteOf(id); if(!(c>0)){ toast('Capacité invalide','Valeur positive','err'); return; } if(c<oc){ toast('Capacité insuffisante','L\'emplacement contient déjà '+oc+' unités','err'); return; } loc(id).cap=c; xfin(['Capacité modifiée',id+' · '+c+' unités']); };

/* 3 · Réception, contrôle et rangement guidé */
xscr('/logistique/rangement','Réception et rangement guidé',['Logistique','Réception et rangement'],'STOCK_CONSULTATION',()=>{
  const tr=W.t.filter(t=>t.type==='Rangement');
  return xgrid(xcard('Réceptions attendues et en cours',xtable(['Réception','Bon de commande','Fournisseur','Quai','Date','Lignes','Statut',''],W.rec.map(r=>[ '<b>'+r.id+'</b>',r.bc,esc(r.fourn),r.quai,r.date,r.l.map(x=>esc(art(x.a).d)+' × '+x.q).join('<br>'),xb(recAttente(r)?'Validation achats':r.st,{Attendue:'i','Validation achats':'n','À ranger':'w',Terminée:'o','En quarantaine':'d'}[r.st]||'n'),r.st==='Attendue'?(recAttente(r)?'<a href="#/achats/reception-bc">Valider côté Achats</a>':xbtn('Réceptionner','modal(\'w-rec\',\''+r.id+'\')','p',1)):'']),'<span>Le contrôle crée les lots et les DLC, puis génère les tâches de rangement</span>'),'c12')
    +xcard('Rangement guidé (suggestions d\'emplacement)',tr.length?xtable(['Tâche','Article','Lot','>Qté','De','Vers (suggéré)','Règle appliquée','Opérateur','Statut',''],tr.map(t=>['<span class="mono">'+t.id+'</span>',esc(art(t.art).d),esc(t.lot),t.qte,t.de,'<b>'+esc(t.vers)+'</b>',esc(t.why||''),esc(t.op),stT(t.st),t.st!=='Terminée'?xbtn('Terminal RF','wRf(\''+t.id+'\')','s',1):''])):'<div class="mini">Aucun rangement en cours : réceptionnez une commande.</div>','c12'));
},{sub:'Réception sur quai, contrôle qualité, création des lots et rangement guidé par règles'});
xmodal('w-rec',id=>{ const r=W.rec.find(x=>x.id===id); return {s:'l',t:'Réception '+r.id+' · '+r.fourn,b:
  '<div class="frow fr2"><div class="f"><label>Quai de réception</label><select data-k="qu">'+W.loc.filter(l=>l.zone==='Réception').map(l=>'<option'+(l.id===r.quai?' selected':'')+'>'+l.id+'</option>').join('')+'</select></div><div class="f"><label>Bon de commande</label><input value="'+r.bc+'" readonly></div></div>'
  +xtable(['Article','>Attendu','Reçu','Lot','DLC (jj/mm/aaaa)','Conforme'],r.l.map((x,i)=>[esc(art(x.a).d),x.q,'<input class="num" data-k="q'+i+'" value="'+x.q+'" style="width:80px">','<input data-k="l'+i+'" value="L26-'+x.a.replace(/\D/g,'')+'-N" style="width:130px">',perissable(x.a)?'<input data-k="d'+i+'" placeholder="jj/mm/aaaa" style="width:120px">':'<span class="mini">sans DLC</span>','<input type="checkbox" data-k="c'+i+'" checked>']))
  +xnote('Un article non conforme part en quarantaine. Les DLC sont obligatoires pour les produits périssables.','i'),f:xpied(1,'wRecOk(\''+id+'\')','Valider la réception')}; });
window.wRecOk = id => { const r=W.rec.find(x=>x.id===id), m=mb(), g=k=>m.querySelector('[data-k='+k+']'), lines=[];
  for(let i=0;i<r.l.length;i++){ const x=r.l[i], q=Math.round(xnum(g('q'+i).value)), lot=g('l'+i).value.trim(), dd=g('d'+i)?g('d'+i).value.trim():'', ok=g('c'+i).checked;
    if(!(q>=0)){ toast('Quantité invalide',art(x.a).d,'err'); return; } if(!lot){ toast('Lot obligatoire',art(x.a).d,'err'); return; }
    let d=null; if(perissable(x.a)&&q>0){ d=pd(dd); if(!d){ toast('DLC obligatoire',art(x.a).d+' : format jj/mm/aaaa','err'); return; } if(jd(d)<0){ toast('Produit périmé',art(x.a).d+' : DLC dépassée','err'); return; } }
    lines.push({a:x.a,q:q,lot:lot,d:d,ok:ok}); }
  const quai=g('qu').value; let rang=0, quar=0;
  lines.forEach(L=>{ if(!L.q) return; W.lot[L.lot]=W.lot[L.lot]||{art:L.a,dlc:L.d,statut:L.ok?'Libre':'Quarantaine',recu:DATE_SYS.fr,fourn:r.fourn};
    if(L.ok){ addRow(quai,L.a,L.lot,L.q); const s=suggere(L.a,L.q); newTask({type:'Rangement',ref:r.id,art:L.a,lot:L.lot,qte:L.q,de:quai,vers:s.loc||'—',why:s.why,prio:'Normale'}); rang++; }
    else { addRow(zl('Quarantaine',2)||zl('Réception',1),L.a,L.lot,L.q); quar++; } erp(L.a,L.q); mvt('Réception',r.bc,'DEP-RESERVE',L.a,L.q,'WMS'); });
  const bcd=DB.achats.find(a=>a.n===r.bc); if(bcd){ const tot=r.l.every(x=>{ const L=lines.find(y=>y.a===x.a); return L&&L.q>=x.q; }); bcd.el=tot?'Réceptionné':'Partiel'; bcd.e=tot?2:3; }
  alerte(1,'Entrepôt : réception à ranger',r.id+' · '+rang+' ligne(s) à ranger'+(quar?' · '+quar+' en quarantaine':''),'/logistique/rangement');
  r.st=rang?'À ranger':quar?'En quarantaine':'Terminée'; xfin(['Réception validée',rang+' ligne(s) à ranger'+(quar?' · '+quar+' en quarantaine':'')]); };

/* 4 · Tâches et terminal RF */
xscr('/logistique/taches','Tâches et terminal RF',['Logistique','Tâches et terminal RF'],'STOCK_CONSULTATION',()=>{
  const f=W.f, L=W.t.filter(t=>(f.type==='Tous'||t.type===f.type)&&(f.st==='Tous'||t.st===f.st)&&(f.op==='Tous'||t.op===f.op)&&(!f.q||sansAccent(tacheBl(t).map(l=>l.n+' '+l.cl).join(' ')+' '+t.ref+' '+t.id).toLowerCase().indexOf(sansAccent(f.q).toLowerCase())>=0)).sort((a,b)=>(a.st==='Terminée')-(b.st==='Terminée')||(b.prio==='Haute')-(a.prio==='Haute')||String(a.dt||'9').split('/').reverse().join('').localeCompare(String(b.dt||'9').split('/').reverse().join('')));
  return '<div class="filters" style="gap:8px">'+xsel([['Tous','Tous les types']].concat(TYPES.map(t=>[t,t])),f.type,'wF(\'type\',this.value)','160px')+xsel([['Tous','Tous les statuts'],'À faire','Terminée'],f.st,'wF(\'st\',this.value)','160px')+xsel([['Tous','Tous les opérateurs']].concat(OPS.map(o=>[o,o])),f.op,'wF(\'op\',this.value)','180px')+'<input placeholder="N° BL, client, vague… (Entrée)" value="'+esc(f.q||'')+'" style="width:240px" onkeydown="if(event.key===\'Enter\')wF(\'q\',this.value)">'+'</div>'
   +xgrid(xkpi('À faire',W.t.filter(t=>t.st==='À faire').length,'','')+xkpi('Prioritaires',W.t.filter(t=>t.st!=='Terminée'&&t.prio==='Haute').length,'','')+xkpi('Terminées',W.t.filter(t=>t.st==='Terminée').length,'','aujourd\'hui')+xkpi('Opérateurs actifs',OPS.length,'','')
    +xcard('File de tâches',xtable(['Tâche','Type','Référence','N° BL','Client','Livraison prévue','Article','Lot','>Qté','De','Vers','Priorité','Opérateur','Statut',''],L.map(t=>{ const B=tacheBl(t); return ['<span class="mono" style="white-space:nowrap">'+t.id+'</span>',t.type,esc(t.ref||''),B.length?B.map(l=>'<b class="mono" style="white-space:nowrap">'+l.n+'</b>'+(l.cmd?'<br><span class="mini">'+l.cmd+'</span>':'')).join('<br>'):'<span class="mini">—</span>',B.length?B.map(l=>esc(l.cl)).join('<br>'):'<span class="mini">—</span>',B.length?B.map(l=>esc(l.date||'')).join('<br>'):'<span class="mini">—</span>',esc(t.art?art(t.art).d:'—'),'<span style="white-space:nowrap">'+esc(t.lot||'—')+'</span>',t.qte||'','<span style="white-space:nowrap">'+t.de+'</span>','<span style="white-space:nowrap">'+t.vers+'</span>',
      t.st==='Terminée'?pri(t.prio):'<select onchange="wPrio(\''+t.id+'\',this.value)" style="width:90px">'+['Haute','Normale','Basse'].map(p=>'<option'+(p===t.prio?' selected':'')+'>'+p+'</option>').join('')+'</select>',
      t.st==='Terminée'?esc(t.op):'<select onchange="wAssign(\''+t.id+'\',this.value)" style="width:120px">'+OPS.map(o=>'<option'+(o===t.op?' selected':'')+'>'+o+'</option>').join('')+'</select>',stT(t.st),
      t.st==='Terminée'?'<span class="mini">'+t.fin+'</span>'+(t.type==='Picking'?' '+xbtn('Annuler le picking','modal(\'w-annul\',\''+t.id+'\')','g',1):''):t.type==='Comptage'?'<a href="#/logistique/comptage">Ouvrir le comptage</a>':xbtn('Terminal RF','wRf(\''+t.id+'\')','p',1)+' '+xbtn('Exécuter','wExecAuto(\''+t.id+'\')','g',1)]; }),'<span>'+L.length+' tâche(s) · le terminal RF contrôle les scans emplacement, article, quantité puis destination</span>'),'c12'));
},{sub:'Rangement, picking, réapprovisionnement et comptage : file de tâches, priorités, opérateurs et scans'});

/* 5 · Vagues de préparation, colisage, expédition */
xscr('/logistique/vagues','Vagues de préparation et expédition',['Logistique','Vagues de préparation'],'STOCK_CONSULTATION',()=>{
  return xgrid(xkpi('Vagues ouvertes',W.vg.filter(v=>v.st!=='Expédiée').length,'','')+xkpi('Lignes à préparer',W.t.filter(t=>t.type==='Picking'&&t.st!=='Terminée').length,'','')+xkpi('Livraisons à regrouper',X.liv.filter(l=>l.st===1&&!l.vague).length,'','validées, hors vague')+xkpi('Colis créés',W.col.length,'','')
    +(W.vg.length?W.vg.map(v=>{ const done=v.lignes.filter(l=>l.t&&W.t.find(t=>t.id===l.t).st==='Terminée').length, tot=v.lignes.filter(l=>l.t).length, man=v.lignes.filter(l=>l.manque);
      return xcard(v.id+' · '+v.livs.join(', ')+' '+vgBadge(v.st)+' <span class="mini">'+(v.fifo?'FIFO':'FEFO')+' · quai '+v.quai+'</span>',
        '<div class="bar" style="margin-bottom:6px"><i style="width:'+(tot?done/tot*100:0).toFixed(0)+'%;background:var(--accent)"></i></div><div class="mini" style="margin-bottom:8px">'+done+'/'+tot+' ligne(s) préparée(s) · une tâche par document (BL / commande) et par article, ordonnées par date de livraison prévue puis par client'+(man.length?' · <span style="color:#BE123C">'+man.length+' article(s) en manque : livraison partielle</span>':'')+'</div>'
        +v.livs.map(n=>{ const D=v.lignes.filter(x=>x.bl===n), d=D.filter(x=>x.t&&W.t.find(t=>t.id===x.t).st==='Terminée').length, tt=D.filter(x=>x.t).length, lv=livOk(n)||{};
          return '<div style="border:1px solid var(--line);border-radius:8px;padding:10px;margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px"><div><b class="mono">'+n+'</b>'+(lv.cmd?' <span class="mini">· commande '+lv.cmd+'</span>':'')+' · <b>'+esc(lv.cl||'')+'</b> <span class="mini">· livraison prévue le '+esc(lv.date||'')+'</span></div><div>'+(tt&&d===tt?xb('Document préparé','o'):xb(d+'/'+tt+' tâche(s)','w'))+(v.st==='Libérée'&&d<tt?' '+xbtn('Préparer ce document','wProchaineBl(\''+v.id+'\',\''+n+'\')','s',1):'')+'</div></div>'
            +xtable(['#','Tâche','Emplacement','Article','Lot','DLC','>Qté','Statut'],D.map(l=>[l.seq,l.t?'<span class="mono">'+l.t+'</span>':'—',l.loc?'<b>'+l.loc+'</b>':'—',esc(art(l.art).d),l.lot?esc(l.lot):'—',l.lot?dlcB(l.lot):'—',l.qte,l.manque?xb('Manque','d'):stT(W.t.find(t=>t.id===l.t).st)+(W.t.find(t=>t.id===l.t).st==='Terminée'&&(v.st==='Libérée'||v.st==='Prête à emballer')?' '+xbtn('Annuler le picking','modal(\'w-annul\',\''+l.t+'\')','g',1):'')]))+'</div>'; }).join('')
        +'<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">'+(v.st==='Libérée'?xbtn('Terminal RF : prochaine ligne','wProchaine(\''+v.id+'\')','p',1)+xbtn('Tout préparer (démo)','wToutPreparer(\''+v.id+'\')','g',1):'')+(v.st==='Prête à emballer'?xbtn('Colisage','modal(\'w-col\',\''+v.id+'\')','p',1):'')+(v.st==='Emballée'?'<span class="mini">Prête au chargement : le stock sortira à la validation de la sortie sécurité · </span><a href="#/logistique/picking">Picking et départ camion</a>':'')+'</div>'
        +(v.colis?'<div class="mini" style="margin-top:8px">'+W.col.filter(c=>c.v===v.id).map(c=>c.id+' ('+c.kg+' kg)').join(' · ')+'</div>':''),'c12'); }).join(''):xcard('Aucune vague','<div class="mini">Créez une vague pour regrouper des livraisons validées.</div>','c12')));
},{sub:'Regroupement des livraisons, allocation FEFO / FIFO, cheminement, colisage et expédition',acts:()=>xbtn('Créer une vague',"modal('w-vg')",'p')});
xmodal('w-vg',()=>{ const L=X.liv.filter(l=>l.st===1&&!l.vague); return {s:'m',t:'Créer une vague de préparation',b:(L.length?'<div style="margin-bottom:8px">'+L.map((l,i)=>'<label class="perm"><input type="checkbox" data-k="v'+i+'" '+(l.tour||i<2?'checked':'')+'> <span><b>'+l.n+'</b> · '+esc(l.cl)+' · '+l.kg+' kg · livraison '+l.date+' · '+(l.tour?'tournée '+l.tour:'sans tournée')+'</span></label>').join('')+'</div>':xnote('Aucune livraison validée disponible.','w'))
  +'<div class="frow fr2"><div class="f"><label>Stratégie d\'allocation</label>'+xchoix('w-st',[{v:'fefo',c:'FEFO',l:'Péremption la plus proche',d:'La DLC la plus proche sort d\'abord',ic:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>'},{v:'fifo',c:'FIFO',l:'Premier entré, premier sorti',d:'Le stock reçu le plus tôt sort d\'abord',ic:'<path d="M3 12h14M13 6l6 6-6 6"/>'}],'fefo')+'</div><div class="f"><label>Quai d\'expédition</label><select data-k="qx">'+W.loc.filter(l=>l.zone==='Expédition').map(l=>'<option>'+l.id+'</option>').join('')+'</select></div></div>',f:xpied(L.length,'wVgOk()','Créer la vague')}; });
window.wVgOk = () => { const m=mb(), L=X.liv.filter(l=>l.st===1&&!l.vague), ids=L.filter((l,i)=>{ const e=m.querySelector('[data-k=v'+i+']'); return e&&e.checked; }).map(l=>l.n);
  if(!ids.length){ toast('Aucune livraison cochée','Sélectionnez au moins une livraison','err'); return; }
  const v=creerVague(ids,xchoixVal('w-st')==='fifo',m.querySelector('[data-k=qx]').value), man=v.lignes.filter(l=>l.manque).length;
  if(man) alerte(3,'Entrepôt : manque de stock',v.id+' · '+man+' article(s) non servis (livraison partielle)','/logistique/vagues');
  xfin(['Vague créée',v.id+' · '+v.lignes.filter(l=>l.t).length+' ligne(s) de picking'+(man?' · '+man+' manque(s)':''),man?'warn':'ok']); };
/* annulation d'un picking terminé par erreur : le stock revient à l'emplacement d'origine et la tâche est à refaire */
xmodal('w-annul',id=>{ const t=W.t.find(x=>x.id===id), a=art(t.art), v=vgDe(t.ref), bloq=v&&v.st!=='Libérée'&&v.st!=='Prête à emballer';
  return {s:'s',t:'Annuler le picking · '+id,b:xnote('<b>'+t.qte+' × '+esc(a.d)+'</b> (lot '+esc(t.lot||'—')+') seront remis de <b>'+esc(t.vers)+'</b> vers <b>'+esc(t.de)+'</b>. La tâche repasse « À faire ».'+(t.bl?'<br>Document : <b>'+t.bl+'</b> · '+esc(t.cl||''):''),bloq?'w':'i')
   +(bloq?xnote('Impossible : la vague est déjà emballée ou expédiée.','w'):'<div class="f"><label>Motif de l\'annulation <span class="req">*</span></label><select data-k="mo"><option>Mauvais article prélevé</option><option>Mauvais lot / DLC</option><option>Mauvaise quantité</option><option>Erreur de scan</option><option>Autre</option></select></div>'),
   f:bloq?'<button class="b b-s" onclick="closeModal()">Fermer</button>':xpied(1,'wAnnulOk(\''+id+'\')','Annuler le picking')}; });
window.wAnnulOk = id => { const t=W.t.find(x=>x.id===id), v=vgDe(t.ref), mo=mb().querySelector('[data-k=mo]').value;
  if(t.st!=='Terminée'||!v||(v.st!=='Libérée'&&v.st!=='Prête à emballer')){ toast('Annulation impossible','Le picking n\'est pas annulable','err'); return; }
  if(!takeRow(t.vers,t.art,t.lot,t.qte)){ toast('Stock introuvable','La marchandise n\'est plus au quai '+t.vers,'err'); return; }
  addRow(t.de,t.art,t.lot,t.qte); t.st='À faire'; t.fin=''; t.annul=(t.annul||0)+1; t.motif=mo; const p=W.prod[t.op]; if(p){ p.l=Math.max(0,p.l-1); p.e++; }
  if(v.st==='Prête à emballer') v.st='Libérée'; const l=t.bl&&livOk(t.bl); if(l) l.prepare=false;
  mvt('Transfert','ANNUL-'+t.id,'DEP-RESERVE',t.art,t.qte,t.op);
  xfin(['Picking annulé',t.id+' · '+t.qte+' × '+art(t.art).d+' remis en '+t.de+' · motif : '+mo+' · tâche à refaire']); };
window.wProchaineBl = (id,n) => { const v=vgDe(id), l=v.lignes.find(x=>x.bl===n&&x.t&&W.t.find(t=>t.id===x.t).st!=='Terminée'); if(l) modal('w-rf',l.t); };
window.wProchaine = id => { const v=vgDe(id), l=v.lignes.find(x=>x.t&&W.t.find(t=>t.id===x.t).st!=='Terminée'); if(l) modal('w-rf',l.t); };
window.wToutPreparer = id => { const v=vgDe(id); v.lignes.filter(l=>l.t).forEach(l=>{ const t=W.t.find(x=>x.id===l.t); if(t.st!=='Terminée') execTask(t); }); majVague(v); render(); toast('Vague préparée',id+' : toutes les lignes sont au quai '+v.quai); };
xmodal('w-col',id=>{ const v=vgDe(id), kg=v.livs.reduce((s,n)=>s+(livOk(n)||{kg:0}).kg,0); return {s:'s',t:'Colisage · '+id,b:xnote('Poids total des livraisons : <b>'+kg+' kg</b>.','i')+fld('Nombre de colis',Math.max(1,Math.ceil(kg/150)),{req:1,num:1,k:'n'}),f:xpied(1,'wColOk(\''+id+'\')','Créer les colis et étiquettes')}; });
window.wColOk = id => { const v=vgDe(id), n=Math.round(xnum(mb().querySelector('[data-k=n]').value)), kg=v.livs.reduce((s,x)=>s+(livOk(x)||{kg:0}).kg,0);
  if(!(n>=1&&n<=40)){ toast('Nombre invalide','Entre 1 et 40 colis','err'); return; }
  for(let i=0;i<n;i++) W.col.push({id:nid('COL'),v:id,kg:Math.round(kg/n)}); v.colis=n; v.st='Emballée'; v.livs.forEach(x=>{ const l=livOk(x); if(l) l.pret=true; }); xfin(['Colisage terminé',n+' colis · étiquettes prêtes à imprimer']); };
function wmsSortie(tid){ const livs=X.liv.filter(l=>l.tour===tid&&l.st>=2&&!l.sorti&&l.vague), vs=[...new Set(livs.map(l=>l.vague))]; let n=0;
  vs.forEach(id=>{ const v=vgDe(id); if(!v||v.st==='Expédiée') return;
    livs.filter(l=>l.vague===id).forEach(l=>{ l.l.forEach(ln=>{ let need=ln[1]; v.lignes.filter(x=>x.t&&x.bl===l.n&&x.art===ln[0]&&x.qte-(x.exp||0)>0).forEach(x=>{ if(need<=0) return; const t=Math.min(need,x.qte-(x.exp||0));
        if(takeRow(v.quai,x.art,x.lot,t)){ x.exp=(x.exp||0)+t; need-=t; erp(x.art,-t); mvt('Sortie',l.n,'DEP-VENTE',x.art,-t,'WMS'); n++; } }); }); l.sorti=true; });
    if(v.livs.every(x=>(livOk(x)||{}).sorti||(livOk(x)||{}).st>=2&&!(livOk(x)||{}).vague)) v.st='Expédiée'; }); return n; }
(function(){ const o=window.validerSortie; if(typeof o!=='function') return; window.validerSortie=function(id){ const T=X.tour.find(t=>t.id===id), av=T&&T.st; o(id); if(T&&av!==2&&T.st===2){ const n=wmsSortie(id); if(n){ render(); toast('Stock WMS décrémenté',n+' ligne(s) sorties de l\'entrepôt à la sortie du camion'); } } }; })();
window.wmsEtat = l => { const v=l.vague&&vgDe(l.vague); if(v&&v.st==='Libérée'&&l.prepare) return {t:'Préparé · en attente de la vague',k:'o',v:v.id}; if(v) return {t:v.st==='Libérée'?(()=>{ const T=W.t.filter(x=>x.type==='Picking'&&x.bl===l.n); return 'Picking en cours'+(T.length?' ('+T.filter(x=>x.st==='Terminée').length+'/'+T.length+')':''); })():v.st==='Prête à emballer'?'À emballer':v.st==='Emballée'?'Prête au chargement':'Expédiée',k:v.st==='Emballée'||v.st==='Expédiée'?'o':'w',v:v.id}; if(l.pret||l.st>=2) return {t:'Préparée',k:'o'}; if(l.st===1) return {t:'À préparer',k:'n'}; return {t:'—',k:'n'}; };
/* Vague créée silencieusement à la validation d'un itinéraire (un document de vagues par véhicule) */
window.wmsVagueTour = id => { const ids=X.liv.filter(l=>l.tour===id&&l.st===1&&!l.vague&&!l.pret).map(l=>l.n); if(!ids.length) return null; const qx=zl('Expédition',X.tour.findIndex(t=>t.id===id)+1); if(!qx) return zlKo('Expédition'); return creerVague(ids,false,qx); };
window.wmsVgDoc = vid => { const v=vgDe(vid); if(!v) return null; const arts={};
  const bls=v.livs.map(n=>{ const l=livOk(n)||{}; const L=v.lignes.filter(x=>x.bl===n); L.forEach(x=>{ const k=x.art; arts[k]=arts[k]||{art:k,d:art(k).d,u:art(k).u,qte:0,manque:0}; if(x.manque) arts[k].manque+=x.qte; else arts[k].qte+=x.qte; });
    return {n:n,cl:l.cl,date:l.date,cmd:l.cmd,kg:l.kg,lignes:L.map(x=>({art:x.art,d:art(x.art).d,qte:x.qte,loc:x.loc,lot:x.lot,manque:!!x.manque}))}; });
  return {v:v,bls:bls,arts:Object.keys(arts).sort().map(k=>arts[k])}; };
window.wmsPrepTour = id => { const ids=X.liv.filter(l=>l.tour===id&&l.st===1&&!l.vague&&!l.pret).map(l=>l.n); if(!ids.length){ toast('Rien à préparer','Toutes les livraisons de la tournée sont déjà en préparation','warn'); return; }
  const qx=zl('Expédition',X.tour.findIndex(t=>t.id===id)+1); if(!qx) return zlKo('Expédition'); const v=creerVague(ids,false,qx); toast('Vague créée pour la tournée '+id,v.id+' · '+v.lignes.filter(l=>l.t).length+' ligne(s) de picking (FEFO)'); go('/logistique/vagues'); };

/* 6 · Lots, DLC, quarantaine, traçabilité */
xscr('/logistique/lots','Lots, DLC et traçabilité',['Logistique','Lots et traçabilité'],'STOCK_CONSULTATION',()=>{
  const all=Object.keys(W.lot).filter(l=>W.stk.some(r=>r.lot===l)), flt={Tous:()=>true,'DLC < 30 j':l=>lotDlc(l)&&jd(lotDlc(l))<30&&jd(lotDlc(l))>=0,'Périmés':l=>lotDlc(l)&&jd(lotDlc(l))<0,'Bloqués / quarantaine':l=>lotSt(l)!=='Libre'};
  const L=all.filter(flt[W.lf]||flt.Tous).sort((a,b)=>(lotDlc(a)?lotDlc(a).getTime():9e15)-(lotDlc(b)?lotDlc(b).getTime():9e15));
  return xgrid(xkpi('Lots en stock',all.length,'','')+xkpi('DLC < 30 jours',all.filter(flt['DLC < 30 j']).length,'','à écouler en priorité')+xkpi('Périmés',all.filter(flt['Périmés']).length,'','à détruire')+xkpi('Bloqués / quarantaine',all.filter(flt['Bloqués / quarantaine']).length,'','')
    +xcard('Lots','<div class="filters">'+xsel(Object.keys(flt),W.lf,'wLf(this.value)','220px')+'</div>'+xtable(['Lot','Article','DLC','>Qté','Emplacements','Statut',''],L.map(l=>{ const rs=W.stk.filter(r=>r.lot===l), st=lotSt(l);
      return ['<b>'+esc(l)+'</b>',esc(art(W.lot[l].art).d),dlcB(l),rs.reduce((s,r)=>s+r.qte,0),rs.map(r=>r.loc).join(', '),xb(st,{Libre:'o',Bloqué:'d',Quarantaine:'w'}[st]),
        xbtn('Traçabilité','modal(\'w-trace\',\''+q1(l)+'\')','s',1)+' '+(st==='Libre'?xbtn('Bloquer','modal(\'w-bloc\',\''+q1(l)+'\')','g',1):xbtn('Libérer','wLibere(\''+q1(l)+'\')','g',1))]; }),'<span>'+L.length+' lot(s) · l\'allocation FEFO ignore les lots bloqués ou périmés</span>'),'c12'));
},{sub:'DLC, FEFO, blocage et quarantaine, traçabilité ascendante et descendante, rappel de lot'});
xmodal('w-bloc',l=>({s:'s',t:'Bloquer le lot '+l,b:'<div class="f"><label>Motif <span class="req">*</span></label><select data-k="m"><option>Qualité à vérifier</option><option>Rappel fournisseur</option><option>Emballage endommagé</option><option>DLC trop courte</option></select></div><label class="perm"><input type="checkbox" data-k="qt" checked> <span>Déplacer le stock en zone de quarantaine</span></label>',f:xpied(1,'wBlocOk(\''+q1(l)+'\')','Bloquer le lot')}));
window.wBlocOk = l => { const m=mb(), qt=m.querySelector('[data-k=qt]').checked; W.lot[l].statut=qt?'Quarantaine':'Bloqué'; W.lot[l].motif=m.querySelector('[data-k=m]').value; let n=0;
  if(qt) W.stk.filter(r=>r.lot===l&&loc(r.loc).zone!=='Quarantaine').slice().forEach(r=>{ const qq=r.qte; const qt1=zl('Quarantaine',1); if(qt1&&takeRow(r.loc,r.art,l,qq)){ addRow(qt1,r.art,l,qq); n+=qq; } });
  alerte(3,'Entrepôt : lot bloqué',l+' · '+W.lot[l].motif,'/logistique/lots');
  xfin(['Lot bloqué',l+' · '+W.lot[l].motif+(n?' · '+n+' unité(s) déplacées en quarantaine':'')]); };
window.wLibere = l => { W.lot[l].statut='Libre'; render(); toast('Lot libéré',l+' : de nouveau disponible pour la préparation'); };
xmodal('w-trace',l=>{ const lo=W.lot[l], rs=W.stk.filter(r=>r.lot===l), vg=W.vg.filter(v=>v.lignes.some(x=>x.lot===l)), cl=[].concat.apply([],vg.map(v=>v.livs.map(n=>(livOk(n)||{cl:''}).cl)));
  return {s:'l',t:'Traçabilité du lot '+l,b:xtable(['Étape','Détail'],[['Fournisseur / réception',esc(lo.fourn||'—')+' · reçu le '+(lo.recu||'—')],['Article',esc(art(lo.art).d)],['DLC',dlcB(l)],['Statut',xb(lotSt(l),{Libre:'o',Bloqué:'d',Quarantaine:'w'}[lotSt(l)])+(lo.motif?' · '+esc(lo.motif):'')],
    ['Emplacements actuels',rs.map(r=>r.loc+' ('+r.qte+')').join(', ')||'—'],['Vagues de préparation',vg.map(v=>v.id).join(', ')||'Aucune'],['Clients livrés ou à livrer',[...new Set(cl)].filter(Boolean).map(esc).join(', ')||'Aucun']])
   +'<div style="margin-top:10px">'+xbtn('Simuler un rappel de lot','wRappel(\''+q1(l)+'\')','p',1)+'</div>',f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}; });
window.wRappel = l => { W.lot[l].statut='Quarantaine'; W.lot[l].motif='Rappel de lot'; W.stk.filter(r=>r.lot===l&&loc(r.loc).zone!=='Quarantaine').slice().forEach(r=>{ const qq=r.qte; const qt1=zl('Quarantaine',1); if(qt1&&takeRow(r.loc,r.art,l,qq)) addRow(qt1,r.art,l,qq); });
  const cl=[...new Set([].concat.apply([],W.vg.filter(v=>v.lignes.some(x=>x.lot===l)).map(v=>v.livs.map(n=>(livOk(n)||{cl:''}).cl))))].filter(Boolean); alerte(3,'Entrepôt : rappel de lot',l+' bloqué'+(cl.length?' · '+cl.length+' client(s) à prévenir':''),'/logistique/lots'); closeModal(); render(); toast('Rappel de lot lancé',l+' bloqué · '+(cl.length?cl.length+' client(s) à prévenir : '+cl.join(', '):'aucun client concerné'),'warn'); };

/* 7 · Inventaire tournant */
xscr('/logistique/comptage','Inventaire tournant',['Logistique','Inventaire tournant'],'STOCK_CONSULTATION',()=>{
  const ec=diffErp(), prec=W.prec.ok/W.prec.tot*100;
  return xgrid(xkpi('Précision d\'inventaire',FQ(Math.round(prec*10)/10),'%',W.prec.ok+' / '+W.prec.tot+' lignes sans écart')+xkpi('Feuilles ouvertes',W.cpt.filter(c=>c.st!=='Validé').length,'','')+xkpi('Écarts WMS / ERP',ec.length,'','article(s)')+xkpi('Fréquence','A · B · C','','hebdo · mensuel · trimestriel')
    +(ec.length?xcard('Rapprochement WMS / ERP',xtable(['Article','>Stock ERP','>Stock WMS','>Écart'],ec.map(a=>{ const w=W.stk.filter(r=>r.art===a.r).reduce((s,r)=>s+r.qte,0); return [esc(a.d),a.q,w,(a.q-w>0?'+':'')+(a.q-w)]; }),'<span>Un comptage valide les écarts et aligne le stock ERP</span>'),'c12'):'')
    +W.cpt.map(c=>xcard(c.id+' · classe '+c.cl+' '+xb(c.st,{'À compter':'n',Compté:'w',Validé:'o'}[c.st])+' <span class="mini">'+(c.aveugle?'comptage à l\'aveugle':'théorique visible')+'</span>',
      xtable(['Emplacement','Article','Lot','>Théorique','Compté','>Écart',''],c.l.map((x,i)=>{ const e=x.cnt==null?null:x.cnt-x.theo;
        return [x.loc,esc(art(x.art).d),esc(x.lot),c.aveugle&&x.cnt==null?'—':x.theo,c.st==='Validé'?(x.cnt==null?'—':x.cnt):'<input class="num" data-k="cnt'+c.id+'_'+i+'" value="'+(x.cnt==null?'':x.cnt)+'" style="width:80px">',e==null?'—':e===0?'0':'<b style="color:#BE123C">'+(e>0?'+':'')+e+'</b>',x.recount?xb('Recomptage','w'):''] }))
      +(c.st!=='Validé'?'<div style="margin-top:10px;display:flex;gap:8px">'+xbtn('Enregistrer les comptages','wCptSave(\''+c.id+'\')','s',1)+xbtn('Valider (écarts → recomptage puis ajustement)','wCptValide(\''+c.id+'\')','p',1)+'</div>':''),'c12')).join('')
    +(W.cpt.length?'':xcard('Aucune feuille de comptage','<div class="mini">Générez un plan de comptage par classe ABC.</div>','c12')));
},{sub:'Plans de comptage par classe ABC, comptage à l\'aveugle, recomptage des écarts, ajustement du stock',acts:()=>xbtn('Générer un plan de comptage',"modal('w-cpt')",'p')});
xmodal('w-cpt',()=>({s:'s',t:'Générer un plan de comptage',b:'<div class="f"><label>Classe ABC à compter</label><select data-k="cl"><option>A</option><option>B</option><option>C</option></select></div>'+fld('Nombre d\'emplacements',6,{req:1,num:1,k:'n'})+'<label class="perm"><input type="checkbox" data-k="av" checked> <span>Comptage à l\'aveugle (quantité théorique masquée)</span></label>',f:xpied(1,'wCptOk()','Générer')}));
window.wCptOk = () => { const m=mb(), cl=m.querySelector('[data-k=cl]').value, n=Math.round(xnum(m.querySelector('[data-k=n]').value)), A=abc();
  if(!(n>=1&&n<=20)){ toast('Nombre invalide','Entre 1 et 20 emplacements','err'); return; }
  const rs=W.stk.filter(r=>(A[r.art]||{}).cl===cl&&['Picking','Réserve'].indexOf(loc(r.loc).zone)>=0).slice(0,n);
  if(!rs.length){ toast('Aucun emplacement','Aucun stock pour la classe '+cl,'warn'); return; }
  const c={id:nid('CPT'),cl:cl,aveugle:m.querySelector('[data-k=av]').checked,st:'À compter',l:rs.map(r=>({loc:r.loc,art:r.art,lot:r.lot,theo:r.qte,cnt:null,recount:false}))}; W.cpt.unshift(c);
  const t=W.t.find(x=>x.type==='Comptage'&&x.st!=='Terminée'); if(t){ t.ref=c.id+' · classe '+cl; } xfin(['Plan généré',c.id+' · '+c.l.length+' emplacement(s) classe '+cl]); };
window.wCptSave = id => { const c=W.cpt.find(x=>x.id===id); let n=0; c.l.forEach((x,i)=>{ const e=document.querySelector('[data-k="cnt'+id+'_'+i+'"]'); if(e&&e.value.trim()!==''){ const v=Math.round(xnum(e.value)); if(v>=0){ x.cnt=v; n++; } } });
  if(c.l.every(x=>x.cnt!=null)) c.st='Compté'; render(); toast('Comptages enregistrés',n+' ligne(s)'); };
window.wCptValide = id => { wCptSave(id); const c=W.cpt.find(x=>x.id===id);
  if(c.l.some(x=>x.cnt==null)){ toast('Comptage incomplet','Saisissez toutes les quantités comptées','err'); return; }
  const rec=c.l.filter(x=>x.cnt!==x.theo&&!x.recount&&!x.fait);
  if(rec.length){ rec.forEach(x=>{ x.recount=true; x.prem=x.cnt; x.cnt=null; }); c.st='À compter'; render(); toast('Recomptage demandé',rec.length+' ligne(s) en écart : recomptez avant ajustement','warn'); return; }
  let aj=0; c.l.forEach(x=>{ W.prec.tot++; if(x.cnt===x.theo&&!x.recount) W.prec.ok++; const d=x.cnt-x.theo; if(d!==0){ const r=W.stk.find(y=>y.loc===x.loc&&y.art===x.art&&y.lot===x.lot); if(r){ r.qte=x.cnt; if(r.qte<=0) W.stk.splice(W.stk.indexOf(r),1); } erp(x.art,d,depZ(loc(x.loc).zone)); mvt('Inventaire',c.id,'DEP-RESERVE',x.art,d,'WMS'); aj++; } x.fait=true; });
  if(aj) alerte(2,'Entrepôt : écarts d\'inventaire',c.id+' · '+aj+' ajustement(s) de stock','/logistique/taches');
  c.st='Validé'; const t=W.t.find(x=>x.type==='Comptage'&&x.st!=='Terminée'); if(t){ t.st='Terminée'; t.fin=hh(); } render(); toast('Inventaire validé',c.id+' · '+aj+' ajustement(s) de stock'+(aj?' · stock ERP aligné':'')); };

/* 8 · Réapprovisionnement du picking, ABC et slotting */
xscr('/logistique/slotting','Réapprovisionnement, ABC et slotting',['Logistique','Réappro et slotting'],'STOCK_CONSULTATION',()=>{
  const A=abc(), L=wart().map(a=>({a:a,m:A[a.r],q:pkQte(a.r),l:pkLoc(a.r)})).sort((x,y)=>x.m.rang-y.m.rang);
  const ordre=W.loc.filter(l=>l.zone==='Picking').sort((x,y)=>x.niv-y.niv||x.rack-y.rack), rec=l=>(ordre[l.m.rang]||{}).id;
  const sous=L.filter(x=>x.l&&x.q<pickMin(x.a)), mal=L.filter(x=>x.l&&rec(x)&&x.l!==rec(x)), vals={A:0,B:0,C:0}; L.forEach(x=>vals[x.m.cl]+=x.m.v);
  return xgrid(xkpi('Articles A',L.filter(x=>x.m.cl==='A').length,'',FQ(Math.round(vals.A/((vals.A+vals.B+vals.C)||1)*100))+' % de la valeur écoulée')+xkpi('Articles B',L.filter(x=>x.m.cl==='B').length,'','')+xkpi('Articles C',L.filter(x=>x.m.cl==='C').length,'','')+xkpi('Picking sous le minimum',sous.length,'',mal.length+' article(s) mal placé(s)')
    +xcard('Picking : minimum, maximum et classe',xtable(['Article','Classe','>Ventes/an','Picking actuel','>Qté picking','>Min','>Max','État','Emplacement recommandé'],L.map(x=>[esc(x.a.d),xb(x.m.cl,x.m.cl==='A'?'o':x.m.cl==='B'?'i':'n'),F(x.m.vendu),x.l||'—',x.q,pickMin(x.a),pickMax(x.a),!x.l?xb('Sans emplacement','n'):x.q<pickMin(x.a)?xb('À réapprovisionner','w'):xb('OK','o'),rec(x)?(x.l===rec(x)?'<span class="mini">'+rec(x)+' (déjà bien placé)</span>':'<b>'+rec(x)+'</b> '+(x.l?xbtn('Déplacer','wSlot(\''+x.a.r+'\',\''+rec(x)+'\')','g',1):'')):'—']),'<span>Les articles A (rotation forte) vont en niveau bas, près des quais ; les articles C en fond de zone</span>'),'c12'));
},{sub:'Min / max du picking, tâches de réapprovisionnement, classification ABC, slotting',acts:()=>xbtn('Appliquer le slotting','wSlotTout()')+' '+xbtn('Générer les réapprovisionnements','wReappro()','p')});
window.wAlerteDlc = () => { const L=Object.keys(W.lot).filter(l=>lotDlc(l)&&jd(lotDlc(l))<30&&jd(lotDlc(l))>=0&&W.stk.some(r=>r.lot===l)); if(L.length) alerte(2,'Entrepôt : DLC proche',L.length+' lot(s) à moins de 30 jours à écouler en priorité','/logistique/lots'); toast(L.length?'Alerte DLC':'Aucun lot concerné',L.length+' lot(s) à moins de 30 jours',L.length?'ok':'warn'); };
window.wReappro = () => { const n=genReappro(); if(n) alerte(2,'Entrepôt : réapprovisionnement du picking',n+' tâche(s) créée(s)','/logistique/taches'); render(); toast(n?'Réapprovisionnements générés':'Rien à réapprovisionner',n?n+' tâche(s) créée(s) : voir « Tâches et terminal RF »':'Tous les emplacements de picking sont au-dessus du minimum',n?'ok':'warn'); };
window.wSlot = (a,to) => { const rs=pkRows(a).slice(); rs.forEach(r=>{ if(qteOf(to)+r.qte>loc(to).cap) return; const qq=r.qte; if(takeRow(r.loc,a,r.lot,qq)) addRow(to,a,r.lot,qq); }); render(); toast('Article déplacé',art(a).d+' → '+to); };
window.wSlotTout = () => { const A=abc(), ordre=W.loc.filter(l=>l.zone==='Picking').sort((x,y)=>x.niv-y.niv||x.rack-y.rack); let n=0;
  wart().sort((x,y)=>A[x.r].rang-A[y.r].rang).forEach(a=>{ const to=(ordre[A[a.r].rang]||{}).id, from=pkLoc(a.r); if(to&&from&&from!==to){ pkRows(a.r).slice().forEach(r=>{ const qq=r.qte; if(qteOf(to)+qq<=loc(to).cap&&takeRow(r.loc,a.r,r.lot,qq)) addRow(to,a.r,r.lot,qq); }); n++; } });
  render(); toast('Slotting appliqué',n?n+' article(s) replacé(s) selon leur classe ABC':'Les articles sont déjà bien placés',n?'ok':'warn'); };

/* 9 · Retours clients (RMA) */
xscr('/logistique/retours','Retours clients',['Logistique','Retours clients'],'STOCK_CONSULTATION',()=>{
  return xgrid(xkpi('Retours à traiter',W.rma.filter(r=>!r.dec).length,'','au quai de réception')+xkpi('Remis en stock',W.rma.filter(r=>r.dec==='Remis en stock').length,'','')+xkpi('Quarantaine',W.rma.filter(r=>r.dec==='Quarantaine').length,'','')+xkpi('Rebuts',W.rma.filter(r=>r.dec==='Rebut').length,'','')
    +xcard('Retours enregistrés',xtable(['Retour','Client','BL d\'origine','Article','>Qté','Motif','Décision',''],W.rma.map(r=>['<b>'+r.id+'</b>',esc(r.cl),r.liv?'<span class="mono">'+r.liv+'</span>':'—',esc(art(r.art).d),r.qte,esc(r.motif),r.dec?xb(r.dec,{'Remis en stock':'o',Quarantaine:'w',Rebut:'d','Retour fournisseur':'i'}[r.dec]):xb('À contrôler','n'),r.dec?'':xbtn('Décider','modal(\'w-rma-dec\',\''+r.id+'\')','p',1)]),'<span>Un retour entre par le quai '+(zl('Réception',3)||'de réception')+' ; la décision déplace le stock : rayon, quarantaine, rebut ou retour fournisseur</span>'),'c12'));
},{sub:'Réception d\'un retour, contrôle et décision : remise en stock, quarantaine, rebut ou retour fournisseur',acts:()=>xbtn('Enregistrer un retour',"modal('w-rma')",'p')});
xmodal('w-rma',n=>{ const bl=n&&livOk(n), cn=CLIENTS().map(c=>c.n); if(bl&&cn.indexOf(bl.cl)<0) cn.push(bl.cl); return {s:'m',t:'Enregistrer un retour client'+(bl?' · '+n:''),b:(bl?xnote('Retour lié au bon de livraison <b>'+n+'</b> (anomalie constatée à la réception).','i'):'')+'<input type="hidden" data-k="lv" value="'+(bl?n:'')+'"><div class="frow fr2"><div class="f"><label>Client</label><select data-k="cl">'+cn.map(c=>'<option'+(bl&&c===bl.cl?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></div><div class="f"><label>Article</label><select data-k="a">'+ARTS().filter(a=>a.q!=null).map(a=>'<option value="'+esc(a.r)+'"'+(bl&&bl.l[0]&&bl.l[0][0]===a.r?' selected':'')+'>'+esc(a.d)+'</option>').join('')+'</select></div></div><div class="frow fr2">'+fld('Quantité',1,{req:1,num:1,k:'q'})+'<div class="f"><label>Motif</label><select data-k="m"><option'+(bl?'':' selected')+'>Produit abîmé</option><option>Erreur de livraison</option><option'+(bl?' selected':'')+'>Non conforme</option><option>DLC courte</option><option>Autre</option></select></div></div>',f:xpied(1,'wRmaOk()','Enregistrer')}; });
window.wRmaDepuis = n => modal('w-rma',n);
window.wRmaOk = () => { const m=mb(), g=k=>m.querySelector('[data-k='+k+']').value, q=Math.round(xnum(g('q'))); if(!(q>0)){ toast('Quantité invalide','Indiquez une quantité supérieure à 0','err'); return; }
  const r={id:nid('RMA'),cl:g('cl'),art:g('a'),qte:q,motif:g('m'),dec:null,liv:g('lv')}; r.lot='RET-'+r.id.slice(-4); r.quai=zl('Réception',3); if(!r.quai) return zlKo('Réception'); W.lot[r.lot]={art:r.art,dlc:null,statut:'Libre',recu:DATE_SYS.fr,fourn:'Retour '+r.cl}; addRow(r.quai,r.art,r.lot,q); W.rma.unshift(r); xfin(['Retour enregistré',r.id+' · '+q+' × '+art(r.art).d+' au quai '+r.quai+'']); };
xmodal('w-rma-dec',id=>{ const r=W.rma.find(x=>x.id===id); return {s:'s',t:'Décision · '+id,b:xnote(esc(r.qte+' × '+art(r.art).d)+' · '+esc(r.motif),'i')+'<div class="f"><label>Décision <span class="req">*</span></label><select data-k="d"><option>Remis en stock</option><option>Quarantaine</option><option>Rebut</option><option>Retour fournisseur</option></select></div>',f:xpied(1,'wRmaDec(\''+id+'\')','Appliquer')}; });
window.wRmaDec = id => { const r=W.rma.find(x=>x.id===id), d=mb().querySelector('[data-k=d]').value;
  if(d==='Remis en stock'){ const s=suggere(r.art,r.qte); if(!s.loc){ toast('Aucun emplacement libre','Libérez de la place ou choisissez la quarantaine','err'); return; } if(takeRow(r.quai,r.art,r.lot,r.qte)) addRow(s.loc,r.art,r.lot,r.qte); erp(r.art,r.qte,'DEP-VENTE'); mvt('Réception','RETOUR '+r.id,'DEP-VENTE',r.art,r.qte,'WMS'); }
  else if(d==='Quarantaine'){ const qt2=zl('Quarantaine',2); if(!qt2) return zlKo('Quarantaine'); if(takeRow(r.quai,r.art,r.lot,r.qte)) addRow(qt2,r.art,r.lot,r.qte); W.lot[r.lot].statut='Quarantaine'; W.lot[r.lot].motif=r.motif; }
  else { takeRow(r.quai,r.art,r.lot,r.qte); if(d==='Rebut') mvt('Sortie','REBUT '+r.id,'DEP-VENTE',r.art,-r.qte,'WMS'); }
  r.dec=d; xfin(['Retour traité',r.id+' · '+d+(d==='Remis en stock'?' · stock ERP augmenté':'')]); };
/* ══ Cohérence avec le reste de la maquette ══ */
/* Réception : les quantités du WMS viennent de la validation Achats (BC-2026-000089). */
(function(){ const r=W.rec.find(x=>x.bc==='BC-2026-000089'); if(r&&X.rbc) Object.defineProperty(r,'l',{get:()=>X.rbc.lignes.filter(x=>x.reel>0).map(x=>({a:x.r,q:x.reel})),enumerable:true,configurable:true}); })();
const recAttente = r => r.bc==='BC-2026-000089'&&X.rbc&&!X.rbc.fait&&r.st==='Attendue';
/* Stocks › Emplacements : lecture directe des emplacements du WMS. */
function syncEmp(){ const D={Picking:'DEP-VENTE',Réserve:'DEP-RESERVE',Réception:'DEP-RESERVE',Expédition:'DEP-RESERVE',Quarantaine:'DEP-QUAR'}; X.emp.length=0;
  W.stk.forEach(r=>{ const L=loc(r.loc); X.emp.push([L.dep||D[L.zone],r.loc,L.zone+' · allée '+L.all+' · travée '+L.rack+' · niveau '+L.niv+' · position '+(L.pos||1),r.art,r.qte]); }); }
syncEmp();
(function(){ const s=SCR['/stocks/emplacements']; if(!s) return; const o=s.r; s.r=function(){ syncEmp(); return xnote('Les emplacements, quantités et suggestions de rangement proviennent du <b>WMS</b> (Logistique › Plan de l\'entrepôt). <a href="#/logistique/entrepot">Ouvrir le plan</a>','i')+o(); }; })();
/* Centre logistique : barre d'onglets commune (sections, écrans, recherche, actions rapides). */
const P_='/logistique/';
const LT = [
 {k:'Zones et circuits',bd:null,p:[['Zones et circuits de livraison',P_+'zones']]},
 {k:'Véhicules',bd:null,p:[['Véhicules',P_+'vehicules']]},
 {k:'Conducteurs',bd:null,p:[['Conducteurs',P_+'conducteurs'],['Fonctions dans le Shop',P_+'collaborateurs']]},
 {k:'Commandes et livraisons',bd:()=>X.liv.filter(l=>l.st===1&&!l.tour).length,t:'BL à planifier',p:[['Commandes et livraisons',P_+'livraisons'],['Planifier et optimiser',P_+'dispatch',0],['Analytiques',P_+'dispatch',1],['Prévision et automatisation',P_+'capacite'],['Retours clients',P_+'retours']]},
 {k:'Entrepôt (WMS)',bd:()=>X.liv.filter(l=>l.st===1&&!l.pret).length,t:'à préparer',p:[['Tableau de bord',P_+'wms'],['Plan',P_+'entrepot'],['Réception',P_+'rangement'],['Tâches RF',P_+'taches'],['Vagues',P_+'vagues'],['Lots et DLC',P_+'lots']]},
 {k:'Chargement et sortie',bd:()=>X.tour.filter(t=>t.st<=1&&X.liv.some(l=>l.tour===t.id)).length,t:'camion(s)',p:[['Chargement et sécurité',P_+'picking']]},
 /* Encaissement livreur et Recouvrement : écrans de Trésorerie (ext-menus.js), sans la barre d'onglets logistique ni lien de l'un vers l'autre */
 {k:'Paramètres',bd:null,p:[['Paramètres de livraison',P_+'parametres']]}];
window.lgGo = (r,t) => { if(t!=null) X.tab.dsm=t; go(r); };
function barreLogi(route){ let cur=0, pi=0;
  LT.forEach((s,i)=>s.p.forEach((p,j)=>{ if(p[1]!==route) return; if(p[2]!=null&&(X.tab.dsm||0)!==p[2]) return; cur=i; pi=j; }));
  const S_=LT[cur];
  return '<div style="border:1px solid var(--line);border-radius:10px;margin-bottom:14px;background:var(--surface)">'
    +'<div style="display:flex;gap:6px;flex-wrap:wrap;padding:8px 10px">'+S_.p.map((p,j)=>'<a href="javascript:void 0" onclick="lgGo(\''+p[1]+'\','+(p[2]==null?'null':p[2])+')" style="text-decoration:none;padding:4px 11px;border-radius:14px;font-size:12.5px;'+(j===pi?'background:var(--accent);color:var(--accent-ink,#fff)':'background:var(--surface-3);color:var(--ink)')+'">'+p[0]+'</a>').join('')+'</div></div>'; }
const lgRoutes = [...new Set([].concat.apply([],LT.map(s=>s.p.map(p=>p[1]))))];
lgRoutes.forEach(r=>{ const sc=SCR[r]; if(!sc) return; const o=sc.r; sc.r=function(){ return barreLogi(r)+o.apply(this,arguments); }; });
window.lgSearch = q => { q=String(q||'').trim(); if(!q) return; modal('w-search',q); };
xmodal('w-search',q=>{ const k=sansAccent(q).toLowerCase(), has=(...a)=>sansAccent(a.join(' ')).toLowerCase().indexOf(k)>=0, R=[];
  X.liv.filter(l=>has(l.n,l.cl,l.tour||'')).forEach(l=>R.push(['Bon de livraison',l.n,l.cl+' · '+['Brouillon','Validé','En livraison','Livré'][l.st],P_+'livraisons']));
  X.tour.filter(t=>has(t.id,t.zone,t.veh)).forEach(t=>R.push(['Tournée',t.id,t.zone+' · '+t.veh+' · '+t.date,P_+'picking']));
  W.vg.filter(v=>has(v.id,v.livs.join(' '))).forEach(v=>R.push(['Vague',v.id,v.st+' · quai '+v.quai,P_+'vagues']));
  Object.keys(W.lot).filter(l=>has(l,art(W.lot[l].art).d)&&W.stk.some(r=>r.lot===l)).forEach(l=>R.push(['Lot',l,art(W.lot[l].art).d+' · '+lotSt(l),P_+'lots']));
  W.t.filter(t=>has(t.id,t.ref||'',t.art?art(t.art).d:'')).forEach(t=>R.push(['Tâche',t.id,t.type+' · '+(t.ref||'')+' · '+t.st,P_+'taches']));
  W.rma.filter(r=>has(r.id,r.cl)).forEach(r=>R.push(['Retour',r.id,r.cl+' · '+art(r.art).d,P_+'retours']));
  W.rec.filter(r=>has(r.id,r.bc,r.fourn)).forEach(r=>R.push(['Réception',r.id,r.bc+' · '+r.fourn,P_+'rangement']));
  return {s:'m',t:'Recherche : « '+q+' »',b:R.length?xtable(['Type','Référence','Détail',''],R.slice(0,30).map(x=>[x[0],'<b>'+esc(x[1])+'</b>',esc(x[2]),xbtn('Ouvrir','closeModal();go(\''+x[3]+'\')','s',1)]),'<span>'+R.length+' résultat(s)'+(R.length>30?' (30 affichés)':'')+'</span>'):xnote('Aucun résultat pour « '+esc(q)+' ».','w'),f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}; });

/* ══ Intégration aux autres modules ══ */
/* Ventes : chaque livraison du WMS/Logistique existe comme bon de livraison de vente. */
function syncBlv(){ const cl=CLIENTS(); X.liv.forEach(l=>{ const d=DB.docs.find(x=>x.n===l.n), el=['Brouillon','Validé','En livraison','Livré'][l.st], e=l.st===0?1:2;
  if(!d){ const c=cl.find(x=>x.n===l.cl)||{}; DB.docs.push({n:l.n,ty:'BLV',tyl:'Bon de livraison',d:(l.date||'').slice(0,5)+'/2026',ec:null,t:l.cl,tc:c.c||'—',dep:'DEP-VENTE',ht:Math.round(l.due/1.2),ttc:l.due,rr:0,e:e,el:el,rel:0,cr:ROLES[S.role].u}); }
  else if(d.n!=='BLV-2026-000318'||l.st!==1){ d.e=e; d.el=l.anom?'Livré (anomalie)':el; } }); }
syncBlv(); window.syncBlv=syncBlv;
['/ventes/bons-livraison','/ventes/documents'].forEach(k=>{ const s=SCR[k]; if(!s) return; const o=s.r; s.r=function(){ syncBlv(); return (k==='/ventes/bons-livraison'?xnote('Les bons de livraison alimentent la chaîne logistique : planification, préparation WMS, chargement, sortie sécurité, livraison. <a href="#/logistique/livraisons">Suivi des livraisons</a>','i'):'')+o.apply(this,arguments); }; });
const kgArt = a => a.kg||5;
xmodal('w-blv',()=>({s:'l',t:'Nouveau bon de livraison',b:xnote('Le bon est créé en brouillon : validez-le dans le suivi pour qu\'il entre dans la planification. Les clients sans position GPS ne peuvent pas être planifiés par itinéraire.','i')
  +'<div class="frow fr2"><div class="f"><label>Client <span class="req">*</span></label><select data-k="cl">'+CLIENTS().map(c=>'<option value="'+esc(c.n)+'">'+esc(c.n)+(X.gps[c.n]?'':' (sans GPS)')+'</option>').join('')+'</select></div>'+fld('Date de livraison (jj/mm/aaaa)','18/08/2026',{req:1,k:'dt'})+'</div>'
  +[0,1,2].map(i=>'<div class="frow fr2"><div class="f"><label>Article '+(i+1)+(i?'':' <span class="req">*</span>')+'</label><select data-k="a'+i+'"><option value="">—</option>'+wart().map(a=>'<option value="'+esc(a.r)+'">'+esc(a.d)+' (stock '+a.q+')</option>').join('')+'</select></div>'+fld('Quantité',i?'':'1',{num:1,k:'q'+i})+'</div>').join(''),f:xpied(1,'wBlvOk()','Créer le bon')}));
window.wBlvOk = () => { const m=mb(), g=k=>m.querySelector('[data-k='+k+']').value.trim(), d=pd(g('dt')); if(!d){ toast('Date invalide','Format jj/mm/aaaa','err'); return; }
  const L=[]; for(let i=0;i<3;i++){ const a=g('a'+i); if(!a) continue; const q=Math.round(xnum(g('q'+i))); if(!(q>0)){ toast('Quantité invalide',art(a).d,'err'); return; } if(q>art(a).q){ toast('Stock insuffisant',art(a).d+' : '+art(a).q+' disponible(s)','err'); return; } L.push([a,q]); }
  if(!L.length){ toast('Aucun article','Ajoutez au moins une ligne','err'); return; }
  const kg=Math.round(L.reduce((s,x)=>s+x[1]*kgArt(art(x[0])),0)), due=Math.round(L.reduce((s,x)=>s+x[1]*art(x[0]).pv*(1+(art(x[0]).tva||0)/100),0)), mx=Math.max(...X.liv.map(l=>+l.n.slice(-6))), n='BLV-2026-'+String(mx+1).padStart(6,'0');
  X.liv.push({n:n,cl:g('cl'),date:g('dt').slice(0,5),kg:kg,m3:Math.round(kg/230*10)/10,st:0,due:due,l:L}); syncBlv(); xfin(['Bon de livraison créé',n+' · '+g('cl')+' · brouillon à valider']); };
/* Accueil et Pilotage */
window.logiKpi = () => ({cours:X.liv.filter(l=>l.st===2).length,prep:X.liv.filter(l=>l.st===1&&!l.pret).length,camions:X.tour.filter(t=>t.st===1).length,enc:X.enc.filter(e=>e.st==='Saisi').length});
(function(){ const n=NAV.find(x=>x.id==='pilotage'); if(n) n.sub.push(['TB · Logistique et livraisons','/pilotage/tb/logistique']); })();
xscr('/pilotage/tb/logistique','Logistique et livraisons',['Pilotage','Logistique'],'RAPPORTS_CONSULTATION',()=>{
  const n=X.liv.length, liv=X.liv.filter(l=>l.st===3).length, cm=(X.ds&&X.ds.cmds||[]).filter(c=>c.etat==='Livré'), ph=cm.length?Math.round(cm.filter(c=>!(c.late>0)).length/cm.length*100):null,
    du=X.liv.filter(l=>l.st===3).reduce((a,l)=>a+l.due,0), enc=X.enc.filter(e=>e.st!=='Rejeté').reduce((a,e)=>a+e.enc,0), O=occMap(), cap=W.loc.reduce((a,l)=>a+l.cap,0), oc=Object.values(O).reduce((a,b)=>a+b,0);
  const ST=['Brouillon','Validées','En livraison','Réceptionnées'];
  return xgrid(xkpi('Livraisons réceptionnées',liv,'','sur '+n+' bon(s)')+xkpi('Livraisons à l\'heure',ph==null?'—':ph,ph==null?'':'%',cm.length+' livraison(s) suivies par itinéraire')+xkpi('Encaissé par les livreurs',F(enc),'Ar','dû sur livraisons réceptionnées : '+F(du)+' Ar')+xkpi('Anomalies de livraison',X.liv.filter(l=>l.anom).length,'',W.rma.length+' retour(s) client')
    +xkpi('Taux d\'occupation entrepôt',FQ(Math.round(oc/cap*1000)/10),'%','')+xkpi('Précision d\'inventaire',FQ(Math.round(W.prec.ok/W.prec.tot*1000)/10),'%','objectif 99 %')+xkpi('Vagues expédiées',W.vg.filter(v=>v.st==='Expédiée').length,'',W.vg.length+' vague(s)')+xkpi('Tournées',X.tour.length,'',X.tour.filter(t=>t.st===2).length+' parties')
    +xcard('Livraisons par statut',hb(ST.map((l,i)=>({l:l,v:X.liv.filter(x=>x.st===i).length,t:X.liv.filter(x=>x.st===i).length+' bon(s)',c:['#969BA8','var(--info)','var(--warn)','var(--accent)'][i]}))),'c4')
    +xcard('Tournées',xtable(['Tournée','Date','Zone','Véhicule','Statut','>Livraisons'],X.tour.slice().reverse().slice(0,10).map(t=>[t.id,t.date,esc(t.zone),t.veh,['Planifiée','Chargée','Sortie validée','Sortie bloquée'][t.st],X.liv.filter(l=>l.tour===t.id).length]),'<span>Données issues de la planification, du picking et de la sécurité</span>'),'c8'));
},{sub:'Livraison, tournées, encaissement des livreurs, anomalies et indicateurs de l\'entrepôt'});

Object.keys(W.lot).filter(l=>lotDlc(l)&&jd(lotDlc(l))>=0&&jd(lotDlc(l))<30&&W.stk.some(r=>r.lot===l)).slice(0,2).forEach(l=>alerte(2,'Entrepôt : DLC proche',l+' · '+art(W.lot[l].art).d+' · dans '+jd(lotDlc(l))+' j','/logistique/lots'));
})();
