/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — POINT DE VENTE (POS-01 à POS-18)
   Écran plein cadre tactile : sélection, panier, encaissement.
   ══════════════════════════════════════════════════════════════════ */

let POS=false, POSTAB='cat', POSCAT='Épicerie', POSQ='';
/* [libellé, code, type, référence (Aucune|Facultative|Obligatoire), opérateurs] — synchronisé avec Paramétrage › Modes de paiement */
const MODES_PAIEMENT=[['Espèces','ESP','Espèces','Aucune',[]],['Mobile money','MM','Mobile money','Obligatoire',['MVola','Orange Money','Airtel Money']],['Carte bancaire','CB','Carte bancaire','Facultative',[]],['Chèque','CHQ','Chèque','Obligatoire',[]],['Virement','VIR','Virement','Facultative',[]],['À crédit','CRE','Crédit','Aucune',[]]];
const typeMode = i => (MODES_PAIEMENT[i]||[])[2]||'';
const labelRef = i => typeMode(i)==='Chèque'?'N° de chèque':typeMode(i)==='Carte bancaire'?'N° d\'autorisation':'Référence de paiement';
/* Compteurs de la session affichés dans la barre d'état. */
const CAISSE={tickets:42, encaisse:1284500, prochain:4822};

function openPOS(){ if(!can('VENTE_CREATION')){toast('Accès refusé','Permission VENTE_CREATION requise','err');return;} POS=true; renderPOS(); }
function closePOS(){
  POS=false; POSQ=''; $('posRoot').innerHTML='';
  /* On quitte la route plein écran pour éviter d'y revenir immédiatement. */
  if(S.route==='/point-de-vente') { S.route='/point-de-vente/tickets'; location.hash=S.route; }
  render();
}

function addCart(r){
  const a=DB.articles.find(x=>x.r===r);
  /* Rupture : articles de remplacement de la fiche article (catalogue.js) s'il y en a, sinon blocage */
  if(a.q!==null && a.q<=0 && typeof artRempProposer==='function' && artRempProposer(r,'pos')) return;
  if(a.q!==null && a.q<=0){ toast('Article indisponible',a.d+' — stock à '+a.q+'. Comportement paramétrable : blocage ou avertissement (POS-06).','warn'); return; }
  const l=S.cart.find(x=>x.r===r);
  if(l) l.q++; else { const p=prixPOS(r); S.cart.push({r:a.r,d:a.d,pv:p.prix,q:1,u:a.u,src:p.src,grille:p.grille}); }
  renderPOS();
}
/* Prix servi au client du panier : grille de sa fiche client, sinon tarification standard (ext-ventes.js). */
function prixPOS(r){
  if(typeof prixVenteClient==='function') return prixVenteClient(S.client, r);
  const a=DB.articles.find(x=>x.r===r); return {prix:a?a.pv:0, src:'standard', grille:null};
}
function qty(r,n){ const l=S.cart.find(x=>x.r===r); if(!l)return; l.q+=n; if(l.q<=0) S.cart=S.cart.filter(x=>x.r!==r); renderPOS(); }
function clearCart(){
  const c=S.cart; S.cart=[]; renderPOS();
  toast('Panier vidé','','ok',()=>{ S.cart=c; renderPOS(); });
}

/* ── Recherche et lecture code-barres (focus permanent, F3) ─────── */
function posRecherche(el){ POSQ=el.value; const z=document.querySelector('.pos .zc'); if(z) z.innerHTML=vignettes(); }
/* Entrée valide une lecture : référence exacte, ou résultat unique. */
function posEntree(e){
  if(e.key!=='Enter') return;
  const q=sansAccent(POSQ.trim()); if(!q) return;
  const exact=DB.articles.find(a=>sansAccent(a.r)===q), res=articlesPOS();
  const a=exact||(res.length===1?res[0]:null);
  if(a){ POSQ=''; addCart(a.r); }
  else toast(res.length?'Plusieurs articles':'Article introuvable', res.length?res.length+' articles correspondent : touchez la vignette voulue.':'Aucun article ne correspond à « '+POSQ+' ».','warn');
}
function articlesPOS(){
  const q=sansAccent(POSQ.trim());
  if(q) return DB.articles.filter(a=>sansAccent(a.r+' '+a.d+' '+a.c).includes(q));
  return POSTAB==='fav'?DB.articles.slice(0,6):DB.articles.filter(a=>a.c===POSCAT);
}
function vignettes(){
  const arts=articlesPOS();
  if(!arts.length) return '<div class="empty" style="padding:40px 20px"><h4>Aucun article</h4><p>Aucun article ne correspond à « '+esc(POSQ)+' ».</p></div>';
  return '<div class="tiles">'
    +arts.map(a=>'<button class="tile '+(a.q!==null&&a.q<=0?'out':'')+'" onclick="addCart(\''+a.r+'\')">'
      +'<span class="d">'+esc(a.d)+'</span><span class="p">'+F(prixPOS(a.r).prix)+' Ar</span>'
      +'<span class="s">'+(a.q===null?'service':(a.q<=0?'Rupture':'stock '+a.q+' '+a.u))+'</span></button>').join('')
    +'</div>';
}

