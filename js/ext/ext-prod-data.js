/* ══════════════════════════════════════════════════════════════════
   PRODUCTION GPAO — SOCLE DE DONNÉES ET MOTEUR DE SIMULATION (CSTF V2)
   Référentiels (articles, lots, postes, machines, gammes), ordres de
   fabrication et leur workflow, déclarations, consommations, qualité,
   traçabilité, coûts et calcul des besoins multi-niveaux.
   Toutes les données restent en mémoire et sont partagées par les écrans
   Production (ext-prod-ui*.js). Les structures historiques X.nom, X.of,
   X.bf et X.mrp sont conservées et complétées (compatibilité ascendante).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const PX = W.PX = {};
const PR = X.prod = {};

/* ── Dates (jours depuis 1970, UTC) ─────────────────────────────── */
const dn  = s => { const m=/^(\d\d)\/(\d\d)(?:\/(\d{4}))?/.exec(s||''); return m?Math.round(Date.UTC(m[3]?+m[3]:2026,+m[2]-1,+m[1])/864e5):0; };
const fd  = n => { const x=new Date(n*864e5); return String(x.getUTCDate()).padStart(2,'0')+'/'+String(x.getUTCMonth()+1).padStart(2,'0')+'/'+x.getUTCFullYear(); };
const fds = n => fd(n).slice(0,5);
const dow = n => new Date(n*864e5).getUTCDay();
const T0  = dn(aujourdhui);
PR.feries = [dn('15/08/2026'), dn('01/11/2026')];
const ouvre = n => dow(n)!==0 && dow(n)!==6 && PR.feries.indexOf(n)<0;
const ouvres = (a,b) => { let k=0; for(let i=a;i<=b;i++) if(ouvre(i)) k++; return k; };
const plusOuvres = (a,k) => { let n=a; if(k<0){ while(k<0){ n--; if(ouvre(n)) k++; } return n; } while(k>0){ n++; if(ouvre(n)) k--; } return n; };
const prochainOuvre = n => { while(!ouvre(n)) n++; return n; };
const semaine = n => { const d=new Date(n*864e5), t=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())), j=t.getUTCDay()||7;
  t.setUTCDate(t.getUTCDate()+4-j); const y0=new Date(Date.UTC(t.getUTCFullYear(),0,1)); return Math.ceil(((t-y0)/864e5+1)/7); };
const lundi = w => { const j4=dn('04/01/2026'); return j4-((dow(j4)+6)%7)+(w-1)*7; };
const JOURS = ['dim.','lun.','mar.','mer.','jeu.','ven.','sam.'];
const MOIS = ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
const iso2fr = s => s&&/^\d{4}-\d\d-\d\d$/.test(s) ? s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4) : s;
const fr2iso = s => { const n=dn(s); if(!n) return ''; const x=fd(n); return x.slice(6,10)+'-'+x.slice(3,5)+'-'+x.slice(0,2); };
Object.assign(PX,{dn,fd,fds,dow,T0,ouvre,ouvres,plusOuvres,prochainOuvre,semaine,lundi,JOURS,MOIS,iso2fr,fr2iso});

const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const heure = () => new Date().toTimeString().slice(0,5);
const R2 = v => Math.round(v*100)/100;
const R3 = v => Math.round(v*1000)/1000;
PX.user = user; PX.R2 = R2; PX.R3 = R3; PX.heure = heure;

/* ── Paramètres de production (F12, D01–D15) ───────────────────── */
PR.par = {
  recPart:true,        // D01 : réception partielle des produits finis
  consoMode:'reelle',  // D05 : 'reelle' (saisie) ou 'theorique' (consommation automatique)
  libObl:true,         // D07 : libération qualité obligatoire des produits finis
  valObl:true,         // validation des déclarations par un responsable
  seuilConso:5, seuilRdt:3, seuilCout:5, seuilDelai:1,   // RG-PR-10 : seuils d'alerte (%, jours)
  surprod:5,           // tolérance de surproduction (%)
  rebuts:'absorbes',   // coût des rebuts : absorbés par les conformes ou isolés
  fiTaux:12, fiCle:'conv',   // D10 : frais indirects (% des coûts de conversion ou du coût direct)
  fefo:true,           // D06 : proposition des lots FEFO
  lotAuto:true,        // numérotation automatique des lots produits
  cqAuto:true          // création automatique des contrôles du plan de contrôle
};
PR.perms = [
  ['PROD_CONSULTATION','Consultation dashboard, OF, nomenclatures, rapports',['GEST_STOCK','ACHETEUR','GERANT','ADMIN','COMPTABLE']],
  ['PROD_NOMENCLATURE_GESTION','Créer / modifier versions de nomenclature et gammes',['GEST_STOCK','GERANT','ADMIN']],
  ['PROD_PLANIFICATION','MRP, planification, création et modification des OF planifiés',['GEST_STOCK','GERANT','ADMIN']],
  ['PROD_LANCEMENT','Valider, lancer, réserver et suspendre les OF',['GEST_STOCK','GERANT','ADMIN']],
  ['PROD_DECLARATION','Saisir déclarations, temps et consommations',['GEST_STOCK','GERANT','ADMIN']],
  ['PROD_VALIDATION','Valider déclarations et mouvements de production',['GERANT','ADMIN']],
  ['PROD_QUALITE','Contrôles, NC, quarantaine et libération',['GEST_STOCK','GERANT','ADMIN']],
  ['PROD_COUTS','Consulter coûts et écarts',['GERANT','ADMIN','COMPTABLE']],
  ['PROD_ADMIN','Paramétrage global et activation du module',['ADMIN']]];

/* ── Ateliers, postes de travail, machines, opérateurs ─────────── */
PR.ateliers = [
  {c:'AT-CHARC',n:'Atelier charcuterie'},
  {c:'AT-CONS', n:'Atelier cuisson et conserverie'},
  {c:'AT-COND', n:'Conditionnement et expédition'}];
PR.postes = [
  {c:'PT-PREP',n:'Préparation / découpe',  at:'AT-CHARC',cap:8, eq:2,taux:5500,eff:3,st:'Actif'},
  {c:'PT-HACH',n:'Hachage – mélange',      at:'AT-CHARC',cap:8, eq:1,taux:6000,eff:2,st:'Actif'},
  {c:'PT-EMB', n:'Embossage',              at:'AT-CHARC',cap:8, eq:1,taux:5500,eff:2,st:'Actif'},
  {c:'PT-ETUV',n:'Étuvage – séchage',      at:'AT-CHARC',cap:16,eq:1,taux:4000,eff:1,st:'Actif'},
  {c:'PT-CUIS',n:'Cuisson',                at:'AT-CONS', cap:8, eq:1,taux:6000,eff:2,st:'Actif'},
  {c:'PT-COND',n:'Conditionnement',        at:'AT-COND', cap:8, eq:2,taux:5000,eff:4,st:'Actif'}];
PR.mach = [
  {c:'MC-HACH01',n:'Hachoir-mélangeur 32 L',     poste:'PT-HACH',taux:4500,st:'Disponible',maint:'02/08/2026'},
  {c:'MC-POUS01',n:'Poussoir sous vide',          poste:'PT-EMB', taux:3800,st:'Disponible',maint:'20/07/2026'},
  {c:'MC-ETUV01',n:'Étuve-séchoir 2 000 pièces',  poste:'PT-ETUV',taux:1500,st:'Disponible',maint:'10/07/2026'},
  {c:'MC-MARM01',n:'Marmite de cuisson 300 L',    poste:'PT-CUIS',taux:5200,st:'Disponible',maint:'05/08/2026'},
  {c:'MC-SCEL01',n:'Scelleuse sous vide',         poste:'PT-COND',taux:2500,st:'Disponible',maint:'28/07/2026'},
  {c:'MC-ETIQ01',n:'Étiqueteuse semi-automatique',poste:'PT-COND',taux:1800,st:'En maintenance',maint:'14/08/2026',motif:'Remplacement du rouleau encreur · retour prévu le 18/08'}];
PR.opr = [
  {n:'R. Hery',  c:['PT-PREP','PT-HACH']},{n:'F. Nirina',c:['PT-EMB','PT-PREP']},{n:'J. Tahina',c:['PT-ETUV','PT-CUIS']},
  {n:'M. Soa',   c:['PT-COND']},{n:'H. Rakoto',c:['PT-CUIS','PT-COND']},{n:'L. Andry',c:['PT-COND','PT-PREP'],resp:1}];
PR.depots = [['DEP-MP','Magasin matières premières'],['DEP-WIP','Zone de production (en-cours)'],['DEP-RESERVE','Réserve centrale (produits finis)'],['DEP-QUAR','Quarantaine']];
const posteDe = c => PR.postes.find(p=>p.c===c);
const machDe  = c => PR.mach.find(m=>m.c===c);
const atDe    = c => PR.ateliers.find(a=>a.c===c);
Object.assign(PX,{posteDe,machDe,atDe});

/* ── Articles de production (paramètres article, §2.1) ─────────── */
const A = (r,d,u,type,cu,o) => Object.assign({r:r,d:d,u:u,type:type,cu:cu,min:0,secu:0,lot:1,cond:1,delai:3,four:'',dlc:0,fam:'',lotGere:true},o||{});
PR.art = {};
[ A('ART-03001','Saucisson sec 500 g','U','PF',0,{min:100,secu:20,lot:50,delai:3,fam:'Charcuterie sèche',dlc:90,pre:'SAUC'}),
  A('ART-03002','Jambon cuit (au kg)','KG','PF',0,{min:30,secu:5,lot:20,delai:2,fam:'Charcuterie cuite',dlc:21,pre:'JAMB'}),
  A('ART-03003','Confiture de fraise 250 g','U','PF',0,{min:80,secu:20,lot:100,delai:2,fam:'Conserverie',dlc:365,pre:'CONF'}),
  A('ART-03004','Terrine maison 300 g','U','PF',0,{min:40,secu:10,lot:60,delai:2,fam:'Charcuterie cuite',dlc:60,pre:'TERR'}),
  A('SF-0001','Farce de porc assaisonnée (kg)','KG','SF',0,{min:10,lot:25,delai:1,fam:'Semi-fini',dlc:3,pre:'FARC'}),
  A('SF-0002','Mélange d\'épices charcuterie (kg)','KG','SF',0,{min:2,lot:5,delai:1,fam:'Semi-fini',dlc:180,pre:'MELE'}),
  A('MP-0010','Viande de porc (kg)','KG','MP',14500,{min:30,secu:10,cond:10,four:'BOUCHERIE ANTSIRABE',delai:3,dlc:10,fam:'Viandes'}),
  A('MP-0021','Boyau naturel (U)','U','MP',600,{min:50,cond:100,four:'BOYAUX DU SUD',delai:7,dlc:365,fam:'Boyaux et emballages'}),
  A('MP-0031','Sel nitrité (kg)','KG','MP',2500,{min:5,cond:5,four:'EPICES DE MADAGASCAR',delai:5,fam:'Épices et ingrédients'}),
  A('MP-0032','Poivre noir (kg)','KG','MP',42000,{min:1,cond:1,four:'EPICES DE MADAGASCAR',delai:5,fam:'Épices et ingrédients'}),
  A('MP-0033','Ail séché (kg)','KG','MP',28000,{min:1,cond:1,four:'EPICES DE MADAGASCAR',delai:5,fam:'Épices et ingrédients'}),
  A('MP-0034','Muscade moulue (kg)','KG','MP',65000,{min:0.5,cond:0.5,four:'EPICES DE MADAGASCAR',delai:5,fam:'Épices et ingrédients'}),
  A('MP-0101','Fraises (kg)','KG','MP',9000,{min:20,cond:5,four:'FERME DU VAKINANKARATRA',delai:2,dlc:7,fam:'Fruits'}),
  A('MP-0102','Sucre (kg)','KG','MP',4300,{min:30,cond:25,four:'GRANDS MOULINS DAKAR',delai:5,fam:'Épices et ingrédients',autre:{dep:'DEP-IVATO',q:40}}),
  A('MP-0103','Pectine (kg)','KG','MP',52000,{min:1,cond:1,four:'EPICES DE MADAGASCAR',delai:5,fam:'Épices et ingrédients'}),
  A('MP-0040','Saumure (L)','L','MP',3200,{min:20,cond:20,four:'SALAISONS DU CENTRE',delai:3,fam:'Épices et ingrédients'}),
  A('MP-0041','Épices jambon (kg)','KG','MP',38000,{min:2,cond:1,four:'EPICES DE MADAGASCAR',delai:5,fam:'Épices et ingrédients'}),
  A('MP-0050','Foie de volaille (kg)','KG','MP',7500,{min:10,cond:5,four:'VOLAILLES D\'ITASY',delai:2,dlc:5,fam:'Viandes'}),
  A('MP-0060','Bocal en verre (U)','U','MP',1200,{min:100,cond:50,four:'VERRERIE DE TANA',delai:10,fam:'Boyaux et emballages',autre:{dep:'DEP-IVATO',q:150}}),
  A('MP-0061','Sachet sous vide (U)','U','MP',150,{min:200,cond:500,four:'EMBALLAGES OCEAN INDIEN',delai:7,fam:'Boyaux et emballages'})
].forEach(a=>{ PR.art[a.r]=a; });
const art = r => PR.art[r] || (()=>{ const a=artDe(r); return {r:r,d:a.d,u:a.u||'U',type:'NG',cu:a.cmup||0,min:0,secu:0,lot:1,cond:1,delai:3,four:''}; })();
const catal = r => ARTS().find(a=>a.r===r);
PX.art = art; PX.catal = catal;

