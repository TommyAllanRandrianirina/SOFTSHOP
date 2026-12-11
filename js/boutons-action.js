/* ═════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — BOUTONS D'ACTION DE LIGNE
   Fichier partagé par la maquette (index.html) et le portail client
   (portail-client/index.html). Autonome : aucune dépendance.
   ═════════════════════════════════════════════════════════════════ */
/* ══ Boutons d'action de ligne — gabarit unique ══
   Toutes les colonnes d'actions utilisent le même bouton .ra (carré encadré,
   icône SVG 16 px, trait 2), comme l'écran Dépôts. raNormaliser() convertit
   au rendu : les glyphes (✎ ✕ 🗑 👁 …) des boutons .ra, et les boutons texte
   « Voir / Modifier / Supprimer … » placés dans une cellule d'actions. */
const RA_IC = {
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  edit:'<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.4 2.6a2 2 0 0 1 3 3L12 15l-4 1 1-4z"/>',
  trash:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  up:'<path d="m18 15-6-6-6 6"/>', down:'<path d="m6 9 6 6 6-6"/>',
  plus:'<path d="M5 12h14M12 5v14"/>', minus:'<path d="M5 12h14"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  ban:'<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  print:'<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
  swap:'<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
  money:'<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  more:'<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  gear:'<path d="M12.2 2h-.4a2 2 0 0 0-2 2v.2a2 2 0 0 1-1 1.7l-.4.3a2 2 0 0 1-2 0l-.2-.1a2 2 0 0 0-2.7.7l-.2.4a2 2 0 0 0 .7 2.7l.2.1a2 2 0 0 1 1 1.7v.6a2 2 0 0 1-1 1.7l-.2.1a2 2 0 0 0-.7 2.7l.2.4a2 2 0 0 0 2.7.7l.2-.1a2 2 0 0 1 2 0l.4.3a2 2 0 0 1 1 1.7v.2a2 2 0 0 0 2 2h.4a2 2 0 0 0 2-2v-.2a2 2 0 0 1 1-1.7l.4-.3a2 2 0 0 1 2 0l.2.1a2 2 0 0 0 2.7-.7l.2-.4a2 2 0 0 0-.7-2.7l-.2-.1a2 2 0 0 1-1-1.7v-.6a2 2 0 0 1 1-1.7l.2-.1a2 2 0 0 0 .7-2.7l-.2-.4a2 2 0 0 0-2.7-.7l-.2.1a2 2 0 0 1-2 0l-.4-.3a2 2 0 0 1-1-1.7V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  mail:'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-10 6L2 7"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  power:'<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.8 0"/>',
  lock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/>',
  star:'<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  copy:'<rect width="13" height="13" x="9" y="9" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
  box:'<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  truck:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.6a1 1 0 0 0-.2-.6l-3.5-4.4A1 1 0 0 0 17.5 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  play:'<path d="m7 4 13 8-13 8z"/>', pause:'<path d="M8 5v14M16 5v14"/>',
  calendar:'<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  unlock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
  refresh:'<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
  list:'<path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  pin:'<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  tag:'<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1"/>',
  link:'<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  key:'<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>'
};
const raSvg = n => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(RA_IC[n]||RA_IC.arrow)+'</svg>';
/* Bouton d'action prêt à l'emploi : raBtn('edit','Modifier',"maFonction('X')") */
const raEsc = s => String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const raBtn = (n,titre,onclick,extra) => '<button class="ra'+(n==='trash'?' ra-del':'')+'" title="'+raEsc(titre)+'" aria-label="'+raEsc(titre)+'" onclick="'+onclick+'"'+(extra||'')+'>'+raSvg(n)+'</button>';

