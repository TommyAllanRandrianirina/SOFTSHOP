/* ══════════════════════════════════════════════════════════════════
   BASE DE DONNÉES (Paramétrage › Système et données › Base de données)
   Connexion facultative à un projet Supabase, pour partager entre postes les réglages que la maquette garde dans
   le navigateur. Échanges, contrôles et reprise hors connexion : js/stockage.js (window.STOCKAGE).
   Création de la table et marche à suivre : docs/supabase/schema.sql et docs/supabase/LISEZMOI.md.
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

/* Une action à la fois ; l'erreur est affichée sans quitter le mode local */
async function agir(f){ if(U.occupe) return; U.occupe=true; afficher();
  try { await f(); } catch(e){ toast('Base de données', e.message, 'err'); } finally { U.occupe=false; afficher(); } }
const droit = () => can('REFERENTIEL_GESTION') || (toast('Action non autorisée','Droit de gestion du référentiel requis','err'), false);
W.bdSaisie = (k,v) => { U[k]=v; };
W.bdTester = () => droit() && agir(async()=>{ const E=STOCKAGE.etat(), n=await STOCKAGE.connecter(U.url==null?E.url:U.url, U.cle); U.url=null; U.cle='';
  toast('Connexion réussie', n ? n+' enregistrement(s) dans Supabase' : 'Table prête, encore vide', 'ok'); });
W.bdEnvoyer = () => droit() && confirm('Envoyer les données de ce navigateur vers Supabase ? Les mêmes réglages déjà présents dans Supabase seront remplacés.')
  && agir(async()=>{ const n=await STOCKAGE.toutEnvoyer(); toast('Données envoyées', n+' enregistrement(s) dans Supabase', 'ok'); });
W.bdRecharger = () => droit() && confirm('Remplacer les données de ce navigateur par celles de Supabase ? La page sera rechargée et les saisies en cours seront perdues.')
  && agir(()=>STOCKAGE.toutRecharger());
W.bdDeconnecter = () => { if(!droit() || !confirm('Déconnecter ce navigateur de Supabase ? L\'adresse et la clé seront effacées ; les données locales et celles de Supabase sont conservées.')) return;
  STOCKAGE.deconnecter(); U.url=null; U.cle=''; afficher(); toast('Base déconnectée','Enregistrement local uniquement','ok'); };

const btn = (l, fn, k, off) => '<button class="b b-'+k+'"'+(off||U.occupe?' disabled':'')+' onclick="'+fn+'">'+l+'</button>';
xscr(R, 'Base de données', ['Paramétrage','Base de données'], 'REFERENTIEL_GESTION', () => { const E=STOCKAGE.etat();
  return xgrid(
    xcard('Connexion Supabase',
      '<div id="bd-cnx"><div class="frow fr2"><div class="f"><label for="bd-url">Adresse du projet (Project URL)</label><input id="bd-url" type="url" autocomplete="off" spellcheck="false" placeholder="https://votre-projet.supabase.co" value="'+esc(U.url==null?E.url:U.url)+'" oninput="bdSaisie(\'url\',this.value)"></div>'
      +'<div class="f"><label for="bd-cle">Clé publique (anon ou publishable)</label><input id="bd-cle" type="password" autocomplete="new-password" placeholder="'+(E.configure?'•••••••• clé enregistrée':'Collez la clé publique du projet')+'" value="'+esc(U.cle)+'" oninput="bdSaisie(\'cle\',this.value)"></div></div>'
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+btn('Tester la connexion','bdTester()','p')+(E.configure?btn('Déconnecter','bdDeconnecter()','s'):'')+'</div>'
      /* .mini : les .hint et .note-i sont masqués par components.css */
      +'<div class="mini" style="margin-top:12px">La connexion est gardée si l\'essai réussit. L\'adresse et la clé restent dans ce navigateur.<br>'
      +'Toute personne qui possède cette clé peut lire et modifier les données envoyées : données fictives uniquement.</div></div>','c12', badge(E))
    +xcard('Données enregistrées',
      '<div style="margin-bottom:12px">'+detail(E)+'</div>'
      +xtable(['Données','>Taille','État'], STOCKAGE.liste().map(x=>[esc(x[1]), taille(x[2]),
        !x[2] && !x[3] ? '<span class="mini">Valeurs par défaut</span>' : x[3] ? xb('À envoyer','w') : E.relie ? xb('Local et Supabase','o') : xb('Local','n')]))
      +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">'+btn('Envoyer les données locales vers Supabase','bdEnvoyer()','s',!E.configure)
      +btn('Recharger depuis Supabase','bdRecharger()','s',!E.configure)+'</div>'
      +'<div class="mini" style="margin-top:12px">Première étape : seuls ces réglages sont enregistrés. Les documents de vente, d\'achat et de stock restent en mémoire et reviennent à la démonstration au rechargement.<br>'
      +'Si deux postes modifient le même réglage, le dernier enregistrement est conservé.</div>','c12')); },
  {sub:'Enregistrement local ou partagé avec Supabase'});
})();
