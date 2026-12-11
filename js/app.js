/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — MOTEUR DE RENDU ET AMORÇAGE
   Menu latéral, bandeau de contexte, écran courant, raccourcis clavier.
   ══════════════════════════════════════════════════════════════════ */

/* Sélection multiple : la case « tout » porte sur les lignes affichées. */
function selAll(on){ S.sel = on ? new Set(S.rows||[]) : new Set(); render(); }
function selOne(n){ S.sel.has(n)?S.sel.delete(n):S.sel.add(n); render(); }
function key(){ return S.route.startsWith('/document/')?'/document':S.route; }
/* Fil d'Ariane : un libellé mène à son domaine, ou à l'écran du menu qui porte ce nom. */
function routeLibelle(b){
  const g=NAV.find(n=>n.lb===b); if(g) return g.r;
  const s=NAV.flatMap(n=>(n.sub||[]).flatMap(x=>[x].concat(x[3]||[]))).find(x=>x[0]===b);
  return s?s[1]:'/accueil';
}
/* Ouvre / replie un sous-menu de second niveau (Ventes › Documents de ventes, Tournée, Fidélisation) */
function navGrp(id,ouv){ S.openSub=S.openSub||{}; S.openSub[id]=!ouv; renderNav(); }

/* Habilitations par écran (Paramétrage › Profils et habilitations) : n'affiche que les entrées autorisées au profil connecté,
   groupes compris ; un menu sans aucune entrée autorisée est masqué. Entrée = [libellé, route, routes liées, sous-entrées, icône]. */
function navSubAcces(n){
  return (n.sub||[]).map(s=>{
    if(s[3]){ const it=s[3].filter(x=>ecranAutorise(S.role,x[1],permEcran(n,x[1]))); return it.length?[s[0],it[0][1],s[2],it,s[4]]:null; }
    if(s[1]==='#') return s;
    return ecranAutorise(S.role,s[1],permEcran(n,s[1])) ? s : null;
  }).filter(Boolean).filter((s,i,a)=>s[1]!=='#'||(a[i+1]&&a[i+1][1]!=='#'));
}
const navRoutesAcces = sub => sub.flatMap(s=>s[3]?s[3].map(x=>x[1]):s[1]==='#'?[]:[s[1]]);
/* Écran de démarrage du profil ; à défaut, le premier écran que ses accès permettent */
function accueilProfil(){
  const h=ROLES[S.role].home; if(ecranAutorise(S.role,h,(SCR[h]||{}).perm||'')) return h;
  for(const n of NAV){ const r=navRoutesAcces(navSubAcces(n))[0]; if(r) return r; }
  return h;
}

