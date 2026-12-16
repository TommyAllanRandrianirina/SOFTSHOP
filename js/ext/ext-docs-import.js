/* ══════════════════════════════════════════════════════════════════
   IMPORT EXCEL DES DOCUMENTS (ACHAT, VENTE, STOCK) ET DES RÉFÉRENTIELS
   • Bouton « Importer » placé avant « Exporter » sur les listes de documents (Achats, Ventes),
     et après « Nouvelle entrée / sortie » ou « Nouveau transfert » sur Stocks › Entrées, Sorties et Transferts
     (pas de bouton Exporter).
   • Référentiels : Dépôts et Plan comptable (avant « Exporter », dans la page ; le plan comptable garde son
     traitement réel du fichier, à la place de l'ancien bouton « Importer Excel »), Sites, Consommateurs, Services,
     Clients, Fournisseurs, Véhicules et Conducteurs (après le bouton de création).
   • Même fenêtre que l'import des articles (importModalHtml, catalogue.js) : colonnes, obligatoires,
     format, exemple, recherche ; en plus, une case par colonne pour composer le modèle.
   • « Télécharger le modèle Excel » (importXlsx, catalogue.js) : feuille de saisie avec les seules colonnes
     cochées (obligatoires toujours incluses), en-têtes figés, listes déroulantes (feuille « Listes »).
     L'utilisateur complète les lignes sans toucher aux noms de colonnes.
   • Documents : une ligne du fichier = une ligne d'article ; les lignes d'un même N° de pièce forment un document,
     créé en brouillon. Référentiels : une ligne = une fiche ; une fiche existante est mise à jour.
   • Colonnes, ordre et en-têtes : matrice de Paramétrage › Matrice (une définition par matrice). Documents, clients et
     fournisseurs : colonnes et import réel de Paramétrage › Imports Excel (ext-imports.js), qui reçoit le fichier choisi.
   Chargé après les écrans concernés (listes de documents, ext-depots.js, ext-param.js, ext-collaborateurs.js,
   ext-compta.js, ext-tiers.js, ext-flotte.js) et après ext-imports.js (colonnes et import des documents et des tiers).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
if(typeof importModalHtml!=='function') return;
const DI = {open:false, k:'', choix:{}};   /* choix[route] = {nom de colonne: false} : colonnes écartées du modèle */

/* ── Écrans concernés : route → domaine (vente, achat, stock) et type de pièce ── */
const ECRANS = {};
const TV = (W.DV_API||{}).TYPES || {}, TA = (W.DA_API||{}).TYPES || {};
Object.keys(TV).forEach(ty=>{ ECRANS[TV[ty].liste] = {dom:'vente', ty:ty}; });
Object.keys(TA).forEach(ty=>{ ECRANS[TA[ty].liste] = {dom:'achat', ty:ty}; });
ECRANS['/ventes/documents'] = {dom:'vente', ty:''};
ECRANS['/achats/documents'] = {dom:'achat', ty:''};
ECRANS['/stocks/entrees'] = {dom:'stock', k:'entrees'};
ECRANS['/stocks/sorties'] = {dom:'stock', k:'sorties'};
ECRANS['/stocks/transferts'] = {dom:'stock', k:'transferts'};

/* ── Référentiels : une ligne du fichier = une fiche ; une fiche existante (même code, nom ou immatriculation) est mise à jour.
   place : 'acts' = après le premier bouton de la barre d'actions ; 'page' = avant « Exporter » dans la page (dépôts, plan comptable).
   fichier (facultatif) : traitement réel du fichier choisi (plan comptable : import de ext-compta.js). ── */
const OUI = ['Oui','Non'];
const ouiNon = (lib, def, w) => ({l:lib, o:false, f:'Oui ou Non ('+def+' par défaut).', e:def, v:'oui', w:w||14});
const tiersL = cli => () => ({
  grille: X.txRef ? X.txRef.grilles() : [],
  cpt:    typeof CAT_COMPTABLES!=='undefined' ? CAT_COMPTABLES.filter(c=>c.domaine==='Vente' && c.actif!==false).map(c=>c.lib) : [],
  mode:   X.txRef ? X.txRef.modes : [],
  coll:   X.txRef ? X.txRef.collectifs(cli?'Client':'Fournisseur').map(r=>r.code) : [],
  lang:   ['FR','MG','EN'], oui:OUI });
