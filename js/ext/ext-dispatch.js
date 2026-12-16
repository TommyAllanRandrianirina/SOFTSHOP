/* ══════════════════════════════════════════════════════════════════════
   Logistique — planification et suivi des itinéraires de livraison
   • assistant de configuration (dépôt, activité, conducteurs, pause)
   • paramètres de planification (changements autorisés, retour au dépôt,
     conducteurs utilisés, temps de travail, poids, caractéristiques)
   • carte, liste des conducteurs et actions groupées, commandes éditables
   • onglets Planifier et optimiser / En direct / Analytiques
   • application mobile du chauffeur, preuve de livraison, SMS clients
   Données fictives.
   ══════════════════════════════════════════════════════════════════════ */
(function(){
const RC = ['#047857','#575D8F','#455D9C','#AA9E39','#BE123C','#455D9C'];
const FIN_DEF = 960, VIT = 22;
const HM = m => { m=Math.round(m); return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); };
const trajet = (a,b) => kmEntre(a,b)*1.3*60/VIT;
const km = (a,b) => kmEntre(a,b)*1.3;
const pt = c => X.gps[c];
const q1 = s => String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;');
const ACT = {'Livraison de nourriture':6,'Commerce de détail & Distribution':8,'Blanchisserie & Nettoyage à sec':5,'Soins de santé':12,'Autre livraison':8,'Contrôle des nuisibles':45,'Installation & Maintenance':60,'Collecte des déchets':20,'Services de nettoyage':90,'Autre service':30};
const LIEUX = [['Analakely, Antananarivo',-18.9100,47.5250],['Andraharo, Antananarivo',-18.8950,47.5000],['Ankorondrano, Antananarivo',-18.8800,47.5280],['Isotry, Antananarivo',-18.9230,47.5160],['Behoririka, Antananarivo',-18.9020,47.5230],['Ivato, Antananarivo',-18.7990,47.4800],['Itaosy, Antananarivo',-18.9500,47.4700]];
const REQ = ['','Froid','Hayon'];

/* ── Données ── */
if(!X.veh.some(v=>v.im==='2210 TAA')) X.veh.push({im:'2210 TAA',type:'Fourgonnette 1 t',kg:1000,m3:5,ch:'Hanta Rasolo',st:'Disponible'});
if(!X.col.some(c=>c.n==='Hanta Rasolo')) X.col.push({code:'CON-0015',n:'Hanta Rasolo',u:'hrasolo',f:['Livreur','Chauffeur']});
X.veh.forEach(v=>{ if(!v.car) v.car = v.im==='3380 TAB'?['Hayon']:v.im==='2210 TAA'?['Froid']:v.kg>=2000?['Hayon','Froid']:[]; });
const PTS = [['SUPERETTE ANDOHALO',-18.9185,47.5290],['EPICERIE AMBOHIJATOVO',-18.9270,47.5330],['BOUTIQUE ISOTRY PLAZA',-18.9240,47.5130],['RESTAURANT LA TERRASSE',-18.9080,47.5190],
  ['PHARMACIE BEHORIRIKA',-18.9040,47.5260],['HOTEL DU CENTRE',-18.9120,47.5190],['GROSSISTE 67 HA',-18.9090,47.5070],['SUPERETTE ANKORONDRANO',-18.8810,47.5300],
  ['CANTINE AMBOHIMANARINA',-18.8700,47.5160],['EPICERIE IVATO AEROPORT',-18.7980,47.4790],['BOULANGERIE IVANDRY',-18.8660,47.5290],['KIOSQUE ITAOSY',-18.9540,47.4680],
  ['MARCHE ANOSIZATO',-18.9420,47.5100],['LODGE ALAROBIA',-18.8730,47.5340]];
PTS.forEach(p=>{ if(!X.gps[p[0]]) X.gps[p[0]]={lat:p[1],lon:p[2],zone:zoneDe(p[1],p[2])}; });
if(window.affectationAuto) affectationAuto();
const FEN = [[480,720],[540,840],[600,960],[480,1020]];
const hsh = s => [...s].reduce((a,c)=>a+c.charCodeAt(0),0);
const mkCmd = (id,cl,date,kg,src,liv) => { const h=hsh(cl+id);
  return {id:id,cl:cl,date:date,kg:kg,vol:Math.round(kg/25)/10,dur:Math.round((X.ds?ACT[X.ds.act]:8)+kg/45),w:FEN[h%4],src:src,liv:liv||null,prio:h%5===0?'Haute':h%7===0?'Basse':'Normale',req:h%6===0?'Froid':h%9===0?'Hayon':'',route:null,seq:0,etat:'Non programmé',late:0}; };
X.ds = {jour:'17/08',act:'Commerce de détail & Distribution',cmds:[],routes:[],tick:null,notif:[],mob:'',sel:'',cmdSel:'',mt:0,nr:0,osel:[],rsel:[],flt:'',
  par:{changes:true,retour:true,zc:true,jours:true,depotMin:15,pause:{on:true,dur:30,de:720,a:780},use:{},wt:{}},
  wz:{step:1,q:'',lieu:0,act:'',n:'',de:480,a:960,pause:true,pd:30,p1:720,p2:780}};
X.ds.pool = PTS.map((p,i)=>mkCmd('CMD-04'+String(17+i).padStart(2,'0'),p[0],i<9?'17/08':'18/08',90+(i*67)%320,'Fichier CSV'));
/* les commandes importées sont datées au prochain jour de passage de leur zone */
X.ds.pool.forEach(c=>{ let d='17/08'; for(let k=0;k<14&&!jourOk(c.cl,d);k++){ const x=new Date(2026,7,17+k+1); d=String(x.getDate()).padStart(2,'0')+'/'+String(x.getMonth()+1).padStart(2,'0'); } c.date=d; });
/* import automatique : les commandes à livrer arrivent sans manipulation */
X.ds.pool.forEach(c=>{ c.src='Commande client'; c.dur=Math.round(ACT[X.ds.act]+c.kg/45); X.ds.cmds.push(c); }); X.ds.pool=[];
const wt  = ch => X.ds.par.wt[ch]||[480,FIN_DEF];
const on  = ch => X.ds.par.use[ch]!==false;
const dispo = () => X.veh.filter(v=>v.st==='Disponible');
const chauffeurs = () => dispo().filter(v=>on(v.ch));
const cmd = id => X.ds.cmds.find(x=>x.id===id);
const route = id => X.ds.routes.find(r=>r.id===id);
const cmdsJ = () => X.ds.cmds.filter(c=>c.date===X.ds.jour);
const routesJ = () => X.ds.routes.filter(r=>r.jour===X.ds.jour);
const jours = () => { const s={}; X.ds.cmds.concat(X.ds.pool).forEach(c=>s[c.date]=1); s[X.ds.jour]=1; return Object.keys(s).sort(); };
const elig = (c,v) => (!c.req||(v.car||[]).includes(c.req))&&zoneServi(c.cl,v);
const veh = im => X.veh.find(v=>v.im===im)||{};
function syncErp(){ const src=(X.logiPar||{}).src||'bl';
  if(src==='bl') X.ds.cmds=X.ds.cmds.filter(c=>!(c.cmdCli&&!c.route&&!c.liv));
  X.liv.filter(l=>l.st===1&&!l.tour&&pt(l.cl)&&(src!=='cmd'||l.cmd)&&!X.ds.cmds.some(c=>c.liv===l.n||(l.cmd&&c.cmdCli===l.cmd))).forEach(l=>X.ds.cmds.push(mkCmd(l.n,l.cl,l.date,l.kg,'ERP · livraison validée',l.n)));
  if(src==='cmd') X.ds.cmds=X.ds.cmds.filter(c=>!(c.liv&&!c.route&&!c.cmdCli&&(c.src||'').indexOf('ERP')===0&&!(livDe(c.liv)||{}).cmd));
  if(src!=='bl') (X.cmdCli||[]).filter(o=>!o.bl&&pt(o.cl)&&!X.ds.cmds.some(c=>c.cmdCli===o.n)).forEach(o=>{ const c=mkCmd(o.n,o.cl,o.date,o.kg,'Commande client',null); c.cmdCli=o.n; X.ds.cmds.push(c); }); }
window.dsSync = syncErp;

/* ── Calcul d'un itinéraire (arrêts, rechargements au dépôt « DEPOT », pause) ── */
function recalc(r){
  const P=X.ds.par; let t=r.start+(r.decal||0), pos=X.depotGps, d=0, load=0, mx=0, n=0, pause=null; r.depots=[];
  r.stops.forEach(id=>{
    if(id==='DEPOT'){ const tr=trajet(pos,X.depotGps); d+=km(pos,X.depotGps); const a=t+tr; t=a+P.depotMin; r.depots.push({a:a,b:t}); pos=X.depotGps; load=0; return; }
    const c=cmd(id); c.seq=++n; c.route=r.id; const tr=trajet(pos,pt(c.cl)); c.dkm=km(pos,pt(c.cl)); c.dtr=tr; d+=c.dkm;
    c.dep=t; c.arr=t+tr; c.att=Math.max(0,c.w[0]-c.arr); c.deb=c.arr+c.att; c.fin=c.deb+c.dur; c.late=Math.max(0,Math.round(c.deb-c.w[1])); t=c.fin; pos=pt(c.cl);
    load+=c.kg; c.cum=load; mx=Math.max(mx,load);
    if(P.pause.on&&!pause&&c.fin>=P.pause.de){ pause={a:c.fin,b:c.fin+P.pause.dur}; t=pause.b; } });
  r.pause=pause; r.km=d; r.retour=t+trajet(pos,X.depotGps); r.kg=mx; r.tot=r.stops.reduce((a,id)=>a+(id==='DEPOT'?0:cmd(id).kg),0); r.n=n;
}
function seq(r){ const seg=[[]]; r.stops.forEach(id=>{ if(id==='DEPOT') seg.push([]); else seg[seg.length-1].push(id); });
  let p=X.depotGps, out=[];
  seg.forEach((s,i)=>{ const rest=s.map(cmd), ord=[]; const cout=a=>trajet(p,pt(a.cl))+Math.max(0,a.w[0]-r.start)*.15-(a.prio==='Haute'?20:a.prio==='Basse'?-20:0);
    while(rest.length){ rest.sort((a,b)=>cout(a)-cout(b)); const n=rest.shift(); ord.push(n.id); p=pt(n.cl); } if(i) out.push('DEPOT'); out=out.concat(ord); p=X.depotGps; });
  r.stops=out; recalc(r); }
const dernierTrip = r => { let k=r.stops.lastIndexOf('DEPOT'); return r.stops.slice(k+1).map(cmd).reduce((a,c)=>a+c.kg,0); };
const refaire = () => X.ds.routes.forEach(r=>recalc(r));
function lier(r){ const reels=r.stops.filter(i=>i!=='DEPOT').map(cmd).filter(c=>c.liv); return reels; }

/* ── Planification automatique ── */
/* un itinéraire qui ne dessert qu'un circuit suit l'ordre des arrêts du circuit */
function ordreCircuit(r){ const cs=r.stops.filter(i=>i!=='DEPOT').map(cmd), zs=[...new Set(cs.map(c=>zcDe(c.cl).zone))], ci=cs.length&&zcDe(cs[0].cl).circ;
  if(ci&&r.stops.indexOf('DEPOT')<0&&cs.every(c=>zcDe(c.cl).circ===ci)){ const out=[]; ci.stops.forEach(sx=>cs.filter(c=>c.cl===sx).forEach(c=>out.push(c.id))); r.stops=out; recalc(r); }
  r.zc=(ci?ci.nom+' · ':'')+'Zone'+(zs.length>1?'s ':' ')+zs.join(', '); }
window.dsPlanifier = function(silent){ silent=silent===true;
  if(window.affectationAuto) affectationAuto(); syncErp(); const J=X.ds.jour, P=X.ds.par, rap={hj:[],sg:[]}; X.ds.rapport=rap;
  if(P.changes) X.ds.routes=X.ds.routes.filter(r=>r.jour!==J||r.statut!=='Brouillon');
  const pris=X.ds.routes.filter(r=>r.jour===J).map(r=>r.ch);
  cmdsJ().filter(c=>!c.route||!route(c.route)).forEach(c=>{ c.route=null; c.seq=0; c.etat='Non programmé'; c.motif=''; });
  let libres=cmdsJ().filter(c=>!c.route&&c.etat!=='Livré');
  const vs=chauffeurs().filter(v=>pris.indexOf(v.ch)<0).sort((a,b)=>b.kg-a.kg);
  if(!libres.length){ if(silent) return; toast('Rien à planifier','Importez des commandes ou ajoutez des livraisons validées','warn'); return; }
  if(!vs.length){ if(silent){ X.ds.autoMsg='Aucun véhicule disponible : planification impossible'; return; } toast('Aucun conducteur utilisé','Activez au moins un conducteur dans les paramètres de planification','err'); return; }
  /* 1. position GPS → zone ; jour de passage de la zone ou du circuit */
  libres=libres.filter(c=>{ const i=zcDe(c.cl);
    if(!i.gps){ c.motif='Position GPS manquante'; rap.sg.push(c.id); return false; }
    if(P.jours!==false&&!jourOk(c.cl,J)){ c.motif='Hors jour de passage ('+i.jours+')'; rap.hj.push(c.id); return false; } return true; });
  if(!libres.length){ if(silent) return; closeModal(); render(); toast('Aucune commande planifiable le '+J,rap.hj.length+' hors jour de passage · '+rap.sg.length+' sans position GPS','warn'); return; }
  const ang=c=>Math.atan2((pt(c.cl).lon-X.depotGps.lon)*105,(pt(c.cl).lat-X.depotGps.lat)*111);
  const grp=c=>{ const i=zcDe(c.cl); return i.circ?'C:'+i.circ.id:'Z:'+i.zone; };
  const lots=vs.map(()=>[]), charge=vs.map(()=>0); let reste=[];
  if(P.zc!==false){
    /* 2. regroupement par circuit puis par zone : un groupe reste sur le même véhicule tant que la capacité le permet */
    const G={}; libres.forEach(c=>{ (G[grp(c)]=G[grp(c)]||[]).push(c); });
    const gs=Object.keys(G).map(k=>({k:k,cs:G[k],kg:G[k].reduce((a,c)=>a+c.kg,0)})).sort((a,b)=>b.kg-a.kg);
    const put=(c,i)=>{ lots[i].push(c.id); charge[i]+=c.kg; };
    gs.forEach(g=>{ const idx=vs.map((v,i)=>i), entier=idx.filter(i=>g.cs.every(c=>elig(c,vs[i]))&&charge[i]+g.kg<=vs[i].kg);
      if(entier.length){ const zg=i=>X.logiPar.zv==='suspendu'?0:g.cs.filter(c=>vehZoneOk(vs[i],zcDe(c.cl).zone)&&vzones(vs[i]).length).length; entier.sort((a,b)=>zg(b)-zg(a)||(charge[a]+g.kg)/vs[a].kg-(charge[b]+g.kg)/vs[b].kg); g.cs.forEach(c=>put(c,entier[0])); return; }
      g.cs.slice().sort((a,b)=>ang(a)-ang(b)).forEach(c=>{ const ok=idx.filter(i=>elig(c,vs[i])&&charge[i]+c.kg<=vs[i].kg);
        if(!ok.length){ reste.push(c); return; }
        const meme=i=>lots[i].some(id=>grp(cmd(id))===g.k)?1:0; const zv=i=>X.logiPar.zv==='suspendu'?0:vzones(vs[i]).length&&vehZoneOk(vs[i],zcDe(c.cl).zone)?1:0; ok.sort((a,b)=>zv(b)-zv(a)||meme(b)-meme(a)||(charge[a]+c.kg)/vs[a].kg-(charge[b]+c.kg)/vs[b].kg); put(c,ok[0]); }); });
  } else {
    libres.sort((a,b)=>ang(a)-ang(b));
    const tot=libres.reduce((a,c)=>a+c.kg,0), capT=vs.reduce((a,v)=>a+v.kg,0), cible=vs.map(v=>tot*v.kg/capT); let vi=0, acc=0;
    libres.forEach(c=>{ while(vi<vs.length-1&&acc+c.kg/2>cible[vi]){ vi++; acc=0; }
      const ok=i=>elig(c,vs[i])&&charge[i]+c.kg<=vs[i].kg, k=ok(vi)?vi:vs.findIndex((v,i)=>ok(i));
      if(k<0){ reste.push(c); return; } lots[k].push(c.id); charge[k]+=c.kg; if(k===vi) acc+=c.kg; });
  }
  const nouv=[]; lots.forEach((l,i)=>{ if(!l.length) return; const w=wt(vs[i].ch);
    const r={id:'IT-'+J.replace('/','')+'-'+(++X.ds.nr),jour:J,veh:vs[i].im,ch:vs[i].ch,cap:vs[i].kg,col:RC[(X.ds.routes.length)%RC.length],statut:'Brouillon',start:w[0],end:w[1],decal:0,stops:l};
    X.ds.routes.push(r); nouv.push(r); seq(r); ordreCircuit(r); });
  /* retour au dépôt : les commandes restantes forment un second trajet du même conducteur */
  let deux=0; if(P.retour&&reste.length){ let prog=true;
    while(reste.length&&prog){ prog=false; for(const r of nouv.slice().sort((a,b)=>a.tot-b.tot)){ const v=veh(r.veh), trip=[]; let ch=0;
        reste.slice().forEach(c=>{ if(elig(c,v)&&ch+c.kg<=v.kg){ trip.push(c.id); ch+=c.kg; reste=reste.filter(x=>x!==c); } });
        if(trip.length){ r.stops.push('DEPOT'); r.stops=r.stops.concat(trip); seq(r); deux+=trip.length; prog=true; } if(!reste.length) break; } } }
  nouv.forEach(r=>r.stops.forEach(id=>{ if(id!=='DEPOT') cmd(id).etat='Programmé'; }));
  X.ds.sel=''; X.ds.rsel=[];
  const msg=(libres.length-reste.length)+'/'+libres.length+' commande(s) sur '+nouv.length+' itinéraire(s)'+(deux?' · '+deux+' en second trajet':'')+(reste.length?' · '+reste.length+' non programmée(s) (capacité, caractéristique ou zone du véhicule)':'')+(rap.hj.length?' · '+rap.hj.length+' hors jour de passage':'')+(rap.sg.length?' · '+rap.sg.length+' sans GPS':'');
  X.ds.autoMsg=msg; if(silent) return;
  closeModal(); render();
  toast('Itinéraires planifiés',(libres.length-reste.length)+'/'+libres.length+' commande(s) sur '+nouv.length+' itinéraire(s)'+(deux?' · '+deux+' en second trajet (retour au dépôt)':'')+(reste.length?' · '+reste.length+' non programmée(s) (capacité ou caractéristique du véhicule)':'')+(rap.hj.length?' · '+rap.hj.length+' hors jour de passage':'')+(rap.sg.length?' · '+rap.sg.length+' sans GPS':''),(reste.length||rap.hj.length||rap.sg.length)?'warn':'ok');
};

/* planification automatique : déclenchée quand les entrées changent (commandes du jour, véhicules disponibles, zones des véhicules) */
const sigAuto = () => X.ds.jour+'|'+cmdsJ().filter(c=>c.etat!=='Livré'&&!(c.route&&route(c.route)&&route(c.route).statut!=='Brouillon')).map(c=>c.id+c.kg+(c.req||'')).sort().join(',')+'|'+chauffeurs().map(v=>v.im+':'+v.kg+':'+(v.zones||[]).join('/')).sort().join(',')+'|'+(X.logiPar||{}).zv;
function autoPlan(){ if(X.ds.auto===false) return; const sg=sigAuto(); if(X.ds.autoSig===sg) return;
  X.ds.autoSig=sg; if(!cmdsJ().some(c=>c.etat!=='Livré')) return; dsPlanifier(true); X.ds.autoSig=sigAuto(); }
window.dsAuto = v => { X.ds.auto=v; if(v){ X.ds.autoSig=null; } render(); toast(v?'Planification automatique activée':'Planification automatique désactivée',v?'Le plan se recalcule quand les commandes ou les véhicules changent':'Le plan reste manuel jusqu\'à réactivation',v?'ok':'warn'); };
window.dsReplanifier = function(){ X.ds.autoSig=null; dsPlanifier(); X.ds.autoSig=sigAuto(); };

/* ── Actions manuelles ── */
function assignCore(id,rid){ const c=cmd(id), ancien=c.route&&route(c.route);
  if(ancien&&ancien.statut!=='Brouillon') return 'Itinéraire déjà partagé : reprogrammation impossible';
  if(c.etat==='Livré') return 'Commande déjà livrée';
  if(rid){ const r=route(rid), v=veh(r.veh);
    if(!elig(c,v)) return r.ch+' : le véhicule n\'a pas la caractéristique « '+c.req+' »';
    if(r!==ancien&&dernierTrip(r)+c.kg>r.cap&&!X.ds.par.retour) return r.ch+' : capacité dépassée ('+(dernierTrip(r)+c.kg)+' kg pour '+r.cap+' kg)'; }
  if(ancien){ ancien.stops=ancien.stops.filter(x=>x!==id); recalc(ancien); if(!ancien.n) X.ds.routes=X.ds.routes.filter(r=>r!==ancien); }
  c.route=null; c.seq=0; c.etat='Non programmé'; c.deb=c.arr=c.fin=null; c.late=0;
  if(rid){ const r=route(rid); if(dernierTrip(r)+c.kg>r.cap) r.stops.push('DEPOT'); r.stops.push(id); c.etat='Programmé'; seq(r); }
  return null; }
window.dsAssigner = function(id,rid){ const e=assignCore(id,rid); if(e) toast('Affectation impossible',e,'err'); render(); };
window.dsAssignerSel = function(rid){ if(!rid) return; let n=0,err=[]; X.ds.osel.slice().forEach(id=>{ const e=assignCore(id,rid); if(e) err.push(e); else n++; }); X.ds.osel=[]; render();
  toast('Affectation',n+' commande(s) assignée(s)'+(err.length?' · '+err.length+' refusée(s) : '+err[0]:''),err.length?'warn':'ok'); };
window.dsMonter = function(rid,id,d){ const r=route(rid), i=r.stops.indexOf(id), j=i+d; if(r.statut!=='Brouillon'||j<0||j>=r.stops.length||r.stops[j]==='DEPOT') return; [r.stops[i],r.stops[j]]=[r.stops[j],r.stops[i]]; recalc(r); render(); };
window.dsOptimiser = function(rid){ const r=route(rid), av=r.km; if(r.statut!=='Brouillon'){ toast('Itinéraire partagé','Optimisation possible avant le partage','err'); return; } seq(r); render(); toast('Itinéraire optimisé',av-r.km>.05?'Trajet réduit de '+FQ(Math.round((av-r.km)*10)/10)+' km':'Ordre déjà optimal'); };
window.dsSel = (k,v) => { X.ds[k]=v; render(); };
window.dsDrop = function(e,rid){ e.preventDefault(); const id=e.dataTransfer.getData('text'); if(!cmd(id)) return; if(X.ds.osel.indexOf(id)>=0&&X.ds.osel.length>1) dsAssignerSel(rid); else dsAssigner(id,rid); };
window.dsJourNav = d => { const L=jours(), i=Math.max(0,L.indexOf(X.ds.jour)); dsJour(L[Math.min(L.length-1,Math.max(0,i+d))]); };
const dsNav = () => xbtn('‹ Jour précédent','dsJourNav(-1)','g',1)+xbtn('Jour suivant ›','dsJourNav(1)','g',1)+' ';
window.dsJour = v => { X.ds.jour=v; X.ds.sel=''; X.ds.cmdSel=''; X.ds.osel=[]; X.ds.rsel=[]; render(); };
window.dsChk = (k,id,on_) => { const a=X.ds[k==='o'?'osel':'rsel'], i=a.indexOf(id); if(on_&&i<0) a.push(id); if(!on_&&i>=0) a.splice(i,1); render(); };
window.dsChkAll = (k,on_) => { X.ds[k==='o'?'osel':'rsel']=on_?(k==='o'?cmdsJ().map(c=>c.id):routesJ().map(r=>r.id)):[]; render(); };
window.dsSelZone = z => { X.ds.osel=z?cmdsJ().filter(c=>pt(c.cl).zone===z).map(c=>c.id):[]; render(); if(z) toast('Sélection par zone',X.ds.osel.length+' commande(s) dans la zone '+z); };
window.dsService = (ch,v) => { X.ds.par.use[ch]=v; render(); toast(v?'Conducteur en service':'Conducteur hors service',ch+(v?' : inclus dans la planification':' : exclu de la planification')); };
window.dsFiltre = v => { X.ds.flt=v.trim().toLowerCase(); render(); };
function deplanifier(ids){ ids.forEach(id=>{ const c=cmd(id), r=c.route&&route(c.route); if(r&&r.statut!=='Brouillon') return; assignCore(id,''); }); }
window.dsDeplanifier = function(){ const ids=new Set(X.ds.osel);
  X.ds.rsel.forEach(rid=>{ const r=route(rid); if(r&&r.statut==='Brouillon') r.stops.forEach(i=>{ if(i!=='DEPOT') ids.add(i); }); });
  if(!ids.size){ toast('Rien de sélectionné','Cochez des commandes ou des conducteurs','warn'); return; }
  deplanifier([...ids]); X.ds.osel=[]; X.ds.rsel=[]; render(); toast('Déplanifié',ids.size+' commande(s) remises en « non programmé »'); };
window.dsEchanger = function(){ const rs=X.ds.rsel.map(route);
  if(rs.length!==2||rs.some(r=>r.statut!=='Brouillon')){ toast('Échange impossible','Cochez exactement deux itinéraires non partagés','warn'); return; }
  const [a,b]=rs, sa=a.stops.slice(), sb=b.stops.slice();
  const bad=sa.filter(i=>i!=='DEPOT').map(cmd).find(c=>!elig(c,veh(b.veh)))||sb.filter(i=>i!=='DEPOT').map(cmd).find(c=>!elig(c,veh(a.veh)));
  if(bad){ toast('Échange impossible','« '+bad.cl+' » exige : '+bad.req,'err'); return; }
  a.stops=sb; b.stops=sa; recalc(a); recalc(b); X.ds.rsel=[]; render();
  toast('Itinéraires échangés',a.ch+' ↔ '+b.ch+(a.kg>a.cap||b.kg>b.cap?' · capacité dépassée : ajustez':''),a.kg>a.cap||b.kg>b.cap?'warn':'ok'); };
window.dsInverser = function(){ const rs=X.ds.rsel.map(route).filter(r=>r.statut==='Brouillon'); if(!rs.length){ toast('Rien de sélectionné','Cochez un itinéraire non partagé','warn'); return; }
  rs.forEach(r=>{ r.stops.reverse(); recalc(r); }); render(); toast('Ordre inversé',rs.length+' itinéraire(s)'); };
window.dsCopier = function(){ const src=new Set(X.ds.osel); X.ds.rsel.forEach(rid=>{ const r=route(rid); if(r) r.stops.forEach(i=>{ if(i!=='DEPOT') src.add(i); }); });
  if(!src.size){ toast('Rien de sélectionné','Cochez des commandes ou des conducteurs','warn'); return; }
  const j=jours(), k=j.indexOf(X.ds.jour), cible=j[k+1]||String(+X.ds.jour.slice(0,2)+1).padStart(2,'0')+X.ds.jour.slice(2); let n=0;
  src.forEach(id=>{ const c=cmd(id), cp=Object.assign({},c,{id:c.id+'-C'+(X.ds.nr++),date:cible,liv:null,route:null,seq:0,etat:'Non programmé',late:0,src:'Copie du '+c.date,deb:null,arr:null,fin:null,preuve:null}); X.ds.cmds.push(cp); n++; });
  X.ds.osel=[]; X.ds.rsel=[]; render(); toast('Commandes copiées',n+' commande(s) copiée(s) au '+cible); };
window.dsSupprimer = function(){ const ids=X.ds.osel.filter(id=>{ const c=cmd(id), r=c.route&&route(c.route); return c.etat!=='Livré'&&(!r||r.statut==='Brouillon'); });
  if(!X.ds.osel.length){ toast('Rien de sélectionné','Cochez des commandes','warn'); return; }
  if(!ids.length){ toast('Suppression impossible','Les commandes partagées ou livrées ne peuvent pas être supprimées','err'); return; }
  deplanifier(ids); X.ds.cmds=X.ds.cmds.filter(c=>ids.indexOf(c.id)<0); X.ds.osel=[]; render(); toast('Commandes supprimées',ids.length+' commande(s)'); };
window.dsReinit = function(){ X.ds.routes.filter(r=>r.jour===X.ds.jour&&r.statut==='Brouillon').forEach(r=>r.stops.forEach(id=>{ if(id==='DEPOT') return; const c=cmd(id); c.route=null; c.seq=0; c.etat='Non programmé'; }));
  X.ds.routes=X.ds.routes.filter(r=>r.jour!==X.ds.jour||r.statut!=='Brouillon'); render(); toast('Plan réinitialisé','Les itinéraires partagés sont conservés'); };

/* ── Commandes : ajout / modification / reprogrammation ── */
const tsel = (k,v,deb,fin) => { let o=''; for(let m=deb;m<=fin;m+=30) o+='<option value="'+m+'"'+(m===v?' selected':'')+'>'+HM(m)+'</option>'; return '<select data-k="'+k+'">'+o+'</select>'; };
xmodal('ds-cmd',id=>{ const c=id?cmd(id):{cl:Object.keys(X.gps)[0],kg:150,dur:15,w:[480,1020],prio:'Normale',req:''}, neuf=!id;
  return {s:'m',t:neuf?'Ajouter une commande':'Modifier la commande',b:
   '<div class="frow fr2"><div class="f"><label>Client (lieu) <span class="req">*</span></label><select data-k="cl" onchange="dsCmdCl(this.value)">'+Object.keys(X.gps).sort().map(k=>'<option'+(k===c.cl?' selected':'')+'>'+esc(k)+'</option>').join('')+'</select></div>'
   +'<div class="f"><label>Priorité</label><select data-k="pr">'+['Haute','Normale','Basse'].map(p=>'<option'+(p===c.prio?' selected':'')+'>'+p+'</option>').join('')+'</select></div></div>'
   +'<div class="frow fr2">'+fld('Date de livraison (jj/mm)',neuf?(prochainPassage(c.cl,X.ds.jour)||X.ds.jour):c.date,{req:1,k:'dt',ph:'17/08'})+fld('Circuit (automatique)',(zcDe(c.cl).circ||{}).id||'Aucun circuit pour cette zone',{k:'ci',ro:1,hint:'Déduit de la zone du client ; modifiable dans Zones et circuits.'})+'</div>'
   +'<div class="frow fr3">'+fld('Poids (kg)',c.kg,{req:1,num:1,k:'kg'})+fld('Durée de service (min)',c.dur,{req:1,num:1,k:'du'})+'<div class="f"><label>Compétence / caractéristique du véhicule</label><select data-k="rq">'+REQ.map(r=>'<option value="'+r+'"'+(r===c.req?' selected':'')+'>'+(r||'Aucune')+'</option>').join('')+'</select></div></div>'
   +'<div class="frow fr2"><div class="f"><label>Fenêtre de temps : de</label>'+tsel('w1',c.w[0],300,1200)+'</div><div class="f"><label>à</label>'+tsel('w2',c.w[1],300,1200)+'</div></div>',
   f:xpied(1,'dsCmdOk(\''+(id||'')+'\')',neuf?'Ajouter':'Enregistrer')}; });
window.dsCmdCl = function(cl){ const m=mb(), dt=m.querySelector('[data-k=dt]'), ci=m.querySelector('[data-k=ci]');
  if(dt) dt.value=prochainPassage(cl,X.ds.jour)||X.ds.jour; if(ci) ci.value=(zcDe(cl).circ||{}).id||'Aucun circuit pour cette zone'; };
window.dsCmdOk = function(id){ const m=mb(), g=k=>m.querySelector('[data-k="'+k+'"]').value, kg=xnum(g('kg')), du=xnum(g('du')), w1=+g('w1'), w2=+g('w2');
  if(!(kg>0)){ toast('Poids invalide','Indiquez un poids supérieur à 0','err'); return; }
  if(!(du>0&&du<=480)){ toast('Durée invalide','Entre 1 et 480 minutes','err'); return; }
  if(!/^\d{2}\/\d{2}$/.test(g('dt'))){ toast('Date invalide','Format jj/mm, par exemple 17/08','err'); return; }
  if(w2<=w1){ toast('Fenêtre invalide','L\'heure de fin doit suivre l\'heure de début','err'); return; }
  let c=id&&cmd(id); const v={cl:g('cl'),date:g('dt'),prio:g('pr'),kg:kg,vol:Math.round(kg/25)/10,dur:Math.round(du),w:[w1,w2],req:g('rq')};
  if(c){ const r=c.route&&route(c.route); if(c.etat==='Livré'||(r&&r.statut!=='Brouillon')){ toast('Modification impossible','Commande déjà partagée ou livrée','err'); return; }
    Object.assign(c,v); if(r){ if(!elig(c,veh(r.veh))){ assignCore(c.id,''); } else recalc(r); } }
  else { c=Object.assign(mkCmd('CMD-'+String(900+X.ds.cmds.length+X.ds.nr++),v.cl,v.date,kg,'Saisie manuelle'),v); X.ds.cmds.push(c); }
  xfin([id?'Commande modifiée':'Commande ajoutée',c.cl+' · '+c.kg+' kg · '+HM(c.w[0])+'–'+HM(c.w[1])]); };
window.dsModifier = function(){ if(X.ds.osel.length!==1){ toast('Modification','Cochez une seule commande','warn'); return; } modal('ds-cmd',X.ds.osel[0]); };
xmodal('ds-rep',()=>({s:'s',t:'Reprogrammer les commandes',b:'<div class="f"><label>Nouvelle date (jj/mm) <span class="req">*</span></label><input data-k="rd" value="'+(jours()[jours().indexOf(X.ds.jour)+1]||'19/08')+'" placeholder="19/08"></div>'+xnote(X.ds.osel.length+' commande(s) sélectionnée(s) seront déplacées et déplanifiées.','i'),f:xpied(1,'dsRepOk()','Reprogrammer')}));
window.dsReprog = function(){ if(!X.ds.osel.length){ toast('Rien de sélectionné','Cochez des commandes','warn'); return; } modal('ds-rep'); };
window.dsRepOk = function(){ const d=mb().querySelector('[data-k=rd]').value.trim(); if(!/^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])$/.test(d)){ toast('Date invalide','Format jj/mm, par exemple 19/08','err'); return; }
  const ids=X.ds.osel.filter(id=>{ const c=cmd(id), r=c.route&&route(c.route); return c.etat!=='Livré'&&(!r||r.statut==='Brouillon'); });
  deplanifier(ids); ids.forEach(id=>cmd(id).date=d); X.ds.osel=[]; closeModal(); render(); toast('Commandes reprogrammées',ids.length+' commande(s) au '+d+(ids.length<X.ds.osel.length?'':'')); };