/* ── Lots (F09) : matières, semi-finis et produits finis ───────── */
PR.lots = [];
const L = (lot,r,four,rec,dlc,qi,qd,st,o) => PR.lots.push(Object.assign({lot:lot,r:r,four:four,rec:rec,dlc:dlc,qi:qi,qd:qd,st:st||'Disponible',dep:'DEP-MP'},o||{}));
L('VP-2608-11','MP-0010','BOUCHERIE ANTSIRABE','11/08/2026','21/08/2026',100,55);
L('VP-2608-13','MP-0010','BOUCHERIE ANTSIRABE','13/08/2026','23/08/2026',80,80);
L('BY-2607-02','MP-0021','BOYAUX DU SUD','02/07/2026','02/07/2027',500,320);
L('SN-2606-15','MP-0031','EPICES DE MADAGASCAR','15/06/2026','15/06/2027',25,18);
L('PV-2605-20','MP-0032','EPICES DE MADAGASCAR','20/05/2026','20/05/2027',5,3.2);
L('AI-2606-03','MP-0033','EPICES DE MADAGASCAR','03/06/2026','03/06/2027',4,2.4);
L('MU-2605-20','MP-0034','EPICES DE MADAGASCAR','20/05/2026','20/05/2027',2,1.3);
L('FR-2608-10','MP-0101','FERME DU VAKINANKARATRA','10/08/2026','17/08/2026',100,42);
L('FR-2608-13','MP-0101','FERME DU VAKINANKARATRA','13/08/2026','20/08/2026',80,80);
L('SU-2607-28','MP-0102','GRANDS MOULINS DAKAR','28/07/2026','28/07/2027',150,95);
L('PE-2606-01','MP-0103','EPICES DE MADAGASCAR','01/06/2026','01/06/2027',5,3.1);
L('SA-2608-05','MP-0040','SALAISONS DU CENTRE','05/08/2026','05/09/2026',80,52);
L('EJ-2606-10','MP-0041','EPICES DE MADAGASCAR','10/06/2026','10/06/2027',8,5.5);
L('FV-2608-12','MP-0050','VOLAILLES D\'ITASY','12/08/2026','17/08/2026',30,22);
L('FV-2608-14','MP-0050','VOLAILLES D\'ITASY','14/08/2026','19/08/2026',20,20,'Quarantaine',{dep:'DEP-QUAR',motif:'Contrôle de réception en attente (température)'});
L('BV-2607-15','MP-0060','VERRERIE DE TANA','15/07/2026','',600,380);
L('SV-2607-01','MP-0061','EMBALLAGES OCEAN INDIEN','01/07/2026','',2000,1450);
L('MELE-0801','SF-0002','Production OF-2026-0002','01/08/2026','01/02/2027',6,4.1,'Disponible',{dep:'DEP-WIP',of:'OF-2026-0002',fab:'01/08/2026'});
L('FARC-0722','SF-0001','Production OF-2026-0001','22/07/2026','25/07/2026',150,0,'Épuisé',{dep:'DEP-WIP',of:'OF-2026-0001',fab:'22/07/2026'});
L('FARC-0804','SF-0001','Production OF-2026-0002','04/08/2026','07/08/2026',180,0,'Épuisé',{dep:'DEP-WIP',of:'OF-2026-0002',fab:'04/08/2026'});
L('FR-2607-28','MP-0101','FERME DU VAKINANKARATRA','28/07/2026','04/08/2026',60,0,'Épuisé');
L('FARC-0813','SF-0001','Production OF-2026-0011','13/08/2026','16/08/2026',150,140,'Disponible',{dep:'DEP-WIP',of:'OF-2026-0011',fab:'13/08/2026'});
/* lots de produits finis (stock du catalogue) */
L('SAUC-0724','ART-03001','Production OF-2026-0003','24/07/2026','22/10/2026',250,10,'Libéré',{dep:'DEP-RESERVE',of:'OF-2026-0003',fab:'24/07/2026'});
L('SAUC-0805','ART-03001','Production OF-2026-0005','05/08/2026','03/11/2026',300,140,'Libéré',{dep:'DEP-RESERVE',of:'OF-2026-0005',fab:'05/08/2026'});
L('CONF-0730','ART-03003','Production OF-2026-0004','30/07/2026','30/07/2027',100,60,'Libéré',{dep:'DEP-RESERVE',of:'OF-2026-0004',fab:'30/07/2026'});
L('CONF-0812','ART-03003','Production OF-2026-0010','12/08/2026','12/08/2027',250,250,'Libéré',{dep:'DEP-RESERVE',of:'OF-2026-0010',fab:'12/08/2026'});
L('CONF-0813','ART-03003','Production OF-2026-0010','13/08/2026','13/08/2027',350,350,'Quarantaine',{dep:'DEP-QUAR',of:'OF-2026-0010',fab:'13/08/2026',motif:'Libération qualité obligatoire · contrôles en attente'});
/* livraisons clients des lots finis (traçabilité descendante, rappel produit) */
PR.livr = [
  {lot:'SAUC-0805',cl:'BOUTIQUE TANA CENTRE',doc:'BL-2026-000331',q:80,d:'08/08/2026'},
  {lot:'SAUC-0805',cl:'SUPERETTE IVANDRY',doc:'BL-2026-000337',q:80,d:'11/08/2026'},
  {lot:'SAUC-0724',cl:'CHARCUTERIE LEWIS',doc:'BL-2026-000302',q:240,d:'28/07/2026'},
  {lot:'CONF-0730',cl:'EPICERIE MAHAMASINA',doc:'BL-2026-000318',q:40,d:'04/08/2026'}];

const LOT_OK = ['Disponible','Libéré'];
const lotsDe = r => PR.lots.filter(l=>l.r===r);
const lotDe = c => PR.lots.find(l=>l.lot===c);
const quar = r => lotsDe(r).filter(l=>l.st==='Quarantaine').reduce((s,l)=>s+l.qd,0);
/* Stock disponible physique : catalogue pour les produits finis (hors quarantaine), somme des lots sinon */
function stock(r){ const a=PR.art[r];
  if(a&&a.type==='PF'){ const c=catal(r); return c?R3(c.q-quar(r)):0; }
  return R3(lotsDe(r).filter(l=>LOT_OK.includes(l.st)).reduce((s,l)=>s+l.qd,0)); }
/* Lots proposés en FEFO (date limite la plus proche d'abord), puis FIFO */
function lotsFefo(r){ return lotsDe(r).filter(l=>LOT_OK.includes(l.st)&&l.qd>0).sort((a,b)=>PR.par.fefo?((dn(a.dlc)||9e9)-(dn(b.dlc)||9e9))||(dn(a.rec)-dn(b.rec)):dn(a.rec)-dn(b.rec)); }
function fefo(r,q){ const out=[]; let reste=q; lotsFefo(r).forEach(l=>{ if(reste<=1e-9) return; const x=Math.min(reste,l.qd); out.push({lot:l.lot,q:R3(x)}); reste-=x; });
  if(reste>1e-9) out.push({lot:'',q:R3(reste)}); return out; }
/* Ajustement de stock hors déclaration (compatibilité : comp.stk -= …) */
function ajusterStock(r,delta){ if(!delta) return; const a=PR.art[r];
  if(a&&a.type==='PF'){ const c=catal(r); if(c) c.q=R3(c.q+delta); return; }
  if(delta<0){ let reste=-delta; lotsFefo(r).forEach(l=>{ const x=Math.min(reste,l.qd); l.qd=R3(l.qd-x); reste-=x; if(l.qd<=0) l.st='Épuisé'; }); }
  else { const l=lotsFefo(r)[0]; if(l) l.qd=R3(l.qd+delta); else L('AJ-'+r.slice(-4)+'-'+fds(T0).replace('/',''),r,'Ajustement',fd(T0),'',delta,delta); } }
Object.assign(PX,{lotsDe,lotDe,stock,quar,fefo,lotsFefo,ajusterStock,LOT_OK});

/* ── Nomenclatures versionnées multi-niveaux (F03) ─────────────── */
function comp(r,q,o){
  const c=Object.assign({r:r,q:q,perte:0,dep:'DEP-MP',op:10,sub:'',lotReq:true},o||{});
  Object.defineProperty(c,'d',  {get:()=>art(c.r).d, enumerable:true, configurable:true});
  Object.defineProperty(c,'cu', {get:()=>cuArt(c.r), set:v=>{ if(PR.art[c.r]) PR.art[c.r].cu=v; }, enumerable:true, configurable:true});
  Object.defineProperty(c,'stk',{get:()=>stock(c.r), set:v=>ajusterStock(c.r,v-stock(c.r)), enumerable:true, configurable:true});
  return c; }
PX.comp = comp;
const NOMS = [
  {id:'NOM-001',ref:'ART-03001',pf:'Saucisson sec 500 g',u:'U',v:'2',eff:'01/07/2026',rdt:97,gam:'GAM-001',at:'AT-CHARC',fam:'Charcuterie sèche',motif:'Passage à la farce semi-finie (SF-0001)',
   frais:[{l:'Emballage sous vide',pu:350,t:'Par unité'}],
   comp:[comp('SF-0001',0.55,{perte:2,dep:'DEP-WIP',op:10}),comp('MP-0021',1,{perte:3,op:20}),comp('MP-0061',1,{op:40})],
   old:[{r:'MP-0010',q:0.45},{r:'MP-0021',q:1},{r:'SF-0002',q:0.02},{r:'MP-0031',q:0.012}]},
  {id:'NOM-002',ref:'ART-03003',pf:'Confiture de fraise 250 g',u:'U',v:'3',eff:'15/06/2026',rdt:98,gam:'GAM-002',at:'AT-CONS',fam:'Conserverie',motif:'Réduction du sucre (0,13 → 0,12 kg)',
   frais:[{l:'Pot et étiquette',pu:700,t:'Par unité'}],
   comp:[comp('MP-0101',0.18,{perte:5,op:10}),comp('MP-0102',0.12,{op:20}),comp('MP-0103',0.004,{op:20})],
   old:[{r:'MP-0101',q:0.18},{r:'MP-0102',q:0.13},{r:'MP-0103',q:0.004}]},
  {id:'NOM-003',ref:'ART-03002',pf:'Jambon cuit (au kg)',u:'KG',v:'1',eff:'01/03/2026',rdt:96,gam:'GAM-003',at:'AT-CONS',fam:'Charcuterie cuite',motif:'Création',
   frais:[{l:'Cuisson et emballage',pu:900,t:'Par unité'}],
   comp:[comp('MP-0010',1.15,{op:10}),comp('MP-0040',0.15,{op:10}),comp('MP-0041',0.01,{op:10})]},
  {id:'NOM-004',ref:'ART-03004',pf:'Terrine maison 300 g',u:'U',v:'2',eff:'01/08/2026',rdt:97,gam:'GAM-004',at:'AT-CONS',fam:'Charcuterie cuite',motif:'Utilisation de la farce semi-finie',
   frais:[{l:'Étiquette',pu:250,t:'Par unité'}],
   comp:[comp('SF-0001',0.13,{dep:'DEP-WIP',op:20}),comp('MP-0050',0.08,{perte:2,op:10,sub:'MP-0010'}),comp('SF-0002',0.002,{dep:'DEP-WIP',op:20}),comp('MP-0060',1,{perte:1,op:40})],
   old:[{r:'MP-0010',q:0.12},{r:'MP-0050',q:0.08},{r:'SF-0002',q:0.003},{r:'MP-0060',q:1}]},
  {id:'NOM-005',ref:'SF-0001',pf:'Farce de porc assaisonnée (kg)',u:'KG',v:'1',eff:'01/07/2026',rdt:99,gam:'GAM-005',at:'AT-CHARC',fam:'Semi-fini',motif:'Création du semi-fini',
   frais:[],comp:[comp('MP-0010',0.95,{op:10}),comp('SF-0002',0.02,{dep:'DEP-WIP',op:20}),comp('MP-0031',0.015,{op:20})]},
  {id:'NOM-006',ref:'SF-0002',pf:'Mélange d\'épices charcuterie (kg)',u:'KG',v:'1',eff:'01/05/2026',rdt:99,gam:'GAM-006',at:'AT-CHARC',fam:'Semi-fini',motif:'Création du semi-fini',
   frais:[],comp:[comp('MP-0032',0.5,{op:10}),comp('MP-0033',0.3,{op:10}),comp('MP-0034',0.2,{op:10})]}];