/* ── Paniers en attente (POS-10, F6 / F7) ──────────────────────────── */
function mettreEnAttente(){
  if(!S.cart.length){ toast('Panier vide','','warn'); return; }
  const p={cart:S.cart, client:S.client};
  S.held.push(p); S.cart=[]; S.client=null; renderPOS();
  toast('Panier mis en attente','Reprise possible dans la même session (POS-10)','ok',()=>{
    S.held=S.held.filter(x=>x!==p);
    if(!S.cart.length){ S.cart=p.cart; S.client=p.client; } else S.held.push(p);
    renderPOS(); });
}
function reprendrePanier(){
  if(!S.held.length){ toast('Aucun panier en attente','Mettez un panier de côté avec F6 pour le reprendre ensuite.','warn'); return; }
  if(S.cart.length){ toast('Panier en cours','Mettez-le en attente (F6) avant d\'en reprendre un autre.','warn'); return; }
  const p=S.held.pop(); S.cart=p.cart; S.client=p.client; renderPOS();
  toast('Panier repris',p.cart.length+' ligne'+(p.cart.length>1?'s':'')+' · '+(p.client||'Client comptoir'));
}

/* ── Encaissement (M-11) ───────────────────────────────────────────── */
/* total à encaisser : TTC du panier moins les paiements par bon d achat ou points (ext-bons.js) */
const ttcPanier = () => Math.max(0, Math.round(S.cart.reduce((a,l)=>a+l.q*l.pv,0)*1.2) - (S.deduc||[]).reduce((a,x)=>a+x.m,0));
function choisirMode(i){
  const t=ttcPanier();
  S.pay.mode=i;
  if(typeMode(i)==='Crédit') S.pay.remis=0;        /* vente à crédit : rien n'est encaissé maintenant */
  else if(typeMode(i)!=='Espèces') S.pay.remis=t;  /* autres modes : montant exact */
  S.pay.ref=''; S.pay.op=(MODES_PAIEMENT[i]||[])[4]&&MODES_PAIEMENT[i][4][0]||'';
  renderOverlay();
}
function saisirRemis(el){
  S.pay.remis=NUM(el.value);
  const m=champ(mb(),'Monnaie'), t=ttcPanier();
  if(m) m.value=F(S.pay.remis-t>0?S.pay.remis-t:0);
}
function ajouterRemis(v){
  if(typeMode(S.pay.mode)!=='Espèces'){ const k=MODES_PAIEMENT.findIndex(m=>m[2]==='Espèces'); if(k<0) return; S.pay.mode=k; S.pay.remis=0; }
  S.pay.remis=(isNaN(S.pay.remis)?0:S.pay.remis)+v; renderOverlay();
}
function encaisser(){
  const t=ttcPanier(), p=S.pay;
  /* POS-08 : pas de validation si le montant encaissé est inférieur au total dû. */
  const ok=checkForm(mb(), r=>{
    const e=[];
    const ty=typeMode(p.mode), M=MODES_PAIEMENT[p.mode]||[], rf=(p.ref||'').trim().toUpperCase();
    if(ty==='Espèces' && p.remis<t) e.push([champ(r,'Montant remis'),'Montant insuffisant : '+FS(p.remis)+' Ar remis pour '+FS(t)+' Ar dû.']);
    if(M[3]==='Obligatoire' && rf.length<(ty==='Mobile money'?6:3)) e.push([champ(r,labelRef(p.mode)),'Référence obligatoire pour ce mode de paiement'+(ty==='Mobile money'?' (6 caractères minimum, reçue par SMS)':'')+'.']);
    else if(ty==='Mobile money' && rf && (X.mm||[]).some(x=>x.tx.toUpperCase()===rf)) e.push([champ(r,labelRef(p.mode)),'Référence déjà utilisée pour un autre règlement (doublon).']);
    if(ty==='Crédit' && !S.client) e.push([r.querySelector('.pays'),'Sélectionnez un client avant une vente à crédit (F2).']);
    return e;
  });
  if(!ok) return;
  const n='TK-2026-00'+(CAISSE.prochain++), rendu=typeMode(p.mode)==='Espèces'&&p.remis>t?p.remis-t:0;
  if(typeMode(p.mode)==='Mobile money'){ const op=p.op||'MVola'; (X.mm=X.mm||[]).unshift({d:aujourdhui,mode:op,op:{MVola:'Telma','Orange Money':'Orange','Airtel Money':'Airtel'}[op],tel:'—',tx:(p.ref||'').trim().toUpperCase(),m:t,fa:n,lie:'Lié'}); }
  CAISSE.tickets++; if(typeMode(p.mode)!=='Crédit') CAISSE.encaisse+=t;
  closeModal(); S.cart=[]; S.client=null; renderPOS();
  toast('Vente encaissée',n+' · '+F(t)+' Ar · '+(typeMode(p.mode)==='Espèces'?'ticket imprimé, tiroir ouvert'+(rendu?' · monnaie '+F(rendu)+' Ar':''):typeMode(p.mode)==='Crédit'?'vente à crédit enregistrée':typeMode(p.mode)==='Mobile money'?'Mobile Money '+(p.op||'MVola')+' · réf. '+(p.ref||'').trim().toUpperCase():'ticket imprimé'+(p.ref?' · '+MODES_PAIEMENT[p.mode][0]+' réf. '+p.ref.trim():'')),'ok');
}

