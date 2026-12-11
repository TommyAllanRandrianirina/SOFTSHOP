/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — FILTRES DES LISTES (patron 4.1)
   Recherche libre, pastilles de filtre, menu des valeurs et tiroir de
   filtres (tablette et mobile, §12).
   ----------------------------------------------------------------------
   Chaque liste déclare ses pastilles dans LISTES[clé] :
     k:'per'  pastille de périmètre, active à l'ouverture de l'écran : elle
              décrit la requête qui a produit les données de démonstration.
              La retirer n'en fait pas apparaître d'autres.
     k:'oui'  filtre booléen (Avec reliquat, En rupture…) — t(ligne).
     k:'val'  filtre à valeurs — v(ligne) ; le menu propose les valeurs des
              données (ou opts) avec leur effectif.
   L'état est conservé par écran pendant la session, comme le prévoit
   sys_.PreferencesListes ; « Réinitialiser » le remet à l'état d'origine.
   ══════════════════════════════════════════════════════════════════ */

const LISTES = {};

const sansAccent = s => String(s==null?'':s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();

function fst(key){
  const L=LISTES[key];
  if(!S.f[key]) S.f[key]={q:'', c:L.chips.map(c=>c.k==='val'?null:!!c.on), x:null};
  return S.f[key];
}

/* Lignes conservées par les filtres actifs (ignore : rang d'une pastille à exclure). */
function filtrer(key, rows, ignore){
  const L=LISTES[key], st=fst(key), q=sansAccent(st.q.trim());
  return rows.filter(r=>{
    for(let i=0;i<L.chips.length;i++){
      if(i===ignore) continue;
      const c=L.chips[i], v=st.c[i];
      if(c.k==='oui' && v && !c.t(r)) return false;
      if(c.k==='val' && v!=null && String(c.v(r))!==v) return false;
    }
    if(L.x && st.x!=null && !L.x(r,st.x)) return false;
    if(q && L.q && !sansAccent(L.q.txt(r)).includes(q)) return false;
    return true;
  });
}

/* Vrai dès qu'un critère diffère de l'état d'ouverture de l'écran. */
function filtresModifies(key){
  const L=LISTES[key], st=fst(key);
  return !!st.q.trim() || st.x!=null || L.chips.some((c,i)=>c.k==='val'?st.c[i]!=null:st.c[i]!==!!c.on);
}
function nbPastillesActives(key){
  const L=LISTES[key], st=fst(key);
  return L.chips.filter((c,i)=>c.k==='val'?st.c[i]!=null:st.c[i]).length+(st.x!=null?1:0);
}

/* ── Rendu ─────────────────────────────────────────────────────────── */
function pastilles(key){
  const L=LISTES[key], st=fst(key);
  return L.chips.map((c,i)=>{
    const on = c.k==='val' ? st.c[i]!=null : st.c[i];
    const lib = typeof c.l==='function' ? c.l() : c.l;
    const txt = c.k==='val' && on ? (c.lv ? c.lv(st.c[i]) : lib+' : '+st.c[i]) : lib;
    const act = c.k==='val' ? "chipMenu(event,'"+key+"',"+i+")" : "chipBascule('"+key+"',"+i+")";
    const x = on ? ' <span class="x"'+(c.k==='val'?' onclick="event.stopPropagation();chipVal(\''+key+'\','+i+',null)"':'')+'>×</span>' : '';
    return '<button class="fchip'+(on?' on':'')+'" onclick="'+act+'">'+esc(txt)+x+'</button>';
  }).join('');
}
function recherche(key){
  const L=LISTES[key];
  return L.q ? '<input class="fsearch" placeholder="'+esc(L.q.ph)+'" value="'+esc(fst(key).q)+'" oninput="fRecherche(\''+key+'\',this)">' : '';
}
const IC_FILTRE='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h18l-7 8v6l-4 2v-8z"/></svg>';
/* Barre complète : bouton de tiroir (masqué sur grand écran), pastilles,
   recherche, réinitialisation. lib : libellé du lien de réinitialisation. */
function barreFiltres(key, lib){
  const n=nbPastillesActives(key);
  return '<div class="filters">'
    +'<button class="fchip ftiroir" onclick="ouvrirFiltres(\''+key+'\')">'+IC_FILTRE+'Filtres'+(n?' <span class="fnb">'+n+'</span>':'')+'</button>'
    +pastilles(key)+recherche(key)
    +'<button class="freset" onclick="resetFiltres(\''+key+'\')">'+(lib||'Réinitialiser les filtres')+'</button></div>';
}

/* ── Actions ───────────────────────────────────────────────────────── */
function chipBascule(key,i){ const st=fst(key); st.c[i]=!st.c[i]; S.pop=null; render(); }

function chipVal(key,i,j){
  const L=LISTES[key], st=fst(key);
  const v = j==null ? null : (S.pop&&S.pop.opts[j] ? S.pop.opts[j].v : null);
  st.c[i]=v; S.pop=null; render();
  if(!L.rows && v!=null) toast('Filtre appliqué', (typeof L.chips[i].l==='function'?L.chips[i].l():L.chips[i].l)+' : '+v);
}

function fRecherche(key, el){
  const pos=el.selectionStart, inDrawer=!!el.closest('.pnl');
  fst(key).q=el.value; render();
  const i=document.querySelector((inDrawer?'.pnl':'#pg')+' .fsearch');
  if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(e){} }
}