const REFS = {
  '/parametrage/depots': {place:'page', fiche:'dépôt', cle:'un code existant met à jour le dépôt',
    note:'Contrôles à l\'import : code de 3 à 20 caractères (lettres, chiffres, tirets), unique ; site existant ; catégorie comptable stock obligatoire. '
      +'Le WMS ne s\'active pas si un code d\'emplacement existe déjà dans un autre dépôt ; il ne se désactive pas si un emplacement contient du stock.',
    L:()=>({site:uniq([DB.site].concat(DB.depots.map(d=>d.site))), tdep:X.depTypes||[], cs:W.ccatStock ? W.ccatStock().map(c=>c.id) : [], oui:OUI}),
    cols:(L, liste)=>[
      {l:'Code', o:true, f:'3 à 20 caractères : lettres, chiffres, tirets (enregistré en majuscules). Code existant : le dépôt est mis à jour.', e:'DEP-NORD', w:16},
      {l:'Libellé', o:true, f:'Texte.', e:'Réserve nord', w:26},
      {l:'Site', o:true, f:'Site de Paramétrage › Sites. '+liste('site'), e:L.site[0]||'', v:'site', w:18},
      {l:'Type', o:true, f:liste('tdep'), e:L.tdep[0]||'', v:'tdep', w:16},
      {l:'Catégorie comptable stock', o:true, f:'Catégorie du domaine Stock (Comptabilité › Catégories comptables). '+liste('cs'), e:L.cs[0]||'', v:'cs', w:24},
      ouiNon('Dépôt actif', 'Oui'),
      ouiNon('Géré par le WMS', 'Non', 18)]},
  '/parametrage/sites': {place:'acts', fiche:'site', cle:'un code existant met à jour le site',
    note:()=>'Contrôles à l\'import : code de 20 caractères maximum (enregistré en majuscules), unique ; libellé et ville obligatoires. Les sites importés sont rattachés au projet actif ('+X.projActif+').',
    L:()=>({oui:OUI}),
    cols:()=>[
      {l:'Code', o:true, f:'20 caractères maximum, enregistré en majuscules. Code existant : le site est mis à jour.', e:'MJN', w:12},
      {l:'Libellé', o:true, f:'Texte.', e:'SITE MAHAJANGA', w:26},
      {l:'Ville', o:true, f:'Enregistrée en majuscules.', e:'MAHAJANGA', w:20},
      {l:'Adresse', o:false, f:'Texte.', e:'', w:30},
      ouiNon('Site actif', 'Oui')]},
  '/parametrage/collaborateurs': {place:'acts', fiche:'consommateur', cle:'un code existant met à jour le consommateur',
    note:'Contrôles à l\'import : code consommateur obligatoire et unique (20 caractères maximum, enregistré en majuscules) ; nom unique ; identifiant d\'application mobile unique (vide : déduit du nom). Interne : au moins un type, ou « Simple ». '
      +'Externe : type obligatoire, et précision pour « Autres ». Chauffeur ou Livreur : date de validité du permis obligatoire (fiche Logistique › Conducteurs créée). Le compte d\'accès Shop s\'affecte ensuite sur la fiche.',
    L:()=>{ const R = X.colRef||{types:[], nat:{}, typesC:[]};
      return {svc:(X.svc||[]).filter(s=>s.actif!==false).map(s=>s.n), nat:Object.keys(R.nat).map(k=>R.nat[k]), ctype:R.types.map(t=>t[1]).concat('Simple'),
        typesC:R.typesC, csite:X.fliRef ? X.fliRef.sites : [], oui:OUI}; },
    cols:(L, liste)=>[
      {l:'Code consommateur', o:true, f:'Obligatoire et unique. 20 caractères maximum : lettres, chiffres, point, tiret ou barre oblique. Enregistré en majuscules ; code existant : le consommateur est mis à jour.', e:'CON-0019', w:20},
      {l:'Nom', o:true, f:'Nom unique. Nom existant : le consommateur est mis à jour.', e:'Hery Rakoto', w:24},
      {l:'Identifiant application mobile', o:false, f:'Unique. Vide : déduit du nom.', e:'', w:22},
      {l:'Téléphone', o:false, f:'Texte.', e:'', w:16},
      {l:'Service', o:false, f:'Service de Paramétrage › Services. '+liste('svc'), e:L.svc[0]||'', v:'svc', w:24},
      {l:'Nature', o:true, f:liste('nat'), e:L.nat[0]||'', v:'nat', w:22},
      {l:'Types', o:false, f:'Consommateur interne : un ou plusieurs types séparés par « ; » parmi '+L.ctype.join(' ; ')+' (« Simple » exclut les autres).', e:'Livreur', w:24},
      {l:'Type externe', o:false, f:'Consommateur externe : '+L.typesC.join(' ; ')+'.', e:'', v:'typesC', w:18},
      {l:'Préciser le type', o:false, f:'Obligatoire pour le type externe « Autres ».', e:'', w:22},
      ouiNon('Actif', 'Oui'),
      {l:'Matricule', o:false, f:'Chauffeur ou Livreur.', e:'', w:14},
      {l:'Site du conducteur', o:false, f:'Chauffeur ou Livreur. '+liste('csite'), e:'', v:'csite', w:18},
      {l:'Catégories de permis', o:false, f:'Chauffeur ou Livreur (B par défaut).', e:'', w:16},
      {l:'Permis valide jusqu\'au', o:false, f:'Chauffeur ou Livreur : obligatoire, au format JJ/MM/AAAA.', e:'', w:18}]},
  '/parametrage/services': {place:'acts', fiche:'service', cle:'un code existant met à jour le service',
    note:'Contrôles à l\'import : code (enregistré en majuscules) et libellé obligatoires et uniques. Le code d\'un service utilisé par des consommateurs ne change pas.',
    L:()=>({oui:OUI}),
    cols:()=>[
      {l:'Code', o:true, f:'Enregistré en majuscules. Code existant : le service est mis à jour.', e:'QUA', w:12},
      {l:'Libellé', o:true, f:'Unique.', e:'Qualité', w:26},
      ouiNon('Actif', 'Oui')]},
  '/comptabilite/plan-comptable': {place:'page', fiche:'compte', cle:'un code existant met à jour le compte',
    fichier:f => W.cmpImportFichier ? W.cmpImportFichier('pc', f) : null,
    note:'Contrôles à l\'import : le niveau est déduit de la longueur du code ; le niveau supérieur doit exister (dans le plan ou dans le fichier), ex. 625100 exige 625. '
      +'Un compte mouvementé garde ses comportements. Le résultat (créés, mis à jour, rejetés) est conservé dans l\'historique des imports.',
    L:()=>({racine:['1','2','4','5','6','7'], oui:OUI}),
    cols:()=>[
      {l:'Code', o:true, f:'Chiffres uniquement : 1 (classe), 2 (compte principal), 3 (divisionnaire) ou 6 chiffres (compte détaillé).', e:'625100', w:12},
      {l:'Libellé', o:true, f:'150 caractères maximum.', e:'Frais de déplacement', w:34},
      {l:'Racine', o:false, f:'Classes (1 chiffre) uniquement : 1, 2, 4, 5, 6 ou 7 (par défaut = le code de la classe).', e:'', v:'racine', w:10},
      ouiNon('Actif', 'Oui', 10),
      {l:'Solde AN', o:false, f:'Comptes à 6 chiffres : nombre (0 par défaut).', e:'0', w:12},
      ouiNon('Sans analytique', 'Non', 16),
      ouiNon('Tiers', 'Non', 10),
      ouiNon('Immobilisations', 'Non', 16),
      ouiNon('Lettrage', 'Non', 12),
      ouiNon('Axe 1', 'Non', 10),
      ouiNon('Axe 2', 'Non', 10),
      ouiNon('Axe 3', 'Non', 10)]},
  '/tiers/clients': {place:'acts', fiche:'client', cle:'un code existant met à jour la fiche', L:tiersL(true), imp:'clients',
    note:'Contrôles à l\'import (TIE-06) : code unique ; un tiers portant déjà le même nom, NIF ou téléphone est signalé comme doublon et la ligne est refusée ; e-mails vérifiés ; compte collectif 411 obligatoire. '
      +'Shop lié à SoftCompta : les clients sont envoyés à SoftCompta.'},
  '/tiers/fournisseurs': {place:'acts', fiche:'fournisseur', cle:'un code existant met à jour la fiche', L:tiersL(false), imp:'fournisseurs',
    note:'Contrôles à l\'import (TIE-06) : code unique ; un tiers portant déjà le même nom, NIF ou téléphone est signalé comme doublon et la ligne est refusée ; e-mails vérifiés ; compte collectif 401 obligatoire. '
      +'Shop lié à SoftCompta : les fournisseurs sont envoyés à SoftCompta.'},
  '/logistique/vehicules': {place:'acts', fiche:'véhicule', cle:'une immatriculation existante met à jour le véhicule',
    note:'Contrôles à l\'import : immatriculation unique ; capacités en kg et en m³ strictement positives. Véhicule lié à FLEET : seules les informations propres à SOFTSHOP '
      +'(capacités, dépôt de rattachement, zones) sont mises à jour.',
    L:()=>{ const R = X.fliRef||{types:[], ener:[], sites:[], serv:[], st:[]};
      return {vtype:R.types, ener:R.ener, csite:R.sites, serv:R.serv, vst:R.st, depn:DB.depots.map(d=>d.n),
        cond:(X.col||[]).filter(c=>(c.f||[]).some(t=>t==='Chauffeur'||t==='Livreur')).map(c=>c.n)}; },
    cols:(L, liste)=>[
      {l:'Immatriculation', o:true, f:'Unique. Immatriculation existante : le véhicule est mis à jour.', e:'1234 TBA', w:16},
      {l:'Marque', o:false, f:'Texte.', e:'Toyota', w:14},
      {l:'Modèle', o:false, f:'Vide : le type.', e:'Hilux', w:14},
      {l:'Type', o:true, f:liste('vtype'), e:L.vtype[0]||'', v:'vtype', w:16},
      {l:'Énergie', o:false, f:liste('ener'), e:L.ener[0]||'', v:'ener', w:12},
      {l:'Année', o:false, f:'Nombre.', e:'2022', w:10},
      {l:'Site', o:false, f:liste('csite'), e:L.csite[0]||'', v:'csite', w:16},
      {l:'Service', o:false, f:liste('serv'), e:'Logistique', v:'serv', w:16},
      {l:'Conducteur', o:false, f:'Consommateur Chauffeur ou Livreur. '+liste('cond'), e:'', v:'cond', w:22},
      {l:'Kilométrage', o:false, f:'Nombre positif ou nul.', e:'0', w:12},
      {l:'Statut', o:false, f:'Disponible par défaut. '+liste('vst'), e:L.vst[0]||'', v:'vst', w:16},
      {l:'Capacité (kg)', o:true, f:'Nombre strictement positif.', e:'1000', w:14},
      {l:'Capacité (m³)', o:true, f:'Nombre strictement positif.', e:'6', w:14},
      {l:'Dépôt de rattachement', o:false, f:liste('depn'), e:L.depn[0]||'', v:'depn', w:24},
      {l:'Zones desservies', o:false, f:'Noms de Logistique › Zones et circuits séparés par « ; ». Vide : toutes les zones.', e:'', w:30}]},
  '/logistique/conducteurs': {place:'acts', fiche:'conducteur', cle:'un nom existant met à jour le conducteur',
    note:'Contrôles à l\'import : nom unique ; date de validité du permis obligatoire. Le conducteur est créé comme consommateur de type Chauffeur (Paramétrage › Consommateurs). '
      +'Conducteur lié à FLEET : identité et permis restent ceux de FLEET.',
    L:()=>({csite:X.fliRef ? X.fliRef.sites : []}),
    cols:(L, liste)=>[
      {l:'Nom', o:true, f:'Unique. Nom existant : le conducteur est mis à jour.', e:'Tiana Rabe', w:24},
      {l:'Matricule', o:false, f:'Texte.', e:'', w:14},
      {l:'Téléphone', o:false, f:'Texte.', e:'', w:16},
      {l:'Site', o:false, f:liste('csite'), e:L.csite[0]||'', v:'csite', w:16},
      {l:'Catégories de permis', o:false, f:'B par défaut.', e:'B', w:16},
      {l:'Permis valide jusqu\'au', o:true, f:'Date au format JJ/MM/AAAA.', e:'31/12/2027', w:18}]}
};
Object.keys(REFS).forEach(k=>{ ECRANS[k] = {dom:'ref', k:k}; });