/* Les nomenclatures existantes (indices 0 à 3) sont complétées sur place ; les semi-finis sont ajoutés. */
NOMS.forEach((n,i)=>{
  const N = X.nom[i] || (X.nom[i]={});
  const old = n.old; delete n.old;
  Object.assign(N, n, {st:'Validée',fin:'',aut:'L. Andry',val:'R. Andria',docs:[{n:'Fiche recette '+n.id+'.pdf',t:'Recette',d:n.eff},{n:'Plan HACCP '+n.fam+'.pdf',t:'Qualité',d:'01/03/2026'}],copro:[]});
  N.versions = [];
  if(old) N.versions.push({v:String(+n.v-1),st:'Archivée',eff:'01/01/2026',fin:fd(dn(n.eff)-1),motif:'Version initiale',aut:'L. Andry',
    comp:old.map(c=>({r:c.r,q:c.q,perte:0,dep:'DEP-MP',op:10,sub:''})),frais:n.frais.map(f=>Object.assign({},f))});
  N.versions.push({v:n.v,st:'Validée',eff:n.eff,fin:'',motif:n.motif,aut:'L. Andry',courante:true});
});
X.nom[0].copro = [{r:'Chutes de farce',q:0.01,m:'Valeur nulle'}];
const nomIdx = r => X.nom.findIndex(N=>N.ref===r && N.st!=='Archivée');
PX.nomIdx = nomIdx;

/* ── Gammes et opérations (F04) : temps en minutes ────────────── */
const OP = (n,d,poste,mach,tp,tu,tm,resp,instr,cq) => ({n:n,d:d,poste:poste,mach:mach,tp:tp,tu:tu,tm:tm,resp:resp,instr:instr,cq:cq||null,st:'Active'});
PR.gam = [
  {id:'GAM-001',nom:0,v:'2',st:'Validée',ops:[
    OP(10,'Préparation des matières','PT-PREP','',30,0.6,0,'R. Hery','Peser la farce · tremper les boyaux 30 min dans l\'eau tiède'),
    OP(20,'Embossage','PT-EMB','MC-POUS01',20,0.5,0.4,'F. Nirina','Embosser sous vide, ficeler et piquer'),
    OP(30,'Étuvage et séchage','PT-ETUV','MC-ETUV01',15,0.1,6,'J. Tahina','Étuvage 24 h à 24 °C puis séchage à 13 °C',{crit:'Perte de poids au séchage',min:30,max:38,u:'%'}),
    OP(40,'Conditionnement sous vide','PT-COND','MC-SCEL01',15,0.3,0.2,'M. Soa','Mise sous vide, étiquetage lot et DLC',{crit:'Poids net',min:490,max:520,u:'g'})]},
  {id:'GAM-002',nom:1,v:'3',st:'Validée',ops:[
    OP(10,'Préparation des fruits','PT-PREP','',20,0.4,0,'R. Hery','Équeuter, laver et peser les fraises'),
    OP(20,'Cuisson','PT-CUIS','MC-MARM01',30,0.2,0.3,'J. Tahina','Cuisson 20 min à ébullition avec sucre et pectine',{crit:'Taux de sucre (Brix)',min:60,max:65,u:'°Bx'}),
    OP(30,'Mise en pot','PT-COND','',15,0.15,0,'H. Rakoto','Remplissage à chaud, capsulage, retournement'),
    OP(40,'Étiquetage et emballage','PT-COND','MC-ETIQ01',10,0.08,0.05,'M. Soa','Étiquette lot / DLC, mise en carton de 12',{crit:'Poids net',min:248,max:258,u:'g'})]},
  {id:'GAM-003',nom:2,v:'1',st:'Validée',ops:[
    OP(10,'Injection et saumurage','PT-PREP','',20,3,0,'R. Hery','Injecter la saumure à 12 %, repos 48 h'),
    OP(20,'Cuisson','PT-CUIS','MC-MARM01',30,1,6,'J. Tahina','Cuisson à 70 °C à cœur',{crit:'Température à cœur',min:68,max:72,u:'°C'}),
    OP(30,'Refroidissement et tranchage','PT-COND','MC-SCEL01',15,2,0.5,'M. Soa','Refroidir sous 10 °C en moins de 2 h, trancher, emballer',{crit:'Température de refroidissement',min:0,max:10,u:'°C'})]},
  {id:'GAM-004',nom:3,v:'2',st:'Validée',ops:[
    OP(10,'Préparation','PT-PREP','',20,0.5,0,'R. Hery','Parer le foie, peser la farce'),
    OP(20,'Mélange','PT-HACH','MC-HACH01',15,0.2,0.2,'R. Hery','Mélanger farce, foie et épices 4 min'),
    OP(30,'Cuisson','PT-CUIS','MC-MARM01',20,0.3,0.8,'J. Tahina','Cuisson au bain-marie 90 min',{crit:'Température à cœur',min:70,max:75,u:'°C'}),
    OP(40,'Conditionnement','PT-COND','',10,0.2,0,'M. Soa','Mise en bocal, étiquetage',{crit:'Poids net',min:298,max:310,u:'g'})]},
  {id:'GAM-005',nom:4,v:'1',st:'Validée',ops:[
    OP(10,'Découpe','PT-PREP','',15,1.2,0,'R. Hery','Découper la viande en cubes de 3 cm'),
    OP(20,'Hachage et assaisonnement','PT-HACH','MC-HACH01',15,0.8,0.6,'R. Hery','Hacher grille 8 mm, incorporer sel et épices',{crit:'Température de la farce',min:0,max:4,u:'°C'})]},
  {id:'GAM-006',nom:5,v:'1',st:'Validée',ops:[
    OP(10,'Pesée et mélange','PT-PREP','',10,6,0,'R. Hery','Peser chaque épice, mélanger 5 min')]}];
const gamDe = n => PR.gam.find(g=>g.nom===n && g.st!=='Archivée');
PX.gamDe = gamDe;

/* ── Coûts (F10) ───────────────────────────────────────────────── */
const Z = () => ({mat:0,mo:0,mach:0,fd:0,fi:0,tot:0});
PX.Z = Z;
function fi(c){ const base=PR.par.fiCle==='direct'?c.mat+c.mo+c.mach+c.fd:c.mo+c.mach+c.fd; c.fi=base*PR.par.fiTaux/100; c.tot=c.mat+c.mo+c.mach+c.fd+c.fi; return c; }
function coutStruct(comps,ops,frais,Q,depth){
  const c=Z(); Q=Math.max(1,Q||1);
  comps.forEach(k=>{ c.mat+=k.q*(1+(k.perte||0)/100)*cuArt(k.r,(depth||0)+1); });
  (ops||[]).forEach(o=>{ const p=posteDe(o.poste), m=machDe(o.mach); c.mo+=((o.tp||0)/Q+(o.tu||0))/60*(p?p.taux:0); c.mach+=(o.tm||0)/60*(m?m.taux:0); });
  (frais||[]).forEach(f=>{ c.fd+=f.t==='Fixe par OF'?f.pu/Q:f.pu; });
  return fi(c); }
/* Coût unitaire standard d'une nomenclature pour une quantité de lancement Q */
function coutNom(n,Q,depth){ const N=X.nom[n]; if(!N||(depth||0)>6) return Z(); const G=gamDe(n);
  return coutStruct(N.comp,G?G.ops:[],N.frais,Q||Math.max(1,art(N.ref).lot||1),depth); }
function cuArt(r,depth){ const a=PR.art[r]; if(a&&(a.type==='SF'||a.type==='PF')){ const n=nomIdx(r); if(n>=0) return coutNom(n,0,depth||0).tot; } return a?a.cu:(artDe(r).cmup||0); }
Object.assign(PX,{coutNom,cuArt,coutStruct});

/* ── Ordres de fabrication (F05) ───────────────────────────────── */
PX.ST_OF = ['Brouillon','Planifié','Validé','Attente matières','Lancé','En cours','Partiellement produit','Suspendu','Terminé','Clôturé','Annulé'];
PX.ST_CL = {'Brouillon':'n','Planifié':'i','Validé':'i','Attente matières':'w','Lancé':'i','En cours':'i','Partiellement produit':'w','Suspendu':'w','Terminé':'o','Clôturé':'n','Annulé':'d'};
const ACTIFS = ['Lancé','En cours','Partiellement produit','Suspendu'];
const PREP = ['Planifié','Validé','Attente matières'];
const FINIS = ['Terminé','Clôturé','Annulé'];
PX.ACTIFS = ACTIFS; PX.PREP = PREP; PX.FINIS = FINIS;
const ofDe = n => X.of.find(o=>o.n===n);
const nomDe = o => X.nom[o.nom];
PX.ofDe = ofDe; PX.nomDe = nomDe;
function snapOf(nom){ const N=X.nom[nom], G=gamDe(nom);
  return {v:N.v, gam:G?G.id:'', gv:G?G.v:'', comp:N.comp.map(c=>({r:c.r,q:c.q,perte:c.perte||0,dep:c.dep,op:c.op,sub:c.sub||''})),
    ops:(G?G.ops:[]).map(o=>Object.assign({},o,{cq:o.cq?Object.assign({},o.cq):null})), frais:N.frais.map(f=>Object.assign({},f))}; }
PX.snapOf = snapOf;
function initOf(o){
  const N=X.nom[o.nom];
  if(!o.snap) o.snap=snapOf(o.nom);
  o.fin=o.fin||o.d; o.d=o.fin; o.deb=o.deb||fd(plusOuvres(dn(o.fin),-Math.max(1,art(N.ref).delai-1)));
  ['qp','qc','qr','qt'].forEach(k=>{ if(o[k]==null) o[k]=0; });
  o.at=o.at||N.at; o.prio=o.prio||'Normale'; o.orig=o.orig||'Manuel'; o.dep=o.dep||'DEP-RESERVE'; o.depC=o.depC||'DEP-MP';
  o.rsv=o.rsv||{}; o.hist=o.hist||[]; o.lot=o.lot||'';
  o.ops=o.ops||o.snap.ops.map(op=>({n:op.n,st:'À faire',opr:op.resp,real:0,qd:0}));
  o.estU=o.estU||coutStruct(o.snap.comp,o.snap.ops,o.snap.frais,o.q);
  return o; }
PX.initOf = initOf;
const qb = c => c.q*(1+(c.perte||0)/100);
PX.qb = qb;
const rsvTot = r => X.of.filter(o=>ACTIFS.includes(o.st)).reduce((s,o)=>s+(o.rsv&&o.rsv[r]||0),0);
PX.rsvTot = rsvTot;
/* Consommation nette d'un composant sur un OF (déclarations validées − retours) */
function consOf(o,r){ let s=0; PR.decl.filter(d=>d.of===o.n&&d.st==='Validée').forEach(d=>d.cons.forEach(c=>{ if(c.r===r) s+=c.qre; }));
  PR.ret.filter(x=>x.of===o.n&&x.r===r&&x.st!=='Annulé').forEach(x=>{ s-=x.q; }); return R3(s); }
PX.consOf = consOf;
/* Besoins matières d'un OF : théorique, consommé, reste à consommer, réservé, disponible, manque */
function besoins(o){ return o.snap.comp.map(c=>{ const b=qb(c), th=R3(b*o.q), cons=consOf(o,c.r), rest=R3(b*Math.max(0,o.q-o.qp)), rs=R3(o.rsv[c.r]||0);
  const libre=R3(stock(c.r)-rsvTot(c.r)), manque=R3(Math.max(0,rest-rs-Math.max(0,libre)));
  return {c:c,a:art(c.r),qb:b,th:th,cons:cons,rest:rest,rs:rs,stk:stock(c.r),libre:libre,manque:FINIS.includes(o.st)?0:manque,cu:cuArt(c.r)}; }); }
PX.besoins = besoins;
const manques = o => besoins(o).filter(b=>b.manque>0);
PX.manques = manques;
const reste = o => Math.max(0,R3(o.q-o.qp));
const avance = o => o.q>0?Math.min(100,o.qp/o.q*100):0;
const enRetard = o => !FINIS.includes(o.st) && o.st!=='Brouillon' && dn(o.fin)<T0;
Object.assign(PX,{reste,avance,enRetard});

