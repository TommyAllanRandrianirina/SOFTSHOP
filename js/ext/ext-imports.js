/* ══════════════════════════════════════════════════════════════════
   IMPORTS EXCEL (Paramétrage › Système et données › Imports Excel) — remplace le stub de patrons.js
   Assistant en 4 étapes : 1 Type et modèle · 2 Fichier · 3 Contrôle · 4 Résultat ; onglet Historique.
   Types : clients, fournisseurs, articles, tarifs, stock initial, plan comptable, catégories d'articles,
   documents d'achats, de stocks et de ventes (une ligne = une ligne d'article, regroupées par N° de pièce ; en-tête, corps, pied).
   Fichiers .xlsx (lu dans le navigateur : archive zip + DecompressionStream, 1re feuille) ou .csv (; , ou tabulation).
   Première ligne = en-têtes ; colonnes rapprochées automatiquement des champs (modifiable à l'étape 2).
   Contrôle ligne par ligne : obligatoires, nombres, e-mail, références (catégorie, unité, article, dépôt, gamme),
   doublons dans le fichier, lignes existantes (ignorées ou mises à jour selon l'option).
   Champs obligatoires et contrôles = ceux des écrans de création (tiers : txSave ; article : fiche article ; compte : pcSave).
   L'import écrit dans les données de la maquette : DB.tiers + X.tx, DB.articles + ART_EXT, DB.stkDep + X.mvt, X.pc.rows, CAT_CATEGORIES.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, R = '/parametrage/imports', MAXL = 5000, MAXO = 5*1024*1024;
const I = X.impXl = X.impXl || {tab:'new', step:1, max:1, type:'clients', mode:'ignore', bloquer:false, file:null, map:{}, filtre:'tout', res:null, seq:4,
  h:[{d:'12/08/2026 16:05', u:'R. Andria', type:'Articles', fic:'articles-rentree.xlsx', n:48, cr:45, mj:0, ig:2, er:1, st:'Terminé avec erreurs'},
     {d:'05/08/2026 10:22', u:'L. Andry', type:'Stock initial', fic:'stock-ivato.csv', n:120, cr:118, mj:2, ig:0, er:0, st:'Terminé'},
     {d:'28/07/2026 09:14', u:'R. Andria', type:'Clients', fic:'clients-2026.xlsx', n:36, cr:34, mj:0, ig:2, er:0, st:'Terminé'}]};

const user = () => (ROLES[S.role]||{}).u || 'Utilisateur';
const hm = () => new Date().toTimeString().slice(0,5);
const norm = s => sansAccent(String(s||'')).replace(/[^a-z0-9]/g,'');
const nb = v => { const n=NUM(v); return isNaN(n) ? null : n; };
const art = r => ARTS().find(a=>a.r===r);
const UNITES = () => typeof CAT_UNITES!=='undefined' ? CAT_UNITES : [];
/* unité reconnue : référentiel des unités (abrégé ou libellé) ou unité déjà portée par un article (U, SAC, PAQ…) */
const unite = v => { const t=norm(v); const u=UNITES().find(x=>norm(x.abreg)===t||norm(x.lib)===t); if(u) return u.abreg;
  const a=ARTS().find(x=>x.u&&norm(x.u)===t); return a ? a.u : (UNITES().length ? null : String(v).trim()); };
const CATS = () => typeof CAT_CATEGORIES!=='undefined' ? CAT_CATEGORIES : [];
const GAMS = () => typeof CAT_GAMMES!=='undefined' ? CAT_GAMMES : [];
const gamId = v => { if(!v) return ''; const g=GAMS().find(x=>x.id===v||norm(x.lib)===norm(v)); return g?g.id:''; };

/* ── Tiers : règles du formulaire « Ajouter un tiers » (code, raison sociale, compte collectif, doublon TIE-06) ── */
/* modes de règlement et grilles : ceux de la fiche tiers (X.txRef, ext-tiers.js) */
const MODES = () => X.txRef ? X.txRef.modes : ['Espèces','Virement bancaire','Chèque','Mobile Money','Carte bancaire (TPE)'];
const GRILLES = () => X.txRef ? X.txRef.grilles() : [];
const collectifsDe = t => ((X.pc&&X.pc.rows)||[]).filter(r=>r.niv===4&&r.actif&&r.code.startsWith(t==='C'?'411':'401')).map(r=>r.code);
function tiersT(t, lb, route, ex){ const autre=t==='C'?'fournisseur':'client';
  return {lb:lb, route:route, key:'code', ex:ex,
    /* format de chaque colonne (matrice, fenêtre « Importer » des listes) ; sinon déduit de la nature de la colonne */
    fmt:{code:'20 caractères maximum : lettres, chiffres, point, tiret ou barre oblique. Code existant : la fiche est mise à jour.', nom:'200 caractères maximum.',
      forme:'Ex. SARL, SA, entreprise individuelle.', adresse:'255 caractères maximum.', tel:'30 caractères maximum. Un téléphone déjà utilisé par un autre tiers est signalé comme doublon.',
      tel2:'30 caractères maximum.', nif:'Un NIF déjà utilisé par un autre tiers est signalé comme doublon.', cnom:'Nom complet du contact principal.', grille:'Vide : prix de base.',
      cat:'Catégorie de vente.', remise:'Nombre entre 0 et 100.', delai:'Nombre entier entre 0 et 3650.', credit:'Nombre positif ou nul.', coll:'Compte '+(t==='C'?'411':'401')+' du plan comptable.',
      codeBanque:'20 caractères maximum.', agence:'20 caractères maximum.', numCompte:'40 caractères maximum.', cle:'3 caractères maximum.', swift:'11 caractères maximum.',
      lang:'FR, MG ou EN (FR par défaut).', actif:'Oui ou Non (Oui par défaut).', commentaire:'1000 caractères maximum.'},
    cols:[['code','Code',1],['nom','Raison sociale',1],['forme','Forme juridique'],['commercial','Nom commercial'],['adresse','Adresse'],['region','Région'],['pays','Pays'],
          ['tel','Téléphone'],['tel2','Téléphone 2'],['email','E-mail',0,'mail'],['web','Site web'],['nif','NIF'],['stat','STAT'],['rcs','RCS'],
          ['cnom','Contact principal – nom'],['cfct','Contact principal – fonction'],['ctel','Contact principal – téléphone'],['cmail','Contact principal – e-mail',0,'mail']]
          .concat(t==='C'?[['grille','Grille tarifaire'],['cat','Catégorie comptable']]:[],
          [['remise','Remise permanente (%)',0,'num'],['delai','Délai de règlement (jours)',0,'num'],['credit','Plafond de crédit',0,'num'],['mode','Mode de règlement habituel'],['coll','Compte collectif',1],
           ['banque','Banque'],['codeBanque','Code banque'],['agence','Code agence'],['numCompte','Numéro de compte'],['cle','Clé'],['swift','SWIFT'],['lang','Langue des documents',0,'maj'],
           ['actif','Tiers actif'],['commentaire','Commentaire']]),
    chk:v=>{ if(v.code.length>20) return 'Code : 20 caractères maximum';
      if(!/^[A-Z0-9./-]+$/.test(v.code)) return 'Code : lettres, chiffres, point, tiret ou barre oblique uniquement';
      if(v.nom.length>200) return 'Raison sociale : 200 caractères maximum';
      const L=collectifsDe(t); if(L.indexOf(v.coll)<0) return 'Compte collectif inconnu : '+v.coll+' (attendu : '+(L.join(', ')||'un compte '+(t==='C'?'411':'401')+' détaillé du plan')+')';
      if(v.remise!=null && (v.remise<0||v.remise>100)) return 'Remise permanente : entre 0 et 100 %';
      if(v.delai!=null && (v.delai<0||v.delai>3650||v.delai%1)) return 'Délai de règlement : nombre entier de 0 à 3650 jours';
      if(v.credit!=null && v.credit<0) return 'Plafond de crédit : nombre positif ou nul';
      if(v.mode && !MODES().some(m=>norm(m)===norm(v.mode))) return 'Mode de règlement inconnu : '+v.mode+' ('+MODES().join(', ')+')';
      if(v.grille && !GRILLES().some(g=>norm(g)===norm(v.grille))) return 'Grille tarifaire inconnue : '+v.grille;
      if(v.cat && !(typeof CAT_COMPTABLES!=='undefined'?CAT_COMPTABLES:[]).some(c=>c.lib===v.cat && c.domaine==='Vente' && c.actif!==false)) return 'Catégorie comptable de vente inconnue : '+v.cat;
      if(v.lang && ['FR','MG','EN'].indexOf(v.lang)<0) return 'Langue des documents : FR, MG ou EN';
      if(v.actif && ouiNon(v.actif)==null) return 'Tiers actif : Oui ou Non';
      const o=DB.tiers.find(x=>x.c===v.code); if(o && o.t!==t) return 'Code déjà utilisé par un '+autre;
      const d=DB.tiers.find(x=>x.c!==v.code && (norm(x.n)===norm(v.nom) || (v.nif && ((X.tx||{})[x.c]||{}).nif===v.nif) || (v.tel && x.tel && x.tel.replace(/\s/g,'')===v.tel.replace(/\s/g,''))));
      return d ? 'Doublon possible : '+d.c+' · '+d.n+' porte déjà le même nom, NIF ou téléphone' : ''; },
    find:v=>DB.tiers.find(x=>x.t===t&&x.c===v.code),
    cree:v=>{ const o={c:v.code,n:v.nom,t:t,tel:v.tel||'',enc:0,pl:null,r30:0,r60:0,r90:0,rp:0,cree:1}; DB.tiers.push(o); tiersFiche(o,v,true); },
    maj:(o,v)=>{ o.n=v.nom; if(v.tel) o.tel=v.tel; tiersFiche(o,v,false); }}; }
