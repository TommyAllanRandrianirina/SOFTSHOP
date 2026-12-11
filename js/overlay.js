/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — SUPERPOSITIONS
   Panneau d'alertes, tiroir de filtres, modale courante, recherche
   globale (ACU-05) et menus déroulants.
   ══════════════════════════════════════════════════════════════════ */

function renderOverlay(){
  const o=$('overlay');
  let h='';
  if(S.alerts){
    const al=alertesVisibles();
    h+='<div class="pnl" role="dialog" aria-label="Alertes"><div class="ph"><h3>Alertes</h3>'
      +'<span class="bg bg-d">'+al.filter(a=>a.u).length+' non lues</span>'
      +'<button class="mx" style="margin-left:auto;width:28px;height:28px;border:0;background:none;cursor:pointer;color:var(--ink-3);font-size:18px" onclick="toggleAlerts()" aria-label="Fermer">×</button></div>'
      +'<div class="pb">'+(al.length?al.map(a=>'<div class="al '+(a.u?'unread':'')+'" onclick="toggleAlerts();ouvrirAlerte('+DB.alertes.indexOf(a)+')">'
        +'<span class="lvl" style="background:'+(a.l===3?'var(--danger)':a.l===2?'var(--warn)':'var(--info)')+'"></span>'
        +'<div style="flex:1"><div class="t">'+esc(a.t)+'</div><div class="m">'+esc(a.m)+'</div><div class="a">'+esc(a.a)+'</div></div>'
        +'</div>').join('')
        :'<div class="empty" style="padding:40px 20px"><h4>Aucune alerte</h4><p>Les alertes mises en sommeil réapparaîtront à l\'échéance choisie.</p></div>')+'</div>'
      +'<div class="mf"><button class="b b-g b-sm" onclick="toutMarquerLu()">Tout marquer comme lu</button>'
      +'<div class="sp"><button class="b b-s b-sm" onclick="toggleAlerts();go(\'/parametrage/audit\')">Paramétrer</button></div></div></div>';
  }
  if(S.fdrawer) h+=tiroirFiltresHTML();
  if(MODAL && MODALS[MODAL.k]){
    const m=MODALS[MODAL.k](MODAL.arg);
    h+='<div class="veil" onclick="if(event.target===this)closeModal()"><div class="mod '+(m.s||'m')+'" role="dialog" aria-modal="true" aria-label="'+esc(m.t)+'" tabindex="-1">'
      +'<div class="mh"><h3>'+esc(m.t)+'</h3><button class="mx" onclick="closeModal()" aria-label="Fermer">×</button></div>'
      +'<div class="mb">'+m.b+'</div><div class="mf">'+m.f+'</div></div></div>';
  }
  if(PAL) h+=palHTML();
  if(S.pop) h+=popHTML();
  o.innerHTML=h;
  etiqueterTableaux(o);
  if(MODAL && MODALS[MODAL.k]){
    const mod=o.querySelector('.mod');
    /* Une saisie efface l'erreur du champ concerné (§10.1). */
    mod.addEventListener('input',e=>effacerErreur(e.target));
    mod.addEventListener('change',e=>effacerErreur(e.target));
    /* Premier champ focalisé à l'ouverture (§6, règles communes). */
    if(MODAL.neuf){
      MODAL.neuf=false;
      const f=mod.querySelector('.mb input:not([readonly]):not([disabled]):not([type=checkbox]),.mb select:not([disabled]),.mb textarea:not([readonly])');
      (f||mod).focus();
    }
  }
  if(PAL){const i=o.querySelector('.palbox input'); if(i) i.focus();}
}
function toggleAlerts(){ S.alerts=!S.alerts; renderOverlay(); renderTabbar(); }

/* ── Centre d'alertes (ALE-01) ─────────────────────────────────────── */
const alertesVisibles = () => DB.alertes.filter(a=>!S.snoozed.has(a));
function ouvrirAlerte(i){ const a=DB.alertes[i]; a.u=0; go(a.r); }
function toutMarquerLu(){
  DB.alertes.forEach(a=>a.u=0); render();
  toast('Toutes marquées comme lues');
}
function mettreEnSommeil(i){
  const a=DB.alertes[i]; S.snoozed.add(a); render();
  toast('Alerte en sommeil','Réapparaîtra dans 4 h','ok',()=>{ S.snoozed.delete(a); render(); });
}