/* ── Listes de valeurs acceptées (reprises du paramétrage et des fiches) ── */
const uniq = a => [...new Set(a.filter(Boolean))];
function listes(e){
  if(e.dom==='ref') return REFS[e.k].L();
  const V = e.dom==='vente', T = V ? TV : TA;
  const cats = typeof CAT_COMPTABLES!=='undefined' ? CAT_COMPTABLES.filter(c=>c.domaine===(V?'Vente':'Achat') && c.actif!==false).map(c=>c.lib) : [];
  const devs = typeof devisesSaisie==='function' ? [devPrincipale().code].concat(devisesSaisie().map(x=>x.code)) : (X.dev ? Object.keys(X.dev) : []);
  return {
    type:  e.dom==='stock' ? Object.keys(TY_STK).map(x=>TY_STK[x]) : Object.keys(T),   /* codes des types de pièce */
    tiers: DB.tiers.filter(t=>t.t===(V?'C':'F')).map(t=>t.c),
    site:  uniq(DB.depots.map(d=>d.site)),
    dep:   DB.depots.filter(d=>d.actif!==false).map(d=>d.c),
    cpt:   cats,
    dev:   devs,
    art:   (e.dom==='stock' ? ARTS().filter(a=>a.q!==null) : ARTS()).map(a=>a.r),
    /* motifs du type de document (X.sd.K, ext-stock-docs.js ; X.trMotifs, ext-transferts.js) ; à défaut, ceux des documents existants */
    motif: e.dom!=='stock' ? [] : e.k==='transferts' ? (X.trMotifs || uniq((X.tr||[]).map(t=>t.motif)))
      : !X.sd ? [] : X.sd.K ? X.sd.K[e.k].motifs : uniq((X.sd.docs[e.k]||[]).map(d=>d.motif)),
    conso: (X.col||[]).filter(c=>c.actif!==false).map(c=>c.n)
  };
}
const TITRES = {type:'Types de document', tiers:'Codes tiers', site:'Sites', dep:'Dépôts', cpt:'Catégories comptables', dev:'Devises',
  art:'Articles', motif:'Motifs', conso:'Consommateurs', tdep:'Types de dépôt', cs:'Catégories comptables stock', svc:'Services', nat:'Natures',
  typesC:'Types externes', csite:'Sites', grille:'Grilles tarifaires', mode:'Modes de règlement', coll:'Comptes collectifs',
  vtype:'Types de véhicule', ener:'Énergies', serv:'Services', vst:'Statuts', depn:'Dépôts', cond:'Conducteurs'};