function resetFiltres(key){
  const L=LISTES[key];
  delete S.f[key]; S.pop=null; S.sel=new Set(); render();
  toast('Filtres réinitialisés', L.reset===undefined?'Les filtres sont persistés dans sys_.PreferencesListes':L.reset);
}

/* Valeurs proposées par le menu d'une pastille, avec leur effectif calculé
   sur les lignes retenues par les autres critères. */
function optionsPastille(key,i){
  const L=LISTES[key], c=L.chips[i];
  const all = L.rows ? L.rows() : [];
  const vals = c.opts ? c.opts.slice()
    : [...new Set(all.map(r=>c.v(r)).filter(v=>v!=null&&v!==''))].map(String).sort((a,b)=>a.localeCompare(b,'fr'));
  const base = L.rows ? filtrer(key, all, i) : null;
  return vals.map(v=>({v:v, n: base ? base.filter(r=>String(c.v(r))===v).length : null}));
}

function chipMenu(ev,key,i){
  if(S.pop && S.pop.key===key && S.pop.i===i){ fermerPop(); return; }
  const r=ev.currentTarget.getBoundingClientRect(), opts=optionsPastille(key,i);
  const w=250, h=Math.min(64+opts.length*35, 360);
  let x=Math.min(r.left, innerWidth-w-8), y=r.bottom+6;
  if(y+h>innerHeight-8 && r.top-h-6>8) y=r.top-h-6;
  S.pop={type:'filtre', key:key, i:i, x:Math.max(8,x), y:y, opts:opts};
  renderOverlay();
}
function fermerPop(){ if(S.pop){ S.pop=null; renderOverlay(); } }

/* Menu déroulant, affiché dans la couche de superposition. */
function popHTML(){
  const p=S.pop; if(!p) return '';
  let h='<div class="fpop-veil" onclick="fermerPop()"></div><div class="fpop" style="left:'+p.x+'px;top:'+p.y+'px">';
  if(p.type==='filtre'){
    const c=LISTES[p.key].chips[p.i], cur=fst(p.key).c[p.i];
    h+='<div class="palg">'+esc(typeof c.l==='function'?c.l():c.l)+'</div>'
      +p.opts.map((o,j)=>'<button class="fpop-i'+(cur===o.v?' on':'')+'" onclick="chipVal(\''+p.key+'\','+p.i+','+j+')">'
        +'<span>'+esc(o.v)+'</span>'+(o.n!=null?'<span class="fpop-n">'+o.n+'</span>':'')+'</button>').join('')
      +(cur!=null?'<button class="fpop-clr" onclick="chipVal(\''+p.key+'\','+p.i+',null)">Retirer ce filtre</button>':'');
  } else if(p.type==='ctx'){
    h+='<div class="palg">'+esc(p.titre)+'</div>'
      +p.opts.map((o,j)=>'<button class="fpop-i'+(o===p.cur?' on':'')+'" onclick="choisirCtx(\''+p.champ+'\','+j+')"><span>'+esc(o)+'</span></button>').join('')
      +(p.note?'<div class="fpop-note">'+esc(p.note)+'</div>':'');
  }
  return h+'</div>';
}

/* Tiroir de filtres (sous 1024 px, §12) : mêmes pastilles, empilées. */
function ouvrirFiltres(key){ S.fdrawer=key; S.pop=null; renderOverlay(); }
function fermerFiltres(){ S.fdrawer=false; S.pop=null; renderOverlay(); }
function tiroirFiltresHTML(){
  const key=S.fdrawer; if(!key || !LISTES[key]) return '';
  return '<div class="pnl-veil" onclick="fermerFiltres()"></div><div class="pnl fpnl" role="dialog" aria-label="Filtres"><div class="ph"><h3>Filtres</h3>'
    +'<button class="mx" style="margin-left:auto;width:28px;height:28px;border:0;background:none;cursor:pointer;color:var(--ink-3);font-size:18px" onclick="fermerFiltres()" aria-label="Fermer">×</button></div>'
    +'<div class="pb"><div class="fdr">'+pastilles(key)+'</div></div>'
    +'<div class="mf"><button class="b b-g b-sm" onclick="resetFiltres(\''+key+'\')">Réinitialiser les filtres</button>'
    +'<div class="sp"><button class="b b-s b-sm" onclick="fermerFiltres()">Afficher les résultats</button></div></div></div>';
}

/* Liste vide parce que les filtres sont trop restrictifs (§10.1). */
function aucunResultat(key){
  return emptyState('Aucun résultat pour ces critères','Aucun élément ne correspond aux filtres actifs.',
    '<button class="b b-s" onclick="resetFiltres(\''+key+'\')">Réinitialiser les filtres</button>');
}