/* Glyphe seul → icône */
const RA_GLYPHE = {'✎':'edit','✏':'edit','✏️':'edit','✕':'trash','×':'trash','✖':'trash','🗑':'trash','🗑️':'trash','👁':'eye','👁️':'eye',
  '✔':'check','✓':'check','↑':'up','↓':'down','＋':'plus','+':'plus','−':'minus','-':'minus','↶':'undo','↩':'undo','⊘':'ban',
  '🖨':'print','🖨️':'print','⇄':'swap','€':'money','⋯':'more','…':'more','⚙':'gear','⚙️':'gear','✉':'mail','✉️':'mail',
  '⏱':'clock','⏱️':'clock','⏻':'power','🔒':'lock','🔓':'unlock','📄':'file','☆':'star','★':'star','⏸':'pause','▶':'play','📍':'pin','🏷':'tag'};
/* Libellé ou titre → icône (premier motif reconnu ; ordre significatif) */
const RA_MOTS = [
  [/mot de passe|identifiant/,'key'],
  [/suppr|retir|effac/,'trash'],
  [/^(annuler|rejeter|refuser|exclure)|annuler la/,'ban'],
  [/valid|confirm|honor|approuv|accept|contrôler(?! la)|^contrôler$/,'check'],
  [/modifi|édit|renomm|retouch|ajuster/,'edit'],
  [/dupliqu|copier/,'copy'],
  [/réimprim|imprim|étiquet|^pdf$/,'print'],
  [/excel|export|télécharg/,'download'],
  [/import/,'upload'],
  [/encaiss|régl|rembours|paie|payer/,'money'],
  [/réception|livr|générer le bl|charger|expédi/,'truck'],
  [/planifi|calend/,'calendar'],
  [/débloqu|libér|déverrou/,'unlock'],
  [/clôtur|bloqu|verrou/,'lock'],
  [/désactiv|activ|disponibilit|fermer/,'power'],
  [/sommeil|histori|journal/,'clock'],
  [/relanc|rappel|mail|envoy/,'mail'],
  [/transf|déplac|tourn|substitu/,'swap'],
  [/régularis|contrepass|extourn|reprendre|retirer la soumission/,'undo'],
  [/lanc|exécut|démarr|déclar|terminal|saisir/,'play'],
  [/créer|nouvel|nouveau|ajout|rattach|entrée/,'plus'],
  [/sortie/,'minus'],
  [/compt|tester|contrôles|tracab|traçab|décision|grand livre|list/,'list'],
  [/lieu|gps|site|zone/,'pin'],
  [/autres actions|plus d/,'more'],
  [/param|seuil|réglage/,'gear'],
  [/voir|affich|consult|détail|aperçu|ouvrir|fiche|avant \/ après/,'eye']
];
const raIcone = t => { t=(t||'').toLowerCase().replace(/[›‹»«]/g,'').trim(); if(!t) return '';
  const g=RA_GLYPHE[t]; if(g) return g;
  if(/soumission/.test(t)) return 'undo'; if(/valider . rejeter/.test(t)) return 'check';
  if(/grand livre/.test(t)) return 'file'; if(/par défaut|favori/.test(t)) return 'star';
  for(const [re,n] of RA_MOTS) if(n!=='_' && re.test(t)) return n; return ''; };

/* Une cellule est « d'actions » si elle porte la classe act, si l'en-tête de
   sa colonne contient « Actions », ou si c'est la dernière cellule d'une ligne. */
function raCelluleActions(td){
  if(!td || !td.parentNode || td.parentNode.parentNode.tagName==='THEAD') return false;
  if(td.classList.contains('act') || td===td.parentNode.lastElementChild) return true;
  const t=td.closest('table'), i=[...td.parentNode.children].indexOf(td);
  const th=t && t.tHead && t.tHead.rows[0] && t.tHead.rows[0].cells[i];
  return !!(th && /action/i.test(th.textContent));
}

