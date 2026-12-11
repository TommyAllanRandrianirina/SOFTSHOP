/* ══════════════════════════════════════════════════════════════════
   COLONNES DÉPLAÇABLES DANS LES DOCUMENTS
   Sur les écrans de documents (listes de ventes, d'achats, documents de
   stock, saisie d'un document), on réordonne les colonnes en glissant leur
   en-tête : à la souris directement, au doigt après un appui long.
   · La case de sélection (th.sel-col) et la colonne Actions (th.ra-col)
     restent à leur place.
   · L'ordre est conservé par écran et par profil (et d'une visite à l'autre,
     dans le stockage local du navigateur).
   · Listes de documents à colonnes configurables (listeDocs, documents.js) :
     l'ordre est écrit dans S.cols, la configuration déjà utilisée par la
     fenêtre « Colonnes » et par l'export ; les deux restent cohérents.
   · Autres tableaux : les cellules sont réordonnées après chaque rendu.
     Une ligne qui ne suit pas les colonnes (cellule fusionnée, ligne
     d'ajout) n'est pas touchée.
   Sans effet sur téléphone, où les tableaux s'affichent en cartes.
   ══════════════════════════════════════════════════════════════════ */
(function(){
  const CLE_STOCKAGE = 'softshop.colonnes';

  /* Écrans concernés */
  const estEcranDocument = r => /^\/(ventes|achats|document)(\/|$)/.test(r)
    || /^\/stocks\/(entrees|sorties|transferts|reservations)(\/|$)/.test(r);
  /* Toutes les pièces partagent la même disposition de saisie */
  const cleEcran = r => r.indexOf('/document/')===0 ? '/document' : r;

  /* ── Mémoire ─────────────────────────────────────────────────────── */
  let ORDRES = {};
  try{
    const m = JSON.parse(localStorage.getItem(CLE_STOCKAGE)||'{}');
    ORDRES = m.ordres || {};
    if(m.cols && typeof S!=='undefined') Object.assign(S.cols, m.cols);
  }catch(e){}
  function memoriser(){
    try{ localStorage.setItem(CLE_STOCKAGE, JSON.stringify({ordres:ORDRES, cols:S.cols})); }catch(e){}
  }

  /* ── Lecture d'un tableau ────────────────────────────────────────── */
  const libelle = (th,i) => th.textContent.replace(/\s+/g,' ').trim() || '#'+i;
  const estFixe = (th,i,n) => th.classList.contains('sel-col') || th.classList.contains('ra-col')
    || (i===n-1 && /^actions?$/i.test(th.textContent.trim()));
  /* En-tête simple (une ligne, sans fusion) et au moins deux colonnes mobiles */
  function entete(t){
    if(!t.tHead || t.tHead.rows.length!==1) return null;
    const ths=[...t.tHead.rows[0].cells];
    if(ths.some(c=>c.colSpan>1)) return null;
    const ids=ths.map(libelle), fixes=ths.map((th,i)=>estFixe(th,i,ths.length));
    const mobiles=ids.filter((id,i)=>!fixes[i]);
    if(mobiles.length<2 || new Set(mobiles).size!==mobiles.length) return null;
    return {ths, ids, fixes, mobiles};
  }
  const cleTableau = (E) => cleEcran(S.route)+'|'+E.mobiles.slice().sort().join('¦')+'|'+S.role;

  /* Liste à colonnes configurables : la clé COLS_DOC de chaque en-tête, ou null */
  function clesColsDoc(t, E){
    if(typeof COLS_DOC==='undefined' || typeof colsDoc!=='function' || typeof LISTES==='undefined') return null;
    if(!LISTES[S.route] || !E.ths.some(th=>th.classList.contains('sel-col'))) return null;
    const cles=E.mobiles.map(id=>{ const c=COLS_DOC.find(c=>c.l===id) || (/^(Client|Fournisseur|Tiers)$/.test(id)?COLS_DOC.find(c=>c.k==='tiers'):null); return c?c.k:null; });
    return cles.every(Boolean) ? cles : null;
  }

  /* ── Réordonnancement des cellules ───────────────────────────────── */
  function reordonner(t, E, ordre){
    /* Nouvelle séquence d'indices : les colonnes fixes gardent leur place */
    const restants=ordre.slice(), seq=E.ids.map((id,i)=>E.fixes[i]?i:E.ids.indexOf(restants.shift()));
    if(seq.every((x,i)=>x===i)) return;
    const n=E.ids.length;
    [...t.rows].forEach(tr=>{
      const cs=[...tr.cells]; if(cs.length!==n || cs.some(c=>c.colSpan>1)) return;
      seq.forEach(i=>tr.appendChild(cs[i]));
    });
  }
  function appliquer(t){
    const E=entete(t); if(!E) return;
    t.classList.add('cm-tab');
    E.ths.forEach((th,i)=>{ if(!E.fixes[i]){ th.classList.add('cm-th'); if(!th.title) th.title='Glisser pour déplacer la colonne'; } });
    if(clesColsDoc(t,E)) return;                       /* l'ordre vient déjà de S.cols */
    const o=ORDRES[cleTableau(E)];
    if(o && o.length===E.mobiles.length && o.every(id=>E.mobiles.includes(id))) reordonner(t, E, o);
  }
  function appliquerTout(){
    if(!estEcranDocument(S.route) || (typeof estMobile==='function' && estMobile())) return;
    const pg=document.getElementById('pg'); if(pg) pg.querySelectorAll('table').forEach(appliquer);
  }

  /* ── Enregistrement d'un nouvel ordre ────────────────────────────── */
  function enregistrer(t, E, ordre){
    const cles=clesColsDoc(t,E);
    if(cles){
      /* Les colonnes affichées prennent le nouvel ordre ; les masquées gardent leur rang */
      const id=S.route+'|'+S.role, avant=S.cols[id], cur=colsDoc(S.route).map(c=>Object.assign({},c));
      const vis=ordre.map(lb=>cles[E.mobiles.indexOf(lb)]); let j=0;
      S.cols[id]=cur.map(c=>c.on?{k:vis[j++],on:true}:c);
      memoriser(); render();
      toast('Ordre des colonnes enregistré','Conservé pour cet écran et ce profil','ok',
        ()=>{ if(avant) S.cols[id]=avant; else delete S.cols[id]; memoriser(); render(); });
      return;
    }
    const k=cleTableau(E), avant=ORDRES[k];
    ORDRES[k]=ordre; memoriser(); reordonner(t, E, ordre);
    toast('Ordre des colonnes enregistré','Conservé pour cet écran et ce profil','ok',
      ()=>{ if(avant) ORDRES[k]=avant; else delete ORDRES[k]; memoriser(); render(); });
  }

  /* ── Glisser-déposer d'un en-tête ────────────────────────────────── */
  let G=null;
  function debut(e){
    const th=e.target.closest && e.target.closest('th.cm-th'); if(!th || e.button>0) return;
    if(e.target.closest('input,select,button,a,textarea')) return;
    const t=th.closest('table'), E=entete(t); if(!E) return;
    G={th, t, E, x0:e.clientX, y0:e.clientY, actif:false, id:e.pointerId, tactile:e.pointerType!=='mouse'};
    /* Au doigt : appui long, pour laisser le tableau défiler normalement */
    if(G.tactile) G.minuterie=setTimeout(()=>{ if(G && !G.actif) demarrer(); }, 380);
  }
  function demarrer(){
    G.actif=true; G.th.classList.add('cm-saisi'); document.body.classList.add('cm-glisse');
    try{ G.th.setPointerCapture(G.id); }catch(e){}
    G.marque=document.createElement('div'); G.marque.className='cm-marque'; document.body.appendChild(G.marque);
  }
  function bouge(e){
    if(!G) return;
    if(!G.actif){
      const d=Math.hypot(e.clientX-G.x0, e.clientY-G.y0);
      if(G.tactile){ if(d>8){ clearTimeout(G.minuterie); G=null; } return; }   /* défilement : pas de glisser */
      if(d<6) return; demarrer();
    }
    e.preventDefault();
    /* Emplacement d'insertion : avant la 1re colonne mobile dont le milieu est à droite du pointeur */
    const mob=G.E.ths.filter((th,i)=>!G.E.fixes[i]);
    let pos=mob.length; for(let i=0;i<mob.length;i++){ const r=mob[i].getBoundingClientRect(); if(e.clientX<r.left+r.width/2){ pos=i; break; } }
    G.pos=pos;
    const rt=G.t.getBoundingClientRect(), ref=pos<mob.length?mob[pos].getBoundingClientRect():mob[mob.length-1].getBoundingClientRect();
    const x=pos<mob.length?ref.left:ref.right;
    Object.assign(G.marque.style,{left:(x-1)+'px', top:rt.top+'px', height:Math.min(rt.height, innerHeight-rt.top)+'px'});
  }
  function fin(){
    if(!G) return; clearTimeout(G.minuterie);
    const g=G; G=null;
    if(!g.actif) return;
    g.th.classList.remove('cm-saisi'); document.body.classList.remove('cm-glisse'); g.marque.remove();
    /* Le clic qui suit le dépôt n'ouvre pas la ligne ni ne trie */
    addEventListener('click', ev=>{ ev.stopPropagation(); ev.preventDefault(); }, {capture:true, once:true});
    setTimeout(()=>{ removeEventListener('click', ()=>{}, true); }, 0);
    if(g.pos===undefined) return;
    const mob=g.E.mobiles.slice(), id=libelle(g.th, g.E.ths.indexOf(g.th)), de=mob.indexOf(id);
    let vers=g.pos; if(vers>de) vers--;
    if(vers===de) return;
    mob.splice(de,1); mob.splice(vers,0,id);
    enregistrer(g.t, g.E, mob);
  }
  function annule(){ if(!G) return; clearTimeout(G.minuterie); if(G.actif){ G.th.classList.remove('cm-saisi'); document.body.classList.remove('cm-glisse'); G.marque.remove(); } G=null; }

  document.addEventListener('pointerdown', debut);
  document.addEventListener('pointermove', bouge, {passive:false});
  document.addEventListener('pointerup', fin);
  document.addEventListener('pointercancel', annule);
  document.addEventListener('keydown', e=>{ if(e.key==='Escape') annule(); });
  /* Pendant un appui long au doigt, pas de menu contextuel */
  document.addEventListener('contextmenu', e=>{ if(G && G.tactile) e.preventDefault(); });

  /* ── Application après chaque rendu ──────────────────────────────── */
  let prevu=false;
  const planifier=()=>{ if(prevu) return; prevu=true; requestAnimationFrame(()=>{ prevu=false; appliquerTout(); }); };
  const brancher=()=>{ const pg=document.getElementById('pg'); if(!pg) return false;
    new MutationObserver(planifier).observe(pg,{childList:true, subtree:true}); planifier(); return true; };
  if(!brancher()) document.addEventListener('DOMContentLoaded', brancher);

  window.colonnesDocuments = {appliquer:appliquerTout, oublier:()=>{ ORDRES={}; memoriser(); render(); }};
})();