/* Journal de production (RG-PR-09) et historique de l'OF */
PR.journal = [];
function jr(doc,act,det,av,ap,mot){ PR.journal.unshift({h:fd(T0)+' '+heure(),u:user(),doc:doc,act:act,det:det||'',av:av||'',ap:ap||'',mot:mot||''}); }
function hist(o,act,det,mot){ o.hist.unshift({h:fds(T0)+' '+heure(),u:user(),act:act,det:det||'',mot:mot||''}); }
PX.jr = jr; PX.hist = hist;
function setSt(o,st,act,det,mot){ const av=o.st; o.st=st; hist(o,act,det,mot); jr(o.n,act,det,av,st,mot); }

/* ── Workflow de l'OF (§3, RG-PR-08) ───────────────────────────── */
PX.actions = o => ({
  'Brouillon':['modifier','planifier','annuler'],
  'Planifié':['modifier','valider','replanifier','fractionner','annuler'],
  'Attente matières':['controler','modifier','replanifier','annuler'],
  'Validé':['lancer','modifier','replanifier','annuler'],
  'Lancé':['demarrer','declarer','suspendre','replanifier','annuler'],
  'En cours':['declarer','suspendre','terminer','replanifier'],
  'Partiellement produit':['declarer','suspendre','terminer','replanifier'],
  'Suspendu':['reprendre','annuler'],
  'Terminé':['cloturer'],
  'Clôturé':[],'Annulé':[]})[o.st]||[];
PX.LIB_ACT = {modifier:'Modifier',planifier:'Planifier',valider:'Valider',controler:'Contrôler la disponibilité',lancer:'Lancer et réserver',demarrer:'Démarrer',
  declarer:'Déclarer la production',suspendre:'Suspendre',reprendre:'Reprendre',terminer:'Terminer',cloturer:'Clôturer',annuler:'Annuler',replanifier:'Réplanifier',fractionner:'Fractionner'};
function reserver(o){ besoins(o).forEach(b=>{ o.rsv[b.c.r]=b.rest; }); }
function liberer(o){ const lib=Object.keys(o.rsv).filter(r=>o.rsv[r]>0).length; o.rsv={}; return lib; }
/* Exécute une action ; renvoie un message d'erreur ou '' */
function act(n,a,x){
  const o=ofDe(n); x=x||{}; if(!o) return 'OF introuvable';
  if(PX.actions(o).indexOf(a)<0) return 'Action « '+(PX.LIB_ACT[a]||a)+' » non autorisée au statut « '+o.st+' » (RG-PR-08)';
  if(a==='planifier'){ setSt(o,'Planifié','Planification','Du '+o.deb+' au '+o.fin); }
  else if(a==='valider'||a==='controler'){ const m=manques(o);
    if(m.length){ if(o.st!=='Attente matières') setSt(o,'Attente matières','Contrôle de disponibilité',m.length+' composant(s) manquant(s) : '+m.map(b=>b.a.d+' '+FQ(b.manque)).join(', '));
      return 'Composants manquants : '+m.map(b=>b.a.d+' ('+FQ(b.manque)+' '+b.a.u+')').join(', ')+' · OF en attente de matières'; }
    setSt(o,'Validé',a==='valider'?'Validation':'Disponibilité confirmée','Matières disponibles · version nomenclature '+o.snap.v); }
  else if(a==='lancer'){ const m=manques(o); if(m.length){ setSt(o,'Attente matières','Lancement refusé','Manque : '+m.map(b=>b.a.d).join(', ')); return 'Lancement impossible : stock insuffisant ('+m.map(b=>b.a.d).join(', ')+')'; }
    reserver(o); o.ops.forEach((op,i)=>{ op.st=i===0?'Prêt':'À faire'; }); o.lance=fds(T0)+' '+heure();
    setSt(o,'Lancé','Lancement',o.snap.comp.length+' composant(s) réservé(s) · fiche OF éditée'); }
  else if(a==='demarrer'){ const op=o.ops.find(p=>p.st==='Prêt'); if(op){ op.st='En cours'; op.deb=heure(); } setSt(o,'En cours','Démarrage','Opération '+(op?op.n:'')+' démarrée'); }
  else if(a==='suspendre'){ if(!x.motif) return 'Motif de suspension obligatoire'; o.prevSt=o.st; o.susp=x.motif; o.ops.forEach(p=>{ if(p.st==='En cours') p.st='Suspendu'; }); setSt(o,'Suspendu','Suspension','',x.motif); }
  else if(a==='reprendre'){ o.ops.forEach(p=>{ if(p.st==='Suspendu') p.st='En cours'; }); const p=o.prevSt||'En cours'; o.susp=''; setSt(o,p,'Reprise','Retour au statut « '+p+' »'); }
  else if(a==='terminer'){ setSt(o,'Terminé','Fin de fabrication',reste(o)>0?'Solde de '+FQ(reste(o))+' non produit (OF soldé)':'Quantité totale produite',x.motif||''); o.ops.forEach(p=>{ if(p.st!=='Terminé'){ p.st='Terminé'; } }); }
  else if(a==='cloturer'){ const lib=liberer(o); o.cout=coutReel(o); o.ops.forEach(p=>{ p.st='Terminé'; }); o.clos=fds(T0);
    setSt(o,'Clôturé','Clôture','Coût final '+F(o.cout.tot)+' Ar · '+lib+' réservation(s) libérée(s)'); }
  else if(a==='annuler'){ if(!x.motif) return 'Motif d\'annulation obligatoire'; if(o.qp>0) return 'Production déjà déclarée : contrepassez d\'abord les déclarations (RG-PR-01)';
    const lib=liberer(o); o.ops.forEach(p=>{ if(p.st!=='Terminé') p.st='Annulé'; }); setSt(o,'Annulé','Annulation',lib+' réservation(s) libérée(s) (RG-PR-07)',x.motif); }
  return ''; }
PX.act = act;
/* Statut après une déclaration ou une contrepassation */
function majStatut(o){ if(['Suspendu','Clôturé','Annulé'].includes(o.st)) return;
  const av=o.st; o.st = o.qp<=0 ? (o.ops.some(p=>p.st==='En cours'||p.st==='Terminé')?'En cours':'Lancé') : o.qp>=o.q ? 'Terminé' : 'Partiellement produit';
  if(av!==o.st){ hist(o,'Changement de statut',av+' → '+o.st); jr(o.n,'Statut automatique','',av,o.st); }
  if(o.st==='Terminé') o.ops.forEach(p=>{ p.st='Terminé'; }); }
PX.majStatut = majStatut;

/* ── Déclarations de production (F06 / F07) ────────────────────── */
PR.decl = []; PR.ret = []; PR.cq = []; PR.nc = []; PR.calcs = []; PR.transf = []; PR.seq = {dec:32, ret:5, cq:104, nc:13, lot:1, mrp:41, of:15, ent:40, trp:3};
const num = (k,p,w) => p+String(PR.seq[k]++).padStart(w||4,'0');
PX.num = num;
const lastOp = o => o.snap.ops.length ? o.snap.ops[o.snap.ops.length-1].n : 0;
PX.lastOp = lastOp;
/* Lignes de consommation théoriques pour une quantité produite (FEFO) */
function consTheo(o,qp){ const out=[]; o.snap.comp.forEach(c=>{ const th=R3(qb(c)*qp); if(th<=0) return;
  fefo(c.r,th).forEach((x,i)=>out.push({r:c.r,lot:x.lot,qth:i===0?th:0,qre:x.q,cu:cuArt(c.r)})); }); return out; }
PX.consTheo = consTheo;
/* Coût d'une déclaration */
function coutDecl(o,d){ const c=Z(), p=posteDe(d.poste), m=machDe(d.mach);
  d.cons.forEach(l=>{ c.mat+=l.qre*l.cu; });
  c.mo=(d.tPrep+d.tFab)/60*(p?p.taux:5000)*(d.nOpr||1); c.mach=(d.tMach||0)/60*(m?m.taux:0);
  if(d.op===lastOp(o)) o.snap.frais.forEach(f=>{ c.fd+=f.t==='Fixe par OF'?f.pu*(d.qp/o.q):f.pu*d.qp; });
  return fi(c); }
PX.coutDecl = coutDecl;
function coutReel(o){ const c=Z(); PR.decl.filter(d=>d.of===o.n&&d.st==='Validée').forEach(d=>{ ['mat','mo','mach','fd','fi','tot'].forEach(k=>{ c[k]+=d.cout[k]; }); });
  PR.ret.filter(x=>x.of===o.n&&x.st!=='Annulé').forEach(x=>{ const v=x.q*x.cu, f=PR.par.fiCle==='direct'?v*PR.par.fiTaux/100:0; c.mat-=v; c.fi-=f; c.tot-=v+f; }); return c; }
PX.coutReel = coutReel;
/* Coût prévu au prorata de la quantité produite (ou de la quantité de l'OF) */
function coutPrevu(o,q){ const u=o.estU, k=q==null?o.q:q, c=Z(); ['mat','mo','mach','fd','fi','tot'].forEach(x=>{ c[x]=u[x]*k; }); return c; }
PX.coutPrevu = coutPrevu;
function nouveauLot(o,d){ if(o.lot&&!lotDe(o.lot)) return o.lot; const a=art(nomDe(o).ref), x=fd(dn(d.date)), b=(a.pre||'LOT')+'-'+x.slice(3,5)+x.slice(0,2);
  let c=b, k=1; while(lotDe(c)) c=b+'-'+(++k); return c; }
/* Contrôles du plan de contrôle pour un lot produit (opération finale) */
function creerCQ(o,lot,date){ const p=o.snap.ops[o.snap.ops.length-1]; if(!p||!p.cq) return;
  PR.cq.unshift({id:num('cq','CQ-2026-'),type:'Produit fini',of:o.n,r:nomDe(o).ref,op:p.n+' · '+p.d,crit:p.cq.crit,min:p.cq.min,max:p.cq.max,u:p.cq.u,val:null,res:'En attente',ctrl:'',date:date,lot:lot}); }
/* Validation : contrôles, mouvements de stock, lot, coût, journal — en une transaction (RG-PR-01 à 06) */
function declValider(d){
  const o=ofDe(d.of); if(!o) return 'OF introuvable';
  if(!['Lancé','En cours','Partiellement produit'].includes(o.st)) return 'L\'OF doit être lancé ou en cours (statut actuel : '+o.st+')';
  const fin=d.op===lastOp(o);
  d.qp=R3(d.qc+d.qr+d.qt);
  if(fin && d.qp<=0) return 'Quantité produite nulle';
  if(fin && o.qp+d.qp>o.q*(1+PR.par.surprod/100)+1e-9) return 'Surproduction au-delà de la tolérance de '+PR.par.surprod+' % (reste '+FQ(reste(o))+')';
  if(fin && !PR.par.recPart && o.qp+d.qp<o.q) return 'Réception partielle non autorisée par le paramétrage (RG-PR-06)';
  /* RG-PR-02 : stock vérifié au moment de la transaction */
  const parLot={}; for(const l of d.cons){ if(l.qre<0) return 'Quantité consommée négative';
    if(l.qre>0){ if(!l.lot) return 'Lot obligatoire ou stock insuffisant pour '+art(l.r).d+' (RG-PR-05)'; const L_=lotDe(l.lot);
      if(!L_||!LOT_OK.includes(L_.st)) return 'Lot '+l.lot+' indisponible ('+(L_?L_.st:'inconnu')+')';
      parLot[l.lot]=(parLot[l.lot]||0)+l.qre; if(parLot[l.lot]>L_.qd+1e-9) return 'Stock insuffisant sur le lot '+l.lot+' : '+FQ(L_.qd)+' disponible(s) (RG-PR-02)'; } }
  /* RG-PR-10 : écarts de consommation au-delà du seuil justifiés */
  const ec=ecartsDecl(d).filter(e=>Math.abs(e.p)>PR.par.seuilConso);
  if(ec.length && !(d.just||'').trim()) return 'Écart de consommation > '+PR.par.seuilConso+' % sur '+ec.map(e=>e.d).join(', ')+' : justification obligatoire';
  if(d.qr>0 && !d.motifRebut) return 'Motif de rebut obligatoire';
  if(d.tArr>0 && !d.motifArr) return 'Motif d\'arrêt obligatoire';
  /* Mouvements */
  d.cons.forEach(l=>{ if(l.qre<=0) return; const L_=lotDe(l.lot); L_.qd=R3(L_.qd-l.qre); if(L_.qd<=0){ L_.qd=0; L_.st='Épuisé'; }
    o.rsv[l.r]=R3(Math.max(0,(o.rsv[l.r]||0)-l.qre)); });
  const op=o.ops.find(p=>p.n===d.op);
  if(op){ op.real+=d.tPrep+d.tFab; op.qd=R3(op.qd+d.qp); if(op.st==='À faire'||op.st==='Prêt') op.st='En cours'; if(d.opTerm) op.st='Terminé'; }
  if(fin){
    o.qp=R3(o.qp+d.qp); o.qc=R3(o.qc+d.qc); o.qr=R3(o.qr+d.qr); o.qt=R3(o.qt+d.qt);
    if(d.qc>0){ const a=art(nomDe(o).ref), lc=nouveauLot(o,d), q=PR.par.libObl&&a.type==='PF';
      L(lc,a.r,'Production '+o.n,d.date,a.dlc?fd(dn(d.date)+a.dlc):'',d.qc,d.qc,q?'Quarantaine':(a.type==='PF'?'Libéré':'Disponible'),
        {dep:q?'DEP-QUAR':(a.type==='PF'?'DEP-RESERVE':'DEP-WIP'),of:o.n,decl:d.n,fab:d.date,motif:q?'Libération qualité obligatoire':''});
      d.lotPF=lc;
      if(a.type==='PF'){ const c=catal(a.r); if(c){ c.q=R3(c.q+d.qc); const sd=DB.stkDep[a.r]=DB.stkDep[a.r]||{}, dep=q?'DEP-QUAR':'DEP-RESERVE';
          sd[dep]=sd[dep]||{re:0,en:0,so:0,rs:0}; sd[dep].re=R3(sd[dep].re+d.qc); }
        entreeStock(o,d,a,lc); }
      if(PR.par.cqAuto) creerCQ(o,lc,d.date); }
  }
  d.cout=coutDecl(o,d); d.st='Validée'; d.val=user(); d.hval=fds(T0)+' '+heure();
  if(fin) majStatut(o); else if(o.st==='Lancé'){ o.st='En cours'; jr(o.n,'Statut automatique','','Lancé','En cours'); }
  hist(o,'Déclaration '+d.n,'Op. '+d.op+' · '+FQ(d.qc)+' conforme(s)'+(d.qr?' · '+FQ(d.qr)+' rebut(s)':'')+(d.qt?' · '+FQ(d.qt)+' à retoucher':'')+(d.lotPF?' · lot '+d.lotPF:''));
  jr(d.n,'Validation de déclaration',o.n+' · coût '+F(d.cout.tot)+' Ar','Brouillon','Validée',d.just||'');
  return ''; }
