/* ══════════════════════════════════════════════════════════════════
   PROFILS ET HABILITATIONS — CONSERVATION DES MODIFICATIONS
   • Profils, permissions et accès par écran (ROLES, PERMS, ACCES) : sauvegardés par parametrage.js
     (localStorage['softshop.profils.v1'], profilsSauver / profilsAppliquer).
   • Ce module ne conserve que les sites autorisés par utilisateur (X.usr, Paramétrage › Utilisateurs,
     ext-sites-droits.js) dans localStorage['softshop.habilitations.v1'], et ajoute le bouton
     « Rétablir les droits par défaut » qui efface les deux sauvegardes.
   • Chargé en dernier ; enregistrement après chaque affichage, seulement si quelque chose a changé.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, KEY = 'softshop.habilitations.v1', KEY_PROFILS = 'softshop.profils.v1';

/* ── Restauration (X.usr est l'objet partagé par ext-sites-droits.js : on remplace ses fiches sans changer de référence) ── */
try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if(s && s.usr && X.usr) Object.keys(s.usr).forEach(r=>{ if(ROLES[r]) X.usr[r]=s.usr[r]; });
} catch(e){ /* sauvegarde illisible : sites par défaut */ }

/* ── Enregistrement ── */
let dernier = '';
const sauver = () => { try { const j=JSON.stringify({v:2, usr:X.usr||{}}); if(j!==dernier){ localStorage.setItem(KEY, j); dernier=j; } } catch(e){ /* stockage indisponible : la session continue en mémoire */ } };

const render0 = W.render;
W.render = function(){ const out=render0.apply(this, arguments); sauver(); return out; };

/* ── Retour aux droits par défaut ── */
W.habRetablir = () => { if(!confirm('Rétablir les droits par défaut ? Les profils créés, leurs permissions, leurs accès par écran et les sites autorisés modifiés seront supprimés.')) return;
  try { localStorage.removeItem(KEY); localStorage.removeItem(KEY_PROFILS); } catch(e){}
  W.render = render0; location.reload(); };
(()=>{ const sc=SCR['/parametrage/profils']; if(!sc) return; const a0=sc.acts;
  sc.acts = () => (a0?a0():'')+'<button class="b b-s" onclick="habRetablir()">Rétablir les droits par défaut</button>'; })();

sauver();
})();