/* Fiche complémentaire du tiers (X.tx, lue par les écrans Tiers) : mêmes clés que le formulaire */
function tiersFiche(o,v,nouveau){ const lien=!!(X.cmp&&X.cmp.lien), TX=X.tx=X.tx||{};
  const e=TX[o.c]=TX[o.c]||{type:o.t==='C'?'Client':'Fournisseur',coll:'',adresse:'',region:'',pays:'Madagascar',nif:'',stat:'',rcs:'',banque:'',codeBanque:'',agence:'',numCompte:'',cle:'',swift:'',
    adrBanque:'',paysBanque:'',modalite:'',site:'',actif:true,forme:'',commercial:'',tel2:'',email:'',web:'',grille:'',catCpt:'',remise:0,delai:0,credit:0,mode:'',contacts:[],
    src:lien?'SoftCompta':'Shop',sync:lien?'ok':'attente',used:false,cre:user()};
  ['coll','forme','commercial','adresse','region','pays','email','nif','stat','rcs','tel2','web','banque','codeBanque','agence','numCompte','cle','swift','commentaire'].forEach(k=>{ if(v[k]) e[k]=v[k]; });
  if(v.grille) e.grille=GRILLES().find(g=>norm(g)===norm(v.grille)); if(v.cat) e.catCpt=v.cat; if(v.actif) e.actif=ouiNon(v.actif);
  if(v.lang) (X.langCl=X.langCl||{})[o.c]=v.lang;
  if(v.cnom){ const c={nom:v.cnom, fonction:v.cfct, tel:v.ctel, email:v.cmail, principal:true}; e.contacts=[c].concat((e.contacts||[]).filter(x=>!x.principal)); }
  if(v.remise!=null) e.remise=v.remise;
  if(v.delai!=null){ e.delai=v.delai; e.modalite=v.delai?v.delai+' jours':'Comptant'; }
  if(v.mode) e.mode=MODES().find(m=>norm(m)===norm(v.mode));
  if(v.credit!=null){ e.credit=v.credit; if(o.t==='C') o.pl=v.credit>0?v.credit:null; }
  if(o.t==='C' && !o.cat) o.cat='Détail';
  if(!nouveau) e.maj=user(); }

/* ── Articles : règles de la fiche article (nature, type de prix, code-barres unique) ── */
const natureDe = v => { const t=norm(v); return t==='simple'||t==='produitsimple' ? 'simple' : t==='consigne'||t.indexOf('consigne')===0 ? 'consigne' : t.indexOf('pack')===0 ? 'pack' : null; };
const cbUtilise = (cb, ref) => { if(typeof ART_EXT==='undefined') return ''; const c=String(cb).trim();
  for(const r of Object.keys(ART_EXT)){ const e=ART_EXT[r]||{};
    if(r!==ref && String(e.cb||'').trim()===c) return r;
    if((e.conditionnements||e.conds||[]).some(x=>x&&String(x.cb||'').trim()===c)) return r+' (conditionnement)'; }
  return ''; };
function articleFiche(a,v,nouveau){ const t=v.ptype.toUpperCase();
  if(W.artSetPrix) artSetPrix(a,t,v.pv); else { a.pvType=t; a.pv=v.pv; }
  if(typeof ART_EXT==='undefined') return;
  const g=W.gammeDeCat ? gammeDeCat(v.cat) : null;
  const e=ART_EXT[a.r]=ART_EXT[a.r]||{cb:'',nature:'simple',gamme:'',compteAchat:'',compteVente:'',suivi:true,actif:true,modeStock:'cmup',seuil:0,logistique:[],fournisseurs:[],
    consigneRef:'',consigneValeur:null,consigneAuto:true,composition:[{art:'',qte:1}]};
  e.nature=natureDe(v.nature); if(v.cb) e.cb=v.cb; if(v.gam) e.gamme=gamId(v.gam); else if(g!==null) e.gamme=g; if(v.s!=null) e.seuil=v.s;
  if(v.pa!=null) a.pa=v.pa; if(v.patype) a.paType=v.patype.toUpperCase(); if(v.desc) e.desc=v.desc;
  if(v.pub) (W.ART_PUB=W.ART_PUB||{})[a.r]=ouiNon(v.pub); if(v.suivi) e.suivi=ouiNon(v.suivi); if(v.actif) e.actif=ouiNon(v.actif); if(v.mode) e.modeStock=MODES_STK[norm(v.mode)]; }
const MODES_STK = {cmup:'cmup', fifo:'fifo', lifo:'lifo', lotnumerodeserie:'lot', lot:'lot', manuel:'manuel'};   /* modes de la fiche article */

/* ── Plan comptable (X.pc.rows) : niveaux = longueur du code ── */
const PC_NIV = {1:1, 2:2, 3:3, 6:4};
const pcRows = () => (X.pc=X.pc||{rows:[]}).rows;
const PC_ON = ['actif','sa','tiers','imm','let_','a0','a1','a2'];   /* colonnes Oui / Non */
/* attributs d'un compte détaillé (mêmes règles que l'import de Comptabilité : sans analytique = aucun axe) */
const pcAttr = (v, niv) => { if(niv!==4) return {an:0,tiers:false,imm:false,let_:false,sa:false,ax:[]}; const sa=!!ouiNon(v.sa);
  return {an:v.an||0, tiers:!!ouiNon(v.tiers), imm:!!ouiNon(v.imm), let_:!!ouiNon(v.let_), sa:sa, ax:sa?[]:[0,1,2].filter(i=>ouiNon(v['a'+i]))}; };
const ouiNon = v => { const t=norm(v); return t===''?undefined : ['oui','o','1','vrai','x'].includes(t) ? true : ['non','n','0','faux'].includes(t) ? false : null; };

/* ── Documents d'achats, de stocks et de ventes : une ligne du fichier = une ligne d'article ; les lignes de même N° de pièce
   forment une pièce (en-tête et pied répétés à l'identique). Colonnes [clé, libellé, obligatoire, nature, partie E (en-tête) /
   C (corps) / P (pied)] ; mêmes contrôles que la saisie ; pièces créées en brouillon par les fonctions des écrans
   (DV_API.brouillon et fixerClient, DA_API.brouillon, X.sd.creer, X.trCreer). dom : 'a' achats, 's' stocks, 'v' ventes. ── */
const PARTS = {E:'En-tête', C:'Corps (une ligne par article)', P:'Pied'};
const STK = {EN:'entrees', SOR:'sorties', TR:'transferts'};
const ORIG = {EN:['DA','BC','BRC','FA'], SOR:['DV','BCV','BLV','FV']};   /* pièces rattachables à une entrée / sortie (Informations générales) */
const txt = x => x==null ? '' : String(x);
const siteDe = c => (DB.depots.find(x=>x.c===c)||{}).site || '';
const SITES = () => [...new Set(DB.depots.map(d=>d.site))];
const depOk = c => DB.depots.some(d=>d.c===c && d.actif!==false);
const empOk = (dep, e) => !e || !W.LIEUX || !LIEUX.structure(dep) || LIEUX.empls(dep).some(x=>x.code===e);
const colDe = v => ((X.col||[]).find(c=>norm(c.n)===norm(v))||{}).n;
const parmi = (L, x) => x+' (attendu : '+L.slice(0,8).join(', ')+(L.length>8?'…':'')+')';
const anaDe = s => String(s).split(/[;,/]/).map(x=>x.trim().split(' ')[0]).filter(Boolean);
const iso = s => s.split('/').reverse().join('-');
/* date JJ/MM/AAAA (aussi AAAA-MM-JJ et date Excel en nombre de jours) */
const dateFr = v => { let s=String(v).trim(); if(/^\d{5}$/.test(s)) s=new Date(Date.UTC(1899,11,30)+(+s)*864e5).toISOString().slice(0,10);
  const m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/); if(m) s=m[3]+'/'+m[2]+'/'+m[1];
  const p=s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); if(!p) return null; const d=new Date(+p[3], p[2]-1, +p[1]);
  return d.getFullYear()===+p[3] && d.getMonth()===p[2]-1 && d.getDate()===+p[1] ? p[1].padStart(2,'0')+'/'+p[2].padStart(2,'0')+'/'+p[3] : null; };
const typesDe = dom => dom==='v' ? Object.keys(DV_API.TYPES) : dom==='a' ? Object.keys(DA_API.TYPES) : Object.keys(STK);
const motifsDe = (dom, ty) => dom==='a' ? DA_API.MOTIFS : ty==='TR' ? (X.trMotifs||[]) : X.sd.K[STK[ty]].motifs;
const motif = (dom, v) => motifsDe(dom, v.ty).find(m=>norm(m)===norm(v.motif));
/* unité de vente (vide ou abrégé) ou conditionnement : de l'article en vente, du fournisseur de la pièce en achat */
const condDe = (dom, v) => { if(!v.cond || norm(v.cond)===norm(DV_API.uniteArt(v.art))) return {id:''};
  const L = dom==='v' ? DV_API.condsArt(v.art) : DA_API.condsAchat({tc:v.tiers}, v.art);
  return L.find(c=>norm(c.lib)===norm(v.cond) || norm(c.id)===norm(v.cond)) || null; };
const numDef = v => v.num && v.num.indexOf(v.ty+'-')===0 ? v.num : '';   /* N° au format du type : conservé ; sinon N° de regroupement */
const existe = (dom, ty, n) => dom!=='s' ? DB.docs.concat(DB.achats).some(x=>x.n===n) : ty==='TR' ? X.tr.some(x=>x.n===n) : (X.sd.docs[STK[ty]]||[]).some(x=>x.n===n);
function colsDoc(dom){ const V=dom==='v', S=dom==='s', E='E', C='C', P='P';
  return [['num','N° de pièce',0,'maj',E],['ty','Type de pièce',1,'maj',E],['d','Date',1,'date',E]]
    .concat(S?[]:[['tiers',V?'Code client':'Code fournisseur',V?1:0,'maj',E],['ref',V?'Référence client':'Référence fournisseur',0,'',E],
        ['liv','Date de livraison',0,'date',E],['ec','Date d\'échéance',0,'date',E]],
      [['site','Site',0,'',E],['dep',S?'Dépôt (origine d\'un transfert)':'Dépôt',S?1:0,'maj',E]], S?[['vers','Dépôt de destination (transfert)',0,'maj',E]]:[],
      [['emp','Emplacement',0,'maj',E]], S?[['empv','Emplacement de destination (transfert)',0,'maj',E]]:[], [['ordre','N° d\'ordre',0,'',E]],
      S?[['motif','Motif',0,'',E],['ref','Référence',0,'',E],['collab','Consommateur / responsable',0,'',E],['veh','Véhicule (transfert)',0,'',E]]
       :[['dev','Devise',0,'maj',E],['cours','Cours de la devise',0,'num',E]].concat(V?[['gr','Grille tarifaire',0,'maj',E]]:[],
         [['coll',V?'Vendeur':'Acheteur',0,'',E]], V?[]:[['motif','Motif de retour (bon de retour)',0,'',E]]),
      [['cat','Catégorie comptable',0,'',E],['cg','Compte général',0,'',E],['ctx','Code taxe',0,'maj',E],['aux','Compte auxiliaire',0,'maj',E],
       ['ana','Axes analytiques (codes séparés par /)',0,'',E],['orig','Pièce d\'origine',0,'maj',E],['notes','Notes',0,'',E],['art','Code article',1,'maj',C]],
      S?[['lot','Lot',0,'maj',C]]:[], [['q','Quantité',1,'num',C]],
      S?[['cu','Coût unitaire (entrée)',0,'num',C],['qref','Quantité commandée (entrée)',0,'num',C]]
       :[['cond','Unité / conditionnement',0,'',C],['pu','P.U. HT',0,'num',C],['rem','Remise (%)',0,'num',C],['qref','Quantité de la pièce d\'origine',0,'num',C]],
      [['lemp','Emplacement de la ligne',0,'maj',C]],
      S?[['tq','Quantité totale de contrôle',0,'num',P]]
       :[['remG','Remise globale (%)',0,'num',P],['mode','Mode de règlement',0,'',P],['tht','Total HT de contrôle',0,'num',P],['tttc','Total TTC de contrôle',0,'num',P]]); }