function renderNav(){
  const side=$('side');
  side.className='side'+(S.mini?' mini':'')+(S.drawer?' open':'');
  const k=key();
  let h='';
  /* Menu propriétaire de l'écran courant (ex. /ventes/fidelite rangé dans Fidélisation, pas dans Ventes) */
  const owner=NAV.find(g=>(g.sub||[]).some(s=>s[1]===k||(s[2]||[]).indexOf(k)>=0));
  NAV.forEach(n=>{
    const sub=n.sub?navSubAcces(n):null, rt=sub&&sub.length&&navRoutesAcces(sub).indexOf(n.r)<0?navRoutesAcces(sub)[0]:n.r;
    if(sub?!sub.length:(n.perm && !can(n.perm))) return; if(window.navHide&&navHide(n.id)) return;               // ACC-04 : masquage, jamais désactivation
    const open = S.openG===n.id || (owner ? owner===n : k.startsWith(n.r.split('/').slice(0,2).join('/')));
    const on = k===n.r || (n.sub||[]).some(s=>s[1]===k||(s[2]||[]).indexOf(k)>=0);
    h+='<div class="nav-g"><button class="nav-a '+(on?'on':'')+'" style="--dc:var('+n.dc+')" '
      +'onclick="S.openG=S.openG===\''+n.id+'\'?null:\''+n.id+'\';go(\''+rt+'\')" title="'+esc(n.lb)+'"'+(n.sub?' aria-expanded="'+open+'"':'')+'>'
      +'<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">'+IC[n.ic]+'</svg>'
      +'<span class="lb">'+esc(n.lb)+'</span>'
      +(n.sub?'<span class="cv">'+(open?'▾':'▸')+'</span>':'')+'</button>';
    if(n.sub && open && (!S.mini||S.drawer)){
      /* Sous-menu repliable : [libellé, 1re route, toutes les routes, [[libellé, route], …]] */
      /* Icône de sous-menu facultative : clé IC en 5e position */
      const ico=s=>s[4]&&IC[s[4]]?'<svg class="ic2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">'+IC[s[4]]+'</svg>':'';
      const item=s=>'<button class="nav-s '+(k===s[1]||(s[2]||[]).indexOf(k)>=0?'on':'')+(window.navOff&&navOff(s[1])?' off':'')+'" onclick="navVers(\''+s[1]+'\')">'+ico(s)+esc(s[0])+'</button>';
      const grp=s=>{ const id=n.id+'|'+s[0], ouv=S.openSub&&id in S.openSub ? S.openSub[id] : s[2].indexOf(k)>=0;
        return '<button class="nav-s nav-grp'+(s[2].indexOf(k)>=0?' grp-on':'')+'" aria-expanded="'+ouv+'" onclick="navGrp(\''+esc(id).replace(/'/g,"\\'")+'\','+ouv+')">'
          +ico(s)+'<span class="nav-grp-lb">'+esc(s[0])+'</span><span class="cv">'+(ouv?'▾':'▸')+'</span></button>'
          +(ouv?'<div class="nav-sub2">'+s[3].map(item).join('')+'</div>':''); };
      h+='<div class="nav-sub">'+sub.map(s=>s[3]?grp(s):s[1]==='#'?(s[2]?'<button class="nav-h'+(k===s[2][0]?' on':'')+'" style="display:block;width:100%;text-align:left;background:none;border:0;cursor:pointer;font-family:inherit" onclick="navVers(\''+s[2][0]+'\')">'+esc(s[0])+'</button>':'<div class="nav-h">'+esc(s[0])+'</div>'):item(s)).join('')+'</div>';
    }
    h+='</div>';
  });
  side.innerHTML=h;
}

function renderCtx(){
  $('ctx').innerHTML=
    '<button class="ctxsel" onclick="toast(\'Sélecteur de société\',\'Visible seulement en multi-sociétés · changement sans rechargement (MUL-03)\')">'
    +'<span><span class="k">Société</span><span class="v">'+esc(DB.societe)+'</span></span></button><span class="ctxsep">›</span>'
   +'<button class="ctxsel" onclick="toast(\'Sélecteur de site\',\'Restreint à secu.UtilisateurSites (ACC-05)\')">'
    +'<span><span class="k">Site</span><span class="v">'+esc(DB.site)+'</span></span></button><span class="ctxsep">›</span>'
   +'<button class="ctxsel" onclick="toast(\'Sélecteur de dépôt\',\'Filtré par le site courant\')">'
    +'<span><span class="k">Dépôt</span><span class="v">'+esc(DB.depot)+'</span></span></button>'
   +'<span style="margin-left:10px"></span>'
   +(can('CAISSE_OUVERTURE')
     ?'<button class="sess" onclick="go(\'/tresorerie/etat-de-caisse\')"><span class="dot"></span>'
      +DB.session.num+' · '+DB.session.ouverte+'</button>'
     :'');
  $('uav').textContent=ROLES[S.role].i;
  $('unm').textContent=ROLES[S.role].u;
  $('url').textContent=ROLES[S.role].n;
  $('brandSt').textContent='Console de gestion · '+ROLES[S.role].n;
  const nl=alertesVisibles().filter(a=>a.u).length;
  $('alrtN').textContent=nl; $('alrtN').style.display=nl?'':'none';
}

function render(){
  if(POS){ renderPOS(); return; }
  /* POS-01 : l'écran de vente s'affiche en plein écran, sans barre latérale,
     avec un retour explicite à l'application. */
  if(key()==='/point-de-vente' && can('VENTE_CREATION')){ if(S.caissier){ openPOS(); return; } S.route='/point-de-vente/portail'; location.hash=S.route; setTimeout(openPOS,0); }   /* sans identification : portail + fenêtre d'identification */
  renderCtx(); renderNav(); renderTabbar();
  const k=key(), s=SCR[k];
  if(!s){ $('bc').innerHTML=''; $('pg').innerHTML=emptyState('Écran non maquetté',
    'La route '+k+' ne fait pas partie des 102 écrans de la maquette.',
    '<button class="b b-p" onclick="go(\'/accueil\')">Retour au poste de travail</button>'); return; }

  // Fil d'Ariane
  const bc=s.bc||[s.t];
  $('bc').innerHTML='<a onclick="go(\'/accueil\')">Accueil</a>'
    +bc.map((b,i)=>'<span>›</span>'+(i===bc.length-1?'<span class="cur">'+esc(b)+'</span>':'<a onclick="go(\''+routeLibelle(b)+'\')">'+esc(b)+'</a>')).join('');

  // Contrôle d'habilitation (ACC-04)
  if(!ecranAutorise(S.role,k,s.perm||'')){ $('pg').innerHTML=denied(s.perm||'ACCES_ECRAN'); renderFoot(); return; }

  // §12 : sur mobile, saisies, comptabilité et paramétrage orientent vers un poste plus large.
  if(estMobile() && horsMobile(k)){ $('pg').innerHTML=orientationEcran(s.t); renderFoot(); renderOverlay(); return; }

  $('pg').innerHTML='<div class="pgh"><div><h1>'+esc(s.t)+'</h1>'
    +(s.sub?'<div class="sub">'+s.sub()+'</div>':'')+'</div>'
    +(s.acts?'<div class="acts">'+s.acts()+'</div>':'')+'</div>'
    + s.r();
  etiqueterTableaux($('pg'));
  renderFoot();
  renderOverlay();
}
function renderFoot(){
  $('foot').innerHTML='<span>'+esc(ROLES[S.role].u)+' · '+esc(ROLES[S.role].n)+'</span>'
   +'<span>Créé le 12/08/2026 par T. Randria</span>'
   +'<span>Modifié le 14/08/2026 par R. Andria</span>'
   +'<span style="margin-left:auto">SoftShop 2.0.0 · '+esc(DB.societe)+'</span>';
}

/* ══ Clavier ══ */
/* Focus piégé dans la modale ouverte (§6, règles communes). */
function pieger(e){
  const mod=document.querySelector('#overlay .mod'); if(!mod) return;
  const f=[...mod.querySelectorAll('button,input,select,textarea,[href]')].filter(x=>!x.disabled&&x.offsetParent!==null);
  if(!f.length) return;
  const i=f.indexOf(document.activeElement);
  if(e.shiftKey&&(i<=0)){ e.preventDefault(); f[f.length-1].focus(); }
  else if(!e.shiftKey&&(i===-1||i===f.length-1)){ e.preventDefault(); f[0].focus(); }
}
function clavierPOS(e){
  const vide=()=>toast('Panier vide','Ajoutez au moins un article','warn');
  const k={
    F2:()=>modal('client-rapide'),
    F3:()=>{ const i=document.querySelector('.pos .fsearch'); if(i){ i.focus(); i.select(); } },
    F4:()=>S.cart.length?modal('derogation'):vide(),
    F5:()=>S.cart.length?modal('derogation'):vide(),
    F6:()=>mettreEnAttente(),
    F7:()=>reprendrePanier(),
    F8:()=>{ if(S.cart.length) modal('encaissement'); }
  }[e.key];
  if(k){ e.preventDefault(); k(); }
}
addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){ e.preventDefault(); PAL?closePal():openPal(); return; }
  if(e.key==='Escape'){
    if(S.pop) fermerPop(); else if(PAL) closePal(); else if(MODAL) closeModal(); else if(S.fdrawer) fermerFiltres();
    else if(S.alerts) toggleAlerts(); else if(S.drawer) toggleDrawer(false); else if(POS) closePOS();
    return;
  }
  if(MODAL && !PAL){
    if(e.key==='Tab') pieger(e);
    /* Ctrl+Entrée valide la modale (§6). */
    if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){
      const b=[...document.querySelectorAll('#overlay .mod .mf .b-p, #overlay .mod .mf .b-d')].pop();
      if(b&&!b.disabled){ e.preventDefault(); b.click(); }
    }
    return;
  }
  if(POS && !PAL){ clavierPOS(e); return; }
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&key()==='/comptabilite/piece'){ e.preventDefault(); toast('Brouillon enregistré','Ctrl+S'); }
});
addEventListener('hashchange',()=>{ const r=location.hash.slice(1); if(r&&r!==S.route){ S.route=r; render(); } });