/* ══════════════════════════════════════════════════════════════════
   RECHERCHE GLOBALE (ACU-05)
   Résultats groupés par nature et filtrés par permission ; navigation au
   clavier : ↑ ↓ pour choisir, Entrée pour ouvrir, Échap pour fermer.
   ══════════════════════════════════════════════════════════════════ */
let PAL=false, PALQ='', PALSEL=-1;
function openPal(){ PAL=true; PALQ=''; PALSEL=-1; renderOverlay(); }
function closePal(){ PAL=false; renderOverlay(); }
function palSearch(v){ PALQ=v; PALSEL=-1; const r=$('palres'); if(r) r.innerHTML=palResults(); }
function palKey(e){
  if(e.key==='Escape'){ closePal(); return; }
  const rows=[...document.querySelectorAll('#palres .palr')];
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault(); if(!rows.length) return;
    PALSEL = e.key==='ArrowDown' ? (PALSEL+1)%rows.length : (PALSEL<=0?rows.length-1:PALSEL-1);
    rows.forEach((r,i)=>{ r.classList.toggle('on',i===PALSEL); r.setAttribute('aria-selected',i===PALSEL); });
    rows[PALSEL].scrollIntoView({block:'nearest'});
  }
  if(e.key==='Enter'){ e.preventDefault(); const r=rows[PALSEL<0?0:PALSEL]; if(r) r.click(); }
}

function palResults(){
  const q=PALQ.toLowerCase().trim();
  const grp=[];
  if(can('CATALOGUE_CONSULTATION')){
    const a=DB.articles.filter(x=>!q||x.r.toLowerCase().includes(q)||x.d.toLowerCase().includes(q)).slice(0,4);
    if(a.length) grp.push(['Articles',a.map(x=>['/catalogue/articles',x.r,x.d,F(x.pv)+' Ar'])]);
  }
  if(can('TIERS_CONSULTATION')){
    const t=DB.tiers.filter(x=>!q||x.c.toLowerCase().includes(q)||x.n.toLowerCase().includes(q)).slice(0,4);
    if(t.length) grp.push(['Tiers',t.map(x=>[x.t==='C'?'/tiers/clients':'/tiers/fournisseurs',x.c,x.n,x.tel])]);
  }
  const d=DB.docs.concat(DB.achats).filter(x=>!q||x.n.toLowerCase().includes(q)||(x.t||'').toLowerCase().includes(q)).slice(0,4);
  if(d.length) grp.push(['Documents',d.map(x=>['/document/'+x.n,x.n,x.tyl+' · '+(x.t||'interne'),F(x.ttc)+' Ar'])]);
  if(!grp.length) return '<div class="empty" style="padding:34px"><h4>Aucun résultat</h4>'
    +'<p>Aucun élément ne correspond à « '+esc(PALQ)+' ». Vérifiez l\'orthographe ou élargissez votre recherche.</p></div>';
  return grp.map(g=>'<div class="palg">'+g[0]+'</div>'
    +g[1].map(r=>'<div class="palr" role="option" onclick="closePal();go(\''+r[0]+'\')">'
      +'<span class="c">'+esc(r[1])+'</span><span class="l">'+esc(r[2])+'</span><span class="x">'+esc(r[3])+'</span></div>').join('')).join('');
}
function palHTML(){
  return '<div class="pal" onclick="if(event.target===this)closePal()"><div class="palbox" role="dialog" aria-label="Recherche globale">'
   +'<input placeholder="Rechercher un article, un tiers, un numéro de pièce…" aria-label="Rechercher" value="'+esc(PALQ)+'" oninput="palSearch(this.value)" '
   +'onkeydown="palKey(event)">'
   +'<div class="palres" id="palres" role="listbox">'+palResults()+'</div>'
   +'<div style="padding:9px 18px;border-top:1px solid var(--line);display:flex;gap:16px" class="mini">'
   +'<span>↑ ↓ naviguer</span><span>↵ ouvrir</span><span>Échap fermer</span>'
   +'<span style="margin-left:auto">Résultats filtrés par vos permissions</span></div></div></div>';
}