window.dsReprogPassage = function(){ const ids=(X.ds.rapport||{hj:[]}).hj.slice(); let n=0;
  ids.forEach(id=>{ const c=cmd(id); if(!c) return; const d=prochainPassage(c.cl,X.ds.jour); if(d){ c.date=d; c.motif=''; n++; } });
  X.ds.rapport={hj:[],sg:(X.ds.rapport||{sg:[]}).sg}; render(); toast('Commandes reprogrammées',n+' commande(s) déplacée(s) au prochain jour de passage de leur zone'); };
window.dsParZ = (k,v) => { X.ds.par[k]=v; renderOverlay(); };

/* ── Paramètres de planification ── */
const par = () => X.ds.par;
window.dsPar = (k,v) => { const P=par(); if(k==='depotMin'){ const n=Math.round(xnum(v)); P.depotMin=n>=0&&n<=240?n:15; } else if(k==='pdur') P.pause.dur=+v; else if(k==='pde'){ P.pause.de=+v; P.pause.a=Math.max(P.pause.a,+v+30); } else if(k==='pa') P.pause.a=Math.max(+v,P.pause.de+15); else if(k==='pon') P.pause.on=v; else P[k]=v; renderOverlay(); };
window.dsDepotMin = v => { const n=Math.round(xnum(v)); if(n>=0&&n<=240) X.ds.par.depotMin=n; };
window.dsUse = (ch,v) => { par().use[ch]=v; renderOverlay(); };
window.dsUseAll = v => { dispo().forEach(x=>par().use[x.ch]=v); renderOverlay(); };
window.dsWt = (ch,i,v) => { const w=wt(ch).slice(); w[i]=+v; if(w[1]<=w[0]) w[1-i]=i?w[0]+30:w[1]-30; par().wt[ch]=w; renderOverlay(); };
window.dsParRaz = () => { X.ds.par.use={}; X.ds.par.wt={}; X.ds.par.changes=true; X.ds.par.retour=true; X.ds.par.depotMin=15; X.ds.par.pause={on:true,dur:30,de:720,a:780}; renderOverlay(); };
function apercuZones(libres){ const J=X.ds.jour, P=X.ds.par, G={};
  libres.forEach(c=>{ const i=zcDe(c.cl), k=i.circ?i.circ.nom:'Zone '+i.zone; (G[k]=G[k]||{k:k,j:i.jours,n:0,kg:0,ok:i.gps&&jourOk(c.cl,J),gps:i.gps}); G[k].n++; G[k].kg+=c.kg; });
  const L=Object.keys(G).map(k=>G[k]).sort((a,b)=>b.kg-a.kg); if(!L.length) return '<div class="mini" style="margin-top:8px">Aucune commande à planifier le '+J+'.</div>';
  return '<div style="margin-top:8px;overflow:auto"><table class="tbl"><thead><tr><th>Zone / circuit</th><th>Jours de passage</th><th style="text-align:right">Commandes</th><th style="text-align:right">Poids</th><th>Le '+J+' ('+jourSem(J)+')</th></tr></thead><tbody>'
   +L.map(g=>'<tr><td><b>'+esc(g.k)+'</b></td><td>'+esc(g.j||'tous les jours')+'</td><td style="text-align:right">'+g.n+'</td><td style="text-align:right">'+F(g.kg)+' kg</td><td>'+(!g.gps?xb('Sans GPS','d'):g.ok?xb('Planifiable','o'):xb(P.jours!==false?'Exclue (hors jour)':'Planifiée malgré le jour','w'))+'</td></tr>').join('')+'</tbody></table></div>'; }