PX.declValider = declValider;
function ecartsDecl(d){ const m={}; d.cons.forEach(l=>{ const k=l.r; m[k]=m[k]||{r:k,d:art(k).d,th:0,re:0}; m[k].th+=l.qth; m[k].re+=l.qre; });
  return Object.values(m).map(e=>Object.assign(e,{ec:R3(e.re-e.th),p:e.th?(e.re-e.th)/e.th*100:0})); }
PX.ecartsDecl = ecartsDecl;
/* Entrée de stock du produit fini dans les documents de stock (module Stocks) */
function entreeStock(o,d,a,lc){ if(!X.sd||!X.sd.docs) return; const n='EN-2026-'+String(PR.seq.ent++).padStart(4,'0');
  X.sd.docs.entrees.unshift({n:n,date:fr2iso(d.date),dep:PR.par.libObl?'DEP-QUAR':'DEP-RESERVE',motif:'Entrée de production',ref:d.n+' · '+o.n,u:user(),st:'Validé',appr:false,notes:'Lot '+lc,lignes:[{r:a.r,lot:lc,q:d.qc,cu:R2(o.estU.tot)}]});
  d.ent=n; }
/* Contrepassation d'une déclaration validée (RG-PR-01, D14) */
function declAnnuler(d,motif){
  if(d.st!=='Validée') return 'Seule une déclaration validée peut être contrepassée';
  if(!motif) return 'Motif obligatoire';
  const o=ofDe(d.of); if(o.st==='Clôturé') return 'OF clôturé : correction par document correctif uniquement';
  if(d.lotPF){ const l=lotDe(d.lotPF); if(!l||l.qd<d.qc-1e-9) return 'Lot '+d.lotPF+' déjà consommé ou expédié : contrepassation impossible'; }
  d.cons.forEach(l=>{ if(l.qre<=0) return; const L_=lotDe(l.lot); if(L_){ L_.qd=R3(L_.qd+l.qre); if(L_.st==='Épuisé') L_.st='Disponible'; } if(ACTIFS.includes(o.st)||o.st==='Terminé') o.rsv[l.r]=R3((o.rsv[l.r]||0)+l.qre); });
  if(d.lotPF){ const l=lotDe(d.lotPF), a=art(l.r); l.qd=R3(l.qd-d.qc); l.st='Annulé';
    if(a.type==='PF'){ const c=catal(a.r); if(c) c.q=R3(c.q-d.qc); const sd=(DB.stkDep[a.r]||{})[l.dep]; if(sd) sd.re=R3(sd.re-d.qc); }
    PR.cq.forEach(c=>{ if(c.lot===l.lot&&c.res==='En attente') c.res='Annulé'; }); }
  const fin=d.op===lastOp(o);
  if(fin){ o.qp=R3(o.qp-d.qp); o.qc=R3(o.qc-d.qc); o.qr=R3(o.qr-d.qr); o.qt=R3(o.qt-d.qt); }
  const op=o.ops.find(p=>p.n===d.op); if(op){ op.real=Math.max(0,op.real-d.tPrep-d.tFab); op.qd=R3(Math.max(0,op.qd-d.qp)); if(op.st==='Terminé'&&fin) op.st='En cours'; }
  if(o.st==='Terminé') o.st='En cours';
  majStatut(o);
  d.st='Annulée'; d.cp=d.n+'-CP'; d.motifAnn=motif;
  hist(o,'Contrepassation '+d.n,'Mouvements inversés',motif); jr(d.n,'Contrepassation',o.n,'Validée','Annulée',motif);
  return ''; }
PX.declAnnuler = declAnnuler;
/* Brouillon de déclaration pour un OF (formulaire) */
function declBrouillon(n,op){ const o=ofDe(n), r=reste(o), lo=lastOp(o), opn=op!=null?op:lo, so=o.snap.ops.find(p=>p.n===opn)||{}, q=opn===lo?r:0;
  const ofOp=o.ops.find(p=>p.n===opn)||{};
  return {n:'', of:n, op:opn, date:aujourdhui, heure:heure(), opr:ofOp.opr||so.resp||user(), poste:so.poste||'', mach:so.mach||'', nOpr:1,
    qc:q, qr:0, qt:0, qp:q, tPrep:so.tp||0, tFab:Math.round((so.tu||0)*Math.max(q,1)), tMach:Math.round((so.tm||0)*q), tArr:0, motifArr:'', motifRebut:'', com:'', just:'', opTerm:false,
    cons:opn===lo?consTheo(o,q):[], st:'Brouillon'}; }
PX.declBrouillon = declBrouillon;
function declEnregistrer(d,valider){ if(!d.n) d.n=num('dec','DEC-2026-'); d.u=d.u||user(); d.hsaisie=d.hsaisie||fds(T0)+' '+heure(); d.qp=R3(d.qc+d.qr+d.qt);
  if(valider){ const e=declValider(d); if(e) return e; }
  if(!PR.decl.includes(d)) PR.decl.unshift(d);
  if(!valider){ jr(d.n,'Saisie de déclaration',d.of+' · en attente de validation'); hist(ofDe(d.of),'Déclaration '+d.n+' saisie','En attente de validation'); }
  return ''; }
PX.declEnregistrer = declEnregistrer;

/* ── Retours matières ──────────────────────────────────────────── */
function retour(x){ const o=ofDe(x.of); if(!o) return 'OF introuvable'; if(!(x.q>0)) return 'Quantité invalide';
  const c=consOf(o,x.r); if(x.q>c+1e-9) return 'Retour supérieur à la consommation nette de l\'OF ('+FQ(c)+')';
  if(!x.motif) return 'Motif obligatoire';
  const l=lotDe(x.lot); if(l){ l.qd=R3(l.qd+x.q); if(l.st==='Épuisé') l.st='Disponible'; }
  PR.ret.unshift({n:num('ret','RTM-2026-'),of:x.of,r:x.r,lot:x.lot,q:x.q,motif:x.motif,date:aujourdhui,u:user(),cu:cuArt(x.r),st:'Validé'});
  if(ACTIFS.includes(o.st)) o.rsv[x.r]=R3((o.rsv[x.r]||0));
  hist(o,'Retour matière',art(x.r).d+' · '+FQ(x.q)+' · lot '+x.lot); jr(PR.ret[0].n,'Retour matière',o.n+' · '+art(x.r).d+' '+FQ(x.q));
  return ''; }
PX.retour = retour;

/* ── Qualité, lots, quarantaine (F08) ──────────────────────────── */
function cqSaisir(id,val,ctrl){ const c=PR.cq.find(x=>x.id===id); if(!c) return 'Contrôle introuvable'; if(val===''||val==null||isNaN(val)) return 'Valeur mesurée obligatoire';
  c.val=+val; c.res=(c.min==null||+val>=c.min)&&(c.max==null||+val<=c.max)?'Conforme':'Non conforme'; c.ctrl=ctrl||user(); c.date=aujourdhui;
  jr(c.id,'Résultat de contrôle',c.crit+' = '+val+' '+(c.u||''),'En attente',c.res); return ''; }
PX.cqSaisir = cqSaisir;
const cqLot = l => PR.cq.filter(c=>c.lot===l&&c.res!=='Annulé');
PX.cqLot = cqLot;
function mvtQuar(l,vers){ const a=art(l.r); if(a.type!=='PF') { l.dep=vers==='DEP-QUAR'?'DEP-QUAR':(a.type==='SF'?'DEP-WIP':'DEP-MP'); return; }
  const sd=DB.stkDep[a.r]=DB.stkDep[a.r]||{}, de=l.dep||'DEP-QUAR'; [de,vers].forEach(k=>{ sd[k]=sd[k]||{re:0,en:0,so:0,rs:0}; });
  sd[de].re=R3(sd[de].re-l.qd); sd[vers].re=R3(sd[vers].re+l.qd); l.dep=vers; }
function lotLiberer(code,derog){ const l=lotDe(code); if(!l) return 'Lot introuvable'; if(l.st!=='Quarantaine'&&l.st!=='Bloqué') return 'Le lot n\'est pas en quarantaine';
  const cs=cqLot(code), att=cs.filter(c=>c.res==='En attente').length, nc=cs.filter(c=>c.res==='Non conforme').length;
  if((att||nc)&&!derog) return (att?att+' contrôle(s) en attente':'')+(att&&nc?' · ':'')+(nc?nc+' contrôle(s) non conforme(s)':'')+' : libération sur dérogation motivée uniquement';
  const av=l.st; mvtQuar(l,art(l.r).type==='PF'?'DEP-RESERVE':'DEP-MP'); l.st=art(l.r).type==='PF'?'Libéré':'Disponible'; l.lib={u:user(),h:fds(T0)+' '+heure(),derog:derog||''}; l.motif='';
  jr(code,'Libération de lot',art(l.r).d+' · '+FQ(l.qd)+' '+art(l.r).u,av,l.st,derog||''); return ''; }
function lotQuarantaine(code,motif){ const l=lotDe(code); if(!l) return 'Lot introuvable'; if(!motif) return 'Motif obligatoire'; if(l.st==='Quarantaine') return 'Lot déjà en quarantaine';
  if(!LOT_OK.includes(l.st)) return 'Lot '+l.st.toLowerCase()+' : mise en quarantaine impossible';
  const av=l.st; mvtQuar(l,'DEP-QUAR'); l.st='Quarantaine'; l.motif=motif; jr(code,'Mise en quarantaine',art(l.r).d,av,'Quarantaine',motif); return ''; }
function lotRejeter(code,q,motif){ const l=lotDe(code); if(!l) return 'Lot introuvable'; if(!motif) return 'Motif obligatoire'; q=Math.min(q||l.qd,l.qd); if(!(q>0)) return 'Quantité invalide';
  const a=art(l.r); l.qd=R3(l.qd-q); l.rej=R3((l.rej||0)+q);
  if(a.type==='PF'){ const c=catal(a.r); if(c) c.q=R3(c.q-q); const sd=(DB.stkDep[a.r]||{})[l.dep]; if(sd) sd.re=R3(sd.re-q); }
  const o=l.of&&ofDe(l.of); if(o){ o.qc=R3(o.qc-q); o.qr=R3(o.qr+q); hist(o,'Rejet qualité','Lot '+code+' · '+FQ(q)+' rebuté(s)',motif); }
  if(l.qd<=0) l.st='Rejeté'; jr(code,'Rejet de lot',FQ(q)+' '+a.u+' détruit(s)','',l.st,motif); return ''; }