/* Contrôle d'une ligne : en-tête et corps, mêmes règles que la saisie (tiers, dépôt du site, emplacement, devise, comptes, article, quantité, prix, remise) */
const chkDoc = dom => v => { const TY=typesDe(dom), S=dom==='s', tr=v.ty==='TR', dep=v.dep||(dom==='v'?'DEP-VENTE':'DEP-ACHAT');
  if(TY.indexOf(v.ty)<0) return 'Type de pièce inconnu : '+parmi(TY, v.ty);
  if(dom==='v' && !CLIENTS().some(c=>c.c===v.tiers)) return 'Client inconnu : '+v.tiers;
  if(dom==='a'){ if(v.tiers && !DA_API.FRNS().some(f=>f.c===v.tiers)) return 'Fournisseur inconnu : '+v.tiers;
    if(!v.tiers && v.ty!=='DA') return 'Code fournisseur obligatoire (facultatif sur une demande d\'achat)'; }
  if(S && iso(v.d)>iso(aujourdhui)) return 'Date future : non autorisée sur un document de stock';
  const ad=VALIDITE.msg(v.d); if(ad) return ad;   /* antidatage : Paramétrage › Validité */
  if(v.liv && iso(v.liv)<iso(v.d)) return 'Date de livraison antérieure à la date de la pièce';
  if(v.ec && iso(v.ec)<iso(v.d)) return 'Date d\'échéance antérieure à la date de la pièce';
  if(v.site && SITES().indexOf(v.site)<0) return 'Site inconnu : '+parmi(SITES(), v.site);
  if(v.dep){ if(!depOk(v.dep)) return 'Dépôt inconnu ou inactif : '+v.dep; if(v.site && siteDe(v.dep)!==v.site) return 'Le dépôt '+v.dep+' n\'appartient pas au site '+v.site; }
  if(tr){ if(!v.vers) return 'Dépôt de destination obligatoire pour un transfert'; if(!depOk(v.vers)) return 'Dépôt de destination inconnu ou inactif : '+v.vers;
    if(v.vers===v.dep) return 'Dépôts d\'origine et de destination identiques'; if(!empOk(v.vers, v.empv)) return 'Emplacement inconnu dans le dépôt '+v.vers+' : '+v.empv; }
  else if(S && (v.vers||v.empv||v.veh)) return 'Dépôt et emplacement de destination, véhicule : réservés aux transferts';
  if(!empOk(dep, v.emp)) return 'Emplacement inconnu dans le dépôt '+dep+' : '+v.emp;
  if(!empOk(dep, v.lemp)) return 'Emplacement de la ligne inconnu dans le dépôt '+dep+' : '+v.lemp;
  if(v.dev){ const L=[devPrincipale().code].concat(devisesSaisie().map(x=>x.code)); if(L.indexOf(v.dev)<0) return 'Devise inconnue ou inactive : '+parmi(L, v.dev); }
  if(v.cours!=null){ if(!v.dev) return 'Cours renseigné sans devise'; if(!(v.cours>0)) return 'Cours de la devise : nombre supérieur à 0';
    if(v.dev===devPrincipale().code && v.cours!==1) return 'Cours de la devise : 1 pour la devise de tenue '+v.dev; }
  else if(v.dev && v.dev!==devPrincipale().code && !coursDevise(v.dev, v.d)) return 'Aucun cours '+v.dev+' au '+v.d+' ni avant cette date : enregistrez-le dans Comptabilité › Devises et cours, ou renseignez le cours dans le fichier';
  if(v.gr){ const L=(X.grillesDef||[]).map(g=>g.code); if(L.indexOf(v.gr)<0) return 'Grille tarifaire inconnue : '+parmi(L, v.gr); }
  if(v.coll && !colDe(v.coll)) return (dom==='v'?'Vendeur':'Acheteur')+' inconnu : '+v.coll;
  if(v.collab && !colDe(v.collab)) return 'Consommateur / responsable inconnu : '+v.collab;
  if(v.motif){ if(dom==='a' && v.ty!=='BRF') return 'Motif de retour : réservé aux bons de retour'; if(!motif(dom, v)) return 'Motif inconnu : '+parmi(motifsDe(dom, v.ty), v.motif); }
  if(v.cat){ const dm=dom==='v'?'Vente':dom==='a'?'Achat':'Stock';
    if(!(typeof CAT_COMPTABLES!=='undefined'?CAT_COMPTABLES:[]).some(c=>c.lib===v.cat && c.domaine===dm && c.actif!==false)) return 'Catégorie comptable '+dm.toLowerCase()+' inconnue : '+v.cat; }
  if(v.cg && !pcRows().some(r=>r.code===v.cg)) return 'Compte général absent du plan comptable : '+v.cg;
  if(v.ctx && !(typeof CAT_TAXES!=='undefined'?CAT_TAXES:[]).some(x=>x.id===v.ctx && x.actif!==false)) return 'Code taxe inconnu : '+v.ctx;
  if(v.ana){ const vus=[]; for(const c of anaDe(v.ana)){ const s=(typeof SECTIONS_ANA!=='undefined'?SECTIONS_ANA:[]).find(x=>x.code===c && x.actif!==false);
    if(!s) return 'Axe analytique inconnu : '+c; if(vus.indexOf(s.plan)>=0) return 'Axes analytiques : un seul axe par plan ('+s.plan+')'; vus.push(s.plan); } }
  if(v.orig){ const o=DB.docs.concat(DB.achats).find(x=>x.n===v.orig); if(!o) return 'Pièce d\'origine introuvable : '+v.orig;
    if(S ? !ORIG[v.ty] || ORIG[v.ty].indexOf(o.ty)<0 : (dom==='a')!==estAchat(o)) return 'Pièce d\'origine '+v.orig+' : '+(S ? ORIG[v.ty] ? ORIG[v.ty].join(', ')+' attendu' : 'non reprise sur un transfert' : 'pièce '+(dom==='a'?'d\'achat':'de vente')+' attendue'); }
  const a=art(v.art); if(!a) return 'Article inconnu : '+v.art; if(S && a.q===null) return 'Article non stocké (service) : '+v.art;
  if(!(v.q>0)) return 'Quantité : nombre supérieur à 0';
  if(v.lot){ if(tr) return 'Lot : affecté à l\'expédition du transfert, non importé'; if(v.ty==='SOR' && !X.sd.lotsDe(v.dep, v.art).some(x=>x.lot===v.lot)) return 'Lot inconnu dans le dépôt '+v.dep+' : '+v.lot; }
  if(S){ if(v.cu!=null && v.ty!=='EN') return 'Coût unitaire : réservé aux entrées'; if(v.cu<0) return 'Coût unitaire : nombre positif ou nul';
    if(v.qref!=null && v.ty!=='EN') return 'Quantité commandée : réservée aux entrées'; }
  else { if(!condDe(dom, v)) return 'Unité / conditionnement inconnu pour '+v.art+' : '+v.cond;
    if(v.pu!=null && (v.pu<0 || (!(v.pu>0) && v.ty!=='DA'))) return 'P.U. HT : nombre supérieur à 0';
    for(const [k,lb] of [['rem','Remise'],['remG','Remise globale']]) if(v[k]!=null && (v[k]<0 || v[k]>=100)) return lb+' : entre 0 et 100 %';
    if(v.mode && !MODES().some(m=>norm(m)===norm(v.mode))) return 'Mode de règlement inconnu : '+parmi(MODES(), v.mode); }
  if(v.qref!=null && v.qref<0) return 'Quantité de référence : nombre positif ou nul';
  return ''; };
/* Contrôle de la pièce : N° définitif libre, stock disponible au dépôt (sortie, transfert) */
const chkPiece = dom => G => { const v0=G[0];
  if(numDef(v0) && existe(dom, v0.ty, v0.num)) return 'N° de pièce déjà utilisé : '+v0.num;
  if(v0.ty==='SOR' || v0.ty==='TR'){ const ag={}; G.forEach(v=>{ const k=v.art+'|'+(v.lot||''); ag[k]=(ag[k]||0)+v.q; });
    for(const k of Object.keys(ag)){ const [r,lot]=k.split('|'), q=v0.ty==='TR' ? X.trDispo({de:v0.dep, res:[]}, r) : X.sd.dispo({dep:v0.dep, res:[]}, {r:r, lot:lot});
      if(ag[k]>q) return 'Stock insuffisant : '+r+(lot?' lot '+lot:'')+' · '+FQ(q)+' disponible(s) à '+v0.dep+' pour '+FQ(ag[k])+' demandé(s)'; } }
  return ''; };