xmodal('ds-plan',()=>{ const P=par(), dr=dispo(), act=dr.filter(v=>on(v.ch)).length, libres=cmdsJ().filter(c=>c.etat!=='Livré'&&!(c.route&&route(c.route)&&route(c.route).statut!=='Brouillon')), n=P.changes?libres.length:libres.filter(c=>!c.route).length;
  const lignes=dr.map(v=>{ const r=routesJ().find(x=>x.ch===v.ch), w=wt(v.ch);
    return '<tr'+(on(v.ch)?' style="background:var(--warn-soft)"':'')+'><td>'+xchk(on(v.ch),'dsUse(\''+q1(v.ch)+'\',this.checked)','')+'</td><td class="mini">'+(r?r.n+' arrêt(s) · '+FQ(Math.round(r.km*10)/10)+' km':'-')+'</td><td><b>'+esc(v.ch)+'</b></td>'
      +'<td><select onchange="dsWt(\''+q1(v.ch)+'\',0,this.value)">'+Array.from({length:19},(_,i)=>300+i*30).map(m=>'<option value="'+m+'"'+(m===w[0]?' selected':'')+'>'+HM(m)+'</option>').join('')+'</select></td>'
      +'<td><select onchange="dsWt(\''+q1(v.ch)+'\',1,this.value)">'+Array.from({length:19},(_,i)=>600+i*30).map(m=>'<option value="'+m+'"'+(m===w[1]?' selected':'')+'>'+HM(m)+'</option>').join('')+'</select></td>'
      +'<td>'+Math.floor((w[1]-w[0])/60)+' h '+String((w[1]-w[0])%60).padStart(2,'0')+'</td><td>'+esc(v.type)+' ('+esc(v.im)+')</td><td>'+(r?F(r.kg):0)+' / '+F(v.kg)+'</td><td class="mini">'+((v.car||[]).join(', ')||'—')+'</td></tr>'; }).join('');
  return {s:'xl',t:'Planification automatique',b:
   '<div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:8px"><div>'
   +xchk(P.changes,'dsPar(\'changes\',this.checked)','<b>Changements autorisés</b> (autoriser toutes les modifications de la solution actuelle)')
   +xchk(P.retour,'dsPar(\'retour\',this.checked)','Retour au dépôt pour plus de commandes')
   +'<div style="margin:4px 0 6px 24px" class="mini">Durée de la visite au dépôt (minutes) <input class="num" style="width:70px" value="'+P.depotMin+'" oninput="dsDepotMin(this.value)"></div>'
   +xchk(P.pause.on,'dsPar(\'pon\',this.checked)','Planifier une pause')
   +(P.pause.on?'<div style="margin:4px 0 0 24px" class="mini">Durée <select onchange="dsPar(\'pdur\',this.value)">'+[15,30,45,60].map(d=>'<option value="'+d+'"'+(d===P.pause.dur?' selected':'')+'>'+d+' min</option>').join('')+'</select> · entre '
      +'<select onchange="dsPar(\'pde\',this.value)">'+Array.from({length:9},(_,i)=>600+i*30).map(m=>'<option value="'+m+'"'+(m===P.pause.de?' selected':'')+'>'+HM(m)+'</option>').join('')+'</select> et '
      +'<select onchange="dsPar(\'pa\',this.value)">'+Array.from({length:9},(_,i)=>630+i*30).map(m=>'<option value="'+m+'"'+(m===P.pause.a?' selected':'')+'>'+HM(m)+'</option>').join('')+'</select></div>':'')
   +'</div><div style="text-align:right"><b>Planification avec '+n+'/'+libres.length+' commandes &amp; '+act+'/'+dr.length+' conducteurs</b><br><a href="javascript:void 0" onclick="dsUseAll(true)">Planifier avec tous les conducteurs</a></div></div>'
   +'<div style="border:1px solid var(--line);border-radius:8px;padding:10px;margin:6px 0 10px"><b>Zones et circuits de livraison</b> <span class="mini">(positions GPS des clients et paramétrage des zones)</span>'
   +'<div style="margin-top:6px">'+xchk(P.zc!==false,'dsParZ(\'zc\',this.checked)','Regrouper les arrêts par <b>circuit</b>, puis par <b>zone</b> (un circuit suit l\'ordre de ses arrêts)')
   +xchk(P.jours!==false,'dsParZ(\'jours\',this.checked)','Respecter les <b>jours de passage</b> des zones et circuits (les autres commandes sont proposées à la reprogrammation)')+'</div>'
   +'<div class="mini" style="margin:6px 0 4px">Source des livraisons à planifier</div>'+xsel(SRC_LIV,(X.logiPar||{}).src,'lgSrc(this.value,1)','340px')
   +apercuZones(libres)+'</div>'
   +'<div style="display:flex;gap:8px;margin-bottom:8px">'+xbtn('Utiliser tous','dsUseAll(true)','s',1)+xbtn('N\'en utiliser aucun','dsUseAll(false)','s',1)+'<span class="sp" style="margin-left:auto">'+xbtn('Réinitialiser','dsParRaz()','s',1)+'</span></div>'
   +'<div style="overflow:auto"><table class="tbl"><thead><tr><th></th><th># / Distance / Durée</th><th>Conducteur</th><th>WT de</th><th>WT à</th><th>Durée WT</th><th>Véhicule</th><th>Poids</th><th>Caract.</th></tr></thead><tbody>'+lignes+'</tbody></table></div>'
   +(act?'':xnote('Aucun conducteur utilisé : activez au moins un conducteur.','w')),
   f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp"><button class="b b-p"'+(act&&n?'':' disabled')+' onclick="dsPlanifier()">Planifier automatiquement</button></div>'}; });

/* ── Assistant de configuration (3 étapes) ── */
const WZ = () => X.ds.wz;
window.dsWzOuvrir = function(){ const wz=WZ(); wz.step=1; wz.q=''; wz.lieu=Math.max(0,LIEUX.findIndex(l=>l[1]===X.depotGps.lat&&l[2]===X.depotGps.lon)); wz.act=X.ds.act; wz.n=chauffeurs().length; const w=wt(chauffeurs()[0]?chauffeurs()[0].ch:''); wz.de=w[0]; wz.a=w[1]; wz.pause=par().pause.on; wz.pd=par().pause.dur; wz.p1=par().pause.de; wz.p2=par().pause.a; modal('ds-wz'); };
window.dsWzSet = (k,v) => { WZ()[k]=v; renderOverlay(); };
window.dsWzN = v => { WZ().n=v; const bad=!(Math.round(+v)>=1), e=document.getElementById('wzerr'), b=document.getElementById('wznext'); if(e) e.style.display=bad?'':'none'; if(b) b.disabled=bad; const f=e&&e.closest('.f'); if(f) f.classList.toggle('bad',bad); };
window.dsWzQ = v => { WZ().q=v; const el=document.getElementById('wzres'); if(el) el.innerHTML=wzLieux(); };
window.dsWzNav = d => { const wz=WZ(); if(d>0){ if(wz.step===2&&!wz.act) return; if(wz.step===3) return dsWzFin(); } wz.step=Math.max(1,Math.min(3,wz.step+d)); renderOverlay(); };
const wzLieux = () => { const wz=WZ(), l=LIEUX.map((x,i)=>[x,i]).filter(p=>!wz.q||p[0][0].toLowerCase().indexOf(wz.q.toLowerCase())>=0);
  return l.length?l.map(p=>'<div onclick="dsWzSet(\'lieu\','+p[1]+')" style="cursor:pointer;padding:8px 10px;border:1px solid '+(wz.lieu===p[1]?'var(--accent)':'var(--line)')+';border-radius:8px;margin-bottom:6px;background:'+(wz.lieu===p[1]?'rgba(46,158,91,.1)':'transparent')+'"><b>'+esc(p[0][0])+'</b><span class="mini"> · '+p[0][1].toFixed(4)+', '+p[0][2].toFixed(4)+'</span></div>').join(''):'<div class="mini">Aucune adresse trouvée.</div>'; };
xmodal('ds-wz',()=>{ const wz=WZ(), opt=(a,b,s,v)=>{ let o=''; for(let m=a;m<=b;m+=30) o+='<option value="'+m+'"'+(m===v?' selected':'')+'>'+HM(m)+'</option>'; return '<select onchange="dsWzSet(\''+s+'\',+this.value)">'+o+'</select>'; };
  const nBad=wz.step===3&&!(Math.round(+wz.n)>=1);
  const corps=wz.step===1?'<h2 style="margin:4px 0">Où est votre dépôt ?</h2><div class="mini" style="margin-bottom:10px">Entrez l\'endroit où vos conducteurs commencent chaque jour.</div><input placeholder="Rechercher une adresse…" value="'+esc(wz.q)+'" oninput="dsWzQ(this.value)" style="width:100%;margin-bottom:10px"><div id="wzres" style="max-height:240px;overflow:auto">'+wzLieux()+'</div>'
    :wz.step===2?'<h2 style="margin:4px 0">Que faites-vous ?</h2><div class="mini" style="margin-bottom:10px">Choisissez ce qui convient le mieux (la durée de service par défaut en dépend).</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px 24px">'+Object.keys(ACT).map(a=>'<label class="perm"><input type="radio" name="wza" '+(wz.act===a?'checked':'')+' onchange="dsWzSet(\'act\',\''+q1(a)+'\')"> <span>'+esc(a)+'</span></label>').join('')+'</div>'
    :'<h2 style="margin:4px 0">Configurez vos conducteurs</h2><div class="mini" style="margin-bottom:10px">Vous pourrez toujours ajuster plus tard dans les paramètres de planification.</div><div class="frow fr2"><div class="f'+(nBad?' bad':'')+'"><label>Nombre de conducteurs</label><input class="num" value="'+esc(wz.n)+'" oninput="dsWzN(this.value)"><span class="err" id="wzerr" style="'+(nBad?'':'display:none')+'">Veuillez entrer un nombre de conducteurs</span><span class="hint">'+dispo().length+' véhicule(s) disponible(s)</span>'+'</div>'
      +'<div class="f"><label>Temps de travail des conducteurs</label><div style="display:flex;gap:6px;align-items:center">'+opt(300,1200,'de',wz.de)+' — '+opt(330,1230,'a',wz.a)+'</div></div></div>'
      +'<label class="perm" style="margin:8px 0"><input type="checkbox" '+(wz.pause?'checked':'')+' onchange="dsWzSet(\'pause\',this.checked)"> <span>Planifier une pause</span></label>'
      +(wz.pause?'<div class="frow fr2"><div class="f"><label>Durée de la pause</label><select onchange="dsWzSet(\'pd\',+this.value)">'+[15,30,45,60].map(d=>'<option value="'+d+'"'+(d===wz.pd?' selected':'')+'>'+d+' min</option>').join('')+'</select></div><div class="f"><label>La pause doit avoir lieu entre</label><div style="display:flex;gap:6px;align-items:center">'+opt(600,900,'p1',wz.p1)+' — '+opt(630,930,'p2',wz.p2)+'</div></div></div>':'');
  return {s:'m',t:'Pour commencer · étape '+wz.step+'/3',b:corps,f:'<button class="b b-s"'+(wz.step===1?' disabled':'')+' onclick="dsWzNav(-1)">Précédent</button><div class="sp"><button class="b b-p" id="wznext"'+((wz.step===2&&!wz.act)||nBad?' disabled':'')+' onclick="dsWzNav(1)">'+(wz.step===3?'Terminer':'Suivant')+'</button></div>'}; });
window.dsWzFin = function(){ const wz=WZ(), n=Math.round(+wz.n);
  if(!(n>=1&&n<=50)){ dsWzSet('n',wz.n); return; }
  if(wz.a<=wz.de){ toast('Temps de travail invalide','L\'heure de fin doit suivre l\'heure de début','err'); return; }
  if(wz.pause&&wz.p2<=wz.p1){ toast('Pause invalide','La fin de la plage doit suivre son début','err'); return; }
  const l=LIEUX[wz.lieu]; X.depotGps={lat:l[1],lon:l[2]}; X.ds.act=wz.act||X.ds.act;
  const dr=dispo(); dr.forEach((v,i)=>{ par().use[v.ch]=i<n; par().wt[v.ch]=[wz.de,wz.a]; });
  par().pause={on:wz.pause,dur:wz.pd,de:wz.p1,a:wz.p2}; X.ds.routes.forEach(r=>{ if(r.statut==='Brouillon'){ r.start=wt(r.ch)[0]; r.end=wt(r.ch)[1]; } recalc(r); });
  closeModal(); render(); toast('Configuration enregistrée','Dépôt : '+l[0]+' · '+Math.min(n,dr.length)+' conducteur(s)'+(n>dr.length?' (seulement '+dr.length+' véhicule(s) disponible(s))':''),n>dr.length?'warn':'ok'); };

/* ── Partage, suivi, preuve de livraison ── */
window.dsPartager = function(){ const rs=routesJ().filter(r=>r.statut==='Brouillon');
  if(!rs.length){ toast('Aucun itinéraire à partager','Planifiez d\'abord les itinéraires','warn'); return; }
  const late=rs.reduce((a,r)=>a+r.stops.filter(id=>id!=='DEPOT'&&cmd(id).late>0).length,0);
  rs.forEach(r=>{ r.statut='Partagé'; r.stops.forEach(id=>{ if(id==='DEPOT') return; const c=cmd(id);
      X.ds.notif.unshift({h:DATE_SYS.jjmm+' '+heure(),cl:c.cl,msg:'SMS · livraison prévue le '+c.date+' vers '+HM(c.deb)+' ('+r.ch+')'}); });
    r.stops.forEach(id=>{ if(id==='DEPOT') return; const c=cmd(id); if(c.cmdCli&&!c.liv&&window.cmdVersBl){ const l=cmdVersBl(c.cmdCli,1); if(l) c.liv=l.n; } });
    const reels=lier(r);
    if(reels.length){ const tid=tourId(); X.tour.push({id:tid,date:r.jour,zone:(pt(reels[0].cl)||{}).zone||'—',veh:r.veh,st:0,ld:[],sc:[]}); reels.forEach(c=>{ const l=livDe(c.liv); if(l) l.tour=tid; }); r.tour=tid; } });
  if(!X.ds.mob) X.ds.mob=rs[0].ch; render();
  toast('Itinéraires partagés',rs.length+' conducteur(s) notifié(s) sur mobile · SMS d\'heure d\'arrivée envoyés'+(late?' · '+late+' arrêt(s) en retard prévu':''),late?'warn':'ok'); };
const sortieOk = c => { const l=c.liv&&livDe(c.liv); return !l||l.st>=2; };
function livrer(c,preuve){ c.etat='Livré'; c.preuve=preuve; const l=c.liv&&livDe(c.liv); if(l) l.st=3; }
window.dsAvancer = function(min){ const rs=X.ds.routes.filter(r=>r.statut!=='Brouillon'&&r.jour===X.ds.jour); if(!rs.length){ toast('Aucun itinéraire partagé','Partagez les itinéraires pour démarrer le suivi','warn'); return; }
  X.ds.tick=(X.ds.tick==null?Math.min(...rs.map(r=>r.start))-30:X.ds.tick)+min; let n=0;
  rs.forEach(r=>{ r.stops.forEach(id=>{ if(id==='DEPOT') return; const c=cmd(id); if(c.etat!=='Livré'&&c.fin<=X.ds.tick&&sortieOk(c)){ livrer(c,{par:'Réception client',sig:true,photo:false,note:'Confirmé par le chauffeur (simulation)',h:HM(c.fin)}); n++; } else if(c.etat==='Programmé'&&c.arr<=X.ds.tick) c.etat='En cours'; });
    r.statut=r.stops.every(id=>id==='DEPOT'||cmd(id).etat==='Livré')?'Terminé':X.ds.tick>=r.start?'En cours':'Partagé'; });
  render(); toast('Il est '+HM(X.ds.tick),n?n+' livraison(s) terminée(s)':'Aucune nouvelle livraison'); };
window.dsRazSuivi = function(){ X.ds.tick=null; render(); };
xmodal('ds-pod',id=>{ const c=cmd(id), l=c.liv&&livDe(c.liv), du=l?l.due:0; return {s:'m',t:'Preuve de livraison · '+c.cl,b:
  '<div class="frow fr2">'+fld('Réceptionné par',c.cl.split(' ')[0]==='HOTEL'?'Réception':'Gérant',{req:1,k:'pr'})+fld('Montant encaissé (Ar)',du,{num:1,k:'pm',hint:du?'Dû : '+F(du)+' Ar':'Aucun montant dû'})+'</div>'
  +'<div style="display:flex;gap:16px;margin:6px 0 10px"><label class="perm"><input type="checkbox" data-k="sg" checked> <span>Signature du client</span></label><label class="perm"><input type="checkbox" data-k="ph"> <span>Photo de la livraison</span></label></div>'
  +'<div class="f"><label>Note</label><textarea data-k="pn" placeholder="Colis abîmé, client absent, remarque…"></textarea></div>',f:xpied(1,'dsLivrer(\''+id+'\')','Confirmer la livraison')}; });
window.dsLivrer = function(id){ const c=cmd(id), m=mb(), rd=k=>m.querySelector('[data-k="'+k+'"]')||{value:'',checked:false};
  if(!sortieOk(c)){ toast('Camion pas encore sorti','Préparation WMS, chargement et sortie sécurité à valider dans « Picking et départ camion »','err'); return; }
  if(!rd('sg').checked&&!rd('ph').checked){ toast('Preuve obligatoire','Signature ou photo requise','err'); return; }
  if(!rd('pr').value.trim()){ toast('Nom obligatoire','Indiquez qui a réceptionné','err'); return; }
  const mt=xnum(rd('pm').value), r=route(c.route);
  livrer(c,{par:rd('pr').value.trim(),sig:rd('sg').checked,photo:rd('ph').checked,note:rd('pn').value.trim(),h:heure()});
  if(mt>0&&c.liv) X.enc.push({id:'ENC-'+String(109+X.enc.length).padStart(4,'0'),liv:c.liv,cl:c.cl,lv:r?r.ch:'—',du:(livDe(c.liv)||{}).due||mt,enc:mt,st:'Saisi',h:aujourdhui.slice(0,5)+' '+heure()});
  if(r&&r.stops.every(i=>i==='DEPOT'||cmd(i).etat==='Livré')) r.statut='Terminé';
  xfin(['Livraison confirmée',c.cl+(mt>0&&c.liv?' · '+F(mt)+' Ar enregistrés aux encaissements livreurs':'')]); };
xmodal('ds-delay',()=>({s:'m',t:'Signaler un retard',b:'<div class="frow fr2"><div class="f"><label>Itinéraire</label><select data-k="dr">'+routesJ().filter(r=>r.statut!=='Terminé'&&r.statut!=='Brouillon').map(r=>'<option value="'+r.id+'">'+esc(r.ch)+' · '+r.id+'</option>').join('')+'</select></div>'+fld('Retard (minutes)',25,{num:1,k:'dm'})+'</div>'
  +xnote('Les heures d\'arrivée des arrêts restants sont recalculées et les clients concernés reçoivent un SMS.','i'),f:xpied(1,'dsRetard()','Appliquer')}));
window.dsRetard = function(){ const m=mb(), r=route(m.querySelector('[data-k=dr]').value), d=Math.round(xnum(m.querySelector('[data-k=dm]').value));
  if(!r){ toast('Aucun itinéraire partagé','Partagez d\'abord les itinéraires','err'); return; }
  if(!(d>0&&d<=240)){ toast('Retard invalide','Entre 1 et 240 minutes','err'); return; }
  r.decal=(r.decal||0)+d; recalc(r); let n=0;
  r.stops.forEach(id=>{ if(id==='DEPOT') return; const c=cmd(id); if(c.etat!=='Livré'){ n++; X.ds.notif.unshift({h:DATE_SYS.jjmm+' '+heure(),cl:c.cl,msg:'SMS · nouvelle heure d\'arrivée vers '+HM(c.deb)+' (retard de '+d+' min)'}); } });
  xfin(['Retard enregistré',r.ch+' : '+n+' client(s) prévenu(s) par SMS','warn']); };
xmodal('ds-import',()=>({s:'m',t:'Importer des commandes',b:'<div class="f"><label>Source</label><select data-k="src"><option>Fichier CSV de commandes</option><option>Ventes en ligne (portail)</option><option>Commandes mobiles</option></select></div>'
  +xnote(X.ds.pool.length?'<b>'+X.ds.pool.length+'</b> commande(s) prêtes à être importées (clients localisés par GPS).':'Aucune nouvelle commande à importer.','i'),f:xpied(1,'dsImporter()','Importer')}));
window.dsImporter = function(){ const src=mb().querySelector('[data-k=src]').value, n=X.ds.pool.length; if(!n){ closeModal(); toast('Rien à importer','Aucune nouvelle commande','warn'); return; }
  X.ds.pool.forEach(c=>{ c.src=src; c.dur=Math.round(ACT[X.ds.act]+c.kg/45); X.ds.cmds.push(c); }); X.ds.pool=[]; closeModal(); render(); toast('Commandes importées',n+' commande(s) à programmer · cliquez sur « Planification automatique »'); };

/* ── Carte ── */
function hull(P){ P=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]); if(P.length<3) return P; const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]); const lo=[],up=[];
  P.forEach(p=>{ while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0) lo.pop(); lo.push(p); });
  P.slice().reverse().forEach(p=>{ while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=0) up.pop(); up.push(p); }); lo.pop(); up.pop(); return lo.concat(up); }
