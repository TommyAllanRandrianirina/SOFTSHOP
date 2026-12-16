/* ══════════════════════════════════════════════════════════════════
   DOCUMENTS — SITE, DÉPÔT ET EMPLACEMENTS
   • En-tête de toutes les pièces de vente et d'achat : un seul site et un seul dépôt par pièce
     (dépôts actifs du site, Paramétrage › Dépôts).
   • Pièces qui mouvementent le stock — vente : bon de livraison (BLV), facture (FV) ;
     achat : réception (BRC) — : si le dépôt a des emplacements paramétrés, chaque ligne est
     RÉPARTIE sur un ou plusieurs emplacements avec une quantité par emplacement (somme = quantité).
       – saisie directe : répartition dans la ligne de saisie des articles (avant « Ajouter ») ;
       – ligne existante : bouton « Répartir » du tableau des lignes ;
       – transformation (⇄) : répartition par ligne dans la fenêtre de transformation.
     Vente : emplacements qui contiennent l'article proposés en premier (quantité affichée).
     Réception : emplacement qui contient déjà l'article, sinon le premier vide en réserve.
   • Validation : site et dépôt cohérents ; répartition complète de chaque ligne ;
     dépôt géré par le WMS : le stock de chaque emplacement est mouvementé.
   Données : pièce {site, dep} ; ligne {emps:[{c:code, q:quantité}], emp:1er code}
   ══════════════════════════════════════════════════════════════════ */
