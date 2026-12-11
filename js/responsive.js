/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — RESPONSIVE (§12 de la maquette fonctionnelle)
   ≥ 1024 px    rendu de la maquette de référence, inchangé.
   768–1023 px  barre latérale en tiroir, filtres dans un tiroir,
                formulaires sur une colonne, tableaux défilants à première
                colonne figée, zones tactiles d'au moins 44 px.
   < 768 px     barre inférieure à cinq entrées, tableaux en cartes
                empilées, message d'orientation pour les écrans réservés
                aux postes plus larges.
   La mise en forme est dans css/responsive.css ; ce fichier ne porte que
   le comportement.
   ══════════════════════════════════════════════════════════════════ */

const MQ_TAB=matchMedia('(max-width:1023px)'), MQ_MOB=matchMedia('(max-width:767.98px)');
const estTablette = () => MQ_TAB.matches;
const estMobile = () => MQ_MOB.matches;

/* Le zoom du navigateur peut conserver un ancien décalage horizontal après un changement de mise en page. */
const recentrerPage = () => { if(scrollX) scrollTo(0,scrollY); };
addEventListener('load',recentrerPage);
addEventListener('hashchange',()=>requestAnimationFrame(recentrerPage));

/* Écrans non disponibles sur téléphone : saisie de document, saisie
   d'inventaire, comptabilité, paramétrage (§12). */
const horsMobile = k => k==='/document' || k==='/stocks/inventaires' || k.indexOf('/comptabilite')===0 || k.indexOf('/parametrage')===0;
function orientationEcran(t){
  return '<div class="denied orient-msg">'
    +'<svg class="lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" style="color:var(--accent)"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>'
    +'<h2>Écran disponible sur un poste plus large</h2>'
    +'<p>« '+esc(t)+' » n\'est pas proposé sur téléphone : la saisie de document, la saisie d\'inventaire, '
    +'la comptabilité et le paramétrage se font sur une tablette ou un ordinateur.</p>'
    +'<p style="margin-top:14px"><button class="b b-p" onclick="go(\'/accueil\')">Retour au poste de travail</button></p></div>';
}

/* ── Menu latéral en tiroir (sous 1024 px) ─────────────────────────── */
function toggleDrawer(v){
  S.drawer = v===undefined ? !S.drawer : v;
  renderNav();
  const b=document.querySelector('.menubtn'); if(b) b.setAttribute('aria-expanded',S.drawer);
}
/* Choix d'un écran dans le menu : le tiroir se referme. */
function navVers(r){ S.drawer=false; go(r); }

/* ── Barre inférieure (sous 768 px) ────────────────────────────────── */
/* Modules disponibles sur téléphone (§12), masqués sans permission (ACC-04). */
const TABBAR=[
  {lb:'Accueil',ic:'accueil',dc:'--d-accueil',r:'/accueil'},
  {lb:'Tickets',ic:'pos',dc:'--d-pos',r:'/point-de-vente/tickets',perm:'VENTE_CREATION'},
  {lb:'Stock',ic:'stocks',dc:'--d-stocks',r:'/stocks/reste-en-stock',perm:'STOCK_CONSULTATION'},
  {lb:'Encours',ic:'tiers',dc:'--d-tiers',r:'/tiers/encours',perm:'TIERS_CONSULTATION'},
  {lb:'Alertes',alertes:true,dc:'--d-param'}
];
const IC_CLOCHE='<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>';
function renderTabbar(){
  const t=$('tabbar'); if(!t) return;
  const k=key(), nl=alertesVisibles().filter(a=>a.u).length;
  t.innerHTML=TABBAR.filter(x=>!x.perm||can(x.perm)).map(x=>{
    const on = x.alertes ? S.alerts : !S.alerts&&(k===x.r||(x.r==='/accueil'&&k==='/accueil/a-traiter'));
    return '<button class="tb'+(on?' on':'')+'" style="--dc:var('+x.dc+')" onclick="'+(x.alertes?'toggleAlerts()':'S.alerts=false;navVers(\''+x.r+'\')')+'"'
      +(on?' aria-current="page"':'')+'>'
      +'<span class="tbi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">'+(x.alertes?IC_CLOCHE:IC[x.ic])+'</svg>'
      +(x.alertes&&nl?'<span class="badge-n">'+nl+'</span>':'')+'</span>'
      +'<span class="tbl">'+x.lb+'</span></button>';
  }).join('');
}