function carte(){
  const W=640,H=400,D=X.depotGps, cs=cmdsJ(), P=(la,lo)=>[(lo-D.lon)*105,-(la-D.lat)*111];
  const pts=[[0,0]].concat(cs.map(c=>P(pt(c.cl).lat,pt(c.cl).lon)).filter(p=>Math.hypot(p[0],p[1])<=7));
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; pts.forEach(p=>{ x0=Math.min(x0,p[0]); x1=Math.max(x1,p[0]); y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); });
  const pad=.8, s=Math.min((W-50)/((x1-x0)+2*pad||1),(H-50)/((y1-y0)+2*pad||1));
  const ox=(W-(x1-x0+2*pad)*s)/2, oy=(H-(y1-y0+2*pad)*s)/2, cl=(v,m)=>Math.min(m-16,Math.max(16,v));
  const T=p=>[cl(ox+(p[0]-x0+pad)*s,W),cl(oy+(p[1]-y0+pad)*s,H)], loin=p=>{ const r=[ox+(p[0]-x0+pad)*s,oy+(p[1]-y0+pad)*s]; return r[0]<16||r[0]>W-16||r[1]<16||r[1]>H-16; };
  let g='<rect width="'+W+'" height="'+H+'" rx="8" fill="#F5F7F9"/>';
  for(let i=1;i<8;i++) g+='<line x1="0" y1="'+(i*H/8)+'" x2="'+W+'" y2="'+(i*H/8)+'" stroke="#fff" stroke-width="'+(i%3?1:3)+'"/><line x1="'+(i*W/8)+'" y1="0" x2="'+(i*W/8)+'" y2="'+H+'" stroke="#fff" stroke-width="'+(i%3?1:3)+'"/>';
  g+='<path d="M0 '+(H*.62)+' C '+(W*.25)+' '+(H*.5)+', '+(W*.5)+' '+(H*.75)+', '+W+' '+(H*.55)+'" fill="none" stroke="#E3EBFE" stroke-width="14" stroke-linecap="round"/>';
  X.zones.forEach(z=>{ const c=T(P(z.lat,z.lon)); if(c[0]>-80&&c[0]<W+80&&c[1]>-80&&c[1]<H+80) g+='<circle cx="'+c[0].toFixed(0)+'" cy="'+c[1].toFixed(0)+'" r="'+(z.r*s).toFixed(0)+'" fill="none" stroke="#747A88" stroke-dasharray="3 4" opacity=".7"/><text x="'+c[0].toFixed(0)+'" y="'+(c[1]-z.r*s+11).toFixed(0)+'" text-anchor="middle" font-size="9" fill="#5B606D">'+esc(z.nom)+'</text>'; });
  const rs=routesJ(), dim=r=>X.ds.sel&&X.ds.sel!==r.id?.28:1;
  rs.forEach(r=>{ const st=r.stops.filter(i=>i!=='DEPOT').map(id=>{ const c=cmd(id); return T(P(pt(c.cl).lat,pt(c.cl).lon)); }), d=T([0,0]), h=hull(st.concat([d]));
    if(h.length>=3) g+='<polygon points="'+h.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')+'" fill="'+r.col+'" fill-opacity="'+(.13*dim(r)).toFixed(2)+'" stroke="'+r.col+'" stroke-width="2" stroke-opacity="'+dim(r)+'" stroke-linejoin="round"/>';
    const chem=[d]; r.stops.forEach(id=>{ if(id==='DEPOT') chem.push(d); else { const c=cmd(id); chem.push(T(P(pt(c.cl).lat,pt(c.cl).lon))); } }); chem.push(d);
    g+='<polyline points="'+chem.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')+'" fill="none" stroke="'+r.col+'" stroke-width="1.8" stroke-dasharray="5 3" opacity="'+dim(r)+'"/>'; });
  cs.forEach(c=>{ const p=T(P(pt(c.cl).lat,pt(c.cl).lon)), r=c.route&&route(c.route), col=r?r.col:'#747A88', on_=X.ds.cmdSel===c.id, o=r?dim(r):1, fin=c.etat==='Livré', ch=X.ds.osel.indexOf(c.id)>=0;
    g+='<g style="cursor:pointer" opacity="'+o+'" onclick="dsSel(\'cmdSel\',\''+c.id+'\')">'+(ch?'<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="17" fill="none" stroke="#111" stroke-width="2"/>':'')+'<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+(on_?13:10)+'" fill="'+(fin?'#fff':col)+'" stroke="'+(fin?col:c.prio==='Haute'?'#BE123C':'#fff')+'" stroke-width="'+(fin||c.prio==='Haute'?3:2)+'"'+(loin(P(pt(c.cl).lat,pt(c.cl).lon))?' stroke-dasharray="3 2"':'')+'/><text x="'+p[0].toFixed(1)+'" y="'+(p[1]+3.6).toFixed(1)+'" text-anchor="middle" font-size="10" font-weight="700" fill="'+(fin?col:'#fff')+'">'+(fin?'✓':c.seq||'?')+'</text><title>'+esc(c.cl)+(c.seq?' · arrêt '+c.seq+' · '+HM(c.deb):' · non programmé')+' · priorité '+c.prio+'</title></g>'; });
  rs.filter(r=>X.ds.tick!=null&&r.statut!=='Brouillon').forEach(r=>{ let a=X.depotGps,b=X.depotGps,f=0; const t=X.ds.tick; let prevFin=r.start+(r.decal||0), pa=X.depotGps, trouve=false;
    for(const id of r.stops){ if(id==='DEPOT'){ pa=X.depotGps; continue; } const c=cmd(id), pc=pt(c.cl); if(t<c.arr){ a=pa; b=pc; f=Math.max(0,(t-prevFin)/Math.max(1,c.arr-prevFin)); trouve=true; break; } if(t<=c.fin){ a=pc; b=pc; trouve=true; break; } prevFin=c.fin; pa=pc; }
    if(!trouve){ a=pa; b=X.depotGps; f=Math.min(1,(t-prevFin)/Math.max(1,r.retour-prevFin)); }
    const p=T(P(a.lat+(b.lat-a.lat)*f,a.lon+(b.lon-a.lon)*f));
    g+='<g><rect x="'+(p[0]-10).toFixed(1)+'" y="'+(p[1]-7).toFixed(1)+'" width="20" height="14" rx="3" fill="'+r.col+'" stroke="#111" stroke-width="1.5"/><text x="'+p[0].toFixed(1)+'" y="'+(p[1]+3.5).toFixed(1)+'" text-anchor="middle" font-size="9" fill="#fff">▶</text><title>'+esc(r.ch)+' · '+HM(t)+'</title></g>'; });
  const d=T([0,0]); g+='<rect x="'+(d[0]-8).toFixed(1)+'" y="'+(d[1]-8).toFixed(1)+'" width="16" height="16" rx="3" fill="#fff" stroke="#111" stroke-width="2.5"/><text x="'+d[0].toFixed(1)+'" y="'+(d[1]+4).toFixed(1)+'" text-anchor="middle" font-size="10" font-weight="700">D</text>';
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;border-radius:8px">'+g+'</svg>';
}
function infoCmd(){ const J=X.ds.jour, sel=X.ds.cmds.find(c=>c.id===X.ds.cmdSel&&c.date===J), sc=badgeCmd;
  return sel?'<div style="margin-top:8px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12.5px"><b>'+esc(sel.cl)+'</b><span class="mini">'+esc(pt(sel.cl).zone)+' · '+sel.kg+' kg · priorité '+sel.prio+(sel.req?' · exige '+sel.req:'')+' · fenêtre '+HM(sel.w[0])+'–'+HM(sel.w[1])+(sel.deb?' · arrivée '+HM(sel.arr)+' · service '+HM(sel.deb)+'–'+HM(sel.fin):'')+' · '+esc(sel.src)+'</span>'+sc(sel)+(sel.route&&sel.etat!=='Livré'&&route(sel.route).statut!=='Brouillon'?xbtn('Preuve de livraison','modal(\'ds-pod\',\''+sel.id+'\')','p',1):'')+(sel.route&&route(sel.route).statut==='Brouillon'?xbtn('Retirer de l\'itinéraire','dsAssigner(\''+sel.id+'\',\'\')','s',1):'')+'</div>'
    :'<div class="mini" style="margin-top:6px">Cliquez sur un repère pour voir la commande · contour rouge : priorité haute · anneau noir : commande cochée · contour pointillé : client hors du cadre · cercles en pointillé : zones de livraison.</div>'; }
function badgeCmd(c){ return c.etat==='Livré'?xb('Livré','o'):c.late?xb('Retard '+c.late+' min','d'):c.etat==='En cours'?xb('En cours','w'):c.etat==='Programmé'?xb('Programmé','i'):xb('Non programmé','n')+(c.motif?'<br><span class="mini" style="color:#B45309">'+esc(c.motif)+'</span>':''); }
const stBadge = s => xb(s==='Partagé'?'Validé':s,{Brouillon:'n',Partagé:'i',Validé:'i','En cours':'w',Terminé:'o'}[s]);
function lgStatut(r){ if(r.statut==='Brouillon') return 'Brouillon'; const c=((X.ft&&X.ft.circ)||[]).find(x=>x.ref==='CIR-'+r.id); if(c) return c.reel?'Comparé':'Envoyé à FLEET'; return r.statut==='Partagé'?'Validé':r.statut; }
const lgBadge = r => { const s=lgStatut(r); return xb(s,{Brouillon:'n',Validé:'i','Envoyé à FLEET':'w',Comparé:'o','En cours':'w',Terminé:'o'}[s]||'n'); };

/* ── Chronologie ── */
function frise(){ const a=300,b=1140, pc=m=>((Math.min(b,Math.max(a,m))-a)/(b-a)*100).toFixed(2); let h='<div style="position:relative;margin-left:130px;height:18px;font-size:10px;color:var(--ink-3)">';
  for(let t=a;t<=b;t+=60) h+='<span style="position:absolute;left:'+pc(t)+'%;transform:translateX(-50%)">'+HM(t)+'</span>'; h+='</div>';
  const rs=routesJ(); if(!rs.length) return '<div class="mini">Aucun itinéraire planifié pour le '+X.ds.jour+'. Utilisez « Planification automatique ».</div>';
  rs.forEach(r=>{ let blocs=''; const w=r.end||FIN_DEF;
    blocs+='<i style="position:absolute;top:0;bottom:0;left:'+pc(r.start)+'%;width:'+(pc(w)-pc(r.start)).toFixed(2)+'%;background:rgba(0,0,0,.04);border-left:2px solid '+r.col+';border-right:2px solid '+r.col+'" title="Temps de travail '+HM(r.start)+'–'+HM(w)+'"></i>';
    r.stops.forEach(id=>{ if(id==='DEPOT') return; const c=cmd(id);
      blocs+='<i style="position:absolute;top:4px;height:16px;left:'+pc(c.dep)+'%;width:'+(pc(c.arr)-pc(c.dep)).toFixed(2)+'%;background:'+r.col+';opacity:.3" title="Trajet"></i>'
        +(c.att?'<i style="position:absolute;top:10px;height:4px;left:'+pc(c.arr)+'%;width:'+(pc(c.deb)-pc(c.arr)).toFixed(2)+'%;background:#747A88" title="Attente de l\'ouverture"></i>':'')
        +'<i style="position:absolute;top:4px;height:16px;border-radius:3px;left:'+pc(c.deb)+'%;width:'+Math.max(.8,pc(c.fin)-pc(c.deb)).toFixed(2)+'%;background:'+r.col+(c.late?';box-shadow:0 0 0 2px #BE123C':'')+'" title="'+esc(c.cl)+' · '+HM(c.deb)+'–'+HM(c.fin)+(c.late?' · retard '+c.late+' min':'')+'"></i>'; });
    (r.depots||[]).forEach(d=>{ blocs+='<i style="position:absolute;top:4px;height:16px;left:'+pc(d.a)+'%;width:'+Math.max(.8,pc(d.b)-pc(d.a)).toFixed(2)+'%;background:#111" title="Dépôt : rechargement '+HM(d.a)+'–'+HM(d.b)+'"></i>'; });
    if(r.pause) blocs+='<i style="position:absolute;top:4px;height:16px;left:'+pc(r.pause.a)+'%;width:'+(pc(r.pause.b)-pc(r.pause.a)).toFixed(2)+'%;background:repeating-linear-gradient(45deg,#747A88,#747A88 3px,#D6D9E0 3px,#D6D9E0 6px)" title="Pause '+HM(r.pause.a)+'–'+HM(r.pause.b)+'"></i>';
    if(X.ds.tick!=null) blocs+='<i style="position:absolute;top:0;bottom:0;width:2px;background:#BE123C;left:'+pc(X.ds.tick)+'%"></i>';
    h+='<div style="display:flex;align-items:center;margin-bottom:6px"><div style="width:130px;font-size:12px"><b>'+esc(r.ch)+'</b><div class="mini">'+esc(r.veh)+(r.retour>w?' <span style="color:#BE123C">· après '+HM(w)+'</span>':'')+'</div></div><div style="position:relative;flex:1;height:24px;background:var(--surface-3);border-radius:4px">'+blocs+'</div></div>'; });
  return h+'<div class="mini">Bloc plein : service · bloc clair : trajet · liseré gris : attente · noir : retour au dépôt · hachuré : pause · contour rouge : retard prévu · encadré : temps de travail.</div>'; }

/* ── Application mobile du chauffeur ── */
function mobile(){ const rs=routesJ().filter(r=>r.statut!=='Brouillon'), r=rs.find(x=>x.ch===X.ds.mob)||rs[0];
  const sel=xsel(rs.length?rs.map(x=>x.ch):['—'],r?r.ch:'','dsSel(\'mob\',this.value)','100%');
  const st=r?r.stops.filter(i=>i!=='DEPOT').map(cmd):[], att=st.filter(c=>c.etat!=='Livré'), fin=st.filter(c=>c.etat==='Livré'), liste=X.ds.mt?fin:att, svc=r?on(r.ch):true;
  const carte_=c=>'<div style="background:#fff;border:1px solid #D6D9E0;border-radius:10px;padding:9px 10px;margin-bottom:7px;color:#18244F"><div style="display:flex;justify-content:space-between;font-size:12.5px"><b>'+(c.etat==='Livré'?'Livré':'Livraison')+' · '+HM(c.deb)+'</b><span style="color:'+(c.late?'#BE123C':'#5B606D')+'">'+(c.late?'retard '+c.late+' min':'fenêtre '+HM(c.w[0])+'–'+HM(c.w[1]))+'</span></div><div style="font-size:12px;margin:3px 0">'+esc(c.cl)+'</div><div style="font-size:11px;color:#5B606D">'+esc((pt(c.cl)||{}).zone||'')+' · '+c.kg+' kg · '+c.dur+' min'+(c.req?' · '+c.req:'')+'</div>'
    +(c.etat==='Livré'?'<div style="font-size:11px;color:#047857;margin-top:4px">✓ '+esc((c.preuve||{}).par||'')+' · '+esc((c.preuve||{}).h||'')+((c.preuve||{}).sig?' · signature':'')+((c.preuve||{}).photo?' · photo':'')+'</div>'
      :'<div style="display:flex;gap:6px;margin-top:6px"><button class="b b-s b-sm" onclick="toast(\'Navigation\',\'Ouverture du GPS vers '+q1(c.cl)+'\')">Itinéraire</button><button class="b b-p b-sm" onclick="modal(\'ds-pod\',\''+c.id+'\')">Livré</button></div>')+'</div>';
  return '<div style="margin-bottom:8px">'+sel+'</div><div style="max-width:290px;margin:0 auto;border:6px solid #18244F;border-radius:26px;overflow:hidden;background:#F5F7F9"><div style="background:#18244F;color:#fff;padding:14px 14px 10px"><div style="font-weight:700;font-size:17px">Commandes</div><label style="display:flex;justify-content:space-between;align-items:center;background:#18244F;border-radius:8px;padding:8px 10px;margin-top:8px;font-size:11px;letter-spacing:.08em"><span>'+(svc?'EN SERVICE':'HORS SERVICE')+'</span><input type="checkbox" '+(svc?'checked':'')+' '+(r?'':'disabled')+' onchange="dsService(\''+(r?q1(r.ch):'')+'\',this.checked)"></label></div>'
    +'<div style="display:flex;background:#fff;color:#18244F;font-size:11px;text-align:center"><div onclick="dsSel(\'mt\',0)" style="flex:1;padding:8px;cursor:pointer;border-bottom:2px solid '+(X.ds.mt?'transparent':'#455D9C')+'">EN ATTENTE ('+att.length+')</div><div onclick="dsSel(\'mt\',1)" style="flex:1;padding:8px;cursor:pointer;border-bottom:2px solid '+(X.ds.mt?'#455D9C':'transparent')+'">TERMINÉ ('+fin.length+')</div></div>'
    +'<div style="padding:10px;min-height:250px;max-height:340px;overflow:auto">'+(r?(liste.length?liste.map(carte_).join(''):'<div style="font-size:12px;color:#5B606D;text-align:center;padding:30px 0">'+(X.ds.mt?'Aucune livraison terminée':'Tout est livré')+'</div>'):'<div style="font-size:12px;color:#5B606D;text-align:center;padding:30px 0">Aucun itinéraire partagé : planifiez puis partagez.</div>')+'</div>'
    +'<div style="display:flex;background:#18244F;color:#E3EBFE;font-size:10px;text-align:center"><div style="flex:1;padding:8px;background:#18244F">COMMANDES</div><div style="flex:1;padding:8px">CARTE</div><div style="flex:1;padding:8px">PARAMÈTRES</div></div></div>';
}

/* ── Onglet « Planifier et optimiser » ── */
window.dsPleine = v => { X.ds.pleine=v; render(); };
function lgBas(rs,cs,tabs,corps){
  const libres=cs.filter(c=>!c.route&&c.etat!=='Livré'), sel=rs.find(r=>r.id===X.ds.sel);
  const chip=c=>'<span class="bg bg-n" draggable="true" title="Glisser sur un itinéraire" ondragstart="event.dataTransfer.setData(\'text\',\''+q1(c.id)+'\')" style="cursor:grab;padding:6px 10px">⠿ '+esc(c.cl)+' · '+F(c.kg)+' kg</span>';
  const bande=xcard('À programmer ('+libres.length+')',(libres.length?'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px">'+libres.map(chip).join('')+'</div><div class="mini">Glissez une commande sur un itinéraire de la liste pour l\'y affecter, ou cliquez sur « Replanifier ».</div>':'<div class="mini">Toutes les commandes du jour sont programmées.</div>'),'c12',
    xbtn(X.ds.pleine?'Masquer le détail des commandes':'Détail des commandes et chronologie','dsPleine('+(X.ds.pleine?'false':'true')+')','s',1));
  let det='';
  if(sel){ const st=sel.stops.filter(i=>i!=='DEPOT');
    det=xcard('Itinéraire · '+esc(sel.ch)+' · '+esc(sel.veh)+' '+lgBadge(sel),xtable(['#','Client','>Trajet','>Arrivée','Service','>Attente','>Poids cumulé'],sel.stops.map(id=>{ if(id==='DEPOT') return ['↺','<i>Retour au dépôt : rechargement ('+X.ds.par.depotMin+' min)</i>','','','','','0']; const c=cmd(id); return [c.seq,'<b>'+esc(c.cl)+'</b>',FQ(Math.round(c.dkm*10)/10)+' km · '+Math.round(c.dtr)+' min',HM(c.arr),HM(c.deb)+'–'+HM(c.fin)+(c.late?' '+xb('retard '+c.late+' min','d'):''),c.att?Math.round(c.att)+' min':'—',F(c.cum)+' kg']; }),
      '<span>'+st.length+' arrêt(s) · <b>'+FQ(Math.round(sel.km*10)/10)+' km</b> · départ '+HM(sel.start+(sel.decal||0))+' · retour dépôt '+HM(sel.retour)+'</span>'),'c12',xbtn('Fermer le détail',"dsSel('sel','')",'g',1)); }
  else det=xcard('Détail d\'un itinéraire',xnote('Cliquez sur un itinéraire dans la liste ou sur la carte pour voir ses arrêts, ses horaires et l\'ajuster.','i'),'c12');
  return det+bande+(X.ds.pleine?xcard('Détail des commandes et chronologie',tabs+'<div style="margin-top:10px">'+corps+'</div>','c12'):''); }
function ongletPlan(){
  const J=X.ds.jour, cs=cmdsJ(), rs=routesJ(), prog=cs.filter(c=>c.route).length, non=cs.filter(c=>!c.route&&c.etat!=='Livré'), chk=X.ds.rsel;
  const kpi=(v,l)=>'<div style="text-align:center;flex:1"><div style="font-size:21px;font-weight:700">'+v+'</div><div class="mini">'+l+'</div></div>';
  const tb=(l,fn,ic)=>'<button class="b b-g b-sm" onclick="'+fn+'">'+l+'</button>';
  const idle=dispo().filter(v=>!rs.some(r=>r.ch===v.ch));
  const gauche='<div style="display:flex;gap:4px;margin-bottom:10px">'+kpi(prog,'Programmé')+kpi(non.length,'Non programmé')+kpi(cs.length,'Total')+kpi(rs.length,'Itinéraires')+'</div>'
    +(X.ds.sel?'<div style="margin-bottom:8px"><div class="mini" style="margin-bottom:2px"><b>Ajuster l\'itinéraire sélectionné</b></div><div style="display:flex;gap:2px;flex-wrap:wrap">'+tb('Déplanifier','dsDeplanifier()')+tb('Échanger','dsEchanger()')+tb('Inverser','dsInverser()')+tb('Copier','dsCopier()')+'</div></div>':'<div class="mini" style="margin-bottom:8px">Sélectionnez un itinéraire pour l\'ajuster (échanger, inverser, copier, optimiser).</div>')
    +'<label class="perm" style="margin-bottom:6px"><input type="checkbox" '+(rs.length&&chk.length===rs.length?'checked':'')+' onchange="dsChkAll(\'r\',this.checked)"> <span class="mini">Conducteur</span></label>'
    +rs.map(r=>'<div ondragover="event.preventDefault()" ondrop="dsDrop(event,\''+r.id+'\')" style="display:flex;gap:6px;align-items:flex-start;border:1px solid '+(X.ds.sel===r.id?r.col:'var(--line)')+';border-left:5px solid '+r.col+';border-radius:8px;padding:7px 8px;margin-bottom:7px"><input type="checkbox" '+(chk.indexOf(r.id)>=0?'checked':'')+' onchange="dsChk(\'r\',\''+r.id+'\',this.checked)" style="margin-top:3px"><div style="flex:1;cursor:pointer" onclick="dsSel(\'sel\',X.ds.sel===\''+r.id+'\'?\'\':\''+r.id+'\')"><div style="display:flex;justify-content:space-between;gap:6px"><b>'+esc(r.ch)+'</b>'+lgBadge(r)+'</div><div class="mini">'+esc(r.veh)+' · '+(r.zc?esc(r.zc)+' · ':'')+r.n+' arrêt(s) · '+FQ(Math.round(r.km*10)/10)+' km · '+HM(r.start+(r.decal||0))+' → '+HM(r.retour)+(r.retour>(r.end||FIN_DEF)?' <span style="color:#BE123C">(hors temps de travail)</span>':'')+'</div>'
      +'<div class="bar" style="margin:5px 0 2px"><i style="width:'+Math.min(100,r.kg/r.cap*100).toFixed(0)+'%;background:'+r.col+'"></i></div><div class="mini">'+F(r.kg)+' / '+F(r.cap)+' kg'+(r.stops.indexOf('DEPOT')>=0?' · 2 trajets':'')+(r.stops.some(i=>i!=='DEPOT'&&cmd(i).late)?' · <span style="color:#BE123C">retard prévu</span>':'')+'</div>'
      +(r.statut==='Brouillon'&&X.ds.sel===r.id?'<div style="margin-top:5px"><button class="b b-s b-sm" onclick="event.stopPropagation();dsOptimiser(\''+r.id+'\')">Optimiser l\'ordre</button></div>':'')+'</div></div>').join('')
    +idle.map(v=>'<div style="display:flex;gap:6px;border:1px dashed var(--line);border-radius:8px;padding:7px 8px;margin-bottom:7px;opacity:'+(on(v.ch)?1:.55)+'"><span class="mini" style="flex:1"><b>'+esc(v.ch)+'</b> · '+esc(v.im)+' · '+F(v.kg)+' kg'+((v.car||[]).length?' · '+v.car.join(', '):'')+'<br>'+(on(v.ch)?'Disponible · aucun itinéraire':'Hors service')+'</span></div>').join('')
    +(rs.length?'<div style="margin-top:6px">'+xbtn('Réinitialiser le plan','dsReinit()','g',1)+'</div>':'');
  const carteCard=xcard('Carte des itinéraires',carte()+infoCmd(),'c8');
  /* onglets du bas */
  const tabs=xtabs('dsp',['Commandes','Itinéraires','Chronologie']), t=xt('dsp'), f=X.ds.flt, osel=X.ds.osel;
  const lc=cs.filter(c=>!f||(c.cl+' '+c.id+' '+(pt(c.cl).zone)+' '+c.src).toLowerCase().indexOf(f)>=0).sort((a,b)=>(a.route||'~').localeCompare(b.route||'~')||a.seq-b.seq);
  const zs=[...new Set(cs.map(c=>pt(c.cl).zone))].sort();
  const barre='<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px">'+xbtn('+ Ajouter une commande',"modal('ds-cmd','')",'s',1)+tb('Modifier','dsModifier()')+tb('Supprimer','dsSupprimer()')+tb('Déplanifier','dsDeplanifier()')+tb('Copier','dsCopier()')+tb('Reprogrammer','dsReprog()')
    +'<select onchange="dsSelZone(this.value)" style="width:150px"><option value="">Sélection par zone…</option>'+zs.map(z=>'<option>'+esc(z)+'</option>').join('')+'</select>'
    +(osel.length?'<select onchange="dsAssignerSel(this.value)" style="width:150px"><option value="">Assigner '+osel.length+' à…</option>'+rs.filter(r=>r.statut==='Brouillon').map(r=>'<option value="'+r.id+'">'+esc(r.ch)+'</option>').join('')+'</select>':'')
    +'<input placeholder="Filtrer (Entrée)…" value="'+esc(X.ds.flt)+'" onkeydown="if(event.key===\'Enter\')dsFiltre(this.value)" style="margin-left:auto;width:190px"></div>';
  const corps=t===0?barre+xtable(['<input type="checkbox" '+(cs.length&&osel.length===cs.length?'checked':'')+' onchange="dsChkAll(\'o\',this.checked)">','ID','Priorité','Lieu','Adresse','>Poids','>Vol. m³','>Durée','Fenêtre','Caract. véhicule','Conducteur prévu','État'],lc.map(c=>{ const r=c.route&&route(c.route);
      return ['<input type="checkbox" '+(osel.indexOf(c.id)>=0?'checked':'')+' onchange="dsChk(\'o\',\''+c.id+'\',this.checked)">','<span class="mono" draggable="true" title="Glisser vers un itinéraire" ondragstart="event.dataTransfer.setData(\'text\',\''+q1(c.id)+'\')" style="cursor:grab">⠿ '+esc(c.id)+'</span>',c.prio==='Haute'?xb('Haute','d'):c.prio==='Basse'?xb('Basse','n'):'Normale','<b>'+esc(c.cl)+'</b><br><span class="mini">'+esc(c.src)+'</span>',esc(zcDe(c.cl).zone)+(zcDe(c.cl).circ?' · <span class="mini">'+esc(zcDe(c.cl).circ.id)+'</span>':'')+'<br><span class="mini">'+pt(c.cl).lat.toFixed(4)+', '+pt(c.cl).lon.toFixed(4)+' · '+esc(zcDe(c.cl).jours||'tous les jours')+'</span>',c.kg+' kg',c.vol,c.dur+' min',HM(c.w[0])+'–'+HM(c.w[1]),c.req||'—',r?'<span style="color:'+r.col+'">●</span> '+esc(r.ch)+' <span class="mini">#'+c.seq+' · '+HM(c.arr)+'</span>':'—',badgeCmd(c)]; }),'<span>'+cs.length+' commande(s) le '+J+' · '+osel.length+' cochée(s)</span>')
   :t===1?(rs.length?rs.map(r=>{ let n=0; return '<div style="margin-bottom:12px"><div style="font-weight:600;margin-bottom:4px"><span style="color:'+r.col+'">●</span> '+esc(r.ch)+' · '+esc(r.veh)+' '+lgBadge(r)+'</div>'
        +xtable(['#','Client','>Trajet','>Arrivée','Service','>Attente','>Poids cumulé'],r.stops.map(id=>{ if(id==='DEPOT') return ['↺','<i>Retour au dépôt : rechargement ('+X.ds.par.depotMin+' min)</i>','','','','','0']; const c=cmd(id); return [c.seq,'<b>'+esc(c.cl)+'</b>',FQ(Math.round(c.dkm*10)/10)+' km · '+Math.round(c.dtr)+' min',HM(c.arr),HM(c.deb)+'–'+HM(c.fin)+(c.late?' '+xb('retard '+c.late+' min','d'):''),c.att?Math.round(c.att)+' min':'—',F(c.cum)+' kg']; }),
        '<span>Total : <b>'+FQ(Math.round(r.km*10)/10)+' km</b> · départ '+HM(r.start+(r.decal||0))+' · retour dépôt '+HM(r.retour)+(r.pause?' · pause '+HM(r.pause.a)+'–'+HM(r.pause.b):'')+'</span>')+'</div>'; }).join(''):'<div class="mini">Aucun itinéraire planifié.</div>')
   :frise();
  const R=X.ds.rapport||{hj:[],sg:[]}, hjV=R.hj.filter(id=>cmd(id)&&cmd(id).date===J&&!cmd(id).route), sgV=R.sg.filter(id=>cmd(id)&&cmd(id).date===J&&!cmd(id).route);
  const bandeau=''; /* exceptions : voir lgBandeau() */
  return bandeau+'<div class="filters" style="gap:8px;align-items:center">'+dsNav()+'<span class="mini">Choisir date</span>'+xsel(jours(),J,'dsJour(this.value)','110px')+'<span class="mini">'+chauffeurs().length+'/'+dispo().length+' conducteur(s) utilisés · dépôt '+(LIEUX.find(l=>l[1]===X.depotGps.lat&&l[2]===X.depotGps.lon)||['personnalisé'])[0]+' · '+X.ds.act+'</span></div>'
   +xgrid(xcard('Itinéraires du '+J,gauche,'c4')+carteCard+lgBas(rs,cs,tabs,corps)); }

/* ── Onglet « En direct » ── */
function ongletDirect(){ const J=X.ds.jour, rs=routesJ().filter(r=>r.statut!=='Brouillon');
  const ctl='<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;align-items:center">'+xbtn('+30 min','dsAvancer(30)','p',1)+xbtn('+1 h','dsAvancer(60)','s',1)+xbtn('Signaler un retard',"modal('ds-delay')",'s',1)+xbtn('Réinitialiser l\'horloge','dsRazSuivi()','g',1)+'<span class="mini">Heure simulée : <b>'+(X.ds.tick==null?'—':HM(X.ds.tick))+'</b></span></div>';
  const tbl=rs.length?xtable(['Conducteur','Véhicule','Statut','>Livrées','>Restantes','>En retard','Prochain arrêt'],rs.map(r=>{ const s=r.stops.filter(i=>i!=='DEPOT').map(cmd), nx=s.find(c=>c.etat!=='Livré');
      return ['<b>'+esc(r.ch)+'</b>',esc(r.veh),lgBadge(r),s.filter(c=>c.etat==='Livré').length,s.filter(c=>c.etat!=='Livré').length,s.filter(c=>c.late&&c.etat!=='Livré').length||'—',nx?esc(nx.cl)+' · '+HM(nx.deb):'Terminé']; })):xnote('Aucun itinéraire partagé pour le '+J+' : planifiez puis partagez les itinéraires.','i');
  const nt=X.ds.notif.length?xtable(['Heure','Client','Message'],X.ds.notif.slice(0,10).map(n=>[n.h,esc(n.cl),esc(n.msg)])):'<div class="mini">Aucune notification : elles partent au partage des itinéraires et lors d\'un retard.</div>';
  return '<div class="filters" style="gap:8px">'+dsNav()+'<span class="mini">Choisir date</span>'+xsel(jours(),J,'dsJour(this.value)','110px')+'</div>'
   +xgrid(xcard('Suivi en temps réel',ctl+carte()+'<div style="margin-top:10px">'+tbl+'</div>','c8')+xcard('Application du chauffeur',mobile(),'c4')+xcard('Notifications envoyées aux clients',nt,'c12')); }

/* ── Onglet « Analytiques » ── */
function ongletAnalyse(){ const rs=routesJ(), cs=cmdsJ(), prog=cs.filter(c=>c.route);
  if(!rs.length) return '<div class="filters">'+dsNav()+'<span class="mini">Choisir date</span>'+xsel(jours(),X.ds.jour,'dsJour(this.value)','110px')+'</div>'+xnote('Aucun itinéraire pour le '+X.ds.jour+' : planifiez pour voir les indicateurs.','i');
  const km_=rs.reduce((a,r)=>a+r.km,0), min=rs.reduce((a,r)=>a+(r.retour-r.start),0), kg=rs.reduce((a,r)=>a+r.tot,0), cap=rs.reduce((a,r)=>a+r.cap,0), late=prog.filter(c=>c.late>0).length, cout=Math.round(km_*600+min/60*3500);
  const bar=(l,v,max,u,c)=>'<div style="margin-bottom:9px"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px"><span>'+esc(l)+'</span><b class="mini" style="color:var(--ink)">'+v+' '+u+'</b></div><div class="bar"><i style="width:'+Math.min(100,v/max*100).toFixed(1)+'%;background:'+c+'"></i></div></div>';
  return '<div class="filters">'+dsNav()+'<span class="mini">Choisir date</span>'+xsel(jours(),X.ds.jour,'dsJour(this.value)','110px')+'</div>'
   +xgrid(xkpi('Distance totale',FQ(Math.round(km_*10)/10),'km',rs.length+' itinéraire(s)')+xkpi('Temps de route et de service',Math.floor(min/60)+' h '+String(Math.round(min%60)).padStart(2,'0'),'','du départ au retour au dépôt')
    +xkpi('Taux de remplissage',FQ(Math.round(kg/cap*100)),'%',F(kg)+' kg sur '+F(cap)+' kg de capacité')+xkpi('Livraisons à l\'heure',FQ(Math.round((prog.length-late)/Math.max(1,prog.length)*100)),'%',late+' retard(s) prévu(s) sur '+prog.length)
    +xcard('Distance par conducteur',rs.map((r,i)=>bar(r.ch,Math.round(r.km*10)/10,Math.max(...rs.map(x=>x.km)),'km',r.col)).join(''),'c4')
    +xcard('Remplissage du véhicule',rs.map(r=>bar(r.ch,Math.round(r.kg/r.cap*100),100,'%',r.col)).join(''),'c4')
    +xcard('Arrêts par conducteur',rs.map(r=>bar(r.ch,r.n,Math.max(...rs.map(x=>x.n)),'arrêt(s)',r.col)).join(''),'c4')
    +xcard('Détail par itinéraire',xtable(['Conducteur','Véhicule','>Arrêts','>Distance','>Durée','>Poids max','>Retards','>Coût estimé'],rs.map(r=>[ '<span style="color:'+r.col+'">●</span> <b>'+esc(r.ch)+'</b>',esc(r.veh),r.n,FQ(Math.round(r.km*10)/10)+' km',Math.floor((r.retour-r.start)/60)+' h '+String(Math.round((r.retour-r.start)%60)).padStart(2,'0'),F(r.kg)+' kg',r.stops.filter(i=>i!=='DEPOT'&&cmd(i).late>0).length||'—',F(Math.round(r.km*600+(r.retour-r.start)/60*3500))+' Ar']),'<span>Coût estimé total : <b>'+F(cout)+' Ar</b> (600 Ar/km + 3 500 Ar/h : hypothèses de la maquette)</span>'),'c12')); }

/* ══ Parcours en 4 étapes : Commandes → Planification → Validation → Envoi à FLEET ══ */
function lgEtat(){ const J=X.ds.jour, rs=routesJ(), br=rs.filter(r=>r.statut==='Brouillon'), libres=cmdsJ().filter(c=>c.etat!=='Livré'&&!(c.route&&route(c.route)));
  const fc=(X.ft&&X.ft.circ)||[], envoyes=rs.filter(r=>r.statut!=='Brouillon'&&fc.some(c=>c.ref==='CIR-'+r.id&&c.jour===J));
  const aLivrer=X.liv.filter(l=>l.st<=2).length+X.cmdCli.filter(o=>!o.bl).length;
  const stage=!rs.length?0:br.length?(libres.length?1:2):(envoyes.length<rs.length?3:4);
  return {J:J,rs:rs,br:br,libres:libres,env:envoyes,aLivrer:aLivrer,stage:stage}; }
function lgPrincipal(sur){ const s=lgEtat(), st=s.stage;
  if(st===0) return sur==='liv'?['Planifier la journée',"X.tab.dsm=0;go('/logistique/dispatch')"]:['Planifier la journée','dsReplanifier()'];
  if(st===1) return sur==='liv'?['Poursuivre la planification',"X.tab.dsm=0;go('/logistique/dispatch')"]:['Replanifier','dsReplanifier()'];
  if(st===2) return sur==='liv'?['Valider la planification',"X.tab.dsm=0;go('/logistique/dispatch')"]:['Valider et partager','dsPartager()'];
  if(st===3) return sur==='liv'?['Envoyer à FLEET',"X.tab.dsm=0;go('/logistique/dispatch')"]:['Envoyer à FLEET','fcEnvoyer()'];
  return null; }
window.lgPas = k => { X.tab.dsm=0; go(k===0?'/logistique/livraisons':'/logistique/dispatch'); if(k===2) modal('lg-valid'); if(k===3) modal('lg-fleet'); };
const hmm=m=>{ m=Math.round(m); return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0'); };
xmodal('lg-valid',()=>{ const s=lgEtat(), ex=lgExceptions(), bl=ex.filter(e=>e[0]==='d'), ok=s.rs.length&&!s.br.length;
  const lignes=s.rs.map(r=>{ const e=[]; if(r.kg>r.cap) e.push('surcharge'); const b=window.bloqueV&&bloqueV(r.veh); if(b&&b!=='Absent de FLEET') e.push('véhicule bloqué'); if(window.permisExpV&&permisExpV(r.ch)) e.push('permis expiré');
    return [r.id,esc(r.veh),esc(r.ch),String(r.stops.filter(i=>i!=='DEPOT').length),FQ(r.km)+' km',F(r.kg)+' / '+F(r.cap)+' kg',e.length?xb(e.join(', '),'d'):xb('Conforme','o'),xb(r.statut,r.statut==='Brouillon'?'w':'o'),r.vague?xbtn(r.vague,"closeModal();modal('lg-vague','"+r.id+"')",'s',1):'<span class="mini">'+(r.statut==='Brouillon'?'Créé à la validation':'Aucun BL à préparer')+'</span>']; });
  return {s:'l',t:'Validation des itinéraires du '+s.J,
    b:(!s.rs.length?xnote('Aucun itinéraire à valider : lancez d\'abord la planification.','i'):
      (ok?xnote('Les '+s.rs.length+' itinéraire(s) sont validés et partagés avec les conducteurs.','o'):bl.length?xnote(bl.length+' point(s) bloquant(s) : corrigez-les avant de valider.','d'):xnote('Contrôlez les itinéraires puis validez : ils seront partagés avec les conducteurs.','i'))
      +'<div style="height:12px"></div>'+xtable(['Itinéraire','Véhicule','Conducteur','>Arrêts','>Distance','>Charge','Contrôle','Statut','Document de vagues'],lignes)
      +(ex.length?'<div style="height:12px"></div><b>Exceptions</b>'+ex.map(e=>'<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--line)">'+xb(e[0]==='d'?'Bloquant':'À vérifier',e[0])+'<span><b>'+e[1]+'</b><br><span class="mini">'+e[2]+'</span></span><span style="margin-left:auto" onclick="closeModal()">'+e[3]+'</span></div>').join(''):'')
      +'<div style="margin-top:12px">'+xchk(X.ds.fleetAuto!==false,'dsFleetAuto(this.checked)','Envoyer aussi à FLEET à la validation')+'</div>'),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'+(s.rs.length&&s.br.length?' <button class="b b-p" onclick="closeModal();dsPartager()">Valider et partager</button>':'')+(ok?' <button class="b b-p" onclick="closeModal();lgPas(3)">Passer à l\'envoi FLEET</button>':'')}; });

xmodal('lg-vague',arg=>{ const r=route(arg), D=r&&r.vague&&window.wmsVgDoc?wmsVgDoc(r.vague):null;
  if(!D) return {s:'m',t:'Document de vagues',b:xnote('Le document de vagues est créé automatiquement à la validation de l\'itinéraire.','i'),f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'};
  const v=D.v, kg=D.bls.reduce((a,b)=>a+(b.kg||0),0);
  return {s:'l',t:'Document de vagues '+v.id,
    b:'<div style="display:flex;gap:18px;flex-wrap:wrap;margin-bottom:12px;align-items:center">'+(window.chQr?'<span style="text-align:center">'+chQr(chCodeVague(v.id),84)+'<br><span class="mini">QR de la vague</span></span>':'')+'<span><span class="mini">Véhicule</span><br><b>'+esc(r.veh)+'</b></span><span><span class="mini">Conducteur</span><br><b>'+esc(r.ch)+'</b></span><span><span class="mini">Itinéraire</span><br><b>'+r.id+'</b></span><span><span class="mini">Livraison du</span><br><b>'+r.jour+'</b></span><span><span class="mini">Quai</span><br><b>'+esc(v.quai)+'</b></span><span><span class="mini">Poids</span><br><b>'+F(kg)+' / '+F(r.cap)+' kg</b></span><span><span class="mini">Statut</span><br>'+xb(v.st,v.st==='Libérée'?'w':'o')+'</span></div>'
     +'<b>Bons de livraison à charger ('+D.bls.length+')</b><div style="height:6px"></div>'+xtable(['BL','Client','Livraison prévue','>Lignes','>Poids (kg)'],D.bls.map(b=>['<span class="mono">'+b.n+'</span>'+(b.cmd?' <span class="mini">· '+b.cmd+'</span>':''),esc(b.cl||''),esc(b.date||''),String(b.lignes.length),F(b.kg||0)]))
     +'<div style="height:14px"></div><b>Articles à charger, par BL</b><div style="height:6px"></div>'+chRupture(['BL','Article','Désignation','Emplacement','Lot','>Qté'],D.bls.map(b=>({t:'<b class="mono">'+b.n+'</b> · <b>'+esc(b.cl||'')+'</b> <span class="mini">· livraison du '+esc(b.date||'')+' · '+F(b.kg||0)+' kg</span>',rows:b.lignes.map(l=>['<b class="mono">'+b.n+'</b>','<span class="mono">'+l.art+'</span>',esc(l.d),l.loc?'<b>'+l.loc+'</b>':'—',l.lot?esc(l.lot):'—',l.manque?xb(l.qte+' en manque','d'):F(l.qte)]),pied:'Total BL '+b.n+' : <b>'+F(b.lignes.reduce((a,l)=>a+(l.manque?0:l.qte),0))+'</b> unité(s) · '+b.lignes.length+' ligne(s)'})))
     +'<div style="height:14px"></div><b>Total par article (véhicule)</b><div style="height:6px"></div>'+xtable(['Article','Désignation','>Quantité','Unité','Remarque'],D.arts.map(a=>['<span class="mono">'+a.art+'</span>',esc(a.d),F(a.qte),esc(a.u||''),a.manque?xb(a.manque+' en manque','d'):''])),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button> <button class="b b-s" onclick="window.print()">Imprimer</button> <button class="b b-p" onclick="closeModal();go(\'/logistique/vagues\')">Ouvrir dans le WMS</button>'}; });
xmodal('lg-fleet',()=>{ const s=lgEtat(), ok=s.rs.length&&!s.br.length, fc=(X.ft&&X.ft.circ)||[];
  const lignes=s.rs.map(r=>{ const e=s.env.some(x=>x.ref==='CIR-'+r.id); return [r.id,esc(r.veh),esc(r.ch),hmm(r.start)+' → '+hmm(r.retour),String(r.stops.filter(i=>i!=='DEPOT').length),r.statut==='Brouillon'?xb('Non validé','w'):e?xb('Envoyé à FLEET','o'):xb('À envoyer','i')]; });
  return {s:'l',t:'Envoi des circuits à FLEET du '+s.J,
    b:(!s.rs.length?xnote('Aucun itinéraire : lancez d\'abord la planification.','i'):!ok?xnote('Validez d\'abord les itinéraires : seuls les circuits validés sont envoyés à FLEET.','w'):xnote('FLEET reçoit le circuit prévu, suit le trajet réel et le compare : écarts d\'horaire, de distance et d\'arrêts.','i'))
      +'<div style="height:12px"></div>'+xtable(['Circuit','Véhicule','Conducteur','Horaire prévu','>Arrêts','État'],lignes)
      +(fc.length?'<div style="height:12px"></div><b>Prévu / réel (retour de FLEET)</b><div style="height:8px"></div>'+fcTable():''),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'+(ok?' <button class="b b-p" onclick="closeModal();fcEnvoyer()">Envoyer à FLEET</button>':(s.rs.length?' <button class="b b-p" onclick="closeModal();lgPas(2)">Aller à la validation</button>':''))}; });
function lgSteps(){ const s=lgEtat(), nb=s.rs.reduce((a,r)=>a+r.stops.filter(i=>i!=='DEPOT').length,0);
  const T=[['Commandes à livrer',s.aLivrer+' à réaliser'],['Planification',s.rs.length?s.rs.length+' itinéraire(s)'+(s.libres.length?' · '+s.libres.length+' à programmer':''):'à lancer'],
    ['Validation',s.rs.length?(s.br.length?s.br.length+' à valider':'validée'+(s.rs.some(r=>r.vague)?' · '+s.rs.filter(r=>r.vague).length+' document(s) de vagues':'')):'—'],['Envoi à FLEET',s.rs.length&&!s.br.length?s.env.length+'/'+s.rs.length+' envoyé(s)':'—']];
  const fin=s.stage===4;
  return '<nav class="stepper" aria-label="Parcours de livraison" style="margin-bottom:16px">'+T.map((t,k)=>{ const done=fin||k<s.stage, cur=!fin&&k===s.stage;
    return '<button class="step'+(cur?' on':done?' done':'')+'" style="background:none;border-top:0;border-left:0;border-right:0;cursor:pointer;text-align:left;font:inherit" '+(cur?'aria-current="step" ':'')+'onclick="lgPas('+k+')">'
     +'<span class="sn">'+(done?'✓':k+1)+'</span><span><b style="display:block">'+t[0]+'</b><span class="mini">'+esc(t[1])+'</span></span></button>'; }).join('')+'</nav>'; }
function lgActs(sur){ const p=lgPrincipal(sur), fin=lgEtat().stage===4;
  return (fin?xb('Planification terminée','o')+' ':'')+xbtn('Plus d\'actions',"modal('lg-plus')",'s')+(p?' '+xbtn(p[0],p[1],'p'):''); }
xmodal('lg-plus',()=>({s:'s',t:'Plus d\'actions',b:'<div style="display:flex;flex-direction:column;gap:8px">'
  +[['Replanifier maintenant','dsReplanifier()'],['Partager les itinéraires','dsPartager()'],['Envoyer à FLEET','fcEnvoyer()'],['Paramètres de planification',"modal('ds-plan')"],['Assistant de configuration','dsWzOuvrir()']].map(a=>'<button class="b b-s" style="justify-content:flex-start" onclick="closeModal();'+a[1]+'">'+a[0]+'</button>').join('')+'</div>',
  f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}));

/* ══ Exceptions : seul ce qui demande une décision est signalé ══ */
function lgExceptions(){ const s=lgEtat(), L=[], R=X.ds.rapport||{hj:[],sg:[]};
  const hj=R.hj.filter(id=>cmd(id)&&cmd(id).date===s.J&&!cmd(id).route), sg=R.sg.filter(id=>cmd(id)&&cmd(id).date===s.J&&!cmd(id).route);
  if(hj.length) L.push(['w',hj.length+' commande(s) hors jour de passage','Zone ou circuit non desservi ce jour-là.',xbtn('Reprogrammer au prochain passage','dsReprogPassage()','s',1)]);
  if(sg.length) L.push(['w',sg.length+' commande(s) sans position GPS','Renseignez la position sur la fiche client.',xbtn('Ouvrir les clients',"go('/tiers/clients')",'s',1)]);
  const autres=s.libres.filter(c=>hj.indexOf(c.id)<0&&sg.indexOf(c.id)<0);
  if(autres.length&&s.rs.length) L.push(['w',autres.length+' commande(s) non programmée(s)','Capacité, créneau ou véhicule compatible insuffisants.',xbtn('Replanifier','dsReplanifier()','s',1)]);
  s.rs.forEach(r=>{ const bl0=window.bloqueV&&bloqueV(r.veh), bl=bl0&&bl0!=='Absent de FLEET'?bl0:'', pe=window.permisExpV&&permisExpV(r.ch);
    if(bl) L.push(['d','Véhicule '+r.veh+' bloqué ('+bl+')',esc(r.ch)+' · '+r.id,xbtn('Replanifier','dsReplanifier()','s',1)]);
    if(pe) L.push(['d','Permis expiré : '+r.ch,r.id+' · FLEET fait foi',xbtn('Replanifier','dsReplanifier()','s',1)]);
    if(r.kg>r.cap) L.push(['d','Surcharge '+r.veh,F(r.kg)+' kg pour '+F(r.cap)+' kg',xbtn('Replanifier','dsReplanifier()','s',1)]); });
  const late=s.rs.reduce((a,r)=>a+r.stops.filter(i=>i!=='DEPOT'&&cmd(i)&&cmd(i).late>0).length,0);
  if(late) L.push(['w',late+' livraison(s) en retard prévu','Fenêtre horaire dépassée.',xbtn('Voir la chronologie',"X.tab.dsp=2;render()",'s',1)]);
  return L; }
window.dsFleetAuto = v => { X.ds.fleetAuto=v; render(); };
xmodal('lg-blocage',()=>{ const ex=lgExceptions().filter(e=>e[0]==='d');
  return {s:'m',t:'Validation impossible',b:xnote('Corrigez les points bloquants ci-dessous avant de valider et de partager les itinéraires.','d')
    +ex.map(e=>'<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--line)"><span><b>'+e[1]+'</b><br><span class="mini">'+e[2]+'</span></span><span style="margin-left:auto" onclick="closeModal()">'+e[3]+'</span></div>').join(''),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}; });
{ const brut=window.dsPartager; window.dsPartager=function(){
    if(lgExceptions().some(e=>e[0]==='d')){ modal('lg-blocage'); return; }
    const av=lgExceptions().length; brut.apply(this,arguments);
    let nv=0; routesJ().forEach(r=>{ if(r.tour&&!r.vague&&window.wmsVagueTour){ const tt=X.tour.find(t=>t.id===r.tour); let v=wmsVagueTour(r.tour); if(v) nv++; else { const l=X.liv.find(x=>x.tour===r.tour&&x.vague); v=l&&X.w.vg.find(w=>w.id===l.vague); } if(v){ r.vague=v.id; if(tt) tt.vague=v.id; } } });
    if(nv){ toast('Documents de vagues créés',nv+' document(s) : BL et articles à préparer par véhicule','ok'); render(); }
    if(X.ds.fleetAuto!==false&&window.fcEnvoyer&&routesJ().some(r=>r.statut!=='Brouillon')) fcEnvoyer();
    else if(av) toast('Itinéraires validés',av+' point(s) à vérifier restent signalés','warn'); }; }
function lgBandeau(){ const s=lgEtat(), nb=s.rs.reduce((a,r)=>a+r.stops.filter(i=>i!=='DEPOT').length,0), km=s.rs.reduce((a,r)=>a+r.km,0), ex=lgExceptions();
  const tete='<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><b>Plan '+(X.ds.auto===false?'manuel':'proposé automatiquement')+'</b><span class="mini">'+s.rs.length+' itinéraire(s) · '+nb+' arrêt(s) · '+FQ(Math.round(km*10)/10)+' km · '+chauffeurs().length+' conducteur(s) disponible(s)</span>'
    +'<span style="margin-left:auto;display:flex;gap:16px">'+xchk(X.ds.auto!==false,'dsAuto(this.checked)','Recalcul automatique')+xchk(X.ds.fleetAuto!==false,'dsFleetAuto(this.checked)','Envoyer aussi à FLEET à la validation')+'</span></div>';
  const pr=lgPrincipal('dsp'), pied=pr&&s.rs.length?'<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line);display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span class="mini">Étape « '+['Commandes','Planification','Validation','Envoi à FLEET'][Math.min(3,s.stage)]+' »</span><span style="margin-left:auto">'+xbtn(pr[0],pr[1],'p')+'</span></div>':'';
  if(!s.rs.length) return xnote(tete+'<div style="margin-top:6px">Aucun itinéraire pour le '+s.J+' : cliquez sur « Planifier la journée ».</div>','i');
  if(!ex.length) return xnote(tete+'<div style="margin-top:6px"><b>Aucune exception</b> : le plan est prêt'+(s.br.length?' à être validé.':'.')+'</div>'+pied,'o');
  return xnote(tete+'<div style="margin-top:8px"><b>'+ex.length+' exception(s) à traiter</b></div>'+ex.map(e=>'<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--line)">'+xb(e[0]==='d'?'Bloquant':'À vérifier',e[0])+'<span><b>'+e[1]+'</b><br><span class="mini">'+e[2]+'</span></span><span style="margin-left:auto">'+e[3]+'</span></div>').join('')+pied,ex.some(e=>e[0]==='d')?'d':'w'); }

/* ── Écran ── */
xscr('/logistique/dispatch','Planification et suivi des itinéraires',['Logistique','Itinéraires de livraison'],'STOCK_CONSULTATION',()=>{
  syncErp(); if(X.ds.auto===undefined) X.ds.auto=true; if(xt('dsm')===0) autoPlan();
  const tabs='', t=xt('dsm');
  return lgSteps()+tabs+(t===0?'<div style="margin-top:12px">'+lgBandeau()+'</div>':'')+'<div style="margin-top:12px">'+(t===0?ongletPlan():ongletAnalyse())+'</div>';
},{sub:'Le plan est proposé automatiquement : vérifiez les exceptions, validez, puis envoyez le circuit à FLEET',
  acts:()=>{ syncErp(); if(X.ds.auto===undefined) X.ds.auto=true; if(xt('dsm')===0) autoPlan(); return lgActs('dsp'); }});
{ const L=SCR['/logistique/livraisons']; if(L){ const o=L.r; L.r=function(){ return lgSteps()+o.apply(this,arguments); }; L.acts=()=>lgActs('liv'); } }

(function(){ const l=NAV.find(n=>n.id==='logi'); l.sub.unshift(['Itinéraires de livraison','/logistique/dispatch']); l.r='/logistique/dispatch'; })();
})();