(function(){
  const W = window, D = () => W.DEP_API;
  const MVT = {BLV:-1, FV:-1, BRC:1};                 /* types qui mouvementent le stock : sortie (-1) / entrée (+1) */
  const ACHATS = ['DA','BC','BRC','FA','BRF'];
  const estAchat = d => ACHATS.indexOf(d.ty)>=0;
  const docDe = (k,n) => (k==='a'?DB.achats:DB.docs).find(x=>x.n===n);
  const q1 = s => String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;');

  const sites = () => D() ? D().sites() : [DB.site];
  const depots = site => DB.depots.filter(x=>x.actif!==false && (!site || x.site===site));
  const depOk = (site, c) => depots(site).some(x=>x.c===c);
  /* Emplacements utilisables d'un dépôt (non bloqués) ; [] si le dépôt n'est pas structuré */
  const empls = c => D() ? D().emps(c).filter(e=>!e.bloque) : [];
  const structure = c => !!(D() && D().emps(c).length);
  /* Quantité d'un article dans un emplacement (dépôts gérés par le WMS) */
  const qteArt = (code, a) => ((X.w&&X.w.stk)||[]).filter(r=>r.loc===code&&r.art===a).reduce((s,r)=>s+r.qte,0);
  const wms = c => { const x=D()&&D().dep(c); return !!(x&&x.wms); };
  const gere = d => MVT[d.ty]!==undefined;
  const sensDe = ty => MVT[ty] || (ACHATS.indexOf(ty)>=0 ? 1 : -1);
  const actif = d => gere(d) && !!d.dep && structure(d.dep);

  /* Emplacement proposé pour une ligne (sauf ceux déjà pris) */
  function suggestion(dep, a, sens, pris){
    const E=empls(dep).filter(e=>!(pris||[]).includes(e.code)); if(!E.length) return '';
    if(wms(dep)){ const avec=E.map(e=>({e:e,q:qteArt(e.code,a)})).filter(x=>x.q>0).sort((x,y)=>y.q-x.q);
      if(avec.length) return avec[0].e.code;
      if(sens>0){ const res=E.filter(e=>e.zone==='Réserve'&&!(e.qte>0)); if(res.length) return res[0].code; } }
    return E[0].code; }

  /* Site et dépôt valides pour une pièce en saisie (dépôt actif du site ; rayon pour la vente, réserve pour l'achat) */
  function normaliser(d){
    if(!d.site || sites().indexOf(d.site)<0) d.site = DB.site;
    if(!depOk(d.site, d.dep)){ const L=depots(d.site); const pref=estAchat(d)?L.find(x=>x.type==='Réserve'):L.find(x=>x.type==='Rayon'); d.dep=(pref||L[0]||{}).c||''; }
  }

  /* ── En-tête : Site + Dépôt (2 champs .f) ── */
  function champs(d, modif, k){
    if(!modif) return '<div class="f"><label>Site</label><input value="'+esc(d.site||'—')+'" readonly></div>'
      +'<div class="f"><label>Dépôt</label><input value="'+esc((d.dep||'—')+(D()&&D().dep(d.dep)?' · '+D().dep(d.dep).n:''))+'" readonly></div>';
    normaliser(d);
    const L=depots(d.site);
    return '<div class="f"><label>Site <span class="req">*</span></label><select onchange="lieuxSite(\''+k+'\',\''+q1(d.n)+'\',this.value)">'
        +sites().map(s=>'<option'+(s===d.site?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select><span class="hint">Un seul site par pièce</span></div>'
      +'<div class="f"><label>Dépôt <span class="req">*</span></label><select onchange="lieuxDep(\''+k+'\',\''+q1(d.n)+'\',this.value)">'
        +(L.length?L.map(x=>'<option value="'+esc(x.c)+'"'+(x.c===d.dep?' selected':'')+'>'+esc(x.c+' · '+x.n)+(x.wms?' (WMS)':'')+'</option>').join(''):'<option value="">Aucun dépôt actif sur ce site</option>')+'</select>'
        +'<span class="hint">Un seul dépôt par pièce'+(gere(d)?(structure(d.dep)?' · emplacements à répartir sur chaque ligne':' · dépôt sans emplacement paramétré'):'')+'</span></div>';
  }
  const viderEmps = d => (d.lignes||[]).forEach(l=>{ l.emps=null; l.emp=''; });
  W.lieuxSite = (k,n,v) => { const d=docDe(k,n); if(!d||d.e!==1) return; d.site=v; d.dep=''; normaliser(d); viderEmps(d); render(); };
  W.lieuxDep  = (k,n,v) => { const d=docDe(k,n); if(!d||d.e!==1) return; d.dep=v; viderEmps(d); render(); };

  /* ══ Répartition d'une ligne : éditeur commun (lignes « emplacement + quantité ») ══ */
  const optsEmp = (dep, a, sens, sel) => { const E=empls(dep), w=wms(dep), s=sel||suggestion(dep,a,sens);
    const L=E.map(e=>({e:e,q:w?qteArt(e.code,a):0})); if(sens<0) L.sort((x,y)=>y.q-x.q);
    return L.length ? L.map(o=>'<option value="'+esc(o.e.code)+'"'+(o.e.code===s?' selected':'')+'>'+esc(o.e.code)+(o.q?' · '+FQ(o.q):'')+'</option>').join('') : '<option value="">Sans emplacement</option>'; };
  const ligneRep = (dep, a, sens, r) => '<div class="lx-row" style="display:flex;gap:4px;align-items:center;margin:2px 0">'
    +'<select class="lx-c" style="width:132px;height:28px;font-size:12.5px;padding:0 6px">'+optsEmp(dep,a,sens,r&&r.c)+'</select>'
    +'<input class="lx-q num" style="width:70px;height:28px;font-size:12.5px;padding:0 6px" placeholder="tout" value="'+(r&&r.q?FQ(r.q):'')+'" title="Quantité dans cet emplacement ; vide = toute la quantité (un seul emplacement)">'
    +'<button type="button" class="ra" title="Retirer cet emplacement" onclick="lieuxRowDel(this)">✕</button></div>';
  /* Bloc éditeur : data-dep / data-art / data-sens servent à ajouter une ligne et à recharger les options */
  const editeur = (dep, a, sens, rows, id, horiz) => '<div class="lx-rep"'+(id?' id="'+id+'"':'')+' data-dep="'+esc(dep)+'" data-art="'+esc(a||'')+'" data-sens="'+sens+'"'+(horiz?' style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"':'')+'>'
    +'<div class="lx-rows"'+(horiz?' style="display:flex;flex-wrap:wrap;gap:4px 10px"':'')+'>'+(rows&&rows.length?rows:[null]).map(r=>ligneRep(dep,a,sens,r)).join('')+'</div>'
    +'<button type="button" class="b b-s b-sm" style="margin-top:2px" onclick="lieuxRowAdd(this)">+ Emplacement</button></div>';
  W.lieuxRowAdd = btn => { const R=btn.closest('.lx-rep'), pris=[...R.querySelectorAll('.lx-c')].map(s=>s.value);
    R.querySelector('.lx-rows').insertAdjacentHTML('beforeend', ligneRep(R.dataset.dep, R.dataset.art, +R.dataset.sens, {c:suggestion(R.dataset.dep, R.dataset.art, +R.dataset.sens, pris), q:0})); };
  W.lieuxRowDel = btn => { const R=btn.closest('.lx-rep'); if(R.querySelectorAll('.lx-row').length>1) btn.closest('.lx-row').remove(); };
  /* Change l'article ou le dépôt d'un éditeur : options rechargées (emplacements et quantités en stock) */
  const recharger = (R, dep, a) => { if(!R) return; if(dep!=null) R.dataset.dep=dep; if(a!=null) R.dataset.art=a;
    const rows=R.querySelector('.lx-rows'); rows.innerHTML=ligneRep(R.dataset.dep, R.dataset.art, +R.dataset.sens, null); };
  /* Lecture et contrôle : [{c,q}] ou message d'erreur ; une seule ligne sans quantité = toute la quantité */
  function lire(R, total, lib){
    if(!R) return [];
    const rows=[...R.querySelectorAll('.lx-row')].map(x=>({c:x.querySelector('.lx-c').value, q:String(x.querySelector('.lx-q').value).trim()}));
    if(rows.some(r=>!r.c)) return (lib||'')+'choisissez un emplacement sur chaque ligne de répartition';
    if(rows.length===1 && rows[0].q==='') return [{c:rows[0].c, q:total}];
    const L=rows.map(r=>({c:r.c, q:xnum(r.q)}));
    if(L.some(r=>!(r.q>0))) return (lib||'')+'chaque emplacement doit recevoir une quantité supérieure à 0';
    const fus=[]; L.forEach(r=>{ const f=fus.find(x=>x.c===r.c); if(f) f.q+=r.q; else fus.push({c:r.c,q:r.q}); });
    const s=fus.reduce((a,r)=>a+r.q,0);
    if(Math.abs(s-total)>1e-9) return (lib||'')+'la répartition ('+FQ(s)+') doit être égale à la quantité de la ligne ('+FQ(total)+')';
    return fus; }
  const fixer = (l, emps) => { l.emps=emps; l.emp=(emps[0]||{}).c||''; };
  const libRep = l => (l.emps||[]).map(r=>esc(r.c)+(l.emps.length>1?' × '+FQ(r.q):'')).join('<br>') || '—';

  /* ── Ligne de saisie des articles (saisie directe d'un BL, d'une facture, d'une réception) ── */
  function repartSaisie(d, pre, le){
    if(!actif(d)) return '';
    const sens=MVT[d.ty], art=le?le.a:((document.getElementById(pre+'-add-a')||{}).value||'');
    if(!le) setTimeout(()=>saisieArt(pre), 0);   /* aligné sur l'article de la ligne de saisie une fois affichée */
    return '<div class="lx-saisie" style="display:flex;gap:10px;align-items:flex-start;padding:0 16px 10px;flex-wrap:wrap">'
      +'<div style="font-size:12.5px;font-weight:600;padding-top:6px;white-space:nowrap">Emplacements <span class="req">*</span></div>'
      +editeur(d.dep, art||'', sens, le&&le.emps, pre+'-rep')
      +'<div class="mini" style="padding-top:6px;max-width:360px">Un ou plusieurs emplacements du dépôt '+esc(d.dep)+' ; avec plusieurs emplacements, la somme des quantités doit égaler la quantité de la ligne.</div></div>'; }
  /* À appeler quand l'article de la ligne de saisie change */
  const saisieArt = pre => { const R=document.getElementById(pre+'-rep'), a=(document.getElementById(pre+'-add-a')||{}).value; if(R && R.dataset.art!==a) recharger(R, null, a); };
  /* Enveloppe d'un « Ajouter / Enregistrer la ligne » : la répartition saisie est portée par la ligne créée ou modifiée */
  function envelopperAjout(nomFn, k, pre, editKey){
    const orig=W[nomFn]; if(typeof orig!=='function') return;
    W[nomFn] = function(n){
      const d=docDe(k,n); if(!d || !actif(d)) return orig.apply(this, arguments);
      const R=document.getElementById(pre+'-rep'); if(!R) return orig.apply(this, arguments);
      /* l'article choisi a pu changer sans rechargement : options alignées avant lecture */
      const a=(document.getElementById(pre+'-add-a')||{}).value; if(a && R.dataset.art!==a) R.dataset.art=a;
      const E=X[editKey]&&X[editKey].n===n?X[editKey].i:null, nb=d.lignes.length, avant=E!=null?Object.assign({},d.lignes[E]):null;
      const rows=[...R.querySelectorAll('.lx-row')].map(x=>({c:x.querySelector('.lx-c').value, q:x.querySelector('.lx-q').value}));
      orig.apply(this, arguments);
      const i = E!=null ? E : (d.lignes.length>nb ? d.lignes.length-1 : -1); if(i<0) return;   /* ligne refusée par les contrôles d'origine */
      const l=d.lignes[i], tmp=document.createElement('div'); tmp.innerHTML=editeur(d.dep, l.a, MVT[d.ty], null);
      const T=tmp.firstChild; T.querySelector('.lx-rows').innerHTML=rows.map(r=>ligneRep(d.dep,l.a,MVT[d.ty],{c:r.c,q:xnum(r.q)})).join('');
      T.querySelectorAll('.lx-q').forEach((inp,j)=>inp.value=rows[j].q);
      const res=lire(T, l.q, 'Ligne '+(i+1)+' : ');
      if(typeof res==='string'){ if(E!=null) d.lignes[E]=avant; else d.lignes.splice(i,1); X[editKey]=E!=null?{n:n,i:E}:null;
        render(); return toast('Répartition des emplacements', res, 'err'); }
      fixer(l, res); render(); };
  }

  /* ── Colonne « Emplacements » du tableau des lignes ── */
  function colonne(d, k){
    if(!actif(d)) return null;
    const sens=MVT[d.ty], E=new Set(empls(d.dep).map(e=>e.code));
    (d.lignes||[]).forEach(l=>{ if(d.e!==1) return;
      if(!l.emps && l.emp && E.has(l.emp)) fixer(l, [{c:l.emp, q:l.q}]);
      if(!l.emps || !l.emps.length || l.emps.some(r=>!E.has(r.c))) fixer(l, [{c:suggestion(d.dep, l.a, sens), q:l.q}]);
      else if(l.emps.length===1 && l.emps[0].q!==l.q) l.emps[0].q=l.q;   /* quantité de la ligne modifiée : un seul emplacement suit */ });
    return {titre:'Emplacements', cell:(l,i,modif)=>{
      const tot=(l.emps||[]).reduce((s,r)=>s+r.q,0), ko=Math.abs(tot-l.q)>1e-9;
      return '<div style="font-size:12.5px;white-space:nowrap" class="mono">'+libRep(l)+'</div>'
        +(ko?'<div class="mini" style="color:var(--danger)">répartition '+FQ(tot)+' / '+FQ(l.q)+'</div>':'')
        +(modif?'<button class="b b-s b-sm" style="margin-top:3px" onclick="modal(\'lx-rep\',[\''+k+'\',\''+q1(d.n)+'\','+i+'])">Répartir</button>':''); }};
  }
  xmodal('lx-rep', a => { const d=docDe(a[0],a[1]), l=d.lignes[a[2]];
    return {s:'m', t:'Répartition de la ligne '+(a[2]+1)+' · '+esc(artDe(l.a).d), b:
      xnote('Quantité de la ligne : <b>'+FQ(l.q)+'</b> · dépôt <b>'+esc(d.dep)+'</b>. Répartissez-la sur un ou plusieurs emplacements ; la somme doit être égale à la quantité.','i')
      +editeur(d.dep, l.a, MVT[d.ty], l.emps, 'lx-rep-mod'),
      f:xpied(1,'lieuxRepOk(\''+a[0]+'\',\''+q1(a[1])+'\','+a[2]+')','Enregistrer')}; });
  W.lieuxRepOk = (k,n,i) => { const d=docDe(k,n), l=d.lignes[i], res=lire(document.getElementById('lx-rep-mod'), l.q, '');
    if(typeof res==='string') return toast('Répartition des emplacements', res, 'err');
    fixer(l, res); closeModal(); render(); toast('Répartition enregistrée', 'Ligne '+(i+1)+' · '+res.map(r=>r.c+' × '+FQ(r.q)).join(', '),'ok'); };

  /* ── Contrôle avant validation : message d'erreur ou null ── */
  function controle(d){
    if(!d.site) return 'Choisissez le site';
    if(!d.dep) return 'Choisissez le dépôt';
    if(!depOk(d.site, d.dep)) return 'Le dépôt '+d.dep+' n\'appartient pas au site '+d.site+' ou est inactif';
    if(actif(d)){ const E=new Set(empls(d.dep).map(e=>e.code));
      for(let i=0;i<d.lignes.length;i++){ const l=d.lignes[i], R=l.emps||(l.emp?[{c:l.emp,q:l.q}]:[]);
        if(!R.length || R.some(r=>!E.has(r.c))) return 'Ligne '+(i+1)+' : choisissez les emplacements du dépôt '+d.dep;
        const s=R.reduce((a,r)=>a+r.q,0); if(Math.abs(s-l.q)>1e-9) return 'Ligne '+(i+1)+' : répartition '+FQ(s)+' pour une quantité de '+FQ(l.q)+' (bouton « Répartir »)'; } }
    return null; }

  /* ── Mouvement du stock des emplacements (dépôt géré par le WMS) à la validation ── */
  function mouvement(d){
    if(!gere(d) || !wms(d.dep) || !X.w) return '';
    const M=X.w, sens=MVT[d.ty]; let manque=0, nb=0;
    d.lignes.forEach(l=>{ (l.emps||(l.emp?[{c:l.emp,q:l.q}]:[])).forEach(r=>{ nb++;
      if(sens>0){ const lot='R-'+d.n.slice(-6); M.lot[lot]=M.lot[lot]||{art:l.a,dlc:null,statut:'Libre',recu:d.d,fourn:d.t||''};
        const x=M.stk.find(s=>s.loc===r.c&&s.art===l.a&&s.lot===lot); if(x) x.qte+=r.q; else M.stk.push({loc:r.c,art:l.a,lot:lot,qte:r.q}); }
      else { let reste=r.q; M.stk.filter(s=>s.loc===r.c&&s.art===l.a).forEach(s=>{ const t=Math.min(reste,s.qte); s.qte-=t; reste-=t; }); manque+=reste; } }); });
    for(let j=M.stk.length-1;j>=0;j--) if(M.stk[j].qte<=0) M.stk.splice(j,1);
    return sens>0 ? ' · rangé dans '+nb+' emplacement(s) du WMS' : (manque ? ' · '+FQ(manque)+' unité(s) absente(s) des emplacements choisis' : ' · sorti de '+nb+' emplacement(s) du WMS'); }

  /* ── Fenêtre de transformation : site, dépôt et répartition par ligne de la pièce créée ── */
  const optsDep = (site, sel) => depots(site).map(x=>'<option value="'+esc(x.c)+'"'+(x.c===sel?' selected':'')+'>'+esc(x.c+' · '+x.n)+(x.wms?' (WMS)':'')+'</option>').join('');
  const lieuSrc = src => { const d={ty:estAchat(src)?'BRC':'BLV', site:src.site, dep:src.dep}; normaliser(d); return d; };
  function champsModal(src){ const d=lieuSrc(src);
    return '<div class="frow fr2" data-sens="'+(estAchat(src)?1:-1)+'" id="tr-lieux">'
      +'<div class="f"><label>Site <span class="req">*</span></label><select data-k="trs" onchange="lieuxModalSite(this.value)">'+sites().map(s=>'<option'+(s===d.site?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></div>'
      +'<div class="f"><label>Dépôt <span class="req">*</span></label><select data-k="trdep" onchange="lieuxModalDep()">'+optsDep(d.site,d.dep)+'</select>'
      +'<span class="hint">Un seul site et un seul dépôt pour la pièce créée · BL, facture ou réception : un ou plusieurs emplacements par ligne</span></div></div>'; }
  /* sous-ligne pleine largeur sous l'article (fermée par le </tr> de l'appelant) */
  const celluleModal = (src, a, i) => { const d=lieuSrc(src); return '</tr><tr class="lx-sub"><td></td><td colspan="5" style="padding-top:0;border-top:0"><div style="display:flex;gap:10px;align-items:flex-start"><span class="mini" style="padding-top:6px;white-space:nowrap">Emplacements</span><div data-rep-i="'+i+'">'+editeur(d.dep, a, estAchat(src)?1:-1, null, '', true)+'</div></div></td>'; };
  const majModalEmp = () => { const m=document.querySelector('#overlay'), dep=(m.querySelector('[data-k="trdep"]')||{}).value;
    m.querySelectorAll('.lx-rep').forEach(R=>recharger(R, dep, null)); };
  W.lieuxModalSite = v => { const s=document.querySelector('#overlay [data-k="trdep"]'), L=depots(v); s.innerHTML=optsDep(v,(L[0]||{}).c); majModalEmp(); };
  W.lieuxModalDep = () => majModalEmp();
  /* Lecture de la fenêtre au moment de transformer : emps(i, quantité) → [{c,q}] ou message d'erreur */
  const lireModal = () => { const m=document.querySelector('#overlay'); if(!m) return null; const s=m.querySelector('[data-k="trs"]'), d=m.querySelector('[data-k="trdep"]'); if(!s||!d) return null;
    return {site:s.value, dep:d.value, structure:structure(d.value),
      emps:(i,q)=>{ const R=m.querySelector('[data-rep-i="'+i+'"] .lx-rep'); return R ? lire(R, q, 'Ligne '+(i+1)+' : ') : []; }}; };

  W.LIEUX = {champs:champs, colonne:colonne, controle:controle, mouvement:mouvement, normaliser:normaliser, gere:gere, sensDe:sensDe, actif:actif,
    champsModal:champsModal, celluleModal:celluleModal, lireModal:lireModal, depots:depots, sites:sites, empls:empls, structure:structure,
    suggestion:suggestion, wms:wms, qteArt:qteArt, optsDep:optsDep, optsEmp:optsEmp, repartSaisie:repartSaisie, saisieArt:saisieArt, fixer:fixer};

  /* ══ Informations générales de la pièce (bouton en tête des actions : ventes, achats, entrées / sorties, transferts, réévaluations) ══
     Fenêtre commune : paramètres de saisie (site, dépôt, emplacement, N° d'ordre), documents d'origine (pièces
     amont de la chaîne de transformation, lecture seule) et comptabilisation (catégorie, compte général, code taxe,
     compte auxiliaire). Site, dépôt et catégorie comptable sont ceux de l'en-tête (même donnée).
     k : 'v' (vente), 'a' (achat), 'entrees' / 'sorties' (documents de stock), 'tr' (transfert), 'rev' (réévaluation).
     Données : pièce {site, dep, catCpt, empDoc, ordre, cg, ctx, aux} (compte d'imputation = cg · aux) ; entrée / sortie : pieces {type: N°} ; transfert : dépôts de/vers, {empDe, empVers} ;
     réévaluation : périmètre loc {site, dep, emp} (* = tous) */
  const CHAINE = {v:['DV','BCV','BLV','FV'], a:['DA','BC','BRC','FA']};
  const stk = k => k!=='v' && k!=='a';
  const SD = k => k==='entrees' || k==='sorties';
  const pieceDe = (k,n) => k==='tr' ? (X.tr||[]).find(x=>x.n===n) : k==='rev' ? (X.rev||[]).find(x=>x.n===n)
    : SD(k) ? ((X.sd&&X.sd.docs&&X.sd.docs[k])||[]).find(x=>x.n===n) : docDe(k,n);
  const modifiable = (k,d) => k==='tr' ? !!(W.trModifiable && trModifiable(d)) : k==='rev' ? !d.st : SD(k) ? d.st==='Brouillon' : d.e===1;
  const siteDep = c => (DB.depots.find(x=>x.c===c) || {}).site || '';
  /* Lieux de la pièce : un groupe site / dépôt / emplacement ; deux pour un transfert (origine, destination) ;
     « tous » (*) possible pour le périmètre d'une réévaluation */
  function lieux(k,d){
    if(k==='tr') return [{lb:' d\'origine', site:siteDep(d.de), dep:d.de, emp:d.empDe||''}, {lb:' de destination', site:siteDep(d.vers), dep:d.vers, emp:d.empVers||''}];
    if(k==='rev'){ const L=d.loc || {site:'*', dep:'*', emp:'*'}; return [{lb:'', site:L.site, dep:L.dep, emp:L.emp, tous:1}]; }
    return [{lb:'', site:d.site||DB.site, dep:d.dep||'', emp:d.empDoc||''}]; }
  const tousDocs = () => DB.docs.concat(DB.achats||[]);
  const tiersDe = (k,d) => stk(k) ? null : (DB.tiers||[]).find(t=>(d.tc && t.c===d.tc) || (!d.tc && d.t && t.n===d.t)) || null;
  const domaine = k => k==='v' ? 'Vente' : k==='a' ? 'Achat' : 'Stock';
  const cats = k => (typeof CAT_COMPTABLES!=='undefined' ? CAT_COMPTABLES : []).filter(c=>c.domaine===domaine(k) && c.actif!==false);
  const catDe = (k,lib) => cats(k).find(c=>c.lib===lib) || null;
  /* Catégorie par défaut : fiche client (vente), catégorie stock du dépôt (documents de stock) */
  const catDefaut = (k,d) => { if(k==='v') return W.DV_API ? DV_API.cptDefaut(d) : ''; if(!stk(k)) return '';
    const dep=lieux(k,d)[0].dep; return ((W.ccatDe && D() && D().dep(dep) && ccatDe(D().dep(dep).catStock)) || {}).lib || ''; };
  /* Comptes de dernier niveau du plan comptable (Comptabilité › Plan comptable) + comptes des catégories */
  const comptes = k => { const R=(X.pc&&X.pc.rows)||[], L=R.filter(r=>!R.some(c=>c!==r && c.code.indexOf(r.code)===0)).map(r=>[r.code, r.code+' · '+r.lib]);
    cats(k).forEach(c=>{ if(c.cptGen && !L.some(x=>x[0]===c.cptGen)) L.push([c.cptGen, c.cptGen+' · '+c.lib]); }); return L; };
  const taxes = () => (typeof CAT_TAXES!=='undefined' ? CAT_TAXES : []).filter(t=>t.actif!==false).map(t=>[t.id, t.id+' · '+t.lib]);
  /* Comptes auxiliaires proposés (fiches Clients / Fournisseurs, ext-tiers.js) : clients en vente, fournisseurs en achat, tous en stock */
  const auxs = k => W.auxListe ? auxListe(k==='v' ? 'C' : k==='a' ? 'F' : '') : [];
  const combine = (cg,aux) => cg && aux ? cg+' · '+aux : (cg || aux || '');
  /* Axe analytique : deux champs, Plan analytique (plans actifs de Comptabilité › Plans analytiques, PLANS_ANA) puis
     Axe analytique (axes du plan, SECTIONS_ANA, affichés « Code · Libellé », saisie par code ou libellé avec suggestions) ; un couple par plan,
     bouton + pour ajouter un plan. La pièce garde les codes des axes (lien vers la comptabilité analytique). */
  const plansAna = () => typeof PLANS_ANA!=='undefined' ? PLANS_ANA : [];
  const sectsAna = () => typeof SECTIONS_ANA!=='undefined' ? SECTIONS_ANA : [];
  const sectDe = v => { v=String(v||'').split(' · ')[0].trim();   /* « Code · Libellé », code ou libellé */ return sectsAna().find(s=>s.code===v) || sectsAna().find(s=>v && s.lib.toLowerCase()===v.toLowerCase()); };
  const optsPlan = v => opts(plansAna().filter(p=>p.actif || p.code===v).map(p=>[p.code, p.code+' · '+p.lib+(p.actif?'':' (inactif)')]), v, '—');
  const libSect = s => s.code+' · '+s.lib;
  const optsSect = pl => sectsAna().filter(s=>pl && s.plan===pl && s.actif!==false).map(s=>'<option value="'+esc(libSect(s))+'"></option>').join('');
  const anaIco = (k,t,fn) => '<button class="ra" type="button" title="'+t+'" aria-label="'+t+'" onclick="'+fn+'" style="flex:0 0 30px;width:30px;height:30px;padding:0;display:flex;align-items:center;justify-content:center">'
    +'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
    +(k==='plus' ? '<path d="M12 5v14M5 12h14"/>' : '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>')+'</svg></button>';
  /* Lignes plan / axe ; icônes dans une colonne de largeur fixe (même verticale d'une ligne à l'autre) */
  const lignesAna = (R, ed) => R.map((r,i)=>{ const s=sectDe(r.sec);
    return '<label>Plan analytique</label><select data-k="igpl'+i+'"'+(ed?'':' disabled')+' onchange="igPlan('+i+')">'+optsPlan(r.plan)+'</select>'
      +'<label>Axe analytique</label><div style="display:flex;gap:6px;align-items:center">'
      +'<input data-k="igsec'+i+'" list="igsecL'+i+'" value="'+esc(s ? libSect(s) : r.sec)+'" placeholder="Code ou libellé…"'+(ed?'':' readonly')+'>'
      +'<datalist id="igsecL'+i+'">'+optsSect(r.plan)+'</datalist>'
      +(ed ? '<div style="display:flex;gap:6px;flex:0 0 66px">'+anaIco('trash','Retirer ce plan','igAnaSupp('+i+')')+(i===R.length-1 ? anaIco('plus','Ajouter un plan analytique','igAnaPlus()') : '')+'</div>' : '')+'</div>'; }).join('');
  /* Valeurs affichées : celles de la pièce, sinon les valeurs par défaut (tiers, catégorie, dépôt) ;
     compte auxiliaire par défaut : celui de la fiche du tiers de la pièce */
  function infos(k,d){ const cat=d.catCpt!=null ? d.catCpt : catDefaut(k,d), c=catDe(k,cat), t=tiersDe(k,d);
    return {ordre:d.ordre||'', cat:cat, ana:d.ana||[],
      cg:d.cg!=null ? d.cg : (c&&c.cptGen)||'', ctx:d.ctx!=null ? d.ctx : (c&&c.codeTaxe)||'', aux:d.aux!=null ? d.aux : (t && W.auxTiers ? auxTiers(t.c) : '')}; }
  /* Pièces amont : remontée des liens de transformation (source), un N° par niveau inférieur au type ouvert ;
     transfert : transfert d'origine d'un reliquat ; réévaluation : sans pièce d'origine (section masquée) */
  function origines(k,d){
    if(k==='rev') return null;
    if(k==='tr') return [['Transfert d\'origine', d.orig||'']];
    if(stk(k)){ const s=d.source || d.orig || (/^[A-Z]{2,4}-\d{4}-\d+$/.test(d.ref||'') ? d.ref : ''); return [['Document source', s]]; }
    const C=CHAINE[k], i=C.indexOf(d.ty), niv=i<0 ? C : C.slice(0,i), amont=amontDe(d.source);
    return niv.map(ty=>[libN(k,ty), amont[ty]||'']); }
  /* Libellé « N° <type> » d'une pièce de vente (v) ou d'achat (a) : types des modules ventes / achats */
  const libN = (f,ty) => 'N° '+((((f==='v' ? W.DV_API : W.DA_API) || {TYPES:{}}).TYPES[ty] || {}).l || ty).toLowerCase();
  /* Pièce n puis ses pièces amont (liens de transformation) : un N° par type */
  function amontDe(n){ const r={}, vus={}; let s=n;
    while(s && !vus[s]){ vus[s]=1; const x=tousDocs().find(y=>y.n===s); if(!x) break; if(!r[x.ty]) r[x.ty]=x.n; s=x.source; } return r; }
  /* Entrée de stock ← pièces d'achat, sortie ← pièces de vente : un N° par type de la chaîne (CHAINE),
     saisi (d.pieces) sinon repris des liens de la pièce (référence ou source qui est une pièce commerciale) */
  const RATTACH = {entrees:'a', sorties:'v'};
  function piecesDe(k,d){ const f=RATTACH[k], A=Object.assign(amontDe(d.ref), amontDe(d.source)), P=d.pieces||{};
    return CHAINE[f].map(ty=>({ty:ty, lb:libN(f,ty), n:P[ty]!=null ? P[ty] : (A[ty]||''), L:tousDocs().filter(x=>x.ty===ty).map(x=>x.n)})); }

  const opts = (L, v, vide) => (vide!=null ? '<option value="">'+esc(vide)+'</option>' : '')
    +L.map(o=>'<option value="'+esc(o[0])+'"'+(o[0]===v?' selected':'')+'>'+esc(o[1])+'</option>').join('');
  /* tous : choix « Tous » (valeur *) du périmètre d'une réévaluation */
  const optsSite = (v, tous) => opts((tous?[['*','Tous les sites']]:[]).concat(sites().map(s=>[s,s])), v);
  const optsDepDoc = (site, v, tous) => { const L=depots(site==='*'?'':site).map(x=>[x.c, x.c+' · '+x.n]);
    return tous ? opts([['*','Tous les dépôts']].concat(L), v) : L.length ? opts(L, v) : '<option value="">Aucun dépôt actif sur ce site</option>'; };
  const optsEmpDoc = (dep, v, tous) => { const E=dep && dep!=='*' ? empls(dep) : [], L=E.map(e=>[e.code, e.code+(e.zone?' · '+e.zone:'')]);
    return tous ? opts([['*','Tous les emplacements']].concat(L), v) : E.length ? opts(L, v, '— Aucun —') : '<option value="">Aucun emplacement paramétré</option>'; };
  const st = document.createElement('style');
  st.textContent = '.igt{display:flex;align-items:center;gap:10px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;color:var(--ink-2);margin:16px 0 10px}'
    +'.igt:first-child{margin-top:0}.igt:after{content:"";flex:1;border-top:1px solid var(--line)}'
    +'.igs{display:grid;grid-template-columns:150px 1fr 150px 1fr;gap:8px 12px;align-items:center}.igs>label{text-align:right;font-size:12.5px;color:var(--ink-2)}'
    +'.igs select,.igs input{width:100%}.igs input[readonly],.igs select:disabled{background:var(--neutral-100);color:var(--neutral-600)}';   /* grisé : charte.css (.f) */
  document.head.appendChild(st);
  xmodal('doc-infos', arg => { const p=String(arg).split('|'), k=p[0], d=pieceDe(k,p[1]); if(!d) return {s:'s', t:'Informations générales', b:'', f:''};
    const ed=modifiable(k,d), I=infos(k,d), dis=ed?'':' disabled', ro=' readonly';
    const sel = (lb,dk,h,on) => '<label>'+lb+'</label><select data-k="'+dk+'"'+dis+(on?' onchange="'+on+'"':'')+'>'+h+'</select>';
    const inp = (lb,dk,val,lecture,on) => '<label>'+lb+'</label><input data-k="'+dk+'" value="'+esc(val)+'"'+(lecture||!ed?ro:'')+(on?' oninput="'+on+'"':'')+'>';
    const O=origines(k,d), G=lieux(k,d);
    return {s:'l', t:'Informations générales · '+d.n, b:
      (ed ? '' : xnote('Pièce non modifiable à ce stade : informations en consultation seule.','i')+'<div style="height:10px"></div>')
      +'<div class="igt">Paramètres de saisie</div><div class="igs">'
        +G.map((g,i)=>sel('Site'+g.lb,'igsite'+i,optsSite(g.site, g.tous),'igSite('+i+','+(g.tous?1:0)+',this.value)')
          +sel('Dépôt'+g.lb,'igdep'+i,optsDepDoc(g.site, g.dep, g.tous),'igDep('+i+','+(g.tous?1:0)+',this.value)')
          +sel('Emplacement'+g.lb,'igemp'+i,optsEmpDoc(g.dep, g.emp, g.tous))).join('')
        +inp('N° d\'ordre','igordre',I.ordre)
        /* devise et cours : mêmes données et mêmes règles que l'en-tête de la pièce (DV_API, ext-docs-vente.js) */
        +(stk(k) ? '' : sel('Devise','igdev',opts(DV_API.optsDevise(d), d.dev||''),'igDev(\''+q1(arg)+'\',this.value)')
          +inp('Cours','igcours',DV_API.coursTxt(d),!d.dev)+'<span class="mini" data-k="igcoursh" style="grid-column:4">'+DV_API.hintCours(d, ed)+'</span>')+'</div>'
      +(O ? '<div class="igt">Documents d\'origine</div><div class="igs">'
        +(O.length ? O.map(o=>inp(o[0],'',o[1]||'—',1)).join('') : '<span class="mini" style="grid-column:1/-1">Premier niveau de la chaîne : aucune pièce d\'origine</span>')
        +(RATTACH[k] ? piecesDe(k,d).map(x=>sel(x.lb,'igpc'+x.ty,opts((x.n && x.L.indexOf(x.n)<0 ? [x.n] : []).concat(x.L).map(n=>[n,n]), x.n, '—'))).join('') : '')+'</div>' : '')
      +'<div class="igt">Comptabilisation</div><div class="igs">'
        +sel('Catégorie comptable','igcat',opts(cats(k).map(c=>[c.lib, c.id+' · '+c.lib]), I.cat, 'Non renseignée'),'igCat(\''+k+'\',this.value)')
        +sel('Compte général','igcg',opts(comptes(k), I.cg, '—'),'igAux()')
        +sel('Code taxe','igctx',opts(taxes(), I.ctx, 'Sans code taxe'))
        +'<span></span><span></span>'
        +'<div data-k="iganaW" style="display:contents">'+lignesAna(I.ana.length ? I.ana.map(c=>({plan:(sectDe(c)||{}).plan||'', sec:c})) : [{plan:'', sec:''}], ed)+'</div>'
        +inp('Compte auxiliaire','igaux',I.aux,0,'igAux()').replace('<input ','<input list="igauxL" ')
        +'<datalist id="igauxL">'+auxs(k).map(x=>'<option value="'+esc(x[0])+'">'+esc(x[1])+'</option>').join('')+'</datalist>'
        +inp('Compte d\'imputation','igcomb',combine(I.cg, I.aux),1)+'</div>',
      f:'<div class="sp">'+(ed ? '<button class="b b-p" onclick="igOk(\''+q1(arg)+'\')">OK</button>' : '')+'<button class="b b-s" onclick="closeModal()">'+(ed?'Annuler':'Fermer')+'</button></div>'}; });
  const ig = k => document.querySelector('#overlay [data-k="'+k+'"]');
  W.docInfos = (k,n) => modal('doc-infos', k+'|'+n);
  W.igSite = (i,tous,v) => { const s=ig('igdep'+i); s.innerHTML=optsDepDoc(v, tous?'*':'', tous); if(!tous) s.selectedIndex=0; W.igDep(i, tous, s.value); };
  W.igDep = (i,tous,v) => { ig('igemp'+i).innerHTML=optsEmpDoc(v, tous?'*':'', tous); };
  /* devise choisie dans la fenêtre : cours proposé à la date de la pièce */
  W.igDev = (arg,v) => { const p=String(arg).split('|'), d=pieceDe(p[0],p[1]), c=ig('igcours'),
      x=v===(d.dev||'') ? d : {dev:v, d:d.d, cours:v ? DV_API.coursPropose(v, d.d) : 1};
    c.value=DV_API.coursTxt(x); c.readOnly=!v; ig('igcoursh').innerHTML=DV_API.hintCours(x, 1); };
  W.igCat = (k,v) => { const c=catDe(k,v); if(c){ ig('igcg').value=c.cptGen||''; ig('igctx').value=c.codeTaxe||''; } W.igAux(); };
  const auxNorm = v => String(v||'').toUpperCase().replace(/\s/g,'');   /* même format que la fiche tiers */
  /* Plan / section analytiques : lecture des lignes, changement de plan (sections filtrées), ajout et retrait d'un plan */
  const anaLignes = () => [...document.querySelectorAll('#overlay [data-k^="igpl"]')].map((s,i)=>({plan:s.value, sec:ig('igsec'+i).value.trim()}));
  const anaRedessine = R => { ig('iganaW').innerHTML=lignesAna(R, 1); };
  W.igPlan = i => { const R=anaLignes(); R[i].sec=''; anaRedessine(R); ig('igsec'+i).focus(); };
  W.igAnaPlus = () => { const R=anaLignes(), libres=plansAna().filter(p=>p.actif && !R.some(r=>r.plan===p.code));
    if(!libres.length) return toast('Axe analytique','Tous les plans analytiques actifs sont déjà utilisés sur la pièce','warn');
    R.push({plan:'', sec:''}); anaRedessine(R); };
  W.igAnaSupp = i => { const R=anaLignes(); R.splice(i,1); anaRedessine(R.length ? R : [{plan:'', sec:''}]); };
  W.igAux = () => { ig('igcomb').value=combine(ig('igcg').value, auxNorm(ig('igaux').value)); };
  W.igOk = arg => { const p=String(arg).split('|'), k=p[0], d=pieceDe(k,p[1]); if(!d || !modifiable(k,d)) return closeModal();
    const A=lieux(k,d), G=A.map((g,i)=>({site:ig('igsite'+i).value, dep:ig('igdep'+i).value, emp:ig('igemp'+i).value})), cat=ig('igcat').value;
    const vide=G.find(g=>!g.dep); if(vide) return toast('Dépôt obligatoire','Aucun dépôt actif sur le site '+vide.site,'err');
    const dev=stk(k) ? '' : ig('igdev').value, cours=dev ? ig('igcours').value.trim() : '';
    if(cours && !(xnum(cours)>0)) return toast('Cours invalide','Saisissez un cours supérieur à 0','err');
    const ana=[], vus=[];
    for(const r of anaLignes()){ if(!r.sec) continue;
      const s=sectDe(r.sec), pl=plansAna().find(p=>p.code===r.plan);
      if(!pl) return toast('Axe analytique','Choisissez le plan analytique de l\'axe '+r.sec,'err');
      if(!s || s.plan!==r.plan || s.actif===false) return toast('Axe introuvable', r.sec+' : aucun axe actif de ce code dans le plan '+pl.code+' · '+pl.lib,'err');
      if(vus.indexOf(r.plan)>=0) return toast('Axe analytique','Un seul axe par plan : '+pl.code+' · '+pl.lib,'err');
      vus.push(r.plan); ana.push(s.code); }
    const R={ordre:ig('igordre').value.trim(), cg:ig('igcg').value, ctx:ig('igctx').value, aux:auxNorm(ig('igaux').value), ana:ana}, g=G[0];
    /* N° d'achat (entrée) / de vente (sortie) par type : la pièce doit exister avec ce type */
    if(RATTACH[k]){ R.pieces={};
      for(const x of piecesDe(k,d)){ const v=ig('igpc'+x.ty).value;
        if(v && !tousDocs().some(y=>y.n===v && y.ty===x.ty)) return toast('Pièce introuvable', v+' : '+x.lb.slice(3)+' inexistant(e)','err');
        R.pieces[x.ty]=v; } }
    closeModal();
    /* site, dépôt et emplacement : fonctions de l'en-tête de chaque pièce (mêmes contrôles ; répartitions par emplacement
       vidées, réservations du brouillon de stock et du transfert suivies, périmètre de réévaluation historisé) */
    if(k==='tr'){ if(g.dep!==d.de) trSet('de', g.dep); if(G[1].dep!==d.vers) trSet('vers', G[1].dep); R.empDe=g.emp; R.empVers=G[1].emp; }
    else if(k==='rev'){ if(g.site!==A[0].site) revLoc('site', g.site); if(g.dep!==lieux(k,d)[0].dep) revLoc('dep', g.dep); if(g.emp!==lieux(k,d)[0].emp) revLoc('emp', g.emp); }
    else { R.empDoc=g.emp;
      if(SD(k)){ if(g.site!==(d.site||'')) sdEntete(k,'site',g.site); if(g.dep!==d.dep) sdEntete(k,'dep',g.dep); }
      else if(g.site!==d.site || g.dep!==d.dep){ d.site=g.site; d.dep=g.dep; viderEmps(d); } }
    Object.assign(d, R);
    /* entrée de stock : quantité commandée des lignes reproposée depuis le N° BC choisi (ext-stock-docs.js) */
    if(R.pieces && W.sdMajQc) sdMajQc(k,d);
    /* catégorie comptable : recalcul des taxes de la pièce (fonction de l'en-tête) */
    if(cat!==(d.catCpt!=null ? d.catCpt : catDefaut(k,d))){ if(k==='v' && W.docvCatCpt) docvCatCpt(d.n, cat); else if(k==='a' && W.achatCatCpt) achatCatCpt(d.n, cat); else d.catCpt=cat; }
    /* devise et cours : fonctions de l'en-tête (conversion des lignes, cours manuel tracé) */
    if(!stk(k)){ if(dev!==(d.dev||'')) (k==='v' ? docvDevise : achatDevise)(d.n, dev);
      if(cours && xnum(cours)!==xnum(DV_API.coursTxt(d))) (k==='v' ? docvCours : achatCours)(d.n, cours); }
    render(); toast('Informations générales enregistrées', d.n, 'ok'); };
  /* Bouton en tête des actions de la pièce de vente ou d'achat (après les autres extensions) */
  document.addEventListener('DOMContentLoaded', () => { const S_=SCR['/document']; if(!S_ || typeof S_.acts!=='function') return; const o=S_.acts;
    S_.acts = function(){ const d=typeof docCourant==='function' ? docCourant() : null, h=o.apply(this, arguments);
      return d ? '<button class="b b-s" onclick="docInfos(\''+(estAchat(d)?'a':'v')+'\',\''+q1(d.n)+'\')">Informations générales</button>'+h : h; }; });

  /* Branchements sur la saisie des lignes (vente : dv, achat : ac) une fois les modules chargés */
  envelopperAjout('docvAdd', 'v', 'dv', 'dvEdit');
  envelopperAjout('acAdd',   'a', 'ac', 'acEdit');
  ['docvArt','acArt'].forEach((f,j)=>{ const o=W[f]; if(typeof o==='function') W[f]=function(){ const r=o.apply(this, arguments); saisieArt(j?'ac':'dv'); return r; }; });
})();