/* Pièce construite (non enregistrée) : en-tête, lignes et pied, totaux calculés par les fonctions des écrans */
const sansVide = o => { Object.keys(o).forEach(k=>{ if(o[k]==null || o[k]==='') delete o[k]; }); return o; };
const comptes = (d, v) => { ['ordre','cg','ctx','aux','notes'].forEach(k=>{ if(v[k]) d[k]=v[k]; }); if(v.ana) d.ana=anaDe(v.ana); if(v.cat) d.catCpt=v.cat; return d; };
const ligneEmp = (l, v) => { if(v.lemp){ l.emp=v.lemp; l.emps=[{c:v.lemp, q:l.q}]; } return l; };
function construire(dom, G){ const v0=G[0], n=numDef(v0);
  if(v0.ty==='TR') return comptes(sansVide({n:n, date:v0.d, de:v0.dep, vers:v0.vers, motif:v0.motif?motif(dom,v0):'', ref:v0.ref, notes:v0.notes, veh:v0.veh, empDe:v0.emp, empVers:v0.empv,
    l:G.map(v=>({r:v.art, q:v.q, rc:null}))}), v0);
  if(dom==='s') return comptes(sansVide({n:n, date:iso(v0.d), site:siteDe(v0.dep), dep:v0.dep, motif:v0.motif?motif(dom,v0):'', ref:v0.ref, collab:colDe(v0.collab), empDoc:v0.emp,
    pieces:v0.orig ? {[DB.achats.concat(DB.docs).find(x=>x.n===v0.orig).ty]:v0.orig} : null,
    lignes:G.map(v=>{ const l=ligneEmp({r:v.art, lot:v.lot||'', q:v.q, cu:v.cu!=null ? v.cu : art(v.art).cmup||0}, v); if(v.qref!=null){ l.qc=v.qref; l.qcM=true; } return l; })}), v0);
  const A=dom==='v' ? DV_API : DA_API, d=A.brouillon(v0.ty); if(n) d.n=n;
  d.d=v0.d; ['liv','ec','ref'].forEach(k=>{ if(v0[k]) d[k]=v0[k]; });
  if(v0.dep){ d.dep=v0.dep; d.site=siteDe(v0.dep); } else if(v0.site) d.site=v0.site;
  if(v0.emp) d.empDoc=v0.emp;
  if(v0.dev && v0.dev!==devPrincipale().code){ d.dev=v0.dev; if(v0.cours!=null) DV_API.fixerCours(d, v0.cours, ()=>{}); else DV_API.coursALaDate(d, ()=>{}); }   /* cours vide : celui de la date de la pièce */
  if(dom==='v'){ DV_API.fixerClient(d, CLIENTS().find(c=>c.c===v0.tiers).n); if(v0.gr) d.gr=v0.gr; if(v0.coll) d.vendeur=colDe(v0.coll); }
  else { if(v0.tiers){ d.tc=v0.tiers; d.t=DA_API.FRNS().find(f=>f.c===v0.tiers).n; } if(v0.coll) d.acheteur=colDe(v0.coll); if(v0.motif) d.motif=motif(dom, v0); }
  comptes(d, v0); if(v0.orig){ d.source=v0.orig; d.origine='Importé · origine '+v0.orig; }
  d.remG=v0.remG||0;
  G.forEach(v=>{ const l=A.calcPrev(d, {r:v.art, c:condDe(dom, v).id, q:v.q, pu:v.pu, rem:v.rem}).l; if(v.qref!=null) l.qref=v.qref; d.lignes.push(ligneEmp(l, v)); });
  if(dom==='v') DV_API.recalc(d); else DA_API.calc(d);
  if(v0.mode) d.ech=[{d:d.ec||d.d, m:d.ttcD!=null ? d.ttcD : d.ttc, mode:MODES().find(m=>norm(m)===norm(v0.mode)), pay:0}];
  return d; }
/* Totaux de contrôle du pied : un écart est signalé (la pièce garde les montants calculés) */
const ecart = dom => G => { const v0=G[0], m=[];
  if(dom==='s'){ const q=G.reduce((s,v)=>s+v.q,0); return v0.tq!=null && Math.abs(q-v0.tq)>1e-9 ? 'Écart de contrôle : quantité totale '+FQ(q)+' calculée pour '+FQ(v0.tq)+' dans le fichier' : ''; }
  if(v0.tht==null && v0.tttc==null) return '';
  const d=construire(dom, G), ht=Math.abs(d.htD!=null?d.htD:d.ht), ttc=Math.abs(d.ttcD!=null?d.ttcD:d.ttc);
  if(v0.tht!=null && Math.abs(ht-v0.tht)>=1) m.push('total HT '+F(ht)+' calculé pour '+F(v0.tht));
  if(v0.tttc!=null && Math.abs(ttc-v0.tttc)>=1) m.push('total TTC '+F(ttc)+' calculé pour '+F(v0.tttc));
  return m.length ? 'Écart de contrôle : '+m.join(' · ')+' (montants calculés retenus)' : ''; };
/* Création : vente et achat en brouillon ; entrée / sortie en brouillon (réservée), quantité commandée reproposée du BC ; transfert en préparation */
const creerDoc = dom => G => { const v0=G[0], d=construire(dom, G);
  if(dom==='v'){ DB.docs.unshift(d); return d; } if(dom==='a'){ DB.achats.unshift(d); return d; }
  if(v0.ty==='TR') return X.trCreer(d);
  const k=STK[v0.ty], s=X.sd.creer(k, d); if(s.pieces && W.sdMajQc) sdMajQc(k, s); return s; };
const rep = (h, L) => L.map(l=>Object.assign({}, h, l));   /* exemples : en-tête et pied répétés sur chaque ligne de la pièce */
function docT(dom, lb, route, ex){ return {lb:lb, route:route, key:'num', doc:dom, nm:3, cols:colsDoc(dom), ex:ex,
  vue:['ty','d', dom==='s'?'dep':'tiers', 'art', 'q', dom==='s'?'cu':'pu'],
  fmt:dom==='s' ? null : {dev:'Devise active de Comptabilité › Devises et cours. Vide : devise de tenue.',
    cours:'Nombre supérieur à 0. Vide : cours à la date de la pièce, sinon le cours antérieur le plus proche ; aucun cours : ligne refusée.'},
  chk:chkDoc(dom), chkP:chkPiece(dom), ecart:ecart(dom), cree:creerDoc(dom)}; }

