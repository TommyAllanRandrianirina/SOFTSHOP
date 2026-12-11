/* ══════════════════════════════════════════════════════════════════
   PORTAIL CLIENT — COUCHE D'INTÉGRATION ET BASE DU PORTAIL
   • Connecteur ERP : P.API.mode = 'demo' (données de js/donnees.js) ou 'rest' (API REST de l'ERP,
     points d'accès dans P.API.endpoints). L'ERP reste la source de référence : le portail ne garde
     qu'un cache (TTL) et ses propres données (utilisateurs, droits, préférences, notifications, journal).
   • Synchronisation automatique (intervalle) et à la demande, traçabilité des échanges, erreurs.
   • Isolation stricte : toute lecture passe par P.D(entité), filtrée sur les comptes autorisés de
     l'utilisateur connecté ; l'accès direct à un document d'un autre compte est refusé et journalisé.
   • Base du portail persistée dans le navigateur (localStorage, avec repli en mémoire).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const P = window.P;
const CLE = 'portailClient.v2';   /* v2 : comptes alignés sur les clients de la maquette Shop */
const fmtD = d => String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
let s0=7; const ri=(a,b)=>{ s0=(s0*9301+49297)%233280; return a+Math.floor(s0/233280*(b-a+1)); };

/* ── Modules du portail (menu) ── */
P.MODULES = [
  {k:'dashboard', l:'Tableau de bord', ic:'dash'},
  {k:'infos', l:'Mes informations', ic:'info'},
  {k:'devis', l:'Mes devis', ic:'devis'},
  {k:'commandes', l:'Mes commandes', ic:'cmd'},
  {k:'livraisons', l:'Mes livraisons', ic:'truck'},
  {k:'factures', l:'Mes factures', ic:'fac'},
  {k:'reglements', l:'Mes règlements', ic:'pay'},
  {k:'echeancier', l:'Mon échéancier', ic:'cal'},
  {k:'releve', l:'Mon relevé de compte', ic:'rel'},
  {k:'fidelite', l:'Ma fidélité', ic:'gift'},
  {k:'documents', l:'Mes documents', ic:'doc'},
  {k:'notifications', l:'Notifications', ic:'bell'},
  {k:'profil', l:'Mon profil', ic:'user'}
];
const TOUS = P.MODULES.map(m=>m.k);