/* listes absentes de TITRES (Oui/Non, langues, racines) : liste déroulante en ligne dans le modèle */

/* ── Colonnes du modèle (l = nom de colonne, ne pas modifier dans le fichier ; v = liste de valeurs) ──
   Une seule définition par matrice (Paramétrage › Matrice) : documents, clients et fournisseurs = colonnes du type de Paramétrage › Imports Excel
   (impColonnes, ext-imports.js), le fichier choisi y est importé ; autres référentiels = colonnes ci-dessus, rangées et renommées par leur matrice. */
const IMP = {vente:'docsVentes', achat:'docsAchats', stock:'docsStocks'};   /* type de l'assistant d'import */
const TY_STK = {entrees:'EN', sorties:'SOR', transferts:'TR'};             /* type de pièce proposé en exemple */
const impDe = e => e.dom==='ref' ? REFS[e.k].imp : IMP[e.dom];
/* colonne de l'assistant → liste de valeurs du modèle (feuille « Listes » ou liste déroulante) */
const VL = {ty:'type', tiers:'tiers', site:'site', dep:'dep', vers:'dep', cat:'cpt', dev:'dev', art:'art', motif:'motif', collab:'conso',
  grille:'grille', mode:'mode', coll:'coll', lang:'lang', actif:'oui'};