/* ── Types d'import : colonnes [clé, libellé, obligatoire, nature (txt|num|mail|date|maj)], contrôle, existant, création, mise à jour ── */
const T = {
  /* Clients et fournisseurs : mêmes règles que « Ajouter un tiers » (ext-tiers.js, txSave) */
  clients:tiersT('C','Clients','/tiers/clients',[
    {code:'CLI-000900',nom:'EPICERIE ANTSAHAVOLA',coll:'411000',forme:'SARL',adresse:'Lot II A 12 Antsahavola',region:'Analamanga',pays:'Madagascar',tel:'034 11 222 33',email:'contact@antsahavola.mg',nif:'4005551112',remise:'2',delai:'30',credit:'2 500 000',mode:'Virement bancaire'},
    {code:'CLI-000142',nom:'BOUTIQUE TANA CENTRE',coll:'411000',tel:'034 12 345 67',email:'achats@tanacentre.mg',credit:'6 000 000'},
    {code:'CLI-000901',nom:'HOTEL COLBERT',coll:'411900',tel:'020 22 202 02',email:'economat@colbert'},
    {code:'',nom:'SNACK ANOSY',coll:'411000',tel:'034 55 666 77'}]),
  fournisseurs:tiersT('F','Fournisseurs','/tiers/fournisseurs',[
    {code:'FRN-000090',nom:'STAR BRASSERIES',coll:'401000',forme:'SA',adresse:'Andraharo',region:'Analamanga',pays:'Madagascar',tel:'020 22 277 11',email:'commandes@star.mg',nif:'3007778889',delai:'30',mode:'Chèque'},
    {code:'FRN-000021',nom:'GRANDS MOULINS DAKAR',coll:'401000',tel:'020 22 333 44',delai:'45'},
    {code:'FRN-000091',nom:'PAPETERIE NOUVELLE',coll:'',tel:'020 22 400 10',delai:'quinze'}]),
  /* Articles : mêmes champs obligatoires que la fiche article (catalogue.js) */
  articles:{lb:'Articles', route:'/catalogue/articles', key:'ref',
    cols:[['ref','Référence',1],['des','Désignation',1],['cat','Catégorie',1],['u','Unité de vente',1],['nature','Nature',1],['ptype','Type de prix (HT / TTC)',1],['pv','Prix de vente',1,'num'],
          ['cb','Code-barres'],['cmup','Coût unitaire (CMUP)',0,'num'],['tva','TVA (%)',0,'num'],['s','Seuil d\'alerte',0,'num'],
          ['gam','Gamme'],['desc','Description'],['patype','Type prix d\'achat'],['pa','Prix d\'achat',0,'num'],['suivi','Produit suivi en stock'],['mode','Mode de gestion du stock'],
          ['actif','Article actif'],['pub','Publier sur le portail client']],
    fmt:{ref:'30 caractères maximum. Référence existante : la fiche est mise à jour.', cb:'EAN-13 : 13 chiffres. Unique : ni un autre article, ni un conditionnement ne peut l\'utiliser.',
      desc:'Texte libre, notes internes.', u:'Abréviation de Catalogue › Unités.', nature:'Produit simple ou Consigne (un pack se compose dans la fiche article).', ptype:'HT ou TTC.',
      pv:'Nombre strictement positif.', patype:'HT ou TTC (HT par défaut).', pa:'Nombre positif ou nul.', cmup:'Nombre positif ou nul.', tva:'Taux entre 0 et 100.',
      s:'Nombre entier positif ou nul.', suivi:'Oui ou Non (Oui par défaut).', actif:'Oui ou Non (Oui par défaut).', pub:'Oui ou Non (Non par défaut).'},
    chk:v=>{ if(v.ref.length>30) return 'Référence : 30 caractères maximum';
      if(CATS().length && !CATS().some(c=>c.lib===v.cat&&c.actif!==false)) return 'Catégorie inconnue ou inactive : '+v.cat;
      if(!unite(v.u)) return 'Unité de vente inconnue : '+v.u;
      const n=natureDe(v.nature); if(n===null) return 'Nature attendue : Produit simple ou Consigne'; if(n==='pack') return 'Pack : la composition se saisit dans la fiche article (création manuelle)';
      if(!/^(ht|ttc)$/i.test(v.ptype)) return 'Type de prix attendu : HT ou TTC';
      if(!(v.pv>0)) return 'Le prix de vente doit être positif';
      if(v.tva!=null && (v.tva<0||v.tva>100)) return 'TVA : entre 0 et 100 %';
      if(v.cb){ const u=cbUtilise(v.cb, v.ref); if(u) return 'Code-barres déjà utilisé par '+u; }
      if(v.gam && !gamId(v.gam)) return 'Gamme inconnue : '+v.gam;
      if(v.pa!=null && v.pa<0) return 'Prix d\'achat : nombre positif ou nul';
      for(const k of ['suivi','actif','pub']) if(v[k] && ouiNon(v[k])==null) return 'Valeur attendue Oui ou Non : '+v[k];
      if(v.patype && !/^(ht|ttc)$/i.test(v.patype)) return 'Type prix d\'achat attendu : HT ou TTC';
      if(v.mode && !MODES_STK[norm(v.mode)]) return 'Mode de gestion du stock : CMUP, FIFO, LIFO, Lot / numéro de série ou Manuel';
      return ''; },
    find:v=>art(v.ref),
    cree:v=>{ const a={r:v.ref,d:v.des,c:v.cat,u:unite(v.u),pv:0,cmup:v.cmup||0,q:0,s:v.s||0,tva:v.tva!=null?v.tva:20}; DB.articles.push(a); articleFiche(a,v,true); },
    maj:(o,v)=>{ o.d=v.des; o.c=v.cat; o.u=unite(v.u); if(v.cmup!=null) o.cmup=v.cmup; if(v.tva!=null) o.tva=v.tva; if(v.s!=null) o.s=v.s; articleFiche(o,v,false); },
    ex:[{ref:'ART-05001',des:'Thé vert Sahambavy 100 g',cat:'Boissons',u:'U',nature:'Produit simple',ptype:'HT',pv:'6 200',cb:'3760099001122',cmup:'4 300',tva:'20',s:'30'},
        {ref:'ART-05002',des:'Biscuits Gouty 200 g',cat:'Épicerie',u:'U',nature:'Produit simple',ptype:'TTC',pv:'3 360',cmup:'1 900',tva:'20',s:'50'},
        {ref:'ART-00412',des:'Riz Makalioka 25 kg',cat:'Épicerie',u:'SAC',nature:'Produit simple',ptype:'HT',pv:'120 000',tva:'20',s:'20'},
        {ref:'ART-05003',des:'Gel douche 250 ml',cat:'Cosmétique',u:'U',nature:'Produit simple',ptype:'HT',pv:'5 400'},
        {ref:'ART-05004',des:'Coffret café',cat:'Boissons',u:'U',nature:'Pack (prix propre)',ptype:'HT',pv:'45 000'}]},
  tarifs:{lb:'Tarifs', route:'/catalogue/tarifs', key:'ref', toujoursMaj:1,
    cols:[['ref','Référence article',1],['pv','Prix de vente',1,'num'],['type','Type de prix (HT / TTC)',1]],
    chk:v=>{ if(!art(v.ref)) return 'Article inconnu : '+v.ref; if(!(v.pv>0)) return 'Le prix doit être positif';
      if(v.type && !/^(ht|ttc)$/i.test(v.type)) return 'Type de prix attendu : HT ou TTC'; return ''; },
    find:v=>art(v.ref), cree:()=>{},
    maj:(o,v)=>{ const t=(v.type||'HT').toUpperCase(); if(W.artSetPrix) artSetPrix(o,t,v.pv); else { o.pvType=t; o.pv=v.pv; } },
    ex:[['ART-00412','119 500','HT'],['ART-00920','19 500','HT'],['ART-09999','1 000','HT']]},
  stock:{lb:'Stock initial', route:'/stocks/reste-en-stock', key:'ref|dep',
    cols:[['ref','Référence article',1],['dep','Dépôt',1],['q','Quantité',1,'num'],['cu','Coût unitaire',0,'num']],
    chk:v=>{ const a=art(v.ref); if(!a) return 'Article inconnu : '+v.ref; if(a.q===null) return 'Article non stocké (service)';
      if(!DB.depots.some(d=>d.c===v.dep)) return 'Dépôt inconnu : '+v.dep; if(v.q<0) return 'La quantité ne peut pas être négative'; return ''; },
    find:v=>{ const x=(DB.stkDep[v.ref]||{})[v.dep]; return x && x.re ? x : null; },
    cree:v=>stockInit(v), maj:(o,v)=>stockInit(v),
    ex:[['ART-00551','DEP-VENTE','40','4 250'],['ART-02001','DEP-IVATO','60',''],['ART-00412','DEP-VENTE','45',''],['ART-02110','DEP-NORD','100','']]},
  /* Plan comptable : mêmes règles que la saisie d'un compte (ext-compta.js, pcSave) — écrit dans X.pc.rows */
  /* colonnes de la matrice « Plan comptable » (mêmes champs que l'import de Comptabilité, ext-compta.js) */
  plan:{lb:'Plan comptable', route:'/comptabilite/plan-comptable', key:'code', mat:'pc',
    ordre:(a,b)=>a.v.code.length-b.v.code.length || (a.v.code<b.v.code?-1:1),   /* parents créés avant leurs comptes */
    cols:[['code','Code',1],['lib','Libellé',1],['sup','Racine'],['actif','Actif'],['an','Solde AN',0,'num'],['sa','Sans analytique'],['tiers','Tiers'],['imm','Immobilisations'],['let_','Lettrage'],
          ['a0','Axe 1'],['a1','Axe 2'],['a2','Axe 3']],
    chk:(v,cles)=>{ if(X.cmp&&X.cmp.lien) return 'Plan repris de SoftCompta : les comptes se créent dans SoftCompta';
      const niv=PC_NIV[v.code.length]; if(!/^\d+$/.test(v.code)||!niv) return 'Code du compte : 1, 2, 3 ou 6 chiffres (classe, compte principal, divisionnaire, détaillé)';
      if(v.lib.length>150) return 'Libellé : 150 caractères maximum';
      for(const k of PC_ON) if(v[k] && ouiNon(v[k])==null) return 'Valeur attendue Oui ou Non : '+v[k];
      if(niv<4 && (v.an || PC_ON.slice(1).some(k=>ouiNon(v[k])))) return 'Solde AN, Sans analytique, Tiers, Immobilisations, Lettrage et axes : réservés aux comptes détaillés (6 chiffres)';
      if(v.sup && (niv>1 || ['1','2','4','5','6','7'].indexOf(v.sup)<0)) return 'Racine : 1, 2, 4, 5, 6 ou 7, pour une classe uniquement';
      const p=niv>1 ? v.code.slice(0,[0,0,1,2,3][niv]) : ''; if(p && !pcRows().some(r=>r.code===p) && !cles.has(p)) return 'Compte parent '+p+' absent du plan et du fichier';
      return ''; },
    find:v=>pcRows().find(r=>r.code===v.code),
    cree:v=>{ const niv=PC_NIV[v.code.length], R_=pcRows();
      R_.push(Object.assign({code:v.code,lib:v.lib,niv:niv,actif:ouiNon(v.actif)!==false,sup:niv===1?v.sup||v.code:undefined,mvt:false,id:Math.max(0,...R_.map(r=>r.id||0))+1},pcAttr(v,niv)));
      R_.sort((a,b)=>a.code<b.code?-1:a.code>b.code?1:0); },
    maj:(o,v)=>{ o.lib=v.lib; if(v.actif) o.actif=ouiNon(v.actif); if(o.niv===1 && v.sup) o.sup=v.sup; if(o.niv===4 && !o.mvt) Object.assign(o, pcAttr(v,4)); },
    ex:[{code:'708',lib:'Produits des activités annexes',actif:'Oui'},{code:'708100',lib:'Locations diverses',actif:'Oui'},{code:'411100',lib:'Clients grossistes',actif:'Oui',tiers:'Oui',let_:'Oui'},
        {code:'607100',lib:'Achats de marchandises importées',a0:'Oui'},{code:'709100',lib:'Rabais accordés'},{code:'70A',lib:'Compte invalide'}]},
  categories:{lb:'Catégories d\'articles', route:'/catalogue/categories', key:'id',
    cols:[['id','Identifiant',1],['lib','Libellé',1],['gam','Gamme']],
    chk:v=>v.gam && !gamId(v.gam) ? 'Gamme inconnue : '+v.gam : '',
    find:v=>CATS().find(c=>c.id===v.id),
    cree:v=>CATS().push({id:v.id,lib:v.lib,gamme:gamId(v.gam),desc:'',actif:true,arts:0}),
    maj:(o,v)=>{ o.lib=v.lib; if(v.gam){ o.gamme=gamId(v.gam); if(W.catgSyncGamme) catgSyncGamme(o.lib); } },
    ex:[['CAT-010','Cosmétique','Hygiène & beauté'],['CAT-011','Conserves','Riz et céréales'],['CAT-012','Jouets','Jeux']]},
  /* Documents : une ligne par article, regroupées par N° de pièce ; exemples = 2 pièces (dont une sur 2 lignes) puis des pièces en erreur */
  docsAchats:docT('a','Documents d\'achats','/achats/documents',
    rep({num:'1',ty:'BC',d:aujourdhui,tiers:'FRN-000001',ref:'PRO-7781',liv:'21/08/2026',dep:'DEP-RESERVE',coll:'Jean Rakoto',cat:'Achat local',mode:'Chèque'},
      [{art:'ART-00412',q:'12',pu:'98 000'},{art:'ART-00920',q:'6',pu:'18 500',rem:'5'}])
    .concat([{num:'2',ty:'DA',d:aujourdhui,dep:'DEP-RESERVE',notes:'Réassort rentrée',art:'ART-01780',q:'30'},
      {num:'3',ty:'FA',d:aujourdhui,dep:'DEP-RESERVE',art:'ART-00300',q:'4',pu:'0'}])),
  docsStocks:docT('s','Documents de stocks','/stocks/entrees',
    rep({num:'1',ty:'EN',d:aujourdhui,dep:'DEP-VENTE',motif:'Retour de production',ref:'OF-2026-014',collab:'Lova Andry',tq:'36'},
      [{art:'ART-00920',q:'12',cu:'14 800'},{art:'ART-01780',q:'24',cu:'3 600'}])
    .concat([{num:'2',ty:'TR',d:aujourdhui,dep:'DEP-RESERVE',vers:'DEP-IVATO',motif:'Réapprovisionnement du magasin',veh:'1234 TBA',art:'ART-00412',q:'5'},
      {num:'3',ty:'SOR',d:aujourdhui,dep:'DEP-VENTE',motif:'Casse',collab:'Lova Andry',art:'ART-00551',q:'3'}])),
  docsVentes:docT('v','Documents de ventes','/ventes/documents',
    rep({num:'1',ty:'FV',d:aujourdhui,tiers:'CLI-000142',ref:'BC client 2208',ec:'13/09/2026',dep:'DEP-VENTE',coll:'Tiana Randria',remG:'5',mode:'Virement bancaire'},
      [{art:'ART-00412',q:'24',cond:'Boîte de 12'},{art:'ART-00920',q:'10',rem:'2'}])
    .concat([{num:'2',ty:'BCV',d:aujourdhui,tiers:'CLI-000087',dep:'DEP-VENTE',art:'ART-01230',q:'50',pu:'1 500',rem:'2',tht:'73 500'},
      {num:'3',ty:'DV',d:aujourdhui,tiers:'CLI-000999',art:'ART-09999',q:'5'}]))
};

/* ── Matrices (Paramétrage › Matrice, ext-param.js) : chaque type déclare sa matrice à partir de ses colonnes ; modèle, lecture
   du fichier, étapes et boutons « Importer » des listes (ext-docs-import.js) suivent l'ordre, les en-têtes et les colonnes incluses.
   Type → [clé de la matrice, module] ; plan comptable : matrice « pc » déclarée par Paramétrage (mêmes champs que Comptabilité). ── */
const MAT_IMP = {articles:['articles','Articles'], tarifs:['tarifs','Articles'], categories:['categories','Articles'], stock:['stock','Stock'],
  docsStocks:['stocks-docs','Stock'], docsAchats:['achats','Achats'], docsVentes:['ventes','Ventes'], clients:['tiers-clients','Tiers'], fournisseurs:['tiers-fournisseurs','Tiers'], plan:['pc']};