/* ── Base du portail (valeurs initiales) ── */
const INIT = () => ({
  marque:{nom:'SOFTMARKET', sousTitre:'Espace client', couleur:'#2E427B', accent:'#E1C340', logo:'SM'},
  config:{inactiviteMin:15, syncAutoMin:15, cacheTtlMin:10, simulerErreurs:true, mailExpediteur:'portail@softmarket.mg',
    modulesActifs:TOUS.slice(), mdpMin:8, tentativesMax:5},
  profils:[
    {id:'ADMIN_CLIENT', lib:'Administrateur du compte client', modules:TOUS.slice(), gereUtilisateurs:true},
    {id:'COMPTABLE', lib:'Comptable', modules:['dashboard','infos','factures','reglements','echeancier','releve','documents','notifications','profil'], gereUtilisateurs:false},
    {id:'ACHETEUR', lib:'Acheteur', modules:['dashboard','infos','devis','commandes','livraisons','documents','notifications','profil'], gereUtilisateurs:false},
    {id:'CONSULTATION', lib:'Consultation', modules:['dashboard','infos','commandes','livraisons','factures','documents','notifications','profil'], gereUtilisateurs:false}
  ],
  utilisateurs:[
    {id:'tana.admin', nom:'Hanta Rakotomalala', mail:'hanta@tanacentre.mg', mdp:'demo', profil:'ADMIN_CLIENT', comptes:['CLI-000142'], actif:true, cree:'02/09/2025'},
    {id:'tana.compta', nom:'Lalaina Andriamanana', mail:'compta@tanacentre.mg', mdp:'demo', profil:'COMPTABLE', comptes:['CLI-000142'], actif:true, cree:'02/09/2025'},
    {id:'tana.achats', nom:'Feno Razafy', mail:'achats@tanacentre.mg', mdp:'demo', profil:'ACHETEUR', comptes:['CLI-000142'], actif:true, cree:'15/01/2026'},
    {id:'groupe.direction', nom:'Jean-Marc Ravelo', mail:'direction@lejardin.mg', mdp:'demo', profil:'ADMIN_CLIENT', comptes:['CLI-000205','CLI-000450'], actif:true, cree:'10/10/2025'},
    {id:'jardin.econome', nom:'Nirina Rasoa', mail:'achats@lejardin.mg', mdp:'demo', profil:'ACHETEUR', comptes:['CLI-000205'], actif:true, cree:'10/10/2025'},
    {id:'mahamasina', nom:'Rivo Andrianasolo', mail:'epicerie.mahamasina@gmail.com', mdp:'demo', profil:'ADMIN_CLIENT', comptes:['CLI-000087'], actif:false, cree:'05/11/2025', motifBlocage:'Compte bloqué par l\'administrateur : impayés en recouvrement'}
  ],
  admins:[{id:'admin', nom:'Administrateur SOFTMARKET', mdp:'admin'}],
  comptesPortail:{'CLI-000142':{actif:true, active:'02/09/2025'}, 'CLI-000205':{actif:true, active:'10/10/2025'}, 'CLI-000450':{actif:true, active:'10/10/2025'}, 'CLI-000087':{actif:false, active:'05/11/2025'}},
  notifTypes:[
    {k:'cmd_enreg', l:'Confirmation d\'enregistrement d\'une commande', actif:true},
    {k:'cmd_valid', l:'Validation d\'une commande', actif:true},
    {k:'cmd_statut', l:'Changement de statut d\'une commande', actif:true},
    {k:'livraison', l:'Livraison disponible / en cours', actif:true},
    {k:'facture', l:'Nouvelle facture émise', actif:true},
    {k:'ech_proche', l:'Échéance de paiement proche (7 jours)', actif:true},
    {k:'ech_depassee', l:'Facture arrivée à échéance', actif:true},
    {k:'reglement', l:'Nouveau règlement enregistré', actif:true},
    {k:'releve', l:'Relevé de compte disponible', actif:true}
  ],
  prefs:{},          /* par utilisateur : {type:{portail:bool, mail:bool}} */
  lus:{},            /* par utilisateur : {idNotif:true} */
  journal:[],        /* connexions, consultations, téléchargements, refus, administration */
  syncLogs:[],
  derniereSync:null
});

/* ── Persistance ── */
let B;
P.sauver = () => { try{ localStorage.setItem(CLE, JSON.stringify(B)); }catch(e){} };
P.charger = () => { try{ const s=localStorage.getItem(CLE); B = s ? JSON.parse(s) : null; }catch(e){ B=null; }
  if(!B || !B.utilisateurs){ B=INIT(); historique(); }
  /* Module « Ma fidélité » ajouté après coup : activé une fois pour la base existante et pour tous les profils */
  if(!B.migFidelite){ B.migFidelite=true; if(!B.config.modulesActifs.includes('fidelite')) B.config.modulesActifs.push('fidelite');
    B.profils.forEach(p=>{ if(!p.modules.includes('fidelite')) p.modules.splice(Math.max(0,p.modules.indexOf('documents')),0,'fidelite'); }); }
  P.B=B; return B; };
P.reinitialiser = () => { B=INIT(); historique(); P.B=B; P.sauver(); };

/* Historique de démonstration : connexions, téléchargements, échecs, synchronisations */
function historique(){
  const u=B.utilisateurs, ips=['41.188.12.45','102.16.45.201','154.126.87.12','41.204.98.77'];
  for(let i=40;i>=1;i--){ const d=new Date(P.REF.getTime()-i*36e5*14), x=u[i%5];
    B.journal.push({d:fmtD(d), u:x.id, c:x.comptes[0], t:'Connexion', det:'Connexion réussie', ip:ips[i%4]});
    if(i%3===0){ const f=P.ERP.factures.find(f=>x.comptes.includes(f.compte)); if(f) B.journal.push({d:fmtD(new Date(d.getTime()+6e5)), u:x.id, c:x.comptes[0], t:'Téléchargement', det:'Facture '+f.n, ip:ips[i%4]}); }
    if(i%7===0) B.journal.push({d:fmtD(new Date(d.getTime()+3e5)), u:'inconnu', c:'', t:'Échec de connexion', det:'Identifiant ou mot de passe incorrect', ip:'197.149.'+(i*3)+'.10'}); }
  B.journal.push({d:fmtD(new Date(P.REF.getTime()-36e5*30)), u:'jardin.econome', c:'CLI-000205', t:'Accès refusé', det:'Tentative d\'accès à une facture d\'un autre compte (CLI-000142)', ip:'102.16.45.201'});
  for(let i=12;i>=1;i--){ const d=new Date(P.REF.getTime()-i*9e5*4), err = i===5;
    B.syncLogs.push({d:fmtD(d), mode:'Automatique', ent:'Toutes (12)', nb:err?0:ri(3,40), ms:ri(380,2400), ok:!err, msg:err?'GET /clients/CLI-000450/livraisons → 504 Gateway Timeout (3 tentatives)':'OK · cache rafraîchi'}); }
  B.derniereSync = fmtD(new Date(P.REF.getTime()-9e5));
  B.journal.reverse(); B.syncLogs.reverse();
}