const listeDe = L => k => !L[k].length ? '' : L[k].length>8 ? 'Liste déroulante du modèle (feuille « Listes »).' : 'Une valeur parmi : '+L[k].join(' ; ')+'.';
function colonnes(e){
  const L = listes(e), liste = listeDe(L), ik = impDe(e);
  if(ik) return impColonnes(ik).map(c=>{ const v = L[VL[c.k]] ? VL[c.k] : undefined;
    return {k:c.k, l:c.l, o:c.o, f:c.f+(v && liste(v) ? ' '+liste(v) : ''), e:c.k==='ty' && (e.ty||TY_STK[e.k]) || c.e, v:v, w:c.w}; });
  const r = REFS[e.k];
  return matAppliquer(r.mat, r.cols(L, liste), c=>c.l).map(x=>Object.assign({}, x.c, {l:x.h||x.c.l}));
}
const retenues = k => colonnes(ECRANS[k]).filter(c=>c.o || (DI.choix[k]||{})[c.l]!==false);
const titre = k => (SCR[k] && SCR[k].t) || 'Documents';
const noteDe = k => { const n = REFS[k].note; return typeof n==='function' ? n() : n; };
const nomFichier = k => 'modele_import_'+titre(k).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')+'.xlsx';

/* ── Actions ── */
W.docImportOpen  = k => { DI.open = true; DI.k = k; DI.choix[k] = DI.choix[k] || {}; render(); };
W.docImportClose = () => { DI.open = false; render(); };
/* Case cochée / décochée : pas de re-render (la liste garde sa position), compteur mis à jour */
W.docImportChoix = (i, on) => { const c = colonnes(ECRANS[DI.k])[i]; if(!c || c.o) return;
  if(on) delete DI.choix[DI.k][c.l]; else DI.choix[DI.k][c.l] = false;
  const n = document.getElementById('doc-import-ret'); if(n) n.textContent = retenues(DI.k).length+' retenue(s) dans le modèle'; };
