/* ══════════════════════════════════════════════════════════════════
   BASE DE DONNÉES (Paramétrage › Système et données › Base de données)
   Connexion facultative à un projet Supabase, pour partager entre postes les réglages que la maquette garde dans
   le navigateur et les référentiels. Échanges, contrôles et reprise hors connexion : js/stockage.js (window.STOCKAGE)
   pour les réglages, js/ext/ext-referentiels.js (window.REFERENTIELS) pour les tables des référentiels.
   Création des tables et marche à suivre : docs/supabase/LISEZMOI.md.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, R = '/parametrage/base-donnees';
/* Saisie en cours : la clé n'est jamais réaffichée, elle reste en mémoire le temps de l'essai */
const U = {url:null, cle:'', occupe:false};
const taille = n => !n ? '—' : n<1024 ? n+' o' : F(Math.round(n/1024))+' Ko';
const afficher = () => { if(S.route===R) render(); };
STOCKAGE.surEtat = () => { const a=document.activeElement; if(a && a.closest && a.closest('#bd-cnx') && a.tagName==='INPUT') return; afficher(); };

const badge = E => U.occupe || E.etat==='lecture' ? xb('Connexion en cours…','i') : !E.configure ? xb('Local','n')
  : E.etat==='erreur' ? xb('Supabase injoignable · local','w') : E.relie ? xb('Connecté','o') : xb('Connecté · non relié','w');
const detail = E => !E.configure ? 'Aucune base configurée : les données restent dans ce navigateur.'
  : E.etat==='erreur' ? esc(E.message)+'. La copie locale est utilisée.'
  : !E.relie ? 'Choisissez le sens de départ : envoyer les données locales ou recharger depuis Supabase.'
  : (E.attente ? E.attente+' enregistrement(s) à envoyer' : 'À jour')+(E.dernier?' · dernier échange à '+E.dernier:'');

/* Tables des référentiels : état et message (ext-referentiels.js) */
const badgeRef = R => ({lecture:xb('Lecture en cours…','i'), connecte:xb('Connecté','o'), vide:xb('Tables vides','w'), absent:xb('Tables à créer','w'), erreur:xb('Supabase injoignable · local','w')})[R.etat] || xb('Local','n');
const detailRef = R => R.etat==='absent' ? esc(R.message)+', puis rechargez la page.'
  : R.etat==='vide' ? 'Tables créées mais vides : cliquez sur « Envoyer les données locales vers Supabase » pour y charger la démonstration.'
  : R.etat==='erreur' ? esc(R.message)+'. La copie locale est utilisée, nouvel essai dans une minute.'
  : R.etat==='connecte' ? (R.attente ? R.attente+' ligne(s) à envoyer' : 'À jour')+(R.dernier?' · dernier échange à '+R.dernier:'')
  : R.etat==='lecture' ? 'Lecture des tables…' : 'Démonstration en mémoire : les modifications sont perdues au rechargement de la page.';

/* Une action à la fois ; l'erreur est affichée sans quitter le mode local */
async function agir(f){ if(U.occupe) return; U.occupe=true; afficher();
  try { await f(); } catch(e){ toast('Base de données', e.message, 'err'); } finally { U.occupe=false; afficher(); } }
const droit = () => can('REFERENTIEL_GESTION') || (toast('Action non autorisée','Droit de gestion du référentiel requis','err'), false);
W.bdSaisie = (k,v) => { U[k]=v; };
W.bdTester = () => droit() && agir(async()=>{ const E=STOCKAGE.etat(), n=await STOCKAGE.connecter(U.url==null?E.url:U.url, U.cle); U.url=null; U.cle='';
  toast('Connexion réussie', n ? n+' enregistrement(s) dans Supabase' : 'Table prête, encore vide', 'ok'); });
W.bdEnvoyer = () => droit() && confirm('Envoyer les données de ce navigateur vers Supabase ? Les mêmes réglages et les mêmes fiches déjà présents dans Supabase seront remplacés.')
  /* référentiels d'abord : une fois le navigateur relié, la lecture automatique donnerait la priorité à Supabase */
  && agir(async()=>{ let r=0, ko=null; try { r=await REFERENTIELS.toutEnvoyer(); } catch(e){ ko=e; } const n=await STOCKAGE.toutEnvoyer();
    if(ko) throw new Error(n+' réglage(s) envoyé(s), référentiels non envoyés. '+ko.message);
    toast('Données envoyées', n+' réglage(s) et '+r+' ligne(s) de référentiels dans Supabase', 'ok'); });