/* ── Session ── */
P.S = {user:null, admin:false, comptes:[], compteSel:'*', derniereActivite:Date.now()};
P.profilDe = u => B.profils.find(p=>p.id===u.profil) || B.profils[0];
P.peut = k => { if(P.S.admin) return true; const u=P.S.user; if(!u) return false;
  return B.config.modulesActifs.includes(k) && P.profilDe(u).modules.includes(k); };
P.journaliser = (t, det, c) => { const u=P.S.user; B.journal.unshift({d:fmtD(new Date()), u:P.S.admin?'admin':(u?u.id:'inconnu'), c:c||(u?u.comptes.join(', '):''), t:t, det:det, ip:'41.188.12.45'});
  if(B.journal.length>500) B.journal.length=500; P.sauver(); };

/* Comptes visibles : comptes autorisés de l'utilisateur, filtrés par le sélecteur de compte */
P.comptesVisibles = () => P.S.compteSel==='*' ? P.S.comptes.slice() : P.S.comptes.filter(c=>c===P.S.compteSel);
/* ISOLATION : toute lecture de données ERP passe par ici */
P.D = (ent, tous) => { const ok = tous ? P.S.comptes : P.comptesVisibles(); return (P.ERP[ent]||[]).filter(x=>ok.includes(x.compte)); };
P.compte = id => P.ERP.comptes.find(c=>c.id===id);
P.societe = id => P.ERP.societes.find(s=>s.id===id);
P.etab = id => { for(const c of P.ERP.comptes){ const e=c.etabs.find(x=>x.id===id); if(e) return e; } return {nom:id, adr:''}; };

/* Accès à un document par son numéro : contrôle des droits (compte + module) */
const TYPES_DOC = [['PC','commandes','commandes','Commande transmise'],['DV','devis','devis','Devis'],['BCV','commandes','commandes','Commande'],['BLV','livraisons','livraisons','Bon de livraison'],['FAC','factures','factures','Facture'],['FV','factures','factures','Facture'],['FRV','avoirs','factures','Facture de retour'],['AV','avoirs','factures','Avoir'],['RG','reglements','reglements','Accusé de règlement'],['REL','releves','releve','Relevé de compte']];
P.TYPES_DOC = TYPES_DOC;
P.typeDoc = n => TYPES_DOC.find(t=>String(n).indexOf(t[0]+'-')===0) || (String(n).indexOf('RG-')===0 ? TYPES_DOC.find(t=>t[0]==='RG') : null);
P.docParNum = (n, silencieux) => {
  const t=P.typeDoc(n); if(!t) return {err:'inconnu'};
  const doc=(P.ERP[t[1]]||[]).find(x=>x.n===n);
  if(!doc) return {err:'inconnu'};
  if(!P.S.comptes.includes(doc.compte)){ if(!silencieux) P.journaliser('Accès refusé', 'Tentative d\'accès au document '+n+' d\'un autre compte client'); return {err:'refus'}; }
  if(!P.peut(t[2])){ if(!silencieux) P.journaliser('Accès refusé', 'Document '+n+' : module « '+t[2]+' » non autorisé pour le profil'); return {err:'module'}; }
  return {doc:doc, ent:t[1], mod:t[2], lib:t[3]};
};