W.docImportModele = () => { const k = DI.k, cols = retenues(k), L = listes(ECRANS[k]);
  const cles = Object.keys(TITRES).filter(x=>L[x] && L[x].length && cols.some(c=>c.v===x));
  importTelecharger(importXlsx({feuille:titre(k).slice(0,31), cols:cols, L:L, cles:cles, titres:TITRES}), nomFichier(k)); };
W.docImportFichier = inp => { const f = inp.files && inp.files[0]; if(!f) return;
  if(!/\.(xlsx|xls|csv)$/i.test(f.name)){ toast('Erreur','Format non pris en charge : utilisez un fichier .xlsx ou .csv'); inp.value=''; return; }
  const k = DI.k, t = titre(k), ref = REFS[k]; DI.open = false; render();
  if(ref && ref.fichier) return ref.fichier(f);
  const ik = impDe(ECRANS[k]); if(ik) return impImporterFichier(ik, f);   /* import réel : assistant Imports Excel, étape Fichier */
  toast('Import — '+t,'Fichier « '+f.name+' » reçu : contrôle des colonnes et des '+(ref?'doublons':'lignes')+' en cours ; '
    +(ref?'une ligne = une fiche '+ref.fiche+', '+ref.cle+'.':k==='/stocks/transferts'?'les transferts sont créés en préparation.':'les documents sont créés en brouillon.'),'ok'); };

function fenetre(k){
  const e = ECRANS[k], ref = REFS[k];
  return importModalHtml({pre:'doc', titre:'Importer — '+titre(k), cols:colonnes(e), choix:DI.choix[k], choisir:'docImportChoix',
    intro:'Le fichier (Excel .xlsx ou CSV) doit comporter une première ligne d\'en-têtes avec les colonnes ci-dessous. Cochez les colonnes à reprendre puis téléchargez le modèle : '
      +'il ne contient que les colonnes cochées (les obligatoires sont toujours incluses), il ne reste qu\'à compléter les lignes sans modifier les noms de colonnes. '
      +(ref ? 'Une ligne du fichier = une fiche '+ref.fiche+' ; '+ref.cle+'.' : 'Une ligne du fichier = une ligne d\'article ; les lignes qui portent le même '+'« '+(colonnes(e).find(c=>c.k==='num')||{l:'N° de pièce'}).l+' »'+' forment un seul '+(e.k==='transferts'?'transfert.':'document.')),
    note:ref ? noteDe(k) : e.k==='transferts'
      ? 'Contrôles à l\'import : les transferts sont créés en préparation (stock réservé au dépôt d\'origine, entrée attendue à destination) ; soumission, validation du Manager, expédition et réception se font ensuite transfert par transfert. '
        +'Un article, un dépôt ou un lot inconnu refuse la ligne, tout comme une quantité supérieure au disponible du dépôt d\'origine ; les lignes d\'un même transfert doivent avoir la même date et les mêmes dépôts.'
      : e.dom==='stock'
      ? 'Contrôles à l\'import : les documents sont créés en brouillon ('+(e.k==='sorties'?'le stock du dépôt est réservé':'les quantités sont comptées en entrées attendues')+') et se valident document par document. '
        +'Un article, un dépôt, un lot'+(e.k==='sorties'?' ou un consommateur':'')+' inconnu refuse la ligne ; les lignes d\'un même document doivent avoir la même date, le même dépôt et le même motif.'
      : 'Contrôles à l\'import : les pièces sont créées en brouillon et restent modifiables jusqu\'à la validation. Un code tiers, un article ou un dépôt inconnu refuse la ligne ; '
        +'les lignes d\'une même pièce doivent avoir le même en-tête (date, tiers, dépôt, devise).',
    fermer:'docImportClose()', modele:'docImportModele()', fichier:'docImportFichier(this)'});
}