function lotRetouche(code,q,motif){ const l=lotDe(code); if(!l) return 'Lot introuvable'; q=Math.min(q||l.qd,l.qd); if(!(q>0)) return 'Quantité invalide';
  l.qd=R3(l.qd-q); l.qret=R3((l.qret||0)+q); const a=art(l.r); if(a.type==='PF'){ const c=catal(a.r); if(c) c.q=R3(c.q-q); const sd=(DB.stkDep[a.r]||{})[l.dep]; if(sd) sd.re=R3(sd.re-q); }
  const o=l.of&&ofDe(l.of); if(o){ o.qc=R3(o.qc-q); o.qt=R3(o.qt+q); hist(o,'Retouche','Lot '+code+' · '+FQ(q)+' en retouche',motif); }
  jr(code,'Retouche',FQ(q)+' '+a.u+' renvoyé(s) en retouche','','',motif||''); return ''; }
function retoucheFin(code,ok){ const l=lotDe(code); if(!l||!l.qret) return 'Aucune retouche en cours'; const q=l.qret, a=art(l.r), o=l.of&&ofDe(l.of);
  ok=Math.min(ok==null?q:ok,q); const ko=R3(q-ok); l.qret=0; l.qd=R3(l.qd+ok);
  if(a.type==='PF'){ const c=catal(a.r); if(c) c.q=R3(c.q+ok); const sd=(DB.stkDep[a.r]||{})[l.dep]; if(sd) sd.re=R3(sd.re+ok); }
  if(o){ o.qt=R3(Math.max(0,o.qt-q)); o.qc=R3(o.qc+ok); o.qr=R3(o.qr+ko); hist(o,'Retouche terminée','Lot '+code+' · '+FQ(ok)+' récupéré(s)'+(ko?' · '+FQ(ko)+' rebuté(s)':'')); }
  if(l.st==='Rejeté'&&l.qd>0) l.st='Quarantaine';
  jr(code,'Fin de retouche',FQ(ok)+' conforme(s)'+(ko?', '+FQ(ko)+' rebut(s)':'')); return ''; }
Object.assign(PX,{lotLiberer,lotQuarantaine,lotRejeter,lotRetouche,retoucheFin});
function ncCreer(x){ if(!x.cause) return 'Cause obligatoire'; if(!x.type) return 'Type obligatoire';
  const n={id:num('nc','NC-2026-'),date:aujourdhui,of:x.of||'',lot:x.lot||'',r:x.r||(x.lot&&lotDe(x.lot)?lotDe(x.lot).r:(x.of&&ofDe(x.of)?nomDe(ofDe(x.of)).ref:'')),
    type:x.type,grav:x.grav||'Mineure',cause:x.cause,q:+x.q||0,action:x.action||'',resp:x.resp||user(),st:'Ouverte',dec:'',cq:x.cq||'',h:[[fds(T0)+' '+heure(),user(),'Enregistrement']]};
  PR.nc.unshift(n); jr(n.id,'Non-conformité enregistrée',n.cause,'','Ouverte'); return ''; }
PX.ncCreer = ncCreer;

/* ── Calcul des besoins multi-niveaux (MRP, §5 / F02) ──────────── */
PR.mrpPar = {h:30, min:true, secu:false, ofPlan:true, ofCours:true, achats:true, rsv:true, arr:true, prev:true, transf:true, dep:'*', sim:false};
PR.prev = {
  'ART-03001':{34:120,35:150,36:150,37:180},'ART-03003':{34:150,35:150,36:150,37:150},
  'ART-03002':{34:25,35:25,36:30,37:30},'ART-03004':{34:50,35:50,36:60,37:60}};
const MR = X.mrp;
/* Niveau le plus bas de chaque article dans les nomenclatures (low-level code) avec détection de cycle */
function niveaux(){ const lv={}; let cycle='';
  const visit=(r,l,chem)=>{ if(chem.indexOf(r)>=0){ cycle=chem.concat(r).join(' → '); return; } lv[r]=Math.max(lv[r]||0,l); const n=nomIdx(r);
    if(n>=0) X.nom[n].comp.forEach(c=>visit(c.r,l+1,chem.concat(r))); };
  Object.values(PR.art).filter(a=>a.type==='PF').forEach(a=>visit(a.r,0,[])); Object.keys(PR.art).forEach(r=>{ if(lv[r]==null) lv[r]=0; });
  return {lv:lv,cycle:cycle}; }
PX.niveaux = niveaux;
function mrpRun(par,sim){
  const P=Object.assign({},par), H=T0+P.h, inH=d=>dn(d)<=H, G={}, peg=[], rows=[], props=[];
  const push=(r,q,date,src,parent)=>{ if(q<=0) return; (G[r]=G[r]||[]).push({q:R3(q),date:date,src:src,parent:parent||''}); };
  const {lv,cycle}=niveaux(); if(cycle) return {err:'Cycle détecté dans les nomenclatures : '+cycle};
  /* demandes indépendantes : commandes clients validées + prévisions */
  MR.cpf.filter(c=>c.st==='Validée'&&inH(c.date)).forEach(c=>{ const N=X.nom[c.nom]; if(N) push(N.ref,c.qte,dn(c.date),'Commande '+c.n+' · '+c.cl); });
  if(P.prev) Object.keys(PR.prev).forEach(r=>Object.keys(PR.prev[r]).forEach(w=>{ const d=lundi(+w); if(d>=T0&&d<=H) push(r,PR.prev[r][w],d,'Prévision S'+w); }));
  /* besoins des OF planifiés / validés non encore lancés (matières non réservées) */
  if(P.ofPlan) X.of.filter(o=>PREP.includes(o.st)).forEach(o=>o.snap.comp.forEach(c=>push(c.r,qb(c)*reste(o),dn(o.deb),o.n+' ('+o.st+')',nomDe(o).ref)));
  const maxL=Math.max(...Object.values(lv));
  for(let l=0;l<=maxL;l++) Object.keys(PR.art).filter(r=>lv[r]===l).forEach(r=>{
    const a=PR.art[r], dm=G[r]||[], brut=R3(dm.reduce((s,x)=>s+x.q,0)), fab=nomIdx(r)>=0;
    const stk=stock(r), rs=P.rsv?R3(rsvTot(r)):0, dispo=R3(stk-rs);
    let appro=0; const apL=[];
    if(fab) X.of.filter(o=>o.nom===nomIdx(r)&&((P.ofCours&&ACTIFS.includes(o.st))||(P.ofPlan&&PREP.includes(o.st)))).forEach(o=>{ appro+=reste(o); apL.push({q:reste(o),date:dn(o.fin),src:o.n}); });
    else if(P.achats) MR.bc.filter(b=>b.ref===r).forEach(b=>{ appro+=b.qte; apL.push({q:b.qte,date:dn(b.date),src:b.n+(b.st==='Brouillon'?' (brouillon)':'')}); });
    appro=R3(appro);
    const cible=(P.min?a.min:0)+(P.secu?a.secu:0), proj=R3(dispo+appro-brut), net=R3(Math.max(0,cible-proj));
    const pas=fab?(a.lot||1):(a.cond||1);
    let q=net>1e-9?(P.arr?Math.ceil(net/pas-1e-9)*pas:Math.ceil(net*100)/100):0; q=R3(q);
    const need=dm.length?Math.min(...dm.map(x=>x.date)):T0+(a.delai||3), lance=fab?plusOuvres(need,-(a.delai||1)):need-(a.delai||3);
    const row={r:r,a:a,lv:l,type:fab?'Fabrication':'Achat',brut:brut,stk:stk,rs:rs,dispo:dispo,appro:appro,cible:cible,proj:proj,net:net,q:q,need:need,lance:lance,dm:dm,apL:apL,four:fab?(atDe(X.nom[nomIdx(r)].at)||{}).n:a.four};
    rows.push(row);
    if(q>0){
      let qa=q;
      if(!fab && P.transf && a.autre && a.autre.q>0){ const qt=R3(Math.min(net,a.autre.q)); if(qt>0){ props.push({id:'P'+props.length,r:r,type:'Transfert',q:qt,qc:qt,need:need,lance:need-1,four:a.autre.dep+' → DEP-MP',src:dm.map(x=>x.src),st:'Proposée',lv:l});
        const reste_=R3(net-qt); qa=reste_>1e-9?(P.arr?Math.ceil(reste_/pas-1e-9)*pas:reste_):0; } }
      if(qa>0) props.push({id:'P'+props.length,r:r,type:fab?'Fabrication':'Achat',q:R3(qa),qc:R3(qa),need:need,lance:lance,four:row.four,src:dm.map(x=>x.src),st:'Proposée',lv:l});
      if(fab) X.nom[nomIdx(r)].comp.forEach(c=>{ const qq=R3(q*qb(c)); push(c.r,qq,lance,'Proposition '+a.d,r); peg.push({de:r,vers:c.r,q:qq}); });
    }
    if(fab && P.ofPlan) X.of.filter(o=>o.nom===nomIdx(r)&&PREP.includes(o.st)).forEach(o=>o.snap.comp.forEach(c=>peg.push({de:r,vers:c.r,q:R3(qb(c)*reste(o)),of:o.n})));
  });
  const calc={id:'MRP-2026-'+String(PR.seq.mrp++).padStart(4,'0'),h:fd(T0)+' '+heure(),u:user(),par:P,sim:!!sim,rows:rows,props:props,peg:peg,lv:lv,
    nCmd:MR.cpf.filter(c=>c.st==='Validée'&&inH(c.date)).length};
  PR.calcs.unshift(calc); PR.calcSel=calc.id;
  jr(calc.id,sim?'Simulation MRP':'Calcul des besoins',props.length+' proposition(s) · horizon '+P.h+' j');
  return calc; }
PX.mrpRun = mrpRun;
PX.calcCour = () => PR.calcs.find(c=>c.id===PR.calcSel)||PR.calcs[0];
function mrpGenOF(calc,ids){ if(calc.sim) return {err:'Calcul en mode simulation : aucune génération de document'}; const cr=[];
  calc.props.filter(p=>p.type==='Fabrication'&&p.st==='Proposée'&&p.q>0&&(!ids||ids.includes(p.id))).forEach(p=>{ const n=nomIdx(p.r); if(n<0) return;
    const no='OF-2026-'+String(PR.seq.of++).padStart(4,'0'), deb=prochainOuvre(Math.max(p.lance,T0+1)), fin=Math.max(p.need,plusOuvres(deb,Math.max(1,(art(p.r).delai||1)-1)));
    const o=initOf({n:no,nom:n,q:p.q,d:fd(fin),fin:fd(fin),deb:fd(deb),st:'Planifié',orig:calc.id,prio:p.lance<T0?'Haute':'Normale'});
    X.of.unshift(o); hist(o,'Création','Généré par le calcul '+calc.id); jr(no,'Création d\'OF','Depuis '+calc.id+' · '+art(p.r).d+' × '+FQ(p.q)); p.st='Générée'; p.doc=no; cr.push(no); });
  return {cr:cr}; }
function mrpGenAchat(calc,ids){ if(calc.sim) return {err:'Calcul en mode simulation : aucune génération de document'}; const G={}, cr=[];
  calc.props.filter(p=>(p.type==='Achat'||p.type==='Transfert')&&p.st==='Proposée'&&p.q>0&&(!ids||ids.includes(p.id))).forEach(p=>{
    if(p.type==='Transfert'){ const no='TRP-2026-'+String(PR.seq.trp++).padStart(4,'0'), a=art(p.r); PR.transf.unshift({n:no,r:p.r,q:p.q,de:a.autre.dep,vers:'DEP-MP',st:'Proposé',src:calc.id,date:fd(p.need)}); a.autre.q=R3(a.autre.q-p.q); p.st='Générée'; p.doc=no; cr.push(no); return; }
    (G[p.four]=G[p.four]||[]).push(p); });
  Object.keys(G).forEach(f=>{ const no='BC-2026-'+String(Math.max(91,...MR.bc.map(b=>+b.n.slice(-6)+1))).padStart(6,'0');
    G[f].forEach(p=>{ MR.bc.push({n:no,four:f,ref:p.r,qte:p.q,date:fds(Math.max(p.need,T0+art(p.r).delai)),st:'Brouillon',src:calc.id}); p.st='Générée'; p.doc=no; }); cr.push(no+' ('+f+')'); });
  if(cr.length) jr(calc.id,'Génération des achats',cr.join(' · '));
  return {cr:cr}; }
Object.assign(PX,{mrpGenOF,mrpGenAchat});
/* Stock projeté par date d'un article (rapport de couverture) */
function couverture(r,calc){ const row=(calc||PX.calcCour()||{rows:[]}).rows.find(x=>x.r===r); if(!row) return [];
  const ev=[{date:T0,l:'Stock disponible (réel − réservé)',q:row.dispo,t:'s'}].concat(row.apL.map(x=>({date:Math.max(x.date,T0),l:'Approvisionnement '+x.src,q:x.q,t:'+'})),row.dm.map(x=>({date:x.date,l:x.src,q:-x.q,t:'-'})));
  ev.sort((a,b)=>a.date-b.date||(a.t==='s'?-1:b.t==='s'?1:0)); let s=0; return ev.map(e=>{ s=R3(s+e.q); return Object.assign(e,{solde:s,rupture:s<0,sousMin:s<row.cible}); }); }