/* ══ Amorçage ══ */
const roleSel=$('roleSel');
roleSel.innerHTML=Object.keys(ROLES).map(k=>'<option value="'+k+'"'+(k===S.role?' selected':'')+'>'+ROLES[k].n+'</option>').join('');
roleSel.onchange=e=>{ S.role=e.target.value; S.openG=null; S.profil=e.target.value;
  go(accueilProfil()); toast('Profil « '+ROLES[S.role].n+' »','Menus, écran de démarrage et actions rapides adaptés (ACC-04)'); };
$('stateSel').onchange=e=>{ S.state=e.target.value; render(); };
$('themeBtn').onclick=()=>{
  const cur=document.documentElement.getAttribute('data-theme');
  const dark=cur?cur==='dark':matchMedia('(prefers-color-scheme:dark)').matches;
  document.documentElement.setAttribute('data-theme',dark?'light':'dark');
};
$('sideBtn').onclick=e=>{ S.mini=!S.mini; e.target.textContent=S.mini?'Déplier le menu':'Replier le menu'; render(); };

const posRoot=document.createElement('div'); posRoot.id='posRoot'; document.body.appendChild(posRoot);
S.route=location.hash.slice(1)||'/pilotage';
S.openG='pilotage';
render();
toast('Maquette fonctionnelle SoftShop 2.0','Changez de profil dans le bandeau du haut pour voir la navigation et les droits s\'adapter','ok');