/* POS-15 : tablette 10 pouces minimum — sur téléphone, message d'orientation. */
function posOrientation(){
  return '<div class="pos">'
  +'<div class="posh"><span class="ti">Point de vente</span>'
   +'<button class="b b-s b-sm" style="margin-left:auto" onclick="closePOS()">Quitter le point de vente</button></div>'
  +'<div class="orient"><div class="denied">'
   +'<svg class="lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" style="color:var(--accent)"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 19v2M18 19v2"/></svg>'
   +'<h2>Écran réservé à la tablette</h2>'
   +'<p>Le point de vente demande une tablette de 10 pouces minimum, en orientation paysage, ou un poste de caisse.</p>'
   +'<p style="margin-top:14px"><button class="b b-p" onclick="closePOS()">Retour à l\'application</button></p></div></div>'
  +'</div>';
}

function renderPOS(){
  if(estMobile()){ $('posRoot').innerHTML=posOrientation(); renderOverlay(); return; }
  const cats=[...new Set(DB.articles.map(a=>a.c))];
  const ht=S.cart.reduce((a,l)=>a+l.q*l.pv,0), tva=Math.round(ht*.2);
  const nbA=S.cart.reduce((a,l)=>a+l.q,0);
  $('posRoot').innerHTML='<div class="pos">'
  +'<div class="posh"><span class="ti">Point de vente</span>'
   +'<span class="mt">Analakely · Caisse 1 · Hery Rakoto · session ouverte depuis 3 h 12</span>'
   +'<span class="bg bg-o" style="margin-left:auto">Session ouverte</span>'
   +'<button class="b b-s b-sm" onclick="closePOS()">Quitter le point de vente</button></div>'
  +'<div class="posb">'
   /* Zone 1 : sélection */
   +'<div class="posz possel"><div class="zh">'
    +'<input class="fsearch" style="flex:1;height:36px" placeholder="Rechercher ou scanner un code-barres… (F3)" aria-label="Rechercher ou scanner un article" value="'+esc(POSQ)+'" oninput="posRecherche(this)" onkeydown="posEntree(event)" autofocus>'
    +'</div><div class="zh" style="border-top:0;padding-top:0">'
    +'<div class="tabs"><button class="tab '+(POSTAB==='fav'?'on':'')+'" onclick="POSTAB=\'fav\';POSQ=\'\';renderPOS()">Favoris</button>'
    +cats.map(c=>'<button class="tab '+(POSTAB==='cat'&&POSCAT===c?'on':'')+'" onclick="POSTAB=\'cat\';POSCAT=\''+c+'\';POSQ=\'\';renderPOS()">'+c+'</button>').join('')
    +'</div></div>'
    +'<div class="zc">'+vignettes()+'</div></div>'
   /* Zone 2 : panier */
   +'<div class="posz poscart"><div class="zh">'
    +'<button class="b b-s b-sm" onclick="modal(\'client-rapide\')" style="flex:1;justify-content:center">'
    +esc(S.client||'Client comptoir')+(S.client&&typeof grilleClient==='function'?' · '+esc((grilleClient(S.client)||{libelle:'tarif standard'}).libelle):'')+' (F2)</button>'
    +(S.cart.length?'<button class="b b-g b-sm" onclick="clearCart()" title="Vider le panier">🗑</button>':'')+'</div>'
    +'<div class="cart">'
    +(S.cart.length?S.cart.map(l=>'<div class="cl"><div><div class="d">'+esc(l.d)+'</div>'
      +'<div class="q">'+F(l.pv)+' Ar × '+l.q+' '+l.u
        +(S.client?' · <span title="Prix issu de la fiche client" style="color:'+(l.src==='grille'?'var(--accent)':'var(--ink-3)')+'">'
          +(l.src==='grille'?'grille '+esc(l.grille):'tarif standard')+'</span>':'')+'</div>'
      +'<div class="qa"><button class="qb" onclick="qty(\''+l.r+'\',-1)" aria-label="Retirer une unité">−</button>'
      +'<span style="font-family:var(--mono);font-size:12px;min-width:22px;text-align:center">'+l.q+'</span>'
      +'<button class="qb" onclick="qty(\''+l.r+'\',1)" aria-label="Ajouter une unité">+</button>'
      +'<button class="qb" onclick="modal(\'derogation\')" title="Remise de ligne (F4)">%</button></div></div>'
      +'<div class="t">'+F(l.q*l.pv)+'</div></div>').join('')
     :'<div class="empty" style="padding:44px 20px">'
      +'<svg class="ei" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12h11L21 7H6"/></svg>'
      +'<h4>Panier vide</h4><p>Scannez un code-barres ou touchez une vignette pour démarrer la vente.</p></div>')
    +'</div>'
    +'<div class="tot">'
     +'<div class="tr"><span>Total HT</span><b>'+F(ht)+'</b></div>'
     +'<div class="tr"><span>TVA 20 %</span><b>'+F(tva)+'</b></div>'
     +'<div class="tr big"><span>Total TTC</span><b>'+F(ht+tva)+'</b></div>'
     +'<div class="tr" style="margin-top:6px"><span>'+nbA+' article'+(nbA>1?'s':'')+' · '+S.cart.length+' ligne'+(S.cart.length>1?'s':'')+'</span>'
     +'<button class="b b-g b-sm" onclick="modal(\'derogation\')">Remise globale (F5)</button></div>'
    +'</div></div>'
   /* Zone 3 : encaissement */
   +'<div class="posz poscash"><div class="zh"><b style="font-size:13px">Encaissement</b></div>'
    +'<div class="pays">'
    +MODES_PAIEMENT.map((m,i)=>[m,i]).filter(x=>!['Virement','Crédit'].includes(x[0][2]))
      .map(([m,i])=>'<button class="pay" onclick="'+(S.cart.length?'modal(\'encaissement\');choisirMode('+i+')':'toast(\'Panier vide\',\'Ajoutez au moins un article\',\'warn\')')+'">'
       +m[0]+'<small>'+m[1]+'</small></button>').join('')+'</div>'
    +'<div style="padding:0 12px;display:flex;flex-direction:column;gap:8px">'
    +'<button class="b b-s" style="width:100%;justify-content:center" onclick="'+(S.cart.length?'modal(\'derogation\')':'toast(\'Panier vide\',\'\',\'warn\')')+'">Vente à crédit</button>'
    +'<button class="b b-s" style="width:100%;justify-content:center" onclick="mettreEnAttente()">Mettre en attente (F6)</button>'
    +'<button class="b b-p b-lg" style="width:100%;justify-content:center" '
     +(S.cart.length?'':'disabled title="Ajoutez au moins un article au panier" ')+'onclick="modal(\'encaissement\')">Encaisser (F8)</button>'
    +'</div>'
    +'<div style="margin-top:auto;padding:12px"><div class="note note-i" style="margin:0">'
     +'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v4h1"/></svg>'
     +'<div>Cible : encaisser une vente de 3 lignes en <b>moins de 30 secondes</b> (OBJ-03).</div></div></div>'
   +'</div></div>'
  +'<div class="poskeys"><span><b>F2</b> client</span><span><b>F3</b> recherche</span><span><b>F4</b> remise ligne</span>'
   +'<span><b>F5</b> remise globale</span><span><b>F6</b> mise en attente</span><span><b>F7</b> reprendre'+(S.held.length?' ('+S.held.length+')':'')+'</span>'
   +'<span><b>F8</b> encaisser</span><span><b>Échap</b> abandonner</span>'
   +'<span style="margin-left:auto">Tickets du jour : <b>'+CAISSE.tickets+'</b> · Encaissé : <b>'+FS(CAISSE.encaisse)+' Ar</b></span></div>'
  +'</div>';
  renderOverlay();
  /* Focus permanent sur la recherche (POS, zone Sélection), hors modale. */
  if(!MODAL&&!PAL){ const i=document.querySelector('.pos .fsearch'); if(i) i.focus({preventScroll:true}); }
}