PX.couverture = couverture;

/* ── Charge et capacité (CRP, §5) ──────────────────────────────── */
const capJour = c => { const p=posteDe(c); return p&&p.st==='Actif'?p.cap*p.eq:0; };
/* Charge (heures) de chaque opération d'un OF, répartie sur les jours ouvrés de l'OF */
function chargeOf(o){ const q=FINIS.includes(o.st)?0:Math.max(0,o.q-o.qp), d0=dn(o.deb), d1=Math.max(dn(o.fin),d0), nj=Math.max(1,ouvres(d0,d1));
  return o.snap.ops.map(op=>{ const st=(o.ops.find(p=>p.n===op.n)||{}).st; const h=st==='Terminé'||!q?0:((op.tp||0)+Math.max(op.tu||0,op.tm||0)*q)/60; return {op:op,h:h,hj:h/nj,d0:d0,d1:d1}; }); }
function charge(d0,d1){ const m={}; PR.postes.forEach(p=>{ m[p.c]={}; for(let d=d0;d<=d1;d++) m[p.c][d]=0; });
  X.of.filter(o=>!FINIS.includes(o.st)).forEach(o=>chargeOf(o).forEach(c=>{ for(let d=Math.max(c.d0,d0);d<=Math.min(c.d1,d1);d++) if(ouvre(d)&&m[c.op.poste]) m[c.op.poste][d]+=c.hj; }));
  return m; }
function surcharges(d0,d1){ const m=charge(d0,d1), out=[]; Object.keys(m).forEach(p=>Object.keys(m[p]).forEach(d=>{ const c=capJour(p); if(m[p][d]>c+1e-6&&ouvre(+d)) out.push({poste:p,d:+d,h:m[p][d],cap:c}); })); return out; }
Object.assign(PX,{capJour,chargeOf,charge,surcharges});

/* ══ DONNÉES DE DÉMONSTRATION : ordres, déclarations, qualité ══ */
const OFS = {
  'OF-2026-0009':{deb:'17/08/2026',fin:'18/08/2026',st:'Planifié',prio:'Normale',orig:'Plan de production S34'},
  'OF-2026-0008':{deb:'12/08/2026',fin:'14/08/2026',st:'En cours',prio:'Haute',orig:'Commande CPF-2026-000029',ops:['Terminé','En cours','À faire']},
  'OF-2026-0007':{deb:'17/08/2026',fin:'19/08/2026',st:'Validé',prio:'Normale',orig:'MRP-2026-0038'},
  'OF-2026-0006':{deb:'10/08/2026',fin:'12/08/2026',st:'En cours',prio:'Haute',orig:'Commande CPF-2026-000032',ops:['Terminé','Terminé','En cours','À faire']},
  'OF-2026-0005':{deb:'03/08/2026',fin:'05/08/2026',st:'Clôturé',prio:'Normale',orig:'MRP-2026-0035'},
  'OF-2026-0004':{deb:'28/07/2026',fin:'30/07/2026',st:'Clôturé',prio:'Normale',orig:'Manuel'},
  'OF-2026-0003':{deb:'20/07/2026',fin:'24/07/2026',st:'Clôturé',prio:'Normale',orig:'Manuel'}};
X.of.forEach(o=>{ const s=OFS[o.n]||{}, ops=s.ops; Object.assign(o,s); delete o.ops; initOf(o);
  if(ops) o.ops.forEach((p,i)=>{ const so=o.snap.ops[i]; p.st=ops[i]||'À faire'; if(p.st==='Terminé'){ p.real=Math.round((so.tp+so.tu*o.q)*1.06); p.qd=o.q; } if(p.st==='En cours') p.real=Math.round((so.tp+so.tu*o.q)*0.4); });
  if(FINIS.includes(o.st)) o.ops.forEach((p,i)=>{ const so=o.snap.ops[i]; p.st='Terminé'; p.real=Math.round((so.tp+so.tu*o.q)*1.04); p.qd=o.q; }); });
const nouveauxOF = [
  {n:'OF-2026-0010',nom:1,q:1000,deb:'11/08/2026',fin:'18/08/2026',st:'Partiellement produit',prio:'Haute',orig:'Commande CPF-2026-000035 + stock'},
  {n:'OF-2026-0011',nom:4,q:150,deb:'13/08/2026',fin:'13/08/2026',st:'Clôturé',prio:'Normale',orig:'Besoin OF-2026-0013'},
  {n:'OF-2026-0012',nom:0,q:400,deb:'19/08/2026',fin:'20/08/2026',st:'Brouillon',prio:'Normale',orig:'Manuel'},
  {n:'OF-2026-0013',nom:3,q:60,deb:'13/08/2026',fin:'14/08/2026',st:'Suspendu',prio:'Haute',orig:'Commande CPF-2026-000030',susp:'Lot de foie FV-2608-14 bloqué en contrôle de réception',prevSt:'En cours'},
  {n:'OF-2026-0014',nom:1,q:300,deb:'18/08/2026',fin:'19/08/2026',st:'Attente matières',prio:'Normale',orig:'Plan de production S34'}];
nouveauxOF.forEach(o=>{ initOf(o); X.of.unshift(o); });
const ordre = ['OF-2026-0014','OF-2026-0013','OF-2026-0012','OF-2026-0011','OF-2026-0010','OF-2026-0009','OF-2026-0008','OF-2026-0007','OF-2026-0006','OF-2026-0005','OF-2026-0004','OF-2026-0003'];
X.of.sort((a,b)=>ordre.indexOf(a.n)-ordre.indexOf(b.n));
/* état d'avancement de l'OF 0010 (scénario 1 000 pièces), de la farce et de l'OF suspendu */
(()=>{ const o=ofDe('OF-2026-0010'); o.ops.forEach((p,i)=>{ p.st=i<2?'Terminé':'En cours'; const so=o.snap.ops[i]; p.real=Math.round((so.tp+so.tu*(i<2?o.q:600))*1.04); p.qd=i<2?o.q:600; });
  const f=ofDe('OF-2026-0011'); f.ops.forEach((p,i)=>{ const so=f.snap.ops[i]; p.st='Terminé'; p.real=Math.round(so.tp+so.tu*150); p.qd=150; });
  const t=ofDe('OF-2026-0013'); t.ops.forEach((p,i)=>{ p.st=i===0?'Terminé':i===1?'Suspendu':'À faire'; if(i===0){ p.real=50; p.qd=60; } if(i===1) p.real=10; }); })();

/* Déclarations historiques : calculées comme une validation, sans mouvement de stock (déjà dans les stocks) */
function seed(n,o_){ const o=ofDe(n), d=Object.assign(declBrouillon(n), o_);
  d.n=num('dec','DEC-2026-'); d.qp=R3(d.qc+d.qr+d.qt); d.u=o_.u||'M. Soa'; d.opr=d.u; d.val='L. Andry'; d.hval=fds(dn(d.date))+' 17:30'; d.hsaisie=fds(dn(d.date))+' 16:45'; d.st='Validée';
  d.cons=o.snap.comp.map((c,i)=>{ const th=R3(qb(c)*d.qp), k=(o_.k&&o_.k[i])||1; const ls=lotsDe(c.r); return {r:c.r,lot:(o_.lots&&o_.lots[i])||(ls[0]||{}).lot||'',qth:th,qre:R3(th*k),cu:cuArt(c.r)}; });
  const so=o.snap.ops.find(p=>p.n===d.op)||{}; d.tPrep=so.tp||0; d.tFab=Math.round(o.snap.ops.reduce((s,p)=>s+p.tu,0)*d.qp*1.05); d.tMach=Math.round(o.snap.ops.reduce((s,p)=>s+p.tm,0)*d.qp);
  delete d.k; delete d.lots;
  d.cout=coutDecl(o,d); PR.decl.unshift(d); return d; }
PR.seq.dec=18;
seed('OF-2026-0003',{date:'24/07/2026',qc:250,qr:5,motifRebut:'Boyau éclaté',lotPF:'SAUC-0724',lots:['FARC-0722','BY-2607-02','SV-2607-01'],k:[1.02,1.03,1]});
seed('OF-2026-0004',{date:'30/07/2026',qc:100,qr:2,motifRebut:'Pot fêlé',lotPF:'CONF-0730',lots:['FR-2607-28','SU-2607-28','PE-2606-01'],k:[1.04,1.01,1]});
seed('OF-2026-0005',{date:'05/08/2026',qc:300,qr:6,motifRebut:'Boyau éclaté',lotPF:'SAUC-0805',lots:['FARC-0804','BY-2607-02','SV-2607-01'],k:[1.01,1.02,1]});
seed('OF-2026-0010',{date:'12/08/2026',qc:250,lotPF:'CONF-0812',lots:['FR-2608-10','SU-2607-28','PE-2606-01'],k:[1.026,1.007,1]});
seed('OF-2026-0011',{date:'13/08/2026',qc:150,lotPF:'FARC-0813',lots:['VP-2608-11','MELE-0801','SN-2606-15'],k:[1.01,1,1],u:'R. Hery'});
seed('OF-2026-0010',{date:'13/08/2026',qc:350,lotPF:'CONF-0813',lots:['FR-2608-10','SU-2607-28','PE-2606-01'],k:[0.998,1.012,1.036]});
PR.seq.dec=32;
/* quantités produites cohérentes avec les déclarations */
['OF-2026-0003','OF-2026-0004','OF-2026-0005','OF-2026-0010','OF-2026-0011'].forEach(n=>{ const o=ofDe(n), ds=PR.decl.filter(d=>d.of===n);
  o.qp=R3(ds.reduce((s,d)=>s+d.qp,0)); o.qc=R3(ds.reduce((s,d)=>s+d.qc,0)); o.qr=R3(ds.reduce((s,d)=>s+d.qr,0)); o.qt=0;
  if(o.st==='Clôturé'){ o.cout=coutReel(o); o.clos=fds(dn(o.fin)+1); } });
/* catalogue : quantités en quarantaine incluses dans le stock (lot CONF-0813) */
PR.lots.filter(l=>l.st==='Quarantaine'&&art(l.r).type==='PF').forEach(l=>{ const c=catal(l.r); if(c) c.q=R3(c.q+l.qd); const sd=DB.stkDep[l.r]=DB.stkDep[l.r]||{}; sd['DEP-QUAR']=sd['DEP-QUAR']||{re:0,en:0,so:0,rs:0}; sd['DEP-QUAR'].re+=l.qd; });
/* réservations des OF lancés / en cours / suspendus */
X.of.filter(o=>ACTIFS.includes(o.st)).forEach(o=>besoins(o).forEach(b=>{ o.rsv[b.c.r]=b.rest; }));
(()=>{ const t=ofDe('OF-2026-0013'); if(t.rsv['MP-0050']!=null) t.rsv['MP-0050']=4; })();   // une partie du foie seulement : le reste attend le lot en quarantaine
/* historique des OF */
const H_ = (n,l) => { const o=ofDe(n); o.hist=l.map(x=>({h:x[0],u:x[1],act:x[2],det:x[3]||'',mot:x[4]||''})).reverse(); };
H_('OF-2026-0010',[['10/08 15:20','L. Andry','Création','Commande CPF-2026-000035 + stock'],['10/08 15:22','L. Andry','Planification','Du 11/08/2026 au 18/08/2026'],['10/08 16:05','R. Andria','Validation','Matières disponibles · version nomenclature 3'],
  ['11/08 07:30','R. Andria','Lancement','3 composant(s) réservé(s) · fiche OF éditée'],['11/08 07:45','R. Hery','Démarrage','Opération 10 démarrée'],['12/08 17:30','L. Andry','Déclaration DEC-2026-0021','Op. 40 · 250 conforme(s) · lot CONF-0812'],
  ['12/08 17:30','Système','Changement de statut','En cours → Partiellement produit'],['13/08 17:30','L. Andry','Déclaration DEC-2026-0023','Op. 40 · 350 conforme(s) · lot CONF-0813']]);
H_('OF-2026-0013',[['12/08 09:00','L. Andry','Création','Commande CPF-2026-000030'],['12/08 09:10','R. Andria','Validation','Matières disponibles'],['13/08 07:30','R. Andria','Lancement','4 composant(s) réservé(s)'],
  ['13/08 08:00','R. Hery','Démarrage','Opération 10 démarrée'],['14/08 07:40','L. Andry','Suspension','','Lot de foie FV-2608-14 bloqué en contrôle de réception']]);