const NAT = {num:'Nombre, sans séparateur de milliers.', mail:'Adresse e-mail valide.', date:'Date au format JJ/MM/AAAA.', maj:'Code, converti en majuscules.'};
const exVal = (t,o,k) => { const v=Array.isArray(o) ? o[t.cols.findIndex(c=>c[0]===k)] : o[k]; return v==null?'':v; };
/* exemples : tableau de valeurs dans l'ordre des colonnes du type, ou objet {clé: valeur} ; rangés dans l'ordre des colonnes C */
const exLignes = (t,C) => t.ex.map(o=>C.map(c=>exVal(t,o,c[0])));
/* colonnes du fichier : c[1] = en-tête de la matrice, c[5] = libellé du champ */
const colsDe = t => matAppliquer(t.mat, t.cols, c=>c[0]).map(x=>Object.assign(x.c.slice(), {1:x.h||x.c[1], 5:x.c[1]}));
const fmtDe = (t,c) => (t.doc?PARTS[c[4]]+' · ':'')+((t.fmt&&t.fmt[c[0]]) || NAT[c[3]] || 'Texte.');
const ex0 = (t,k) => t.ex[0] ? exVal(t,t.ex[0],k) : '';
Object.keys(MAT_IMP).forEach(k=>{ const t=T[k], m=MAT_IMP[k]; t.mat=m[0];
  if(m[1]) matRegistre(t.mat, {module:m[1], lib:t.lb+(t.doc?' (lignes)':''), file:'matrice-'+t.mat, sheet:t.lb.slice(0,31), ligne:t.doc?'ligne d\'article':'ligne',
      telecharger:()=>modele(k), fichier:f=>impImporterFichier(k,f)},
    t.cols.map(c=>({k:c[0], d:c[1], req:!!c[2], f:fmtDe(t,c), e:ex0(t,c[0])})));
  matUsage(t.mat, 'Paramétrage › Imports Excel : '+t.lb); });
/* Colonnes d'un type pour les boutons « Importer » (ext-docs-import.js, catalogue.js) : k code, l en-tête de la matrice, o obligatoire, f format, e exemple, w largeur */
W.impColonnes = k => { const t=T[k]; return colsDe(t).map(c=>({k:c[0], l:c[1], o:!!c[2], f:fmtDe(t,c), e:ex0(t,c[0]), w:Math.min(32,Math.max(12,c[1].length+4))})); };
function stockInit(v){ const a=art(v.ref), sd=DB.stkDep[v.ref]=DB.stkDep[v.ref]||{}, x=sd[v.dep]=sd[v.dep]||{re:0,en:0,so:0,rs:0}, d=v.q-x.re;
  x.re=v.q; if(d) (X.mvt=X.mvt||[]).unshift([aujourdhui.slice(0,5)+' '+hm(),'Stock initial',I.num||'IMP',v.dep,v.ref,d,user()]);
  if(v.cu>0) a.cmup=v.cu; if(v.dep===DB.depot) a.q=v.q; }
const keyOf = (t,v) => t.key.split('|').map(k=>v[k]).join('|');