function raNormaliser(racine){
  (racine||document).querySelectorAll('button.ra:not([data-ra]), td button:not(.ra):not([data-ra])').forEach(b=>{
    b.setAttribute('data-ra','1');
    if(!b.classList.contains('ra')){
      /* Bouton d'une cellule d'actions (hors interrupteurs et contrôles spécifiques) */
      if(!(b.classList.contains('b') || b.classList.contains('btn') || !b.className) || !raCelluleActions(b.closest('td'))) return;
    }
    const txt=b.textContent.replace(/\s+/g,' ').trim();
    let titre=(b.getAttribute('title')||'').trim();
    const dejaSvg = b.classList.contains('ra') && b.querySelector('svg');
    if(!titre){ titre = txt.replace(/^[^\wÀ-ÿ]+\s*/,'').replace(/\s*[›»]$/,'') || ({'✎':'Modifier','✕':'Supprimer','×':'Supprimer','🗑':'Supprimer','👁':'Voir','＋':'Ajouter','+':'Ajouter','−':'Retirer','-':'Retirer'}[txt]||txt); }
    if(titre) { b.title=titre; if(!b.getAttribute('aria-label')) b.setAttribute('aria-label',titre); }
    const n = dejaSvg ? '' : (RA_GLYPHE[txt] || raIcone(titre) || raIcone(txt) || 'arrow');
    const del = (n||'')==='trash' || /suppr/i.test(titre);
    /* Un bouton déjà .ra garde ses classes (ex. ra-off) ; un bouton texte prend le gabarit */
    if(b.classList.contains('ra')){ if(del) b.classList.add('ra-del'); }
    else b.className='ra'+(del?' ra-del':'');
    b.removeAttribute('style');
    if(n) b.innerHTML=raSvg(n);
  });
  /* Espacement régulier : on retire les blancs texte entre deux boutons .ra */
  (racine||document).querySelectorAll('.ra + .ra').forEach(b=>{
    let p=b.previousSibling; while(p && p.nodeType===3 && !p.textContent.trim()){ const q=p.previousSibling; p.remove(); p=q; }
  });
  raColonnes(racine);
}

/* Colonne d'actions : la dernière colonne d'un tableau.
   - En-tête vide (ou « Action / ACTIONS » au-dessus de boutons) → « Actions ».
   - En-tête et cellules alignés à gauche, colonne ajustée à ses boutons (classe ra-col).
   Un en-tête déjà nommé d'une colonne de données (Statut, Écart…) n'est pas modifié. */
function raColonnes(racine){
  (racine||document).querySelectorAll('table').forEach(t=>{
    const tete=t.tHead; if(!tete || !tete.rows.length) return;
    const hr=tete.rows[tete.rows.length-1], th=hr.cells[hr.cells.length-1];
    if(!th || th.colSpan>1) return;
    const cellules=[...t.tBodies].flatMap(tb=>[...tb.rows]).map(tr=>tr.cells[tr.cells.length-1])
      .filter(c=>c && c.colSpan===1 && c.parentNode.cells.length===hr.cells.length);
    const avecBoutons=cellules.some(c=>c.querySelector('.ra'));
    const libelle=th.textContent.trim();
    const vide=!libelle && !th.querySelector('input,select,button');
    if(!vide && !(avecBoutons && /^actions?$/i.test(libelle))) return;
    if(th.textContent!=='Actions') th.textContent='Actions';
    if(!th.classList.contains('ra-col')) th.classList.add('ra-col');
    cellules.forEach(c=>{ if(!c.classList.contains('ra-col')) c.classList.add('ra-col'); });
  });
}
/* Conversion automatique à chaque rendu (écrans, modales, tiroirs) */
(function(){
  let attente=false;
  const planifier=()=>{ if(attente) return; attente=true; requestAnimationFrame(()=>{ attente=false; raNormaliser(document); }); };
  const lancer=()=>{ new MutationObserver(planifier).observe(document.body,{childList:true,subtree:true}); planifier(); };
  if(document.body) lancer(); else document.addEventListener('DOMContentLoaded',lancer);
})();