H_('OF-2026-0008',[['11/08 14:00','L. Andry','Création','Commande CPF-2026-000029'],['11/08 14:30','R. Andria','Validation',''],['12/08 07:30','R. Andria','Lancement','3 composant(s) réservé(s)'],['12/08 07:40','R. Hery','Démarrage','Opération 10 démarrée'],['13/08 11:00','J. Tahina','Non-conformité NC-2026-0012','Température à cœur insuffisante']]);
H_('OF-2026-0006',[['07/08 10:00','L. Andry','Création','Commande CPF-2026-000032'],['07/08 11:00','R. Andria','Validation',''],['10/08 07:30','R. Andria','Lancement',''],['10/08 07:40','R. Hery','Démarrage','']]);
H_('OF-2026-0014',[['13/08 16:00','L. Andry','Création','Plan de production S34'],['13/08 16:02','L. Andry','Planification',''],['14/08 08:15','R. Andria','Contrôle de disponibilité','1 composant(s) manquant(s) : Pectine (kg)']]);
X.of.filter(o=>!o.hist.length).forEach(o=>{ o.hist=[{h:fds(dn(o.deb)-1)+' 10:00',u:'L. Andry',act:'Création',det:o.orig}]; if(o.st!=='Brouillon') o.hist.unshift({h:fds(dn(o.deb)-1)+' 10:05',u:'L. Andry',act:'Planification',det:'Du '+o.deb+' au '+o.fin});
  if(o.st==='Clôturé') o.hist.unshift({h:(o.clos||fds(dn(o.fin)+1))+' 09:00',u:'R. Andria',act:'Clôture',det:'Coût final '+F(o.cout.tot)+' Ar'}); });
/* Bons de fabrication historiques reliés aux déclarations */
X.bf.forEach(b=>{ const d=PR.decl.find(x=>x.of===b.of); if(d) b.decl=d.n; });

/* Contrôles qualité */
PR.cq = [
  {id:'CQ-2026-0103',type:'Réception',of:'',r:'MP-0050',op:'Réception matière',crit:'Température à réception',min:0,max:4,u:'°C',val:null,res:'En attente',ctrl:'',date:'14/08/2026',lot:'FV-2608-14'},
  {id:'CQ-2026-0102',type:'Produit fini',of:'OF-2026-0010',r:'ART-03003',op:'40 · Étiquetage et emballage',crit:'Poids net',min:248,max:258,u:'g',val:null,res:'En attente',ctrl:'',date:'13/08/2026',lot:'CONF-0813'},
  {id:'CQ-2026-0101',type:'En cours',of:'OF-2026-0010',r:'ART-03003',op:'20 · Cuisson',crit:'Taux de sucre (Brix)',min:60,max:65,u:'°Bx',val:62.5,res:'Conforme',ctrl:'L. Andry',date:'13/08/2026',lot:'CONF-0813'},
  {id:'CQ-2026-0100',type:'En cours',of:'OF-2026-0008',r:'ART-03002',op:'20 · Cuisson',crit:'Température à cœur',min:68,max:72,u:'°C',val:66,res:'Non conforme',ctrl:'J. Tahina',date:'13/08/2026',lot:''},
  {id:'CQ-2026-0099',type:'Produit fini',of:'OF-2026-0010',r:'ART-03003',op:'40 · Étiquetage et emballage',crit:'Poids net',min:248,max:258,u:'g',val:252,res:'Conforme',ctrl:'L. Andry',date:'12/08/2026',lot:'CONF-0812'},
  {id:'CQ-2026-0098',type:'Produit fini',of:'OF-2026-0005',r:'ART-03001',op:'40 · Conditionnement sous vide',crit:'Poids net',min:490,max:520,u:'g',val:505,res:'Conforme',ctrl:'L. Andry',date:'05/08/2026',lot:'SAUC-0805'},
  {id:'CQ-2026-0097',type:'Réception',of:'',r:'MP-0010',op:'Réception matière',crit:'Température à réception',min:0,max:4,u:'°C',val:2.5,res:'Conforme',ctrl:'L. Andry',date:'13/08/2026',lot:'VP-2608-13'}];
PR.nc = [
  {id:'NC-2026-0012',date:'13/08/2026',of:'OF-2026-0008',lot:'',r:'ART-03002',type:'Process',grav:'Majeure',cause:'Température à cœur insuffisante (66 °C pour 68 °C mini)',q:12,action:'Recuisson du lot et recalibrage de la sonde de la marmite',resp:'J. Tahina',st:'En traitement',dec:'Retouche',cq:'CQ-2026-0100',
   h:[['13/08 11:00','J. Tahina','Enregistrement'],['13/08 11:20','L. Andry','Décision : retouche (recuisson)']]},
  {id:'NC-2026-0011',date:'06/08/2026',of:'OF-2026-0005',lot:'SAUC-0805',r:'ART-03001',type:'Produit',grav:'Mineure',cause:'Étiquette DLC illisible sur 6 sachets',q:6,action:'Ré-étiquetage des sachets concernés',resp:'M. Soa',st:'Clôturée',dec:'Retouche',
   h:[['06/08 09:00','M. Soa','Enregistrement'],['06/08 09:30','L. Andry','Décision : retouche'],['06/08 15:00','L. Andry','Clôture']]},
  {id:'NC-2026-0010',date:'29/07/2026',of:'',lot:'BY-2607-02',r:'MP-0021',type:'Matière',grav:'Mineure',cause:'Calibre de boyau hétérogène',q:20,action:'Tri à réception, réclamation fournisseur',resp:'L. Andry',st:'Clôturée',dec:'Libération',
   h:[['29/07 10:00','L. Andry','Enregistrement'],['29/07 16:00','L. Andry','Clôture']]}];
PR.seq.nc=13; PR.seq.cq=104;
PR.ret = [{n:'RTM-2026-0004',of:'OF-2026-0005',r:'MP-0021',lot:'BY-2607-02',q:4,motif:'Boyaux non utilisés',date:'05/08/2026',u:'F. Nirina',cu:600,st:'Validé'}];
PR.transf = [{n:'TRP-2026-0002',r:'MP-0102',q:25,de:'DEP-IVATO',vers:'DEP-MP',st:'Réceptionné',src:'MRP-2026-0038',date:'09/08/2026'}];
/* Historique antérieur (OF archivés) pour les graphiques : production quotidienne prévue / réalisée par produit */
PR.histo = (()=>{ const out=[], prods=['ART-03001','ART-03003','ART-03002','ART-03004'], cu={}; let s=7;
  prods.forEach(r=>{ cu[r]=cuArt(r); });
  const rnd=()=>{ s=(s*9301+49297)%233280; return s/233280; };
  for(let d=dn('01/03/2026'); d<dn('11/08/2026'); d++){ if(!ouvre(d)) continue; prods.forEach((r,i)=>{ if(rnd()<0.45) return;
    const base=[140,180,25,50][i], p=Math.round(base*(0.8+rnd()*0.5)), real=Math.round(p*(0.86+rnd()*0.16)), reb=Math.round(real*(0.005+rnd()*0.03));
    out.push({d:d,r:r,p:p,q:real,reb:reb,cu:R2(cu[r]*(0.97+rnd()*0.09))}); }); }
  return out; })();
PR.journal = [
  {h:'14/08/2026 08:15',u:'R. Andria',doc:'OF-2026-0014',act:'Contrôle de disponibilité',det:'Pectine (kg) manquante',av:'Planifié',ap:'Attente matières',mot:''},
  {h:'14/08/2026 07:40',u:'L. Andry',doc:'OF-2026-0013',act:'Suspension',det:'',av:'En cours',ap:'Suspendu',mot:'Lot de foie FV-2608-14 bloqué en contrôle de réception'},
  {h:'14/08/2026 07:10',u:'L. Andry',doc:'FV-2608-14',act:'Mise en quarantaine',det:'Foie de volaille (kg) · contrôle de réception',av:'',ap:'Quarantaine',mot:'Température non relevée par le transporteur'},
  {h:'13/08/2026 17:30',u:'L. Andry',doc:'DEC-2026-0023',act:'Validation de déclaration',det:'OF-2026-0010 · 350 conformes',av:'Brouillon',ap:'Validée',mot:''},
  {h:'13/08/2026 11:00',u:'J. Tahina',doc:'NC-2026-0012',act:'Non-conformité enregistrée',det:'Température à cœur insuffisante',av:'',ap:'Ouverte',mot:''},
  {h:'12/08/2026 17:30',u:'L. Andry',doc:'DEC-2026-0021',act:'Validation de déclaration',det:'OF-2026-0010 · 250 conformes',av:'Brouillon',ap:'Validée',mot:''},
  {h:'01/08/2026 10:00',u:'L. Andry',doc:'NOM-004',act:'Nouvelle version de nomenclature',det:'Version 2 validée',av:'v1',ap:'v2',mot:'Utilisation de la farce semi-finie'}];
/* Premier calcul des besoins (consultable dans l'historique) */
mrpRun(PR.mrpPar,false);
PR.calcs[0].h=fd(T0)+' 06:00'; PR.calcs[0].u='Planificateur (tâche planifiée)'; PR.journal.shift();

/* ══ ALERTES DE PRODUCTION (dashboard, panneau d'alertes) ══ */
function alertes(){ const out=[];
  X.of.filter(enRetard).forEach(o=>out.push({k:'retard',l:3,t:'OF en retard',m:o.n+' · '+nomDe(o).pf+' · fin prévue '+o.fin,of:o.n}));
  X.of.filter(o=>o.st==='Attente matières'||(['Planifié','Validé'].includes(o.st)&&manques(o).length)).forEach(o=>out.push({k:'manque',l:3,t:'Matières manquantes',m:o.n+' · '+manques(o).map(b=>b.a.d+' '+FQ(b.manque)+' '+b.a.u).join(', '),of:o.n}));
  X.of.filter(o=>o.st==='Suspendu').forEach(o=>out.push({k:'bloque',l:2,t:'Ordre bloqué',m:o.n+' · '+(o.susp||'suspendu'),of:o.n}));
  const cqa=PR.cq.filter(c=>c.res==='En attente'); if(cqa.length) out.push({k:'cq',l:2,t:'Contrôles qualité en attente',m:cqa.length+' contrôle(s) · lots '+[...new Set(cqa.map(c=>c.lot).filter(Boolean))].join(', '),r:'/production/controles'});
  const nco=PR.nc.filter(n=>n.st!=='Clôturée'); if(nco.length) out.push({k:'nc',l:nco.some(n=>n.grav!=='Mineure')?3:2,t:'Non-conformités ouvertes',m:nco.map(n=>n.id+' · '+n.grav).join(' · '),r:'/production/non-conformites'});
  const lq=PR.lots.filter(l=>l.st==='Quarantaine'); if(lq.length) out.push({k:'lot',l:2,t:'Lots bloqués en quarantaine',m:lq.map(l=>l.lot).join(', '),r:'/production/quarantaine'});
  PR.decl.filter(d=>d.st==='Validée'&&dn(d.date)>=T0-14).forEach(d=>ecartsDecl(d).filter(e=>Math.abs(e.p)>PR.par.seuilConso).forEach(e=>out.push({k:'ecart',l:1,t:'Écart de consommation',m:d.n+' · '+e.d+' '+(e.p>0?'+':'')+FQ(R2(e.p))+' %',r:'/production/consommations'})));
  const sc=surcharges(T0,T0+21); if(sc.length){ const p=[...new Set(sc.map(x=>x.poste))]; out.push({k:'surcharge',l:2,t:'Surcharge de capacité',m:p.map(c=>posteDe(c).n+' ('+sc.filter(x=>x.poste===c).map(x=>fds(x.d)).join(', ')+')').join(' · '),r:'/production/charge'}); }
  X.of.filter(o=>o.st==='Clôturé'||o.st==='Terminé').forEach(o=>{ const re=coutReel(o), pv=coutPrevu(o,o.qp); if(pv.tot>0&&Math.abs(re.tot-pv.tot)/pv.tot*100>PR.par.seuilCout) out.push({k:'cout',l:1,t:'Écart de coût important',m:o.n+' · '+(re.tot>pv.tot?'+':'')+FQ(R2((re.tot-pv.tot)/pv.tot*100))+' % vs standard',r:'/production/couts'}); });
  PR.mach.filter(m=>m.st!=='Disponible').forEach(m=>out.push({k:'machine',l:1,t:'Machine indisponible',m:m.n+' · '+m.st+(m.motif?' · '+m.motif:''),r:'/production/machines'}));
  return out; }
PX.alertes = alertes;
DB.alertes.push({l:3,t:'Production : OF en retard',m:'OF-2026-0006 · Confiture de fraise 250 g · fin prévue le 12/08/2026',a:'il y a 1 h',r:'/production/tableau',u:1},
  {l:2,t:'Production : lot en quarantaine',m:'CONF-0813 · contrôle « Poids net » en attente avant libération',a:'il y a 2 h',r:'/production/quarantaine',u:1});
})();