/* ── Lecture des fichiers ── */
const colIdx = s => s.split('').reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1;
async function lireXlsx(buf){ const u=new Uint8Array(buf), dv=new DataView(buf), td=new TextDecoder();
  let e=u.length-22; while(e>=0 && dv.getUint32(e,true)!==0x06054b50) e--; if(e<0) throw new Error('Fichier Excel illisible (archive .xlsx attendue)');
  const F_={}; let p=dv.getUint32(e+16,true);
  for(let i=0, n=dv.getUint16(e+10,true); i<n; i++){ const nl=dv.getUint16(p+28,true), xl=dv.getUint16(p+30,true), cl=dv.getUint16(p+32,true);
    F_[td.decode(u.subarray(p+46,p+46+nl))]={meth:dv.getUint16(p+10,true), cs:dv.getUint32(p+20,true), lo:dv.getUint32(p+42,true)}; p+=46+nl+xl+cl; }
  const get = async nm => { const f=F_[nm]; if(!f) return ''; const o=f.lo+30+dv.getUint16(f.lo+26,true)+dv.getUint16(f.lo+28,true), d=u.subarray(o,o+f.cs);
    return f.meth===0 ? td.decode(d) : await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
  const sheet=Object.keys(F_).filter(k=>/^xl\/worksheets\/[^/]+\.xml$/.test(k)).sort()[0]; if(!sheet) throw new Error('Aucune feuille trouvée dans le classeur');
  const P=new DOMParser(), x=s=>P.parseFromString(s||'<a/>','application/xml');
  const ss=[...x(await get('xl/sharedStrings.xml')).getElementsByTagName('si')].map(si=>[...si.getElementsByTagName('t')].map(t=>t.textContent).join(''));
  return [...x(await get(sheet)).getElementsByTagName('row')].map(r=>{ const o=[]; let k=0;
    [...r.getElementsByTagName('c')].forEach(c=>{ const ref=(c.getAttribute('r')||'').replace(/\d+/g,''), j=ref?colIdx(ref):k, t=c.getAttribute('t'), v=c.getElementsByTagName('v')[0];
      o[j] = t==='s' ? ss[+v.textContent] : t==='inlineStr' ? c.textContent : v ? v.textContent : ''; k=j+1; });
    return Array.from(o, z=>z==null?'':String(z)); }); }
function lireCsv(txt){ txt=txt.replace(/^﻿/,''); const l1=txt.split(/\r?\n/)[0], sep=[';','\t',','].sort((a,b)=>l1.split(b).length-l1.split(a).length)[0];
  const rows=[]; let row=[], cur='', q=false;
  for(let i=0;i<txt.length;i++){ const c=txt[i];
    if(q){ if(c==='"'){ if(txt[i+1]==='"'){ cur+='"'; i++; } else q=false; } else cur+=c; }
    else if(c==='"') q=true; else if(c===sep){ row.push(cur); cur=''; }
    else if(c==='\n'||c==='\r'){ if(c==='\r'&&txt[i+1]==='\n') i++; row.push(cur); rows.push(row); row=[]; cur=''; }
    else cur+=c; }
  if(cur||row.length){ row.push(cur); rows.push(row); }
  return rows; }
W.impLireCsv = lireCsv;   /* exposé pour le contrôle automatique */
function charger(nom, taille, rows){ rows=rows.filter(r=>r.some(c=>String(c).trim()!==''));
  if(rows.length<2) return toast('Fichier vide','La première ligne doit contenir les en-têtes, suivie d\'au moins une ligne de données','err');
  if(rows.length-1>MAXL) return toast('Fichier trop volumineux',(rows.length-1)+' lignes : '+MAXL+' lignes maximum','err');
  const heads=rows[0].map(h=>String(h).replace(/\*/g,'').trim()), t=T[I.type];
  I.file={nom:nom, taille:taille, heads:heads, rows:rows.slice(1)}; I.map={};
  colsDe(t).forEach(c=>{ const j=heads.findIndex(h=>[c[1],c[5],c[0]].some(x=>norm(h)===norm(x))); if(j>=0) I.map[c[0]]=j; });   /* en-tête de la matrice, libellé ou code du champ */
  I.max=2; I.res=null; I.filtre='tout'; render(); toast('Fichier chargé', nom+' · '+(rows.length-1)+' ligne(s)','ok'); }
W.impFichier = async f => { if(!f) return; const ext=(f.name.split('.').pop()||'').toLowerCase();
  if(f.size>MAXO) return toast('Fichier trop volumineux','5 Mo maximum','err');
  try{ if(ext==='xlsx') charger(f.name, f.size, await lireXlsx(await f.arrayBuffer()));
    else if(ext==='csv'||ext==='txt') charger(f.name, f.size, lireCsv(await f.text()));
    else toast('Format non pris en charge', ext==='xls'?'Enregistrez le classeur au format .xlsx ou .csv (format Excel 97-2003 non lu)':'Formats acceptés : .xlsx ou .csv','err'); }
  catch(e){ toast('Lecture impossible', e.message,'err'); } };
W.impExemple = () => { const t=T[I.type], C=colsDe(t); charger('exemple-'+I.type+'.xlsx', 2048, [C.map(c=>c[1])].concat(exLignes(t,C))); };
/* Fichier choisi depuis un bouton « Importer » (liste, document) ou la fenêtre de la matrice : assistant ouvert sur le type, étape Fichier */
W.impImporterFichier = (k, f) => { Object.assign(I,{tab:'new', type:k, step:2, max:2, file:null, map:{}, res:null}); go(R); impFichier(f); };
W.impMatrice = k => T[k] && T[k].mat;
const telecharger = (nom, lignes) => { const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob(['﻿'+lignes.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download=nom; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000); };
const modele = k => { const t=T[k], C=colsDe(t); telecharger('modele-import-'+k+'.csv', [C.map(c=>c[1]+(c[2]?' *':''))].concat(exLignes(t,C).slice(0,t.nm||2)));
  toast('Modèle téléchargé','modele-import-'+k+'.csv · s\'ouvre dans Excel','ok'); };
W.impModele = () => modele(I.type);

/* ── Contrôle ligne par ligne ── */
function controle(){ const t=T[I.type], F_=I.file, vus={}; if(!F_) return [];
  const jk=I.map[t.key.split('|')[0]], cles=new Set(jk==null?[]:F_.rows.map(r=>String(r[jk]==null?'':r[jk]).trim().toUpperCase()));   /* clés présentes dans le fichier */
  const lbl={}; colsDe(t).forEach(c=>{ lbl[c[0]]=c[1]; });   /* messages : en-têtes de la matrice */
  const L = F_.rows.map((r,i)=>{ const v={}, err=[];
    t.cols.forEach(([k,lb,req,nat])=>{ lb=lbl[k]||lb; const j=I.map[k], raw=j==null?'':String(r[j]==null?'':r[j]).trim();
      if(!raw){ if(req) err.push(lb+' obligatoire'); v[k]=nat==='num'?null:''; return; }
      if(nat==='num'){ const n=nb(raw); if(n==null) err.push(lb+' : nombre attendu ('+raw+')'); v[k]=n; }
      else if(nat==='mail'){ if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(raw)) err.push(lb+' invalide ('+raw+')'); v[k]=raw; }
      else if(nat==='date'){ v[k]=dateFr(raw); if(!v[k]) err.push(lb+' : date JJ/MM/AAAA attendue ('+raw+')'); }
      else v[k]=(nat==='maj'||k==='code'||k==='ref'&&!t.doc||k==='dep'||k==='id') ? raw.toUpperCase() : raw; });
    if(!err.length){ const e=t.chk(v, cles); if(e) err.push(e); }
    if(t.doc) return {n:i+2, v:v, raw:r, st:err.length?'err':'ok', msg:err.join(' · ')};
    const k=keyOf(t,v); if(!err.length){ if(vus[k]) err.push('Doublon dans le fichier (ligne '+vus[k]+')'); else vus[k]=i+2; }
    const ex=!err.length && t.find(v);
    return {n:i+2, v:v, raw:r, st:err.length?'err':ex?(t.toujoursMaj||I.mode==='maj'?'maj':'ign'):'ok', msg:err.join(' · '), o:ex}; });
  return t.doc ? pieces(t, L) : L; }
/* Documents : lignes regroupées par N° de pièce (l.p ; vide = une pièce par ligne). En-tête et pied identiques sur les lignes
   d'une pièce, contrôle de la pièce (N°, stock), une ligne en erreur refuse toute sa pièce ; écart des totaux de contrôle signalé (l.warn). */
function pieces(t, L){ const G={}, ent=colsDe(t).filter(c=>c[4]!=='C'), err=(l,m)=>{ l.st='err'; l.msg=l.msg?l.msg+' · '+m:m; };
  L.forEach(l=>{ l.p=l.v.num||'#'+l.n; (G[l.p]=G[l.p]||[]).push(l); });
  Object.keys(G).forEach(p=>{ const P=G[p], v0=P[0].v;
    P.slice(1).forEach(l=>{ const c=ent.find(c=>txt(l.v[c[0]])!==txt(v0[c[0]])); if(c) err(l, c[1]+' différent de la ligne '+P[0].n+' (même pièce)'); });
    if(!P.some(l=>l.st==='err')){ const e=t.chkP(P.map(l=>l.v)); if(e) P.forEach(l=>err(l, e)); }
    const E=P.find(l=>l.st==='err');
    if(E) P.forEach(l=>{ if(l.st!=='err') err(l, 'Pièce refusée : ligne '+E.n+' en erreur'); });
    else { const w=t.ecart(P.map(l=>l.v)); if(w) P.forEach(l=>{ l.msg=w; l.warn=1; }); } });
  return L; }
const nbP = (L, st) => new Set(L.filter(l=>l.st===st).map(l=>l.p)).size;   /* nombre de pièces d'un statut */

W.impImporter = () => { if(!can('IMPORT_DONNEES')) return toast('Droit insuffisant','Import de données non autorisé','err');
  const t=T[I.type], L=controle(), E=L.filter(l=>l.st==='err');
  I.num='IMP-'+aujourdhui.slice(6,10)+'-'+String(I.seq++).padStart(4,'0');
  const res={num:I.num, n:L.length, cr:0, mj:0, ig:L.filter(l=>l.st==='ign').length, er:E.length, L:L, refuse:I.bloquer&&E.length>0};
  if(!res.refuse && t.doc){ const G={}; L.forEach(l=>{ if(l.st==='ok') (G[l.p]=G[l.p]||[]).push(l.v); });   /* une pièce par N° : P = pièces créées (liens de l'étape 4) */
    res.P=Object.keys(G).sort((a,b)=>!!numDef(G[b][0])-!!numDef(G[a][0])).map(p=>{   /* N° imposés d'abord : la numérotation automatique part après eux */ const d=t.cree(G[p]); return {n:d.n, ty:G[p][0].ty, lg:G[p].length}; });
    res.cr=res.P.length; res.lg=L.filter(l=>l.st==='ok').length; }
  else if(!res.refuse) (t.ordre?L.slice().sort(t.ordre):L).forEach(l=>{ if(l.st==='ok'){ t.cree(l.v); res.cr++; } else if(l.st==='maj'){ t.maj(l.o,l.v); res.mj++; } });
  if(t.doc) res.pe=nbP(L,'err');
  res.st=res.refuse?'Refusé':E.length?'Terminé avec erreurs':'Terminé';
  I.h.unshift({d:aujourdhui+' '+hm(), u:user(), type:t.lb, fic:I.file.nom, n:res.n, cr:res.cr, mj:res.mj, ig:res.ig, er:res.er, st:res.st, num:res.num});
  I.res=res; I.step=4; I.max=4; render();
  toast(res.refuse?'Import refusé':'Import terminé', res.refuse?E.length+' ligne(s) en erreur : aucune donnée importée'
    :t.doc?res.cr+' pièce(s) créée(s) en brouillon · '+res.lg+' ligne(s) · '+res.pe+' pièce(s) refusée(s)'
    :res.cr+' créée(s) · '+res.mj+' mise(s) à jour · '+res.ig+' ignorée(s) · '+res.er+' erreur(s)', res.refuse?'err':E.length?'warn':'ok'); };
/* Pièce créée : écran de la pièce (vente, achat), document de stock ou transfert ouvert dans sa liste */
W.impOuvrir = i => { const p=I.res && I.res.P && I.res.P[i], k=p && STK[p.ty]; if(!p) return;
  if(!k) return go('/document/'+p.n);
  go('/stocks/'+k); if(k==='transferts') trOuvrir(p.n); else sdOuvrir(k, p.n); };
W.impRapport = () => { const r=I.res, t=T[I.type], C=colsDe(t);
  telecharger('rapport-erreurs-'+r.num+'.csv', [['Ligne','Erreur'].concat(C.map(c=>c[1]))]
    .concat(r.L.filter(l=>l.st==='err').map(l=>[l.n,l.msg].concat(C.map(c=>I.map[c[0]]==null?'':l.raw[I.map[c[0]]]))))); };

W.impSet = (k,v) => { I[k]=v; if(k==='type'){ Object.assign(I,{file:null, map:{}, res:null, max:1, step:1}); } render(); };
W.impMap = (k,v) => { if(v==='') delete I.map[k]; else I.map[k]=+v; render(); };
W.impStep = n => { if(n<=I.max && !(n===4&&!I.res)){ I.step=n; render(); } };
W.impSuivant = () => { if(I.step===1){ I.step=2; I.max=Math.max(I.max,2); }
  else if(I.step===2){ if(!I.file) return toast('Aucun fichier','Choisissez un fichier .xlsx ou .csv','err');
    const m=colsDe(T[I.type]).filter(c=>c[2]&&I.map[c[0]]==null); if(m.length) return toast('Colonnes obligatoires manquantes', m.map(c=>c[1]).join(', '),'err');
    I.step=3; I.max=3; }
  render(); };
W.impNouveau = () => { Object.assign(I,{tab:'new', step:1, max:1, file:null, map:{}, res:null}); render(); };

/* ── Écran ── */
(function(){ if(document.getElementById('imp-css')) return; const s=document.createElement('style'); s.id='imp-css'; s.textContent=
  '.imp-bar{display:flex;gap:8px;padding:10px;border:1px solid var(--line);border-radius:10px;margin-bottom:14px;background:var(--surface,#fff)}'
 +'.imp-st{display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap}.imp-st .b{display:inline-flex;align-items:center;gap:8px}'
 +'.imp-n{display:inline-flex;min-width:20px;height:20px;padding:0 4px;box-sizing:border-box;border-radius:10px;align-items:center;justify-content:center;font-size:11px;background:var(--bg-2,#eef0f3);color:var(--ink-2)}'
 +'.imp-st .on{border-color:var(--accent,#1f5eff);box-shadow:0 0 0 1px var(--accent,#1f5eff) inset}.imp-st .on .imp-n,.imp-st .ok .imp-n{background:var(--primary,#1e2a5a);color:#fff}'
 +'.imp-chips{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 14px}.imp-chip{border:1px solid var(--line);border-radius:8px;padding:7px 12px;font-size:13px;font-weight:600;background:var(--bg-2,#f4f6fa)}.imp-chip i{color:var(--danger,#c0392b);font-style:normal}'
 +'.imp-drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:150px;border:2px dashed var(--line);border-radius:12px;cursor:pointer;color:var(--ink-3);text-align:center;padding:16px}'
 +'.imp-drop:hover,.imp-drop.ov{border-color:var(--accent,#1f5eff);background:#f5f8ff}.imp-ft{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:14px}';
  document.head.appendChild(s); })();
const ST = {ok:['À créer','o'], maj:['Mise à jour','i'], ign:['Existe · ignorée','n'], err:['Erreur','d']};

const chips = L => '<div class="imp-chips">'+L.map(c=>'<span class="imp-chip">'+esc(c[1])+(c[2]?' <i>*</i>':'')+'</span>').join('')+'</div>';
function etape1(t){ const C=colsDe(t), req=C.filter(c=>c[2]).length, kc=C.find(c=>c[0]===t.key.split('|')[0])||C[0];
  return '<div class="grid">'+xcard('Que souhaitez-vous importer ?',
      '<div class="f"><label>Type d\'import <span class="req">*</span></label>'+xsel(Object.keys(T).map(k=>[k,T[k].lb]),I.type,'impSet(\'type\',this.value)','260px')+'</div>'
     +'<div class="f" style="margin-top:12px"><label>'+(t.doc?'Pièces importées':'Si une ligne existe déjà (même '+esc(kc[1].toLowerCase())+')')+'</label>'
     +(t.doc?'<input disabled value="'+(t.doc==='s'?'En brouillon (transferts en préparation)':'Créées en brouillon')+'">'
       :t.toujoursMaj?'<input disabled value="Mettre à jour l\'article existant (un tarif porte toujours sur un article existant)">'
       :xsel([['ignore','Ignorer les lignes qui existent déjà'],['maj','Mettre à jour les lignes existantes']],I.mode,'impSet(\'mode\',this.value)','100%'))+'</div>'
     +'<div style="margin-top:12px">'+xchk(I.bloquer,'impSet(\'bloquer\',this.checked)','Bloquer tout l\'import si une ligne est en erreur')+'</div>','c6')
    +xcard('Modèle de fichier','<div class="mini">Colonnes attendues (<span style="color:var(--danger)">*</span> obligatoire) · '+C.length+' colonnes dont '+req+' obligatoire(s)</div>'
     +(t.doc ? Object.keys(PARTS).map(p=>'<div class="mini" style="margin-top:10px"><b>'+PARTS[p]+'</b></div>'+chips(C.filter(c=>c[4]===p))).join('') : chips(C))
     +xbtn('Télécharger le modèle','impModele()','s')+' '+xbtn('Modifier la matrice',"matOuvrir('"+t.mat+"')",'s')
     +'<div class="mini" style="margin-top:12px">Colonnes, ordre et en-têtes : matrice « '+esc(t.lb)+' » (Paramétrage › Matrice), reprise par le modèle et la lecture du fichier. '
     +'Champs obligatoires et contrôles identiques à ceux de la création manuelle (écran '+esc(t.lb)+').</div>'
     +(t.doc?'<div class="mini" style="margin-top:4px">Une ligne du fichier = une ligne d\'article ; les lignes de même N° de pièce forment une pièce, avec l\'en-tête et le pied répétés à l\'identique. '
       +'N° vide : une pièce par ligne ; N° au format du type (ex. '+esc(typesDe(t.doc)[0])+'-2026-000150) : conservé (pièce refusée s\'il est déjà utilisé) ; autre N° (1, 2…) : regroupement, numéro attribué à l\'import. '
       +'Types de pièce : '+esc(typesDe(t.doc).join(', '))+(t.doc==='a'?' ; code fournisseur obligatoire sauf sur une demande d\'achat':t.doc==='s'?' (EN entrée, SOR sortie, TR transfert)':'')
       +'. Prix vides : prix proposés comme en saisie ; totaux de contrôle : un écart est signalé.</div>':'')
     +'<div class="mini" style="margin-top:4px">Format .xlsx ou .csv · 5 Mo et '+F(MAXL)+' lignes maximum · première ligne = en-têtes de colonnes.</div>','c6')+'</div>'
    +'<div class="imp-ft"><span></span>'+xbtn('Suivant →','impSuivant()','p')+'</div>'; }

function etape2(t){ const F_=I.file;
  const zone='<label class="imp-drop" ondragover="event.preventDefault();this.classList.add(\'ov\')" ondragleave="this.classList.remove(\'ov\')" ondrop="event.preventDefault();this.classList.remove(\'ov\');impFichier(event.dataTransfer.files[0])">'
    +'<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m0 0-4 4m4-4 4 4M4 20h16"/></svg>'
    +'<b style="color:var(--ink)">'+(F_?'Remplacer le fichier':'Glisser le fichier ici ou cliquer pour le choisir')+'</b><span class="mini">'+esc(t.lb)+' · .xlsx ou .csv · 5 Mo maximum</span>'
    +'<input type="file" accept=".xlsx,.xls,.csv" style="display:none" onchange="impFichier(this.files[0]);this.value=\'\'"></label>'
    +'<div style="margin-top:10px">'+xbtn('Utiliser le fichier d\'exemple','impExemple()','s')+' <span class="mini">données de démonstration, avec quelques lignes volontairement en erreur</span></div>';
  const corr=!F_?'':xcard('Correspondance des colonnes','<div class="mini" style="margin-bottom:8px">'+esc(F_.nom)+' · '+F(Math.max(1,Math.round(F_.taille/1024)))+' Ko · '+F_.rows.length+' ligne(s) de données · '+F_.heads.length+' colonne(s)</div>'
    +xtable(['Champ SoftShop','Colonne du fichier','Exemple (1re ligne)'],colsDe(t).map(([k,lb,req])=>{ const j=I.map[k];
      return ['<b>'+esc(lb)+'</b>'+(req?' <span class="req">*</span>':''),
        '<select onchange="impMap(\''+k+'\',this.value)" style="width:240px'+(req&&j==null?';border-color:var(--danger)':'')+'"><option value="">— Non importée —</option>'
          +F_.heads.map((h,i)=>'<option value="'+i+'"'+(j===i?' selected':'')+'>'+esc(h||'Colonne '+(i+1))+'</option>').join('')+'</select>',
        j==null?'<span class="mini">—</span>':esc(String(F_.rows[0][j]==null?'':F_.rows[0][j]))]; })),'c12');
  return '<div class="grid">'+xcard('Fichier à importer',zone,'c12')+corr+'</div>'
    +'<div class="imp-ft">'+xbtn('← Précédent','impStep(1)','s')+xbtn('Suivant →','impSuivant()','p')+'</div>'; }

function etape3(t){ const L=controle(), c=k=>L.filter(l=>l.st===k).length, E=c('err'), imp=c('ok')+c('maj'), bloq=I.bloquer&&E>0;
  const V=I.filtre==='tout'?L:L.filter(l=>l.st===I.filtre), C=colsDe(t), cols=t.vue?C.filter(c=>t.vue.indexOf(c[0])>=0):C;   /* documents : colonnes principales */
  return '<div class="grid">'+xkpi('Lignes lues',L.length,'',esc(I.file.nom))
      +(t.doc?xkpi('Pièces à créer',nbP(L,'ok'),'',c('ok')+' ligne(s) · en brouillon')+xkpi('Écarts de contrôle',new Set(L.filter(l=>l.warn).map(l=>l.p)).size,'','pièce(s) · totaux du pied')
        +xkpi('Pièces refusées',nbP(L,'err'),'',E+' ligne(s) en erreur')
      :xkpi('À créer',c('ok'),'','nouvelles fiches')+xkpi('Existantes',c('maj')+c('ign'),'',c('maj')+' mise(s) à jour · '+c('ign')+' ignorée(s)')+xkpi('En erreur',E,'',E?'non importées':'aucune'))
    +xcard('Contrôle des lignes',
      '<div class="filters" style="margin-bottom:10px">'+xsel([['tout','Toutes les lignes'],['err','Erreurs'],['ok','À créer']].concat(t.doc?[]:[['maj','Mises à jour'],['ign','Ignorées']]),I.filtre,'impSet(\'filtre\',this.value)','200px')+'</div>'
      +(V.length?xtable(['>Ligne'].concat(t.doc?['Pièce']:[],cols.map(c=>c[1]),['Statut','Message']),V.slice(0,300).map(l=>[l.n].concat(t.doc?[l.p[0]==='#'?'<span class="mini">auto</span>':esc(l.p)]:[],
        cols.map(c=>{ const x=l.v[c[0]]; return x==null||x===''?'<span class="mini">—</span>':esc(c[3]==='num'?F(x):x); }),
        [xb(ST[l.st][0],ST[l.st][1]),'<span class="mini"'+(l.st==='err'?' style="color:var(--danger)"':l.warn?' style="color:var(--warn)"':'')+'>'+esc(l.msg)+'</span>'])),
        '<span>'+Math.min(V.length,300)+' ligne(s) affichée(s) sur '+V.length+'</span>'):'<div class="mini">Aucune ligne pour ce filtre.</div>'),'c12')+'</div>'
    +(bloq?xnote(E+' ligne(s) en erreur et l\'option « Bloquer tout l\'import si une ligne est en erreur » est cochée : corrigez le fichier ou décochez l\'option.','w')
      :E?xnote(t.doc?'Les pièces en erreur ne seront pas importées : une ligne en erreur refuse toute sa pièce. Le rapport d\'erreurs sera téléchargeable à la fin.'
        :'Les lignes en erreur ne seront pas importées. Le rapport d\'erreurs sera téléchargeable à la fin.','i'):'')
    +'<div class="imp-ft">'+xbtn('← Précédent','impStep(2)','s')
    +'<button class="b b-p"'+(bloq||!imp||!can('IMPORT_DONNEES')?' disabled':'')+' onclick="impImporter()">Importer '+(t.doc?nbP(L,'ok')+' pièce(s)':imp+' ligne(s)')+'</button></div>'; }

function etape4(t){ const r=I.res;
  return '<div class="grid">'+(t.doc
      ?xkpi('Pièces créées',r.cr,'','en brouillon')+xkpi('Lignes importées',r.lg||0,'','lignes d\'articles')+xkpi('Pièces refusées',r.pe,'','non importées')+xkpi('Erreurs',r.er,'','lignes non importées')
      :xkpi('Créées',r.cr,'',esc(t.lb.toLowerCase()))+xkpi('Mises à jour',r.mj,'','fiches existantes')+xkpi('Ignorées',r.ig,'','déjà existantes')+xkpi('Erreurs',r.er,'','lignes non importées'))
    +(r.P&&r.P.length?xcard('Pièces créées',xtable(['N° de pièce','Type de pièce','>Lignes',''],r.P.map((p,i)=>[esc(p.n),esc(p.ty),p.lg,xbtn('Ouvrir','impOuvrir('+i+')','s',1)])),'c12'):'')+'</div>'
    +xnote(r.refuse?'Import <b>'+r.num+'</b> refusé : des lignes sont en erreur et l\'option de blocage est active. Aucune donnée n\'a été importée.'
      :'Import <b>'+r.num+'</b> '+(r.er?'terminé avec erreurs':'terminé')+' : '+(t.doc?r.cr+' pièce(s) créée(s) en brouillon ('+(r.lg||0)+' ligne(s))':r.cr+' création(s), '+r.mj+' mise(s) à jour')+'. Inscrit dans l\'historique des imports.', r.refuse||r.er?'w':'i')
    +'<div class="imp-ft"><span>'+(SCR[t.route]?xbtn('Voir : '+t.lb,"go('"+t.route+"')",'s')+' ':'')+(r.er?xbtn('Télécharger le rapport d\'erreurs','impRapport()','s'):'')+'</span>'+xbtn('Nouvel import','impNouveau()','p')+'</div>'; }

xscr(R, 'Imports Excel', ['Paramétrage','Imports Excel'], 'IMPORT_DONNEES', ()=>{
  const t=T[I.type], onglets='<div class="imp-bar"><button class="b '+(I.tab==='new'?'b-p':'b-s')+'" onclick="impSet(\'tab\',\'new\')">Nouvel import</button>'
    +'<button class="b '+(I.tab==='hist'?'b-p':'b-s')+'" onclick="impSet(\'tab\',\'hist\')">Historique <span class="imp-n" style="margin-left:6px">'+I.h.length+'</span></button></div>';
  if(I.tab==='hist') return onglets+xgrid(xcard('Historique des imports',xtable(['Date','Utilisateur','Type','Fichier','>Lignes','>Créées','>Mises à jour','>Ignorées','>Erreurs','Statut'],
    I.h.map(h=>[esc(h.d),esc(h.u),esc(h.type),esc(h.fic)+(h.num?'<div class="mini">'+h.num+'</div>':''),h.n,h.cr,h.mj,h.ig,h.er,xb(h.st,h.st==='Terminé'?'o':h.st==='Refusé'?'d':'w')])),'c12'));
  const lb=['Type et modèle','Fichier','Contrôle','Résultat'];
  const steps='<div class="imp-st">'+lb.map((l,i)=>{ const n=i+1, dispo=n<=I.max&&!(n===4&&!I.res);
    return '<button class="b b-s'+(I.step===n?' on':dispo?' ok':'')+'"'+(dispo?'':' disabled')+' onclick="impStep('+n+')"><span class="imp-n">'+n+'</span>'+l+'</button>'; }).join('')+'</div>';
  return onglets+steps+(I.step===1?etape1(t):I.step===2?etape2(t):I.step===3?etape3(t):etape4(t));
},{sub:'Import de données depuis Excel ou CSV : clients, fournisseurs, articles, tarifs, stock initial, plan comptable, catégories et documents d\'achats, de stocks et de ventes'});
})();