/* ── Connecteur ERP (API REST) ── */
P.API = {
  mode: P.SHOP && P.SHOP.actif ? 'shop' : 'demo',
  baseUrl:'https://erp.softmarket.mg/api/v1',
  auth:'OAuth 2.0 (client credentials) · jeton JWT 15 min · TLS 1.2+ · liste blanche d\'IP',
  endpoints:[
    ['clients','GET /clients/{compte}','Fichier client, conditions, établissements'],
    ['contacts','GET /clients/{compte}/contacts','Contacts du compte'],
    ['articles','GET /clients/{compte}/articles','Articles et tarifs autorisés'],
    ['devis','GET /clients/{compte}/devis?depuis={date}','Devis et lignes'],
    ['commandes','GET /clients/{compte}/commandes?depuis={date}','Commandes, lignes, états d\'avancement'],
    ['livraisons','GET /clients/{compte}/livraisons?depuis={date}','Bons de livraison, quantités, reliquats'],
    ['factures','GET /clients/{compte}/factures?depuis={date}','Factures et échéances'],
    ['avoirs','GET /clients/{compte}/avoirs?depuis={date}','Avoirs'],
    ['reglements','GET /clients/{compte}/reglements?depuis={date}','Règlements et affectations'],
    ['soldes','GET /clients/{compte}/solde','Solde, encours'],
    ['releve','GET /clients/{compte}/releve?du={date}&au={date}','Relevé de compte'],
    ['documents','GET /documents/{numero}/pdf','PDF généré par l\'ERP (contrôle du compte côté API)'],
    ['suppressions','GET /evenements?depuis={curseur}','Mises à jour et suppressions (synchronisation incrémentale)']
  ],
  /* Mode REST : appel réel (non utilisé en démonstration) */
  async get(chemin){ const r=await fetch(this.baseUrl+chemin, {headers:{Authorization:'Bearer <jeton>'}}); if(!r.ok) throw new Error(r.status+' '+r.statusText); return r.json(); }
};

/* ── Cache et synchronisation ── */
P.cache = {at:Date.now()};
P.cacheAge = () => Math.round((Date.now()-P.cache.at)/60000);
P.synchroniser = (mode, fin) => {
  const ents=P.API.endpoints.map(e=>e[0]);
  let i=0; const debut=Date.now(), det=[];
  /* Mode « maquette Shop » : l'instantané publié par le Shop est relu et les modifications comptées */
  let modifs=null;
  if(P.lireShop){ const snap=P.lireShop(), avant=P.empreinteShop(P.SHOP.snap), apres=P.empreinteShop(snap);
    if(snap){ modifs={n:0, liste:[]}; Object.keys(apres).forEach(k=>{ if(avant[k]!==apres[k]){ modifs.n++; if(modifs.liste.length<8) modifs.liste.push(k); } });
      Object.keys(avant).forEach(k=>{ if(!(k in apres)){ modifs.n++; modifs.liste.push(k+' (supprimé)'); } });
      P.lierShop(snap); P.API.mode='shop'; } }
  const etape = () => {
    if(i>=ents.length){ const ko=det.filter(x=>!x.ok);
      const nb = modifs ? modifs.n : det.reduce((s,x)=>s+x.nb,0);
      B.syncLogs.unshift({d:fmtD(new Date()), mode:mode, ent:modifs?'Maquette Shop':'Toutes ('+ents.length+')', nb:nb, ms:Date.now()-debut, ok:!ko.length,
        msg:ko.length?ko.map(x=>x.msg).join(' ; '):(modifs?(modifs.n?'Modifiés : '+modifs.liste.join(', ')+(modifs.n>modifs.liste.length?'…':''):'Aucune modification dans le Shop'):'OK · cache rafraîchi'), det:det});
      if(B.syncLogs.length>200) B.syncLogs.length=200;
      B.derniereSync=fmtD(new Date()); P.cache.at=Date.now(); P.sauver(); if(fin) fin(!ko.length, det, modifs); return; }
    const e=ents[i++], erreur = !modifs && B.config.simulerErreurs && e==='livraisons' && Math.random()<0.25;
    det.push({e:e, ok:!erreur, nb:erreur?0:Math.floor(Math.random()*8), ms:80+Math.floor(Math.random()*300), msg:erreur?'GET /clients/{compte}/livraisons → 504 Gateway Timeout':'OK'});
    setTimeout(etape, 60);
  };
  etape();
};
P.fmtD = fmtD;
})();
