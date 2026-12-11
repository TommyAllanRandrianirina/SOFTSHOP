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
   Chargé après les écrans concernés (listes de documents, ext-depots.js, ext-param.js, ext-collaborateurs.js,
   ext-compta.js, ext-tiers.js, ext-flotte.js).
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
const tiersCols = cli => (L, liste) => [
  {l:'Code', o:true, f:'20 caractères maximum : lettres, chiffres, point, tiret ou barre oblique. Code existant : la fiche est mise à jour.', e:cli?'CLI-000400':'FRN-000060', w:16},
  {l:'Raison sociale', o:true, f:'200 caractères maximum.', e:cli?'SUPERETTE ANALAKELY':'SOCIETE MALTO', w:30},
  {l:'Forme juridique', o:false, f:'Ex. SARL, SA, entreprise individuelle.', e:'SARL', w:18},
  {l:'Nom commercial', o:false, f:'Texte.', e:'', w:22},
  {l:'Adresse', o:false, f:'255 caractères maximum.', e:'', w:30},
  {l:'Région', o:false, f:'Texte.', e:'Analamanga', w:16},
  {l:'Pays', o:false, f:'Texte.', e:'Madagascar', w:14},
  {l:'Téléphone', o:false, f:'30 caractères maximum. Un téléphone déjà utilisé par un autre tiers est signalé comme doublon.', e:'034 00 000 00', w:16},
  {l:'Téléphone 2', o:false, f:'30 caractères maximum.', e:'', w:16},
  {l:'E-mail', o:false, f:'Adresse e-mail valide.', e:'', w:24},
  {l:'Site web', o:false, f:'Texte.', e:'', w:20},
  {l:'NIF', o:false, f:'Un NIF déjà utilisé par un autre tiers est signalé comme doublon.', e:'', w:16},
  {l:'STAT', o:false, f:'Texte.', e:'', w:16},
  {l:'RCS', o:false, f:'Texte.', e:'', w:16},
  {l:'Contact principal – nom', o:false, f:'Nom complet du contact principal.', e:'', w:24},
  {l:'Contact principal – fonction', o:false, f:'Texte.', e:'', w:22},
  {l:'Contact principal – téléphone', o:false, f:'Texte.', e:'', w:20},
  {l:'Contact principal – e-mail', o:false, f:'Adresse e-mail valide.', e:'', w:24}]
  .concat(cli ? [{l:'Grille tarifaire', o:false, f:'Vide : prix de base. '+liste('grille'), e:'', v:'grille', w:20},
    {l:'Catégorie comptable', o:false, f:'Catégorie de vente. '+liste('cpt'), e:'', v:'cpt', w:24}] : [], [
  {l:'Remise permanente (%)', o:false, f:'Nombre entre 0 et 100.', e:'0', w:14},
  {l:'Délai de règlement (jours)', o:false, f:'Nombre entier entre 0 et 3650.', e:'30', w:16},
  {l:'Plafond de crédit', o:false, f:'Nombre positif ou nul.', e:'0', w:16},
  {l:'Mode de règlement habituel', o:false, f:liste('mode'), e:'', v:'mode', w:24},
  {l:'Compte collectif', o:true, f:'Compte '+(cli?'411':'401')+' du plan comptable. '+liste('coll'), e:L.coll[0]||'', v:'coll', w:16},
  {l:'Banque', o:false, f:'Texte.', e:'', w:20},
  {l:'Code banque', o:false, f:'20 caractères maximum.', e:'', w:12},
  {l:'Code agence', o:false, f:'20 caractères maximum.', e:'', w:12},
  {l:'Numéro de compte', o:false, f:'40 caractères maximum.', e:'', w:20},
  {l:'Clé', o:false, f:'3 caractères maximum.', e:'', w:8},
  {l:'SWIFT', o:false, f:'11 caractères maximum.', e:'', w:12},
  {l:'Langue des documents', o:false, f:'FR, MG ou EN (FR par défaut).', e:'FR', v:'lang', w:12},
  ouiNon('Tiers actif', 'Oui'),
  {l:'Commentaire', o:false, f:'1000 caractères maximum.', e:'', w:30}]);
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
  '/tiers/clients': {place:'acts', fiche:'client', cle:'un code existant met à jour la fiche', L:tiersL(true), cols:tiersCols(true),
    note:'Contrôles à l\'import (TIE-06) : code unique ; un tiers portant déjà le même nom, NIF ou téléphone est signalé comme doublon et la ligne est refusée ; e-mails vérifiés ; compte collectif 411 obligatoire. '
      +'Shop lié à SoftCompta : les clients sont envoyés à SoftCompta.'},
  '/tiers/fournisseurs': {place:'acts', fiche:'fournisseur', cle:'un code existant met à jour la fiche', L:tiersL(false), cols:tiersCols(false),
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
  const devs = typeof devisesSaisie==='function' ? devisesSaisie().map(x=>x.code) : (X.dev ? Object.keys(X.dev) : []);
  return {
    type:  Object.keys(T).map(ty=>T[ty].l),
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

/* ── Colonnes du modèle (l = nom de colonne, ne pas modifier dans le fichier ; v = liste de valeurs) ── */
function colonnes(e){
  const L = listes(e), V = e.dom==='vente';
  const liste = k => !L[k].length ? '' : L[k].length>8 ? 'Liste déroulante du modèle (feuille « Listes »).' : 'Une valeur parmi : '+L[k].join(' ; ')+'.';
  if(e.dom==='ref') return REFS[e.k].cols(L, liste);
  const grp = (lib, nom) => ({l:lib, o:false, f:'Regroupe les lignes : celles qui portent le même numéro forment un seul '+(nom||'document')+'. Vide : un '+(nom||'document')+' par ligne. Le numéro définitif est attribué à l\'import.', e:'1', w:14});
  const lignes = (cu) => [
    {l:'Réf. article', o:true,  f:'Référence de Catalogue › Articles. '+liste('art'), e:L.art[0]||'', v:'art', w:16}
  ].concat(e.dom==='stock' ? [{l:'Lot', o:false, f:'N° d\'un lot existant dans le dépôt. Vide : article sans lot.', e:'', w:16}]
                          : [{l:'Désignation', o:false, f:'Vide : désignation de la fiche article.', e:'', w:30}],
    [{l:'Quantité', o:true, f:'Nombre strictement positif, dans l\'unité de vente de l\'article.', e:'10', w:12}], cu,
    [{l:'Notes', o:false, f:'Texte libre.', e:'', w:30}]);
  if(e.k==='transferts') return [grp('N° de transfert', 'transfert'),
      {l:'Date', o:true, f:'Date au format JJ/MM/AAAA.', e:aujourdhui, w:14},
      {l:'Dépôt d\'origine', o:true, f:'Code de Paramétrage › Dépôts ; le stock y est réservé dès la préparation. '+liste('dep'), e:'DEP-RESERVE', v:'dep', w:18},
      {l:'Dépôt de destination', o:true, f:'Différent du dépôt d\'origine ; un dépôt d\'un autre site fait un transfert inter-sites. '+liste('dep'), e:'DEP-VENTE', v:'dep', w:20},
      {l:'Motif', o:false, f:'Vide : '+(L.motif[0]||'')+' (Transfert inter-sites entre deux sites). '+liste('motif'), e:L.motif[0]||'', v:'motif', w:30},
      {l:'Référence', o:false, f:'Bon de préparation, commande…', e:'', w:20},
      {l:'Véhicule', o:false, f:'Immatriculation.', e:'', w:16}]
    .concat(lignes([]));
  if(e.dom==='stock'){
    const sortie = e.k==='sorties';
    return [grp('N° de document'),
      {l:'Date', o:true, f:'Date au format JJ/MM/AAAA, sans date future.', e:aujourdhui, w:14},
      {l:'Dépôt', o:true, f:'Code de Paramétrage › Dépôts ; le site est celui du dépôt. '+liste('dep'), e:'DEP-VENTE', v:'dep', w:16},
      {l:'Motif', o:true, f:liste('motif'), e:L.motif[0]||'', v:'motif', w:28},
      {l:'Référence', o:!!X.refObl, f:'Bon, constat, ordre de fabrication…'+(X.refObl?' Obligatoire (paramétrage des mouvements).':''), e:'', w:20}]
      .concat(sortie ? [{l:'Consommateur', o:true, f:'Nom de Paramétrage › Consommateurs ; son type et son service sont repris de sa fiche. '+liste('conso'), e:L.conso[0]||'', v:'conso', w:26}] : [],
        lignes(sortie ? [] : [{l:'Coût unitaire', o:false, f:'Nombre positif ou nul. Vide : CMUP de l\'article.', e:'', w:14}]));
  }
  const T = V ? TV : TA;
  return [grp('N° de pièce')]
    .concat(e.ty ? [] : [{l:'Type de document', o:true, f:liste('type'), e:L.type[0]||'', v:'type', w:22}],
    [{l:'Date du document', o:true, f:'Date au format JJ/MM/AAAA.', e:aujourdhui, w:16},
     V ? {l:'Code client', o:true, f:'Code de la fiche client ; sa grille tarifaire et sa catégorie comptable sont reprises. '+liste('tiers'), e:L.tiers[0]||'', v:'tiers', w:18}
       : {l:'Code fournisseur', o:!!e.ty && e.ty!=='DA', f:'Code de la fiche fournisseur'+(e.ty&&e.ty!=='DA'?'.':' (facultatif pour une '+T.DA.l.toLowerCase()+').')+' '+liste('tiers'), e:L.tiers[0]||'', v:'tiers', w:18},
     {l:'Référence externe', o:false, f:V?'Référence du client (bon de commande…).':'Référence du fournisseur (facture, bon de livraison…).', e:'', w:18},
     {l:'Date de livraison', o:false, f:'Date au format JJ/MM/AAAA.', e:'', w:16},
     {l:'Site', o:false, f:'Vide : site actif. '+liste('site'), e:'', v:'site', w:18},
     {l:'Dépôt', o:false, f:'Code de Paramétrage › Dépôts ; vide : dépôt par défaut. '+liste('dep'), e:V?'DEP-VENTE':'DEP-ACHAT', v:'dep', w:16},
     {l:'Catégorie comptable', o:false, f:'Vide : catégorie de la fiche tiers. '+liste('cpt'), e:'', v:'cpt', w:24},
     {l:'Devise', o:false, f:'Vide : devise de tenue. '+liste('dev'), e:'', v:'dev', w:12}],
    lignes([{l:'Prix unitaire HT', o:false, f:V?'Vide : prix des règles de Catalogue › Tarifs.':'Vide : prix du fournisseur, sinon prix d\'achat de la fiche article.', e:'', w:16},
            {l:'Remise (%)', o:false, f:V?'Nombre entre 0 et 100. Vide : remise des règles de Catalogue › Tarifs.':'Nombre entre 0 et 100.', e:'', w:12}]));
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
  toast('Import — '+t,'Fichier « '+f.name+' » reçu : contrôle des colonnes et des '+(ref?'doublons':'lignes')+' en cours ; '
    +(ref?'une ligne = une fiche '+ref.fiche+', '+ref.cle+'.':k==='/stocks/transferts'?'les transferts sont créés en préparation.':'les documents sont créés en brouillon.'),'ok'); };

function fenetre(k){
  const e = ECRANS[k], ref = REFS[k];
  return importModalHtml({pre:'doc', titre:'Importer — '+titre(k), cols:colonnes(e), choix:DI.choix[k], choisir:'docImportChoix',
    intro:'Le fichier (Excel .xlsx ou CSV) doit comporter une première ligne d\'en-têtes avec les colonnes ci-dessous. Cochez les colonnes à reprendre puis téléchargez le modèle : '
      +'il ne contient que les colonnes cochées (les obligatoires sont toujours incluses), il ne reste qu\'à compléter les lignes sans modifier les noms de colonnes. '
      +(ref ? 'Une ligne du fichier = une fiche '+ref.fiche+' ; '+ref.cle+'.' : 'Une ligne du fichier = une ligne d\'article ; les lignes qui portent le même '+(e.k==='transferts'?'N° de transfert':e.dom==='stock'?'N° de document':'N° de pièce')+' forment un seul '+(e.k==='transferts'?'transfert.':'document.')),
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
