/* ══════════════════════════════════════════════════════════════════
   EXTENSIONS — LOGISTIQUE DE LIVRAISON (§4.2, 5.1 à 5.9)
   Chaîne : commande → planning → picking → départ camion → validation
   sécurité → livraison client → encaissement livreur → recouvrement.
   ══════════════════════════════════════════════════════════════════ */

/* ── Données de base ── */
X.gps = {   // positions GPS des clients (fiche client, §2.7) et zone de livraison
  'BOUTIQUE TANA CENTRE':{lat:-18.9137,lon:47.5216,zone:'Analakely'},
  'EPICERIE MAHAMASINA':{lat:-18.9330,lon:47.5200,zone:'Analakely'},
  'SUPERETTE IVANDRY':{lat:-18.7990,lon:47.4800,zone:'Ivato'},
  'RESTAURANT LE JARDIN':{lat:-18.8740,lon:47.5190,zone:'Ambohimanarina'}
};
X.depotGps = {lat:-18.9100,lon:47.5250};
const kmEntre = (a,b) => { const R=6371, rad=x=>x*Math.PI/180, dLa=rad(b.lat-a.lat), dLo=rad(b.lon-a.lon);
  const h=Math.sin(dLa/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLo/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };

X.veh = [
  {im:'4521 TBA',type:'Camionnette 1,5 t',kg:1500,m3:8,ch:'Jean Rakoto',st:'Disponible'},
  {im:'3380 TAB',type:'Camion 3,5 t',kg:3500,m3:18,ch:'Solo Rabary',st:'Disponible'},
  {im:'1204 TBC',type:'Camion 7 t',kg:7000,m3:35,ch:'Paul Andria',st:'En maintenance'}
];
/* rattachement des véhicules aux zones de livraison (vide = toutes les zones) */
const VZ_DEF = {'4521 TBA':['Analakely','Isotry','67 Ha','Behoririka'],'3380 TAB':['Ankorondrano','Ambohimanarina'],'1204 TBC':['Ivato','Itaosy'],'2210 TAA':['Ivato','Itaosy','Ambohimanarina']};
window.vzones = v => { if(!v.zones) v.zones=(VZ_DEF[v.im]||[]).slice(); return v.zones; };
window.vehDesservant = z => X.veh.filter(v=>v.st!=='En maintenance'&&(!vzones(v).length||vzones(v).indexOf(z)>=0));
/* zones de service : mode 'pref' (affectation prioritaire), 'cloture' (véhicule limité à ses zones), 'restreindre' (les zones rattachées ne sont servies que par leurs véhicules), 'suspendu' */
window.zoneServi = (cl,v) => { const m=X.logiPar.zv||'pref', z=zcDe(cl).zone;
  if(m==='cloture'){ const vz=vzones(v); return vz.length?vz.indexOf(z)>=0:X.logiPar.zlibre!==false; }
  if(m==='restreindre'){ const att=X.veh.some(w=>vzones(w).indexOf(z)>=0); return !att||vzones(v).indexOf(z)>=0; }
  return true; };
window.vehZoneOk = (v,z) => !vzones(v).length||vzones(v).indexOf(z)>=0;
/* satisfaction des clients à la livraison (retours clients) */
X.fb = [{liv:'BLV-2026-000314',cl:'RESTAURANT LE JARDIN',note:5,avis:'Livraison rapide, merci',lv:'Jean Rakoto',h:'14/08 09:40'},{liv:'BLV-2026-000310',cl:'EPICERIE MAHAMASINA',note:3,avis:'Un carton abîmé',lv:'Solo Rabary',h:'13/08 11:05'},{liv:'BLV-2026-000309',cl:'BOUTIQUE TANA CENTRE',note:4,avis:'',lv:'Jean Rakoto',h:'12/08 16:20'}];
X.col = [
  {code:'CON-0001',n:'Tiana Randria',u:'trandria',f:['Commercial']},{code:'CON-0002',n:'Jean Rakoto',u:'jrakoto',f:['Livreur','Chauffeur']},
  {code:'CON-0003',n:'Solo Rabary',u:'srabary',f:['Chauffeur','Livreur']},{code:'CON-0004',n:'Naina Rabe',u:'nrabe',f:['Acheteur']},
  {code:'CON-0005',n:'Lova Andry',u:'landry',f:['Responsable dépôt']},{code:'CON-0006',n:'Hery Randriam',u:'hrandriam',f:['Sécurité']},{code:'CON-0007',n:'Fara Rasoa',u:'frasoa',f:['Commercial','Recouvreur']}
];
const FONCTIONS = ['Commercial','Livreur','Chauffeur','Acheteur','Responsable dépôt','Sécurité','Recouvreur'];

X.liv = [
  {n:'BLV-2026-000324',cmd:'BCV-2026-000214',cl:'RESTAURANT LE JARDIN',date:'18/08',kg:150,m3:0.6,st:0,due:300000,l:[['ART-01455',60],['ART-00300',20]]},
  {n:'BLV-2026-000318',cl:'BOUTIQUE TANA CENTRE',date:'17/08',kg:420,m3:1.8,st:1,due:492000,l:[['ART-00412',3],['ART-01230',60]]},
  {n:'BLV-2026-000319',cl:'EPICERIE MAHAMASINA',date:'17/08',kg:980,m3:4.2,st:1,due:1520000,l:[['ART-00412',8],['ART-01455',100]]},
  {n:'BLV-2026-000320',cl:'SUPERETTE IVANDRY',date:'17/08',kg:650,m3:2.6,st:1,due:640000,l:[['ART-00920',20],['ART-01230',100]]},
  {n:'BLV-2026-000321',cl:'RESTAURANT LE JARDIN',date:'17/08',kg:300,m3:1.1,st:1,due:420000,l:[['ART-00087',10],['ART-01780',40]]},
  {n:'BLV-2026-000322',cl:'SUPERETTE IVANDRY',date:'18/08',kg:1300,m3:5.5,st:1,due:880000,l:[['ART-00412',10],['ART-01455',150]]},
  {n:'BLV-2026-000323',cl:'BOUTIQUE TANA CENTRE',date:'18/08',kg:1900,m3:8.5,st:1,due:1250000,l:[['ART-00412',15],['ART-01455',200]]},
  {n:'BLV-2026-000315',cl:'EPICERIE MAHAMASINA',date:'14/08',kg:520,m3:2.1,st:2,tour:'TRN-2026-0041',due:640000,l:[['ART-00412',4],['ART-01230',80]]},
  {n:'BLV-2026-000314',cl:'RESTAURANT LE JARDIN',date:'14/08',kg:240,m3:0.9,st:3,tour:'TRN-2026-0041',due:310000,l:[['ART-00087',6],['ART-01780',30]]}
];
X.tour = [{id:'TRN-2026-0041',date:'14/08',zone:'Analakely',veh:'4521 TBA',st:2,ld:['BLV-2026-000315','BLV-2026-000314'],sc:['BLV-2026-000315','BLV-2026-000314']}];
X.enc = [{id:'ENC-0108',liv:'BLV-2026-000314',cl:'RESTAURANT LE JARDIN',lv:'Jean Rakoto',du:310000,enc:310000,st:'Saisi',h:'14/08 11:42'}];
X.secuLog = [['14/08 07:22','TRN-2026-0041','Hery Randriam','Sortie validée','Chargement conforme']];
const LIV_ST = ['Brouillon','Validé','En cours de livraison','Réceptionné'];
const LIV_K = ['n','i','w','o'];
const livDe = n => X.liv.find(l=>l.n===n);

/* ── Commandes clients à livrer et paramétrage de la source de planification ── */
X.logiPar = {src:'both',zv:'pref',zlibre:true,pod:{sig:'opt',note:'off',photo:'off'}};   // 'bl' = bons de livraison validés · 'cmd' = commandes clients · 'both' = les deux
X.cmdCli = [
  {n:'BCV-2026-000216',cl:'EPICERIE MAHAMASINA',date:'17/08',kg:260,due:310000,l:[['ART-00087',5],['ART-01780',30]]},
  {n:'BCV-2026-000212',cl:'EPICERIE MAHAMASINA',date:'20/08',kg:540,due:720000,l:[['ART-00412',4],['ART-01455',60]]},
  {n:'BCV-2026-000213',cl:'BOUTIQUE TANA CENTRE',date:'20/08',kg:360,due:455000,l:[['ART-01230',50],['ART-00300',10]]},
  {n:'BCV-2026-000214',cl:'RESTAURANT LE JARDIN',date:'18/08',kg:150,due:300000,l:[['ART-01455',60],['ART-00300',20]],bl:'BLV-2026-000324'},
  {n:'BCV-2026-000215',cl:'SUPERETTE IVANDRY',date:'21/08',kg:700,due:690000,l:[['ART-00920',15],['ART-01230',90]]}
];
const SRC_LIV = [['both','Commandes clients et bons de livraison'],['cmd','Commandes clients (le BL est généré au partage)'],['bl','Bons de livraison validés uniquement']];
const JSEM = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
const jourSem = d => { const m=/^(\d\d)\/(\d\d)/.exec(d||''); return m?JSEM[new Date(2026,+m[2]-1,+m[1]).getDay()]:''; };
/* zone (recalculée depuis la position GPS), circuit éventuel et jours de passage d'un client */
window.zcDe = function(cl){ const g=X.gps[cl]; if(!g) return {gps:false,zone:'Sans GPS',circ:null,jours:''};
  const zn=window.zoneDe?zoneDe(g.lat,g.lon):(g.zone||'Hors zone'), z=(X.zones||[]).find(x=>x.nom===zn), ci=(X.circ||[]).find(k=>k.stops.indexOf(cl)>=0);
  return {gps:true,zone:zn,circ:ci||null,jours:ci?ci.jour:(z?z.jours:'')}; };
window.jourOk = (cl,d) => { const i=zcDe(cl); if(!i.gps) return false; return !i.jours||i.jours.toLowerCase().indexOf(jourSem(d))>=0; };
window.prochainPassage = (cl,d) => { const i=zcDe(cl), m=/^(\d\d)\/(\d\d)/.exec(d||''); if(!m||!i.jours) return null;
  for(let k=1;k<=14;k++){ const x=new Date(2026,+m[2]-1,+m[1]+k); if(i.jours.toLowerCase().indexOf(JSEM[x.getDay()])>=0) return String(x.getDate()).padStart(2,'0')+'/'+String(x.getMonth()+1).padStart(2,'0'); } return null; };
window.cmdVersBl = function(n,st){ const o=X.cmdCli.find(x=>x.n===n); if(!o) return null; if(o.bl) return livDe(o.bl);
  const mx=Math.max(0,...X.liv.map(l=>+l.n.slice(-6))), bn='BLV-2026-'+String(mx+1).padStart(6,'0');
  const l={n:bn,cmd:o.n,cl:o.cl,date:o.date,kg:o.kg,m3:Math.round(o.kg/230*10)/10,st:st==null?1:st,due:o.due,l:o.l.map(x=>x.slice())};
  X.liv.push(l); o.bl=bn; const dc=X.ds&&X.ds.cmds.find(c=>c.cmdCli===o.n); if(dc) dc.liv=bn; if(window.syncBlv) syncBlv(); return l; };
window.lgSrc = (v,ov) => { X.logiPar.src=v; if(window.dsSync) dsSync(); if(ov&&window.renderOverlay) renderOverlay(); else render(); toast('Source de planification',SRC_LIV.find(x=>x[0]===v)[1]); };

function tourId(){ return 'TRN-2026-'+String(Math.max(0,...X.tour.map(t=>+String(t.id).slice(-4)))+1).padStart(4,'0'); }

/* ═══ 5.3 Circuits de livraison ═══ */
X.circ = [];   // définis dans ext-zones.js (circuits tracés sur carte, rattachés à une zone)

/* ═══ 5.5 Picking, départ camion et 5.6 validation sécurité ═══ */
const TOUR_ST = ['Planifiée','Chargée','Sortie validée','Sortie bloquée'];
X.pkf={q:'',tour:'*',date:'*',prep:'*',etat:'*'};
function pkF(k,v){ X.pkf[k]=v; render(); }
function pkReset(){ X.pkf={q:'',tour:'*',date:'*',prep:'*',etat:'*'}; render(); }
xscr('/logistique/picking','Chargement du camion et sécurité',['Logistique','Chargement et sortie'],'STOCK_CONSULTATION',()=>{
  const t=xt('pk'), cl=['n','w','o','d'], f=X.pkf, q=sansAccent(f.q||'').toLowerCase();
  const T0=X.tour.filter(T=>t===0?T.st===0:T.st===1), all=X.liv.filter(l=>T0.some(T=>T.id===l.tour));
  const prepDe=l=>window.wmsEtat?wmsEtat(l).t:'—';
  const fait=(T,l)=>t===0?T.ld.includes(l.n):T.sc.includes(l.n);
  const pass=(T,l)=>(!q||sansAccent(l.n+' '+l.cl+' '+T.id+' '+T.veh).toLowerCase().includes(q))&&(f.tour==='*'||T.id===f.tour)&&(f.date==='*'||l.date===f.date)&&(f.prep==='*'||prepDe(l)===f.prep)&&(f.etat==='*'||(f.etat==='1')===fait(T,l));
  const tourBloc=(T,mode)=>{ const lvAll=X.liv.filter(l=>l.tour===T.id), lv=lvAll.filter(l=>pass(T,l)); if(!lv.length) return '';
    const kg=lvAll.reduce((a,l)=>a+l.kg,0), v=X.veh.find(x=>x.im===T.veh)||{kg:0}, nf=lvAll.filter(l=>fait(T,l)).length;
    return xcard(T.id+' · '+T.date+' · '+T.zone+' '+xb(TOUR_ST[T.st],cl[T.st]),
     '<div class="mini" style="margin-bottom:8px">Véhicule '+T.veh+' · '+lvAll.length+' BL · '+FQ(kg)+' / '+FQ(v.kg)+' kg · '+(mode==='pick'?'chargés':'scannés')+' <b>'+nf+'/'+lvAll.length+'</b>'+(lv.length<lvAll.length?' · <b>'+lv.length+' affiché(s)</b> (filtre actif)':'')+'</div>'
     +(mode==='pick'&&T.st===0&&window.wmsPrepTour&&lvAll.some(l=>!l.pret&&!l.vague)?'<div style="margin-bottom:8px">'+xbtn('Lancer la préparation dans le WMS','wmsPrepTour(\''+T.id+'\')','p',1)+'</div>':'')
     +xtable(['N° BL','Client','Date','Articles','>Poids','Préparation WMS',mode==='pick'?'Chargé':'Document scanné'],lv.map(l=>['<b class="mono">'+l.n+'</b>',esc(l.cl),l.date,l.l.length+' réf. · '+FQ(l.l.reduce((a,x)=>a+x[1],0))+' u.',FQ(l.kg),window.wmsEtat?(e=>xb(e.t,e.k)+(e.v?' <span class="mini">'+e.v+'</span>':''))(wmsEtat(l)):'—',
       mode==='pick'?(T.st===0?'<input type="checkbox" '+(T.ld.includes(l.n)?'checked':'')+(window.wmsEtat&&!l.pret&&!T.ld.includes(l.n)?' disabled title="Préparation WMS non terminée"':'')+' onchange="basculer(\''+T.id+'\',\'ld\',\''+l.n+'\')">':'✔')
                     :(T.st===1?'<button class="b '+(T.sc.includes(l.n)?'b-p':'b-s')+' b-sm" onclick="basculer(\''+T.id+'\',\'sc\',\''+l.n+'\')">'+(T.sc.includes(l.n)?'✔ QR lu':'Scanner le QR')+'</button>':(T.sc.includes(l.n)?'✔':'—'))]))
     +(mode==='pick'&&T.st===0?'<div style="margin-top:10px">'+xbtn('Valider le départ (chargement terminé)','validerDepart(\''+T.id+'\')','p',1)+'</div>':'')
     +(mode==='secu'&&T.st===1?'<div style="margin-top:10px;display:flex;gap:8px">'+xbtn('Valider la sortie','validerSortie(\''+T.id+'\')','p',1)+xbtn('Bloquer la sortie',"modal('secu-bloc','"+T.id+"')",'d',1)+'</div>':''),'c12');};
  const dates=[...new Set(all.map(l=>l.date))].sort(), preps=[...new Set(all.map(prepDe))];
  const actif=(f.q||f.tour!=='*'||f.date!=='*'||f.prep!=='*'||f.etat!=='*');
  const barre='<div class="filters" style="flex-wrap:wrap;gap:8px"><input placeholder="N° BL, client, tournée, véhicule… (Entrée)" value="'+esc(f.q||'')+'" style="width:290px" onkeydown="if(event.key===\'Enter\')pkF(\'q\',this.value)">'
    +xsel([['*','Toutes les tournées']].concat(T0.map(T=>[T.id,T.id+' · '+T.zone])),f.tour,"pkF('tour',this.value)",'210px')
    +xsel([['*','Toutes les dates']].concat(dates),f.date,"pkF('date',this.value)",'140px')
    +xsel([['*','Préparation WMS : toutes']].concat(preps),f.prep,"pkF('prep',this.value)",'200px')
    +xsel([['*',t===0?'Chargement : tous':'Scan : tous'],['1',t===0?'Chargés':'Scannés'],['0',t===0?'À charger':'À scanner']],f.etat,"pkF('etat',this.value)",'170px')
    +(actif?xbtn('Réinitialiser','pkReset()','s',1):'')+'</div>';
  const blocs=t===2?'':T0.map(T=>tourBloc(T,t===0?'pick':'secu')).filter(Boolean);
  const nbBl=all.filter(l=>pass(T0.find(T=>T.id===l.tour),l)).length;
  return xtabs('pk',['Chargement ('+X.tour.filter(T=>T.st===0).length+')','Validation sécurité ('+X.tour.filter(T=>T.st===1).length+')','Journal des sorties'])
   +(t===2? xtable(['Date','Tournée','Agent','Décision','Observation'],X.secuLog.map(r=>r.map(esc)))
    : barre+(T0.length? (blocs.length? '<div class="mini" style="margin:2px 0 10px">'+nbBl+' BL sur '+all.length+' · '+blocs.length+' tournée(s)</div>'+blocs.join('<div style="height:14px"></div>')
        : emptyState('Aucun BL ne correspond aux filtres','Modifiez ou réinitialisez les filtres.',''))
      : emptyState(t===0?'Aucune tournée à charger':'Aucun camion en attente de sortie','Les tournées apparaissent ici après le partage des itinéraires'+(t===1?' et du chargement.':'.'),'')));
},{sub:'Contrôle du chargement par camion après la préparation WMS · scan du document à la sortie par l\'agent de sécurité'});
function basculer(id,champ,n){ const T=X.tour.find(t=>t.id===id), a=T[champ], i=a.indexOf(n);
  if(champ==='ld'&&i<0&&window.wmsEtat){ const l=livDe(n); if(l&&!l.pret){ toast('Préparation WMS non terminée',n+' : terminez le picking et le colisage avant le chargement','err'); render(); return; } } if(i<0)a.push(n); else a.splice(i,1); render(); }
function validerDepart(id){ const T=X.tour.find(t=>t.id===id), lv=X.liv.filter(l=>l.tour===id);
  if(lv.some(l=>!T.ld.includes(l.n))){ toast('Chargement incomplet','Cochez tous les documents chargés sur le camion','err'); return; }
  T.st=1; render(); toast('Camion chargé',id+' · en attente de validation par la sécurité'); }
function validerSortie(id){ const T=X.tour.find(t=>t.id===id), lv=X.liv.filter(l=>l.tour===id);
  if(lv.some(l=>!T.sc.includes(l.n))){ toast('Documents non scannés','L\'agent doit scanner chaque document imprimé avant la sortie','err'); return; }
  T.st=2; lv.forEach(l=>l.st=2); X.secuLog.unshift([heureNow(),id,ROLES[S.role].u,'Sortie validée','Chargement conforme']);
  render(); toast('Sortie validée',lv.length+' livraison(s) passent « En cours de livraison »'); }
xmodal('secu-bloc',id=>({s:'s',t:'Bloquer la sortie '+id,b:'<div class="f"><label>Motif du blocage <span class="req">*</span></label><textarea placeholder="Écart de chargement, document manquant, scellé…" data-k="sb"></textarea></div>',f:xpied(1,'bloquerSortie(\''+id+'\')','Bloquer')}));
function bloquerSortie(id){ const m=document.querySelector('[data-k=sb]').value.trim(); if(!m){ toast('Motif obligatoire','Précisez la raison du blocage','err'); return; }
  X.tour.find(t=>t.id===id).st=3; X.secuLog.unshift([heureNow(),id,ROLES[S.role].u,'Sortie bloquée',m]);
  DB.alertes.unshift({l:3,t:'Logistique : sortie bloquée',m:id+' · '+m,a:'à l\'instant',r:'/logistique/picking',u:1}); xfin(['Sortie bloquée',id+' · tracé dans le journal','warn']); }

/* ═══ 4.2 / 5.7 / 5.8 Suivi des livraisons ═══ */
X.lg={st:'A',zone:'*',q:''};
window.lgF = (k,v) => { X.lg[k]=v; render(); };
xscr('/logistique/livraisons','Commandes et livraisons',['Logistique','Commandes et livraisons'],'STOCK_CONSULTATION',()=>{
  const src=X.logiPar.src, f=X.lg, q=sansAccent(f.q||'').toLowerCase();
  const frise=l=>'<div style="display:flex;align-items:center;gap:3px;flex-wrap:wrap">'+LIV_ST.map((s,i)=>'<span class="bg '+(i<=l.st?'bg-'+LIV_K[i]:'bg-n')+'" style="opacity:'+(i<=l.st?1:.45)+';font-size:10.5px">'+s+'</span>').join('<span style="color:var(--line-2)">›</span>')+'</div>';
  const all=[];
  X.liv.forEach(l=>{ if(src==='cmd'&&l.st<=1&&!l.tour&&!l.cmd) return; all.push({l:l,st:l.st,cl:l.cl,date:l.date,n:l.n,cmd:l.cmd||'',kg:l.kg}); });
  if(src!=='bl') X.cmdCli.filter(o=>!o.bl).forEach(o=>all.push({o:o,st:-1,cl:o.cl,date:o.date,n:'',cmd:o.n,kg:o.kg}));
  all.sort((a,b)=>(a.st>=3)-(b.st>=3)||a.date.split('/').reverse().join('').localeCompare(b.date.split('/').reverse().join('')));
  const stOk=(r,s)=>s==='*'||(s==='A'?r.st<=2:s==='P'?r.st<=1&&!(r.l&&r.l.tour):s==='PL'?(r.st===2||(r.st===1&&r.l&&r.l.tour)):s==='E'?!!(r.l&&r.l.anom):String(r.st)===s);
  const zn=r=>zcDe(r.cl).zone, zones=[...new Set(all.map(zn))].sort();
  const rows=all.filter(r=>stOk(r,f.st)&&(f.zone==='*'||zn(r)===f.zone)&&(!q||sansAccent(r.n+' '+r.cmd+' '+r.cl+' '+(r.l&&r.l.tour||'')).toLowerCase().includes(q)));
  const aLivrer=all.filter(r=>r.st<=2).length, sansBl=all.filter(r=>r.st===-1).length;
  const lien=(k,t)=>'<a href="javascript:void 0" style="color:var(--navy-700);font-weight:600" onclick="lgF(\'st\',\''+k+'\')">Voir la liste</a> · '+t;
  const act=r=>{ const l=r.l;
    if(r.o) return '<button class="b b-p b-sm" onclick="cmdVersBl(\''+r.cmd+'\',1);render();toast(\'Bon de livraison généré\',\''+r.cmd+' · disponible pour la planification\')">Générer le BL</button>';
    return l.st===0?'<button class="b b-p b-sm" onclick="validerLiv(\''+l.n+'\')">Valider</button>'
     :l.st===1?'<button class="b b-s b-sm" onclick="go(\'/logistique/dispatch\')">Planifier</button>'
     :l.st===2?'<button class="b b-p b-sm" onclick="modal(\'liv-recep\',\''+l.n+'\')">Réceptionner chez le client</button>'
     :'<button class="b b-s b-sm" onclick="go(\'/document/'+l.n+'\')">Ouvrir le document</button>'+(l.anom&&window.wRmaDepuis?' <button class="b b-s b-sm" onclick="wRmaDepuis(\''+l.n+'\')">Retour client</button>':''); };
  return '<div class="filters" style="flex-wrap:wrap;gap:8px"><span class="mini"><b>Source de planification</b></span>'+xsel(SRC_LIV,src,'lgSrc(this.value)','330px')
   +'<input placeholder="N° commande, N° BL, client, tournée… (Entrée)" value="'+esc(f.q||'')+'" style="width:270px" onkeydown="if(event.key===\'Enter\')lgF(\'q\',this.value)">'
   +xsel([['A','À réaliser'],['P','À planifier'],['PL','Planifiées ou en cours'],['E','En écart (anomalies)'],['-1','Commandes sans BL'],['0','BL brouillon'],['1','BL validés (à planifier)'],['2','En cours de livraison'],['3','Réceptionnées'],['*','Tous']],f.st,"lgF('st',this.value)",'210px')
   +xsel([['*','Toutes les zones']].concat(zones),f.zone,"lgF('zone',this.value)",'170px')+'</div>'
   +xnote('<b>Source « '+SRC_LIV.find(x=>x[0]===src)[1].toLowerCase()+' »</b> : '+(src==='both'?'les commandes clients non encore livrées et les bons de livraison validés alimentent la planification.':src==='cmd'?'la planification part des commandes clients ; le bon de livraison est généré automatiquement au partage de l\'itinéraire.':'seuls les bons de livraison validés sont planifiés ; une commande doit d\'abord être transformée en BL.')+' Ce choix s\'applique aussi à « Planifier et optimiser ».','i')
   +xgrid(xkpi('À planifier',all.filter(r=>stOk(r,'P')).length,'',lien('P','commandes et BL sans tournée'))
    +xkpi('Planifiées',all.filter(r=>stOk(r,'PL')).length,'',lien('PL','en tournée ou sur la route'))
    +xkpi('Livrées',all.filter(r=>r.st===3).length,'',lien('3','réceptionnées chez le client'))
    +xkpi('En écart',X.liv.filter(l=>l.anom).length,'',lien('E','anomalies ou incidents')))+'<div style="height:16px"></div>'
   +xtable(['Commande','N° BL','Client','Zone · jour de passage','Livraison','>Poids','Tournée','Préparation WMS','Cycle',''],rows.map(r=>{ const l=r.l, i=zcDe(r.cl), ok=jourOk(r.cl,r.date), pl=l&&(l.tour||l.st>=2);
     return [r.cmd?'<span class="mono">'+r.cmd+'</span>':'<span class="mini">—</span>',
      l?'<b class="mono" style="white-space:nowrap">'+l.n+'</b>'+(l.anom?' '+xb('Anomalie','d'):''):'<span class="mini">à générer</span>',esc(r.cl),
      esc(i.zone)+(i.circ?'<br><span class="mini">'+esc(i.circ.id)+'</span>':'')+'<br><span class="mini">Véhicule : '+(vehDesservant(i.zone).map(v=>v.im).join(', ')||'aucun rattaché')+'</span>'+(pl?'':'<br>'+(!i.gps?xb('Sans GPS','d'):ok?xb('Jour de passage ✔','o'):xb('Hors jour · '+jourSem(r.date),'w'))),
      r.date+'<br><span class="mini">'+jourSem(r.date)+'</span>',FQ(r.kg),l&&l.tour?'<span style="white-space:nowrap">'+l.tour+'</span>':'<span class="mini">non planifiée</span>',
      l&&window.wmsEtat?(e=>xb(e.t,e.k)+(e.v?' <span class="mini">'+e.v+'</span>':''))(wmsEtat(l)):'—',
      l?xb(LIV_ST[l.st],LIV_K[l.st]):xb('Commande à livrer','i'),act(r)]; }),'<span>'+rows.length+' ligne(s) sur '+all.length+'</span>');
},{sub:'Commandes clients et bons de livraison à réaliser, selon la source de planification choisie',acts:()=>xbtn('Planifier et optimiser',"go('/logistique/dispatch')",'p')});
function validerLiv(n){ livDe(n).st=1; render(); toast('Bon de livraison validé',n+' · disponible pour la planification'); }
/* écarts de paiement antérieurs d'un client : reprenables lors de sa prochaine livraison */
const ecartsClient = cl => X.enc.filter(e=>e.cl===cl&&e.st!=='Rejeté'&&!e.repris&&e.du-e.enc>0);
const ecartTotal = cl => ecartsClient(cl).reduce((a,e)=>a+e.du-e.enc,0);
window.lrRep = v => { X.lrp.rep=v; const l=livDe(X.lrp.n), tot=l.due+(v?ecartTotal(l.cl):0), m=document.querySelector('#overlay .mod'); X.lrp.pay=tot; const i=m.querySelector('[data-k=lpay]'); if(i) i.value=F(tot); const h=m.querySelector('#lrh'); if(h) h.textContent='Total à encaisser : '+F(tot)+' Ar'; };
xmodal('liv-recep',n=>{ const l=livDe(n); const ec0=ecartsClient(l.cl), et=ecartTotal(l.cl); X.lrp=X.lrp&&X.lrp.n===n?X.lrp:{n:n,sig:false,rep:et>0,pay:l.due+(et>0?et:0)};
  return {s:'l',t:'Réception client · '+n,b:xnote('Le livreur <b>scanne le QR code</b> du document, contrôle chaque article puis valide. Une signature électronique peut être demandée.','i')
   +'<div class="f" style="margin-bottom:10px"><label>Document scanné</label><div>'+xb('✔ QR code lu · '+n,'o')+'</div></div>'
   +xtable(['Article','>Qté à livrer','>Qté conforme','Anomalie'],l.l.map((x,i)=>[esc(artDe(x[0]).d),x[1],'<input class="num" style="width:80px" value="'+x[1]+'" data-lq="'+i+'">','<input placeholder="Casse, manque…" style="width:160px" data-lm="'+i+'">']))
   +(et>0?xnote('<b>Écart de paiement antérieur : '+F(et)+' Ar</b> ('+ec0.map(e=>e.id+' · '+F(e.du-e.enc)+' Ar').join(', ')+') non encaissé lors d\'une livraison précédente de ce client. '+xchk(X.lrp.rep,'lrRep(this.checked)','Encaisser aussi cet écart lors de cette livraison'),'w'):'')
   +'<div class="frow fr3" style="margin-top:12px">'+fld('Montant encaissé (Ar)',F(X.lrp.pay),{num:1,on:'X.lrp.pay=xnum(this.value)',hint:'Dû de ce BL : '+F(l.due)+' Ar · peut être inférieur (écart reprenable à la prochaine livraison)',k:'lpay'})
   +(X.logiPar.pod.sig!=='off'?'<div class="f"><label>Signature électronique'+(X.logiPar.pod.sig==='req'?' <span class="req">*</span>':'')+'</label>'+xchk(X.lrp.sig,'X.lrp.sig=this.checked','Signature recueillie')+'</div>':'')+'</div>'
   +(X.logiPar.pod.note!=='off'||X.logiPar.pod.photo!=='off'?'<div class="frow fr2">'+(X.logiPar.pod.note!=='off'?'<div class="f"><label>Note de livraison'+(X.logiPar.pod.note==='req'?' <span class="req">*</span>':'')+'</label><input data-k="pnote" placeholder="Remis à, étage, remarque…"></div>':'')+(X.logiPar.pod.photo!=='off'?'<div class="f"><label>Photo de la livraison'+(X.logiPar.pod.photo==='req'?' <span class="req">*</span>':'')+'</label>'+xchk(!!X.lrp.photo,'X.lrp.photo=this.checked','Photo prise')+'</div>':'')+'</div>':'')
   +'<div class="frow fr2" style="margin-top:6px"><div class="f"><label>Satisfaction du client</label><select data-k="fbn"><option value="">Non renseignée</option>'+[5,4,3,2,1].map(k=>'<option value="'+k+'">'+k+' / 5'+(k===5?' · très satisfait':k===1?' · insatisfait':'')+'</option>').join('')+'</select></div>'
   +'<div class="f"><label>Commentaire du client</label><input data-k="fbc" placeholder="Facultatif"></div></div>',
   f:xpied(1,'validerReceptionLiv(\''+n+'\')','Valider la livraison')}; });
function validerReceptionLiv(n){
  const l=livDe(n), m=document.querySelector('#overlay .mod'), an=[]; let ec=false;
  l.l.forEach((x,i)=>{ const q=xnum(m.querySelector('[data-lq="'+i+'"]').value), mt=m.querySelector('[data-lm="'+i+'"]').value.trim();
    if(q!==x[1]){ ec=true; if(!mt) an.push(artDe(x[0]).d); } });
  if(an.length){ toast('Motif d\'anomalie obligatoire','Précisez le motif pour : '+an.join(', '),'err'); return; }
  const PD=X.logiPar.pod, pn=(m.querySelector('[data-k=pnote]')||{value:''}).value.trim(), manque=[];
  if(PD.sig==='req'&&!X.lrp.sig) manque.push('la signature'); if(PD.note==='req'&&!pn) manque.push('la note'); if(PD.photo==='req'&&!X.lrp.photo) manque.push('la photo');
  if(manque.length){ toast('Preuve de livraison incomplète','Le paramétrage impose '+manque.join(', '),'err'); return; }
  const fbn=+(m.querySelector('[data-k=fbn]').value)||0, fbc=m.querySelector('[data-k=fbc]').value.trim();
  l.pod={sig:!!X.lrp.sig,note:pn,photo:!!X.lrp.photo};
  l.st=3; l.anom=ec; const pay=X.lrp.pay||0, rep=X.lrp.rep?ecartsClient(l.cl):[]; X.lrp=null;
  const tr=X.tour.find(t=>t.id===l.tour), v=tr&&X.veh.find(x=>x.im===tr.veh);
  const nid=Math.max(108,...X.enc.map(e=>+String(e.id).slice(-4)||0))+1, du=l.due+rep.reduce((a,e)=>a+e.du-e.enc,0);
  if(fbn){ X.fb.unshift({liv:n,cl:l.cl,note:fbn,avis:fbc,lv:v?v.ch:'Livreur',h:heureNow()}); }
  X.enc.unshift({id:'ENC-0'+nid,liv:n,cl:l.cl,lv:v?v.ch:'Livreur',du:du,enc:pay,st:'Saisi',h:heureNow(),reprend:rep.map(e=>e.id)}); rep.forEach(e=>e.repris='ENC-0'+nid);
  if(ec) DB.alertes.unshift({l:3,t:'Logistique : anomalie de livraison',m:n+' · '+l.cl+' · écart constaté à la réception',a:'à l\'instant',r:'/logistique/livraisons',u:1});
  else DB.alertes.unshift({l:1,t:'Logistique : article livré',m:n+' · '+l.cl+' · livraison validée',a:'à l\'instant',r:'/logistique/livraisons',u:1});
  xfin([ec?'Livraison réceptionnée avec anomalie':'Livraison réceptionnée',n+(pay>0?' · encaissement de '+F(pay)+' Ar saisi'+(pay<du?' (inférieur au dû de '+F(du)+' Ar : écart reprenable à la prochaine livraison)':''):' · aucun encaissement : à saisir dans Encaissement'),ec?'warn':'ok']);
}

/* ═══ 5.8 Réception de paiement par le livreur ═══ */
/* factures clients à encaisser : reste à régler moins les encaissements déjà saisis et non lettrés */
const facEnc = n => X.enc.filter(e=>e.fa===n&&e.st!=='Lettré'&&e.st!=='Rejeté').reduce((a,e)=>a+e.enc,0);
const facReste = d => Math.max(0,d.rr-facEnc(d.n));
const facOuvertes = () => DB.docs.filter(d=>d.ty==='FV'&&d.rr>0&&facReste(d)>0);
const MODES = ['Espèces','Mobile money','Chèque','Virement'];
xscr('/logistique/encaissements','Encaissements des livreurs',['Logistique','Encaissement'],'REGLEMENT_GESTION',()=>{
  const par={}; X.enc.forEach(e=>{ const p=par[e.lv]=par[e.lv]||{du:0,enc:0}; p.du+=e.du; p.enc+=e.enc; });
  return xnote('<b>Saisir le montant</b> : le livreur enregistre la somme encaissée (peut être inférieure au dû). <b>Valider</b> : la somme est reçue à la caisse. <b>Lettrer</b> : le règlement est affecté à une facture. Un <b>écart de paiement</b> reste à encaisser et est repris à la prochaine livraison du même client.','i')
   +xgrid(xkpi('Écarts à reprendre',F(X.enc.filter(e=>e.st!=='Rejeté'&&!e.repris).reduce((a,e)=>a+Math.max(0,e.du-e.enc),0))+' Ar','','à encaisser à la prochaine livraison')+xkpi('Reste à régler (factures)',F(facOuvertes().reduce((a,d)=>a+facReste(d),0))+' Ar','',facOuvertes().length+' facture(s) ouverte(s)')
    +xkpi('À valider en caisse',X.enc.filter(e=>e.st==='Saisi').length,'','statut Saisi')+xkpi('À lettrer',X.enc.filter(e=>e.st==='Validé').length,'','statut Validé'))+'<div style="height:16px"></div>'
   +xtable(['N°','Facture / BL','Client','Livreur','Mode','>Dû','>Encaissé','>Écart','Statut','Saisi le',''],X.enc.map((e,i)=>['<span class="mono">'+e.id+'</span>','<b class="mono" style="white-space:nowrap">'+(e.fa||e.liv)+'</b>',esc(e.cl),esc(e.lv),esc(e.mode||'—'),F(e.du),F(e.enc)+(e.enc===0?' <span class="mini">non encaissé</span>':''),
     (e.repris?'<span class="mini">reporté sur '+e.repris+'</span>':'<b style="color:'+(e.du-e.enc?'var(--danger)':'var(--ok)')+'">'+F(e.du-e.enc)+'</b>')+(e.reprend&&e.reprend.length?'<br><span class="mini">inclut '+e.reprend.join(', ')+'</span>':'')+(e.motif?'<br><span class="mini">'+esc(e.motif)+'</span>':''),xb(e.st==='Validé'?'Reçu en caisse':e.st,e.st==='Saisi'?'w':e.st==='Validé'?'i':'o'),e.h,
     (e.st==='Saisi'?'<button class="b b-s b-sm" onclick="modal(\'enc-edit\','+i+')">Saisir le montant</button> <button class="b b-p b-sm" onclick="avancerEnc('+i+')">Valider (reçu en caisse)</button>':e.st==='Validé'?'<button class="b b-p b-sm" onclick="modal(\'enc-lettrer\','+i+')">Lettrer à la facture</button>':'')+(e.st!=='Rejeté'&&!e.repris&&e.du-e.enc>0&&e.st!=='Saisi'?' <button class="b b-s b-sm" onclick="soldeEnc('+i+')">Encaisser le solde</button>':'')]),
     '<span>'+X.enc.length+' encaissements</span>')
   +'<div style="height:16px"></div>'+xcard('Suivi par livreur',xtable(['Livreur','>Dû','>Encaissé','>Écart'],Object.keys(par).map(k=>[esc(k),F(par[k].du),F(par[k].enc),'<b>'+F(par[k].du-par[k].enc)+'</b>'])),'c12');
},{sub:'Saisie de la somme encaissée sur une facture · Saisi → Validé (caisse / comptabilité) → Lettré',acts:()=>xbtn('Saisir un encaissement',"modal('enc-new')",'p')});
function avancerEnc(i){ const e=X.enc[i]; if(e.st!=='Saisi') return; e.st='Validé'; render(); toast('Encaissement reçu en caisse',e.id+' · '+F(e.enc)+' Ar reçus · à lettrer à une facture'); }
/* données de démonstration : une facture ouverte par client ayant un encaissement, pour permettre le lettrage */
let seedFV=false; function seedFac(){ if(seedFV) return; seedFV=true; const m=DB.docs.find(d=>d.ty==='FV'&&d.rr>0); if(!m) return; let k=143;
  [...new Set(X.enc.map(e=>e.cl))].forEach(cl=>{ if(DB.docs.some(d=>d.ty==='FV'&&d.t===cl&&d.rr>0)) return;
    const tot=Math.max(...X.enc.filter(e=>e.cl===cl).map(e=>e.du))*2; DB.docs.push(Object.assign({},m,{n:'FV-2026-000'+(k++),t:cl,rr:tot,m:tot,mt:tot})); }); }
/* paiement partiel : le livreur peut encaisser à nouveau le solde sur le même BL / la même facture */
window.soldeEnc = function(i){ const e=X.enc[i], nid='ENC-0'+(Math.max(108,...X.enc.map(x=>+String(x.id).slice(-4)||0))+1);
  X.enc.unshift({id:nid,liv:e.liv,fa:e.fa,cl:e.cl,lv:e.lv,du:e.du-e.enc,enc:0,st:'Saisi',h:heureNow(),reprend:[e.id]}); e.repris=nid; render(); modal('enc-edit',0); };
const facClient = cl => (seedFac(),0)|| DB.docs.filter(d=>d.ty==='FV'&&d.t===cl&&d.rr>0).sort((a,b)=>a.d.split('/').reverse().join('').localeCompare(b.d.split('/').reverse().join('')));
xmodal('enc-lettrer',i=>{ const e=X.enc[i], L=facClient(e.cl);
  return {s:'m',t:'Lettrer · '+e.id,b:'<div class="mini" style="margin-bottom:10px">'+esc(e.cl)+' · règlement saisi <b>'+F(e.enc)+' Ar</b> ('+esc(e.mode||'mode non précisé')+') · reçu en caisse</div>'
   +(L.length?'<div class="f"><label>Affecter à la facture <span class="req">*</span></label><select data-k="lf">'+L.map(d=>'<option value="'+d.n+'"'+(d.n===e.fa?' selected':'')+'>'+d.n+' · '+d.d+' · reste '+F(d.rr)+' Ar</option>').join('')+'</select></div>'
      +xnote('Le règlement est imputé sur la facture choisie dans la limite de son reste à régler.','i')
    :xnote('Aucune facture ouverte pour ce client : le règlement ne peut pas être lettré.','w')),
   f:L.length?xpied(1,'lettrerEnc('+i+')','Lettrer à la facture'):'<button class="b b-s" onclick="closeModal()">Fermer</button>'}; });
window.lettrerEnc = function(i){ const e=X.enc[i], m=document.querySelector('#overlay .mod'), d=DB.docs.find(x=>x.n===m.querySelector('[data-k=lf]').value);
  if(!d) return; const imp=Math.min(e.enc,d.rr);
  if(!(imp>0)){ toast('Montant nul','Aucune somme encaissée à affecter : saisissez d\'abord le montant','err'); return; }
  d.rr-=imp; if(d.rr===0){ d.el='Réglé'; d.e=6; } e.fa=d.n; e.lettre=imp; e.st='Lettré'; const r=X.rec.find(x=>x.fa===d.n); if(r) r.reste=Math.max(0,r.reste-imp);
  xfin(['Encaissement lettré',e.id+' · '+F(imp)+' Ar affectés à '+d.n+(d.rr?' · reste à régler '+F(d.rr)+' Ar':' · facture soldée')+(e.enc>imp?' · '+F(e.enc-imp)+' Ar non affectés (excédent)':'')]); };
xmodal('enc-new',()=>{ const L=facOuvertes(), d=L[0];
  return {s:'m',t:'Saisir un encaissement sur une facture',b:
   '<div class="f"><label>Facture <span class="req">*</span></label><select data-k="ef" onchange="encInfo(this.value)">'+L.map(x=>'<option value="'+x.n+'">'+x.n+' · '+esc(x.t||'')+' · reste '+F(facReste(x))+' Ar</option>').join('')+'</select></div>'
   +'<div id="encinf" style="margin:8px 0">'+(d?encInfoHtml(d):'')+'</div>'
   +'<div class="frow fr2"><div class="f"><label>Livreur / encaisseur <span class="req">*</span></label><select data-k="el">'+[...new Set(X.veh.map(v=>v.ch))].map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></div>'
   +'<div class="f"><label>Mode de règlement <span class="req">*</span></label><select data-k="em">'+MODES.map(m=>'<option>'+m+'</option>').join('')+'</select></div></div>'
   +'<div class="frow fr2">'+fld('Somme encaissée (Ar)',d?F(facReste(d)):'',{num:1,req:1,k:'emt'})+fld('Référence (n° chèque, transaction…)','',{k:'eref'})+'</div>'
   +'<div style="margin-bottom:8px">'+xbtn('Encaisser la totalité du reste','encTotal()','s',1)+'</div>',
   f:xpied(1,'creerEnc()','Enregistrer l\'encaissement')}; });
xmodal('enc-edit',i=>{ const e=X.enc[i]; return {s:'m',t:'Montant encaissé · '+e.id,b:
   '<div class="mini" style="margin-bottom:10px">'+esc(e.cl)+' · '+(e.fa?'facture ':'bon de livraison ')+'<b>'+(e.fa||e.liv)+'</b> · livreur '+esc(e.lv)+' · dû <b>'+F(e.du)+' Ar</b></div>'
   +'<div class="frow fr2">'+fld('Somme réellement encaissée (Ar)',F(e.enc),{num:1,req:1,k:'xmt',hint:'Peut être inférieure au dû (paiement partiel) ou nulle'})
   +'<div class="f"><label>Mode de règlement</label><select data-k="xm">'+MODES.map(m=>'<option'+(m===e.mode?' selected':'')+'>'+m+'</option>').join('')+'</select></div></div>'
   +'<div class="frow fr2">'+fld('Référence (n° chèque, transaction…)',e.ref||'',{k:'xref'})+fld('Motif de l\'écart (si inférieur au dû)',e.motif||'',{k:'xmo',ph:'Paiement partiel, client absent, promesse…'})+'</div>'
   +'<div style="margin-bottom:8px">'+xbtn('Encaissé en totalité','document.querySelector(\'#overlay .mod [data-k=xmt]\').value=F('+e.du+')','s',1)+'</div>',
   f:xpied(1,'majEnc('+i+')','Enregistrer le montant')}; });
window.majEnc = function(i){ const e=X.enc[i], m=document.querySelector('#overlay .mod'), g=k=>m.querySelector('[data-k='+k+']').value.trim(), mt=Math.round(xnum(g('xmt')));
  if(isNaN(mt)||mt<0){ toast('Somme invalide','Saisissez un montant supérieur ou égal à 0','err'); return; }
  if(mt>e.du){ toast('Somme supérieure au dû','Maximum '+F(e.du)+' Ar','err'); return; }
  if(mt<e.du&&!g('xmo')){ toast('Motif obligatoire','Précisez le motif de l\'écart (paiement partiel, client absent…)','err'); return; }
  e.enc=mt; e.mode=g('xm'); e.ref=g('xref'); e.motif=mt<e.du?g('xmo'):''; xfin(['Montant encaissé enregistré',e.id+' · '+F(mt)+' Ar'+(mt<e.du?' · reste '+F(e.du-mt)+' Ar à recouvrer':' · dû soldé'),mt<e.du?'warn':'ok']); };
function encInfoHtml(d){ const sa=facEnc(d.n); return '<div class="mini">Client <b>'+esc(d.t||'')+'</b> · Facture du '+d.d+' · TTC <b>'+F(d.ttc)+' Ar</b> · reste à régler <b>'+F(d.rr)+' Ar</b>'+(sa?' · déjà saisi (non lettré) <b>'+F(sa)+' Ar</b>':'')+' · <b>disponible '+F(facReste(d))+' Ar</b></div>'; }
window.encInfo = n => { const d=DB.docs.find(x=>x.n===n), m=document.querySelector('#overlay .mod'); if(!d||!m) return; m.querySelector('#encinf').innerHTML=encInfoHtml(d); m.querySelector('[data-k=emt]').value=F(facReste(d)); };
window.encTotal = () => { const m=document.querySelector('#overlay .mod'), d=DB.docs.find(x=>x.n===m.querySelector('[data-k=ef]').value); if(d) m.querySelector('[data-k=emt]').value=F(facReste(d)); };
window.creerEnc = function(){ const m=document.querySelector('#overlay .mod'), g=k=>m.querySelector('[data-k='+k+']').value.trim(), d=DB.docs.find(x=>x.n===g('ef'));
  if(!d){ toast('Facture obligatoire','Aucune facture à encaisser','err'); return; }
  const mt=Math.round(xnum(g('emt'))), reste=facReste(d);
  if(!(mt>0)){ toast('Somme invalide','Saisissez la somme encaissée','err'); return; }
  if(mt>reste){ toast('Somme supérieure au reste à régler','Maximum '+F(reste)+' Ar pour '+d.n,'err'); return; }
  const mx=Math.max(108,...X.enc.map(e=>+String(e.id).slice(-4)||0));
  X.enc.unshift({id:'ENC-0'+(mx+1),fa:d.n,liv:d.n,cl:d.t,lv:g('el'),mode:g('em'),ref:g('eref'),du:reste,enc:mt,st:'Saisi',h:heureNow()});
  xfin(['Encaissement enregistré',d.n+' · '+F(mt)+' Ar · '+g('em')+(mt<reste?' · reste '+F(reste-mt)+' Ar':' · facture soldée après lettrage')]); };

/* ═══ 5.9 Recouvrement ═══ */
X.rec = [
  {fa:'FV-2026-000131',cl:'EPICERIE MAHAMASINA',ech:'17/06/2026',reste:2100000,jr:58,rv:'Fara Rasoa',res:null},
  {fa:'FV-2026-000141',cl:'EPICERIE MAHAMASINA',ech:'26/08/2026',reste:1520000,jr:0,rv:'Fara Rasoa',res:null},
  {fa:'FV-2026-000142',cl:'BOUTIQUE TANA CENTRE',ech:'11/09/2026',reste:1653000,jr:0,rv:'Tiana Randria',res:null},
  {fa:'FV-2026-000120',cl:'SUPERETTE IVANDRY',ech:'28/06/2026',reste:640000,jr:47,rv:'Tiana Randria',res:'Promesse du 20/08/2026'}
];
xscr('/logistique/recouvrement','Recouvrement',['Logistique','Recouvrement'],'TIERS_CONSULTATION',()=>{
  const par={}; X.rec.forEach(r=>{ const p=par[r.rv]=par[r.rv]||{n:0,m:0,s:0}; p.n++; p.m+=r.reste; if(r.res) p.s++; });
  return xtable(['Facture','Client','Échéance','>Retard (j)','>Reste dû','Recouvreur','Dernier résultat',''],X.rec.map((r,i)=>['<span class="mono">'+r.fa+'</span>',esc(r.cl),r.ech,
     r.jr?'<b style="color:var(--danger)">'+r.jr+'</b>':'—',F(r.reste),xsel(X.col.filter(c=>c.f.includes('Recouvreur')||c.f.includes('Commercial')).map(c=>c.n),r.rv,'X.rec['+i+'].rv=this.value;render()','150px'),
     r.res?esc(r.res):'<span class="mini">aucune relance</span>','<button class="b b-p b-sm" onclick="modal(\'rec-relance\','+i+')">Saisir la relance</button>']),
     '<span>Total à recouvrer <b>'+F(X.rec.reduce((a,r)=>a+r.reste,0))+' Ar</b></span>')
   +'<div style="height:16px"></div>'+xcard('État de suivi par recouvreur',xtable(['Recouvreur','>Factures','>Montant à recouvrer','>Relancées'],Object.keys(par).map(k=>[esc(k),par[k].n,F(par[k].m),par[k].s+' / '+par[k].n])),'c12');
},{sub:'Factures échues et impayées affectées à un recouvreur · résultat de chaque relance'});
xmodal('rec-relance',i=>{ const r=X.rec[i]; return {s:'m',t:'Relance · '+r.fa,b:'<div class="frow fr2"><div class="f"><label>Résultat <span class="req">*</span></label>'+xsel(['Promesse de paiement','Paiement reçu','Litige'],'Promesse de paiement','')+'</div>'
  +fld('Date promise','20/08/2026',{k:'rdt'})+'</div><div class="frow fr2">'+fld('Montant encaissé (Ar)','0',{num:1,k:'rmt',hint:'Si paiement reçu · même principe que l\'encaissement livreur'})+fld('Commentaire','',{k:'rcm'})+'</div>',f:xpied(1,'validerRelance('+i+')','Enregistrer')}; });
function validerRelance(i){ const r=X.rec[i], m=document.querySelector('#overlay .mod'), res=m.querySelector('select').value, mt=xnum(m.querySelector('[data-k=rmt]').value);
  if(res==='Paiement reçu'){ if(mt<=0||mt>r.reste){ toast('Montant invalide','Saisissez un montant positif inférieur ou égal au reste dû','err'); return; }
    r.reste-=mt; r.res='Paiement de '+F(mt)+' Ar (statut Saisi)'; X.enc.unshift({id:'ENC-0'+(109+X.enc.length-1),liv:r.fa,cl:r.cl,lv:r.rv,du:mt,enc:mt,st:'Saisi',h:heureNow()}); }
  else if(res==='Litige') r.res='Litige : '+(m.querySelector('[data-k=rcm]').value||'à qualifier'); else r.res='Promesse du '+m.querySelector('[data-k=rdt]').value;
  xfin(['Relance enregistrée',r.fa+' · '+r.res]); }

/* ═══ 5.2 Véhicules et 5.1 Collaborateurs ═══ */
xscr('/logistique/vehicules','Véhicules',['Logistique','Véhicules'],'STOCK_CONSULTATION',()=>
  xnote('Au dispatch, le système contrôle le <b>poids et le volume</b> des articles par rapport à la capacité du véhicule. Cela suppose de renseigner poids et volume sur chaque fiche article.','i')
  +xtable(['#Immatriculation','Type','>Capacité (kg)','>Capacité (m³)','Chauffeur / livreur habituel','Zones de livraison desservies','Statut'],X.veh.map((v,i)=>['<b>'+v.im+'</b>',v.type,F(v.kg),FQ(v.m3),esc(v.ch),(vzones(v).length?vzones(v).map(z=>xb(z,'i')).join(' '):'<span class="mini">Toutes les zones</span>')+' '+xbtn('Zones','modal(\'veh-zones\','+i+')','g',1),
    xsel(['Disponible','En tournée','En maintenance'],v.st,'X.veh['+i+'].st=this.value;render()','150px')]),'<span>'+X.veh.filter(v=>v.st==='Disponible').length+' véhicule(s) disponible(s)</span>'),
  {sub:'Fiche véhicule : immatriculation, capacités, chauffeur habituel, zones desservies, statut',acts:()=>xbtn('Nouveau véhicule',"modal('veh-new')",'p')});
xmodal('veh-new',()=>({s:'m',t:'Nouveau véhicule',b:'<div class="frow fr2">'+fld('Immatriculation','',{req:1,k:'vi'})+fld('Type','Camionnette',{k:'vt'})+'</div><div class="frow fr3">'+fld('Capacité (kg)','',{num:1,req:1,k:'vk'})+fld('Capacité (m³)','',{num:1,req:1,k:'vm'})+fld('Chauffeur habituel','',{k:'vc'})+'</div>'+zonesChk([]),f:xpied(1,'creerVeh()','Enregistrer')}));
function zonesChk(sel){ return '<div class="f" style="margin-top:10px"><label>Zones de livraison desservies <span class="mini">(aucune cochée = toutes les zones)</span></label><div style="display:flex;flex-wrap:wrap;gap:6px 14px">'+X.zones.map((z,k)=>'<label class="perm" style="margin:0"><input type="checkbox" data-k="vz'+k+'" '+(sel.indexOf(z.nom)>=0?'checked':'')+'> <span>'+esc(z.nom)+'</span></label>').join('')+'</div></div>'; }
const zonesLues = () => X.zones.filter((z,k)=>{ const e=document.querySelector('[data-k=vz'+k+']'); return e&&e.checked; }).map(z=>z.nom);
xmodal('veh-zones',i=>({s:'m',t:'Zones desservies · '+X.veh[i].im,b:xnote('Le planificateur affecte en priorité les BL des clients de ces zones à ce véhicule. Aucune zone cochée : le véhicule dessert toutes les zones.','i')+zonesChk(vzones(X.veh[i])),f:xpied(1,'majVehZones('+i+')','Enregistrer')}));
window.majVehZones = i => { X.veh[i].zones=zonesLues(); xfin(['Zones du véhicule mises à jour',X.veh[i].im+' · '+(X.veh[i].zones.join(', ')||'toutes les zones')]); };
function creerVeh(){ const g=k=>document.querySelector('[data-k='+k+']').value.trim(), kg=xnum(g('vk')), m3=xnum(g('vm'));
  if(!g('vi')||kg<=0||m3<=0){ toast('Fiche incomplète','Immatriculation et capacités sont obligatoires','err'); return; }
  X.veh.push({im:g('vi'),type:g('vt')||'Véhicule',kg:kg,m3:m3,ch:g('vc')||'—',st:'Disponible',zones:zonesLues()}); xfin(['Véhicule ajouté',g('vi')]); }
xscr('/logistique/collaborateurs','Collaborateurs et fonctions',['Logistique','Collaborateurs'],'STOCK_CONSULTATION',()=>
  xnote('La <b>fonction</b> détermine les droits, les écrans et les affectations (clients, dépôts, tournées, factures à recouvrer). Un collaborateur peut cumuler plusieurs fonctions.','i')
  +xtable(['Collaborateur','Utilisateur lié'].concat(FONCTIONS),X.col.map((c,i)=>['<b>'+esc(c.n)+'</b>','<span class="mono">'+c.u+'</span>'].concat(FONCTIONS.map(f=>
    '<input type="checkbox" '+(c.f.includes(f)?'checked':'')+' onchange="basculerFonction('+i+',\''+f+'\')">')))),
  {sub:'Commercial, livreur, acheteur, chauffeur, responsable dépôt, sécurité, recouvreur'});
function basculerFonction(i,f){ const a=X.col[i].f, k=a.indexOf(f); if(k<0)a.push(f); else a.splice(k,1); toast('Fonctions mises à jour',X.col[i].n+' : '+(a.join(', ')||'aucune')); }