W.bdRecharger = () => droit() && confirm('Remplacer les données de ce navigateur par celles de Supabase ? La page sera rechargée et les saisies en cours seront perdues.')
  && agir(()=>STOCKAGE.toutRecharger(()=>REFERENTIELS.oublier(true)));
W.bdDeconnecter = () => { if(!droit() || !confirm('Déconnecter ce navigateur de Supabase ? L\'adresse et la clé seront effacées. Les données de Supabase et les réglages locaux sont conservés ; les référentiels reviendront à la démonstration au prochain chargement.')) return;
  STOCKAGE.deconnecter(); REFERENTIELS.oublier(); U.url=null; U.cle=''; afficher(); toast('Base déconnectée','Enregistrement local uniquement','ok'); };

const btn = (l, fn, k, off) => '<button class="b b-'+k+'"'+(off||U.occupe?' disabled':'')+' onclick="'+fn+'">'+l+'</button>';
xscr(R, 'Base de données', ['Paramétrage','Base de données'], 'REFERENTIEL_GESTION', () => { const E=STOCKAGE.etat(), R=W.REFERENTIELS ? REFERENTIELS.etat() : {etat:'lecture', lignes:[]};   /* page ouverte sur cet écran : module chargé en dernier */
  return xgrid(
    xcard('Connexion Supabase',
      '<div id="bd-cnx"><div class="frow fr2"><div class="f"><label for="bd-url">Adresse du projet (Project URL)</label><input id="bd-url" type="url" autocomplete="off" spellcheck="false" placeholder="https://votre-projet.supabase.co" value="'+esc(U.url==null?E.url:U.url)+'" oninput="bdSaisie(\'url\',this.value)"></div>'
      +'<div class="f"><label for="bd-cle">Clé publique (anon ou publishable)</label><input id="bd-cle" type="password" autocomplete="new-password" placeholder="'+(E.configure?'•••••••• clé enregistrée':'Collez la clé publique du projet')+'" value="'+esc(U.cle)+'" oninput="bdSaisie(\'cle\',this.value)"></div></div>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+btn('Tester la connexion','bdTester()','p')+(E.configure?btn('Déconnecter','bdDeconnecter()','s'):'')+'</div>'
      /* .mini : les .hint et .note-i sont masqués par components.css */
      +'<div class="mini" style="margin-top:12px">La connexion est gardée si l\'essai réussit. L\'adresse et la clé restent dans ce navigateur.<br>'
      +'Toute personne qui possède cette clé peut lire et modifier les données envoyées : données fictives uniquement.</div></div>','c12', badge(E))
    +xcard('Référentiels',
      '<div style="margin-bottom:12px">'+detailRef(R)+'</div>'
      +xtable(['Données','Table Supabase','>Lignes','État'], R.lignes.map(x=>[esc(x[0]), '<span class="mono">'+x[1]+'</span>', F(x[2]),
        x[3] ? xb(x[3]+' à envoyer','w') : R.etat==='connecte' ? xb('Local et Supabase','o') : xb('Local','n')]))
      +'<div class="mini" style="margin-top:12px">Ces tables sont lues à l\'ouverture de la page. Chaque création, modification ou suppression faite dans les écrans est envoyée en quelques secondes.<br>'
      +'Stock, CMUP, encours et emplacements des dépôts ne sont pas enregistrés.</div>','c12', badgeRef(R))
    +xcard('Réglages',
      '<div style="margin-bottom:12px">'+detail(E)+'</div>'
      +xtable(['Données','>Taille','État'], STOCKAGE.liste().map(x=>[esc(x[1]), taille(x[2]),
        !x[2] && !x[3] ? '<span class="mini">Valeurs par défaut</span>' : x[3] ? xb('À envoyer','w') : E.relie ? xb('Local et Supabase','o') : xb('Local','n')]))
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+btn('Envoyer les données locales vers Supabase','bdEnvoyer()','s',!E.configure)
      +btn('Recharger depuis Supabase','bdRecharger()','s',!E.configure)+'</div>'
      +'<div class="mini" style="margin-top:12px">Les deux boutons portent sur les réglages et les référentiels. Les documents de vente, d\'achat et de stock restent en mémoire et reviennent à la démonstration au rechargement.<br>'
      +'Si deux postes modifient le même réglage ou la même fiche, le dernier enregistrement est conservé.</div>','c12')); },
  {sub:'Enregistrement local ou partagé avec Supabase'});
})();