/* ── Tableaux en cartes empilées (sous 768 px) ─────────────────────── */
/* Chaque cellule reçoit le libellé de sa colonne (data-l), que la feuille
   responsive affiche devant la valeur ; sans effet sur grand écran. */
function etiqueterTableaux(root){
  envelopperTableaux(root);
  adapterGrilles(root);
  root.querySelectorAll('table').forEach(t=>{
    if(!t.tHead||!t.tHead.rows.length) return;
    t.classList.add('tcard');
    const libs=[];
    [...t.tHead.rows[0].cells].forEach(th=>{ for(let i=0;i<(th.colSpan||1);i++) libs.push(th.textContent.trim()); });
    [...t.tBodies].forEach(tb=>[...tb.rows].forEach(tr=>{
      let c=0;
      [...tr.cells].forEach(td=>{ if(libs[c]&&td.colSpan<2) td.setAttribute('data-l',libs[c]); c+=td.colSpan||1; });
    }));
  });
}

/* ── Tableaux trop larges (toutes largeurs) ────────────────────────── */
/* Un tableau qu'aucun conteneur ne fait défiler est placé dans un habillage
   .tscroll : s'il dépasse sa carte (colonne étroite, petit portable), il
   défile horizontalement au lieu d'être coupé ou de déborder de la page. */
function envelopperTableaux(root){
  root.querySelectorAll('table').forEach(t=>{
    const p=t.parentElement; if(!p || p.classList.contains('tscroll')) return;
    for(let a=p; a; a=a.parentElement){
      const ox=getComputedStyle(a).overflowX; if(ox==='auto'||ox==='scroll') return;
      if(a===root) break;
    }
    const w=document.createElement('div'); w.className='tscroll';
    p.insertBefore(w,t); w.appendChild(t);
  });
}

/* ── Grilles en ligne à colonnes fixes (téléphone) ─────────────────── */
/* Une grille posée en style en ligne dont les colonnes fixes en pixels
   totalisent au moins 160 px (ex. « 240px 1fr », « 1fr 2fr 80px ») est
   empilée sur une colonne (classe g-pile) ; les petites colonnes d'icône
   (« 24px 1fr ») sont conservées, ainsi que les grilles marquées
   data-grille-fixe (leur conteneur défile). */
function adapterGrilles(root){
  if(!estMobile()) return;
  root.querySelectorAll('[style*="grid-template-columns"]').forEach(el=>{
    if(el.hasAttribute('data-grille-fixe')) return; /* ex. planche d'étiquettes : colonnes réelles, zone défilante */
    const m=el.style.gridTemplateColumns||''; if(/auto-fill|auto-fit/.test(m)) return;
    const fixe=(m.match(/(\d+(?:\.\d+)?)px/g)||[]).reduce((s,x)=>s+parseFloat(x),0);
    if(fixe>=160) el.classList.add('g-pile');
  });
}

/* Passage d'une largeur à l'autre : tiroirs refermés, écran redessiné. */
function changementLargeur(){
  if(!estTablette()){ S.drawer=false; S.fdrawer=false; }
  S.pop=null;
  render();
}
MQ_TAB.addEventListener('change',changementLargeur);
MQ_MOB.addEventListener('change',changementLargeur);
addEventListener('resize',()=>{ recentrerPage(); if(S.pop) fermerPop(); });