/* ── Matrices (Paramétrage › Matrice) : référentiels propres à ces boutons déclarés ici (une matrice par écran) ;
   « Utilisée par » : écrans dont le bouton lit la matrice (documents, clients, fournisseurs : matrice du type de l'assistant) ── */
const MAT_REF = {'/parametrage/depots':['depots','Paramétrage'], '/parametrage/sites':['sites','Paramétrage','Sites'], '/parametrage/collaborateurs':['consommateurs','Paramétrage'],
  '/parametrage/services':['services','Paramétrage'], '/logistique/vehicules':['vehicules','Logistique'], '/logistique/conducteurs':['conducteurs','Logistique'],
  '/comptabilite/plan-comptable':['pc']};
Object.keys(MAT_REF).forEach(k=>{ const r=REFS[k], m=MAT_REF[k]; r.mat=m[0]; if(!m[1] || !SCR[k]) return;
  let C; try{ const L=r.L(); C=r.cols(L, listeDe(L)); }catch(err){ return; }   /* listes indisponibles : matrice non déclarée */
  matRegistre(m[0], {module:m[1], lib:m[2]||titre(k), file:'matrice-'+m[0], sheet:titre(k).slice(0,31), ligne:r.fiche,
    telecharger:()=>{ DI.k=k; DI.choix[k]=DI.choix[k]||{}; docImportModele(); }}, C.map(c=>({k:c.l, d:c.l, req:c.o, f:c.f, e:c.e}))); });
const UT = {};
Object.keys(ECRANS).forEach(k=>{ const e=ECRANS[k], ik=impDe(e), mk=ik ? impMatrice(ik) : REFS[k] && REFS[k].mat; if(mk && SCR[k]) (UT[mk]=UT[mk]||[]).push(titre(k)); });
Object.keys(UT).forEach(mk=>matUsage(mk, 'Bouton Importer des écrans : '+UT[mk].join(', ')));

/* ── Branchement : bouton « Importer » avant « Exporter » (barre d'actions ou page), ou après le bouton de création ;
   fenêtre en tête de l'écran ── */
const EXPORTER = '<button class="b b-s" onclick="modal(\'export\')">Exporter</button>';
const EXP_DEP = '<div style="position:relative"><button class="b b-s" onclick="depExpMenu()"';             /* menu Exporter des dépôts (ext-depots.js) */
const IMP_PC = /<button class="b b-s"( disabled)? onclick="pcImport\(\)">Importer Excel<\/button>/;   /* ancien bouton du plan comptable (ext-compta.js) */
Object.keys(ECRANS).forEach(k=>{
  const s = SCR[k]; if(!s) return;
  const e = ECRANS[k], a0 = s.acts, r0 = s.r, place = e.dom==='ref' ? REFS[k].place : e.dom==='stock' ? 'acts' : 'export';
  const btn = dis => !can('IMPORT_DONNEES') ? '' : dis ? '<button class="b b-s" disabled>Importer</button>' : xbtn('Importer',"docImportOpen('"+k+"')");
  if(place!=='page') s.acts = function(){ const h = a0 ? a0.apply(this, arguments) : '';
    return place==='acts' ? h.replace('</button>', '</button>'+btn()) : h.replace(EXPORTER, btn()+EXPORTER); };
  s.r = function(){ let h = r0.apply(this, arguments);
    if(place==='page'){ const m = h.match(IMP_PC);
      h = m ? h.replace(IMP_PC, '').replace(EXPORTER, btn(!!m[1])+EXPORTER)
        : h.indexOf('aria-current="page" style="color:#1b2559">Dépôts</b>')>=0 ? h.replace(EXP_DEP, btn()+EXP_DEP) : h; }
    return (DI.open && DI.k===k ? fenetre(k) : '')+h; };
});
})();
