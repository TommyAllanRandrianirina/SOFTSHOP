/* ══════════════════════════════════════════════════════════════════
   RÉAJUSTEMENT DES CUMULS (Paramétrage › Système et données)
   Lancement : chaque ligne en écart est cochée par défaut et peut être retirée ; écarts colorés (rouge = écart,
   vert = à jour), ligne TOTAL, récapitulatif par période avant confirmation.
   Cumuls mémorisés par période (mois) × article × dépôt : entrées, sorties et stock de fin, en quantité et en valeur.
   Alimentés à la validation des documents, ils peuvent être désalignés par une annulation, un import ou une reprise.
   Le réajustement les recalcule depuis le journal des mouvements (X.mvt) :
     stock de fin du mois = stock réel actuel (DB.stkDep) − mouvements postérieurs à la fin du mois ;
     entrées / sorties = mouvements du mois ; valeurs = quantités × prix unitaire (CMUP de la fiche ou dernier prix d'achat).
   Options : nature (quantités, valeurs ou les deux), période (mois de début → mois de fin), périmètre (dépôt, catégorie).
   Les périodes clôturées (jusqu'au mois X.rcs.clos) sont protégées, sauf si « Inclure les périodes clôturées » est coché.
   Chaque réajustement est historisé (X.rcs.h). Chargé avant ext-menus.js (entrée du sous-menu « Système et données »).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window, R = '/parametrage/reajustement-stocks', AN = aujourdhui.slice(6,10), MCUR = AN+'-'+aujourdhui.slice(3,5);

/* ── Menu : Paramétrage › Système et données ── */
{ const m=NAV.find(n=>n.id==='param'); if(m && !m.sub.some(s=>s[1]===R)) m.sub.push(['Réajustement des cumuls',R]);
  const g=typeof PARAM_GROUPES!=='undefined' && PARAM_GROUPES.find(x=>x[0]==='Système et données'); if(g && g[1].indexOf(R)<0) g[1].push(R); }

const RC = X.rcs = X.rcs || {m:null, clos:AN+'-06', h:[], ex:{},   /* ex : lignes en écart retirées du lancement */
  p:{du:AN+'-01', au:MCUR, nat:'qv', site:'', dep:'', cat:'', meth:'CMUP', ecarts:true, clos:false}};
/* Sites et dépôts : limités au périmètre du compte (ext-sites-droits.js) quand il est chargé */
const depO = c => DB.depots.find(d=>d.c===c) || {c:c, n:c, site:''};
const siteDe = c => depO(c).site || '';
const sites = () => W.SITES ? SITES.autorises() : [...new Set(DB.depots.map(d=>d.site).filter(Boolean))];
const depOk = (c,p) => (p.tous || !W.SITES || SITES.okDep(c)) && (!p.site || siteDe(c)===p.site) && (!p.dep || c===p.dep);
const perim = p => (p.site||'Tous les sites')+' · '+(p.dep?depO(p.dep).n:'tous les dépôts')+' · '+(p.cat||'toutes catégories');
const NAT = {q:'Quantités', v:'Valeurs', qv:'Quantités et valeurs'};
const METH = {CMUP:'CMUP de la fiche article', DPA:'Dernier prix d\'achat'};
const MOISL = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const lbM = m => MOISL[+m.slice(5)-1]+' '+m.slice(0,4);
const Z = {eq:0, sq:0, fq:0, ev:0, sv:0, fv:0};
const somme = (l,f) => l.reduce((s,x)=>s+f(x),0);
const fQ = n => (+n||0).toLocaleString('fr-FR',{maximumFractionDigits:3});
const sg = (n,fmt) => !n ? '<span class="mini">0</span>' : '<b style="color:'+(n>0?'var(--ok)':'var(--danger)')+'">'+(n>0?'+':'')+fmt(n)+'</b>';
/* Cellule d'écart colorée comme la capture : fond rouge si écart, vert si à jour */
const ce = (n,fmt) => '<span style="display:block;text-align:right;padding:2px 8px;border-radius:4px;font-weight:600;background:'+(n?'rgba(220,70,50,.16);color:var(--danger)':'rgba(60,170,90,.16);color:var(--ok)')+'">'+(n>0?'+':'')+fmt(n)+'</span>';
const TOT = s => '<b>'+s+'</b>';

/* mois de du à au inclus (format AAAA-MM) */
const mois = (du,au) => { const o=[]; let y=+du.slice(0,4), m=+du.slice(5);
  for(let k=0;k<240;k++){ const s=y+'-'+String(m).padStart(2,'0'); if(s>au) break; o.push(s); if(++m>12){ m=1; y++; } } return o; };
const finM = m => m+'-'+String(new Date(Date.UTC(+m.slice(0,4), +m.slice(5), 0)).getUTCDate()).padStart(2,'0');
const dIso = s => { const x=/^(\d{2})\/(\d{2})(?:\/(\d{4}))?/.exec(String(s||'')); return x ? (x[3]||AN)+'-'+x[2]+'-'+x[1] : ''; };
const journal = () => (X.mvt||[]).filter(m=>+m[5]).map(m=>({d:dIso(m[0]), dep:m[3], a:m[4], q:+m[5]})).filter(m=>m.d);
const pu = (a,meth) => meth==='DPA' ? (+a.pa||+a.cmup||0) : (+a.cmup||0);
const hash = s => { let h=7; for(const c of s) h=(h*31+c.charCodeAt(0))%100003; return h; };

/* ── Cumuls recalculés depuis le journal ── */
function calc(p){ const J=journal(), L=[], au=p.au>MCUR?MCUR:p.au, M=mois(p.du, au);
  ARTS().filter(a=>a.q!==null && (!p.cat || a.c===p.cat)).forEach(a=>{
    const sd=DB.stkDep[a.r]||{}, u=pu(a,p.meth), mvA=J.filter(m=>m.a===a.r);
    [...new Set(Object.keys(sd).concat(mvA.map(m=>m.dep)))].filter(d=>depOk(d,p)).forEach(dep=>{
      const mv=mvA.filter(m=>m.dep===dep), re=(sd[dep]||{}).re||0;
      M.forEach(m=>{ const f=finM(m), dm=mv.filter(x=>x.d.slice(0,7)===m);
        const fq=re-somme(mv.filter(x=>x.d>f),x=>x.q), eq=somme(dm.filter(x=>x.q>0),x=>x.q), sq=-somme(dm.filter(x=>x.q<0),x=>x.q);
        if(!fq && !eq && !sq) return;
        L.push({k:m+'|'+a.r+'|'+dep, m:m, a:a, dep:dep, site:siteDe(dep), c:{eq:eq, sq:sq, fq:fq, ev:eq*u, sv:sq*u, fv:fq*u}}); }); }); });
  return L; }

/* ── Cumuls mémorisés : état de démonstration avec quelques dérives (entrée annulée non décumulée, ancien CMUP) ── */
function memo(){ if(RC.m) return RC.m; RC.m={};
  calc({du:AN+'-01', au:MCUR, meth:'CMUP', site:'', dep:'', cat:'', tous:true}).forEach(l=>{ const c=Object.assign({},l.c), h=hash(l.k), u=+l.a.cmup||0;
    if(h%6===0){ const d=1+h%3; c.eq+=d; c.fq+=d; c.ev+=d*u; c.fv+=d*u; }
    if(h%7===1){ c.sv=Math.round(c.sv*1.02); c.fv=Math.round(c.fv*1.02); }
    RC.m[l.k]=c; });
  return RC.m; }

/* ── Lignes à l'écran : recalcul + comparaison avec les cumuls mémorisés ── */
function lignes(){ const p=RC.p, M=memo(), q=p.nat!=='v', v=p.nat!=='q';
  return calc(p).map(l=>{ const s=M[l.k]||Z;
    const dQ=q && ['eq','sq','fq'].some(f=>s[f]!==l.c[f]), dV=v && ['ev','sv','fv'].some(f=>Math.round(s[f])!==Math.round(l.c[f]));
    const ok=l.m>RC.clos || p.clos;
    return Object.assign(l, {s:s, dQ:dQ, dV:dV, ec:dQ||dV, absent:!M[l.k], clos:l.m<=RC.clos, ok:ok, sel:(dQ||dV) && ok && !(RC.ex||{})[l.k]}); }); }
W.rcsSel = (k,on) => { RC.ex=RC.ex||{}; if(on) delete RC.ex[k]; else RC.ex[k]=1; render(); };
W.rcsTous = on => { RC.ex={}; if(!on) lignes().filter(l=>l.ec && l.ok).forEach(l=>{ RC.ex[l.k]=1; }); render(); };

/* changer de site vide le dépôt s'il n'appartient pas au nouveau site */
W.rcsP = (k,v) => { RC.p[k]=v; if(k==='site' && RC.p.dep && v && siteDe(RC.p.dep)!==v) RC.p.dep=''; render(); };
W.rcsClos = v => { if(!can('STOCK_INVENTAIRE_VALIDATION')) return toast('Droit insuffisant','La clôture des périodes demande le droit de validation d\'inventaire','err');
  RC.clos=v||''; render(); toast('Clôture des cumuls', v?'Périodes clôturées jusqu\'à '+lbM(v)+' inclus':'Aucune période clôturée','ok'); };

W.rcsAppliquer = () => { const p=RC.p, M=memo();
  if(!can('STOCK_INVENTAIRE_VALIDATION')) return toast('Droit insuffisant','Le réajustement des cumuls demande le droit de validation d\'inventaire','err');
  if(p.du>p.au) return toast('Période invalide','Le mois de début est postérieur au mois de fin','err');
  const T=lignes(), L=T.filter(l=>l.sel);
  if(!L.length){ closeModal(); return T.some(l=>l.ec && l.ok) ? toast('Aucune ligne sélectionnée','Cochez les lignes à réajuster dans la colonne « Réajuster »','warn')
    : toast('Aucun écart à réajuster','Les cumuls de la période sont déjà à jour','warn'); }
  const dq=somme(L.filter(l=>l.dQ),l=>l.c.fq-l.s.fq), dv=somme(L.filter(l=>l.dV),l=>l.c.fv-l.s.fv);
  L.forEach(l=>{ const s=M[l.k]=Object.assign({},M[l.k]||Z);
    if(l.dQ){ s.eq=l.c.eq; s.sq=l.c.sq; s.fq=l.c.fq; }
    if(l.dV){ s.ev=l.c.ev; s.sv=l.c.sv; s.fv=l.c.fv; } });
  RC.ex={};
  RC.h.unshift({d:aujourdhui+' '+new Date().toTimeString().slice(0,5), u:(ROLES[S.role]||{}).u||'Utilisateur', per:lbM(p.du)+' → '+lbM(p.au),
    nat:NAT[p.nat], meth:p.nat==='q'?'—':METH[p.meth], perim:perim(p), clos:p.clos, n:L.length, dq:dq, dv:dv});
  closeModal(); render();
  toast('Cumuls réajustés', L.length+' ligne(s) · écart de quantité '+fQ(dq)+' · écart de valeur '+F(dv)+' Ar','ok'); };

xmodal('rcs-conf', ()=>{ const p=RC.p, L=lignes(), A=L.filter(l=>l.sel), X_=L.filter(l=>l.ec && l.ok && !l.sel), P=L.filter(l=>l.ec && !l.ok), q=p.nat!=='v', v=p.nat!=='q';
  /* Récapitulatif par période des lignes lancées, avec TOTAL (présentation de la capture) */
  const per=[...new Set(A.map(l=>l.m))].sort(), ag=G=>({n:G.length, sf:somme(G,l=>l.s.fq), cf:somme(G,l=>l.c.fq), sv:somme(G,l=>l.s.fv), cv:somme(G,l=>l.c.fv)});
  const ligneR=(lb,x,b)=>{ const w=b?TOT:(s=>s); return [w(lb), w(x.n)].concat(q?[w(fQ(x.sf)),w(fQ(x.cf)),ce(x.cf-x.sf,fQ)]:[], v?[w(F(x.sv)),w(F(x.cv)),ce(Math.round(x.cv-x.sv),F)]:[]); };
  const recap=A.length?xtable(['Période','>Lignes'].concat(q?['>Stock fin mémorisé','>Stock fin recalculé','>Écart qté']:[], v?['>Valeur mémorisée','>Valeur recalculée','>Écart valeur']:[]),
    per.map(m=>ligneR(lbM(m),ag(A.filter(l=>l.m===m)))).concat([ligneR('TOTAL',ag(A),1)])):'';
  return {s:'l', t:'Lancer le réajustement des cumuls',
    b:'<div style="display:grid;grid-template-columns:150px 1fr;gap:6px 12px;font-size:13px">'
      +'<span class="mini">Nature</span><b>'+NAT[p.nat]+'</b><span class="mini">Période</span><b>'+lbM(p.du)+' → '+lbM(p.au)+'</b>'
      +'<span class="mini">Périmètre</span><b>'+esc(perim(p))+'</b>'
      +(p.nat!=='q'?'<span class="mini">Valorisation</span><b>'+METH[p.meth]+'</b>':'')
      +'<span class="mini">Lignes réajustées</span><b>'+A.length+'</b></div>'
      +(recap?'<div style="margin-top:12px">'+recap+'</div>':'')
      +(X_.length?'<div style="margin-top:12px">'+xnote(X_.length+' ligne(s) en écart décochée(s) : leurs cumuls restent inchangés.','w')+'</div>':'')
      +(P.length?'<div style="margin-top:12px">'+xnote(P.length+' ligne(s) en écart sur des périodes clôturées ne seront pas modifiées.','w')+'</div>':'')
      +'<div style="margin-top:12px">'+xnote('Les cumuls mémorisés sont remplacés par les valeurs recalculées depuis le journal des mouvements. Les documents et le stock réel ne changent pas.','i')+'</div>',
    f:xpied(1,'rcsAppliquer()','Lancer le réajustement')}; });

xscr(R, 'Réajustement des cumuls', ['Paramétrage','Réajustement des cumuls'], 'STOCK_GESTION', ()=>{
  const p=RC.p, inv=p.du>p.au, sit=[['','Tous les sites']].concat(sites().map(s=>[s,s])),
    dep=[['',p.site?'Tous les dépôts du site':'Tous les dépôts']].concat(DB.depots.filter(d=>depOk(d.c,{site:p.site})).map(d=>[d.c,d.n+' ('+d.c+')'])),
    cats=[['','Toutes les catégories']].concat([...new Set(ARTS().filter(a=>a.q!==null).map(a=>a.c))].sort().map(c=>[c,c])),
    f=(l,h)=>'<div class="f"><label>'+l+'</label>'+h+'</div>', mo=(k,v)=>'<input type="month" value="'+esc(v)+'" max="'+MCUR+'" onchange="rcsP(\''+k+'\',this.value)" style="width:160px">';
  const barre='<div class="filters" style="flex-wrap:wrap;gap:10px;align-items:flex-end">'
    +f('Nature du réajustement',xsel(Object.keys(NAT).map(k=>[k,NAT[k]]),p.nat,'rcsP(\'nat\',this.value)','200px'))
    +f('Période du',mo('du',p.du))+f('au',mo('au',p.au))
    +f('Site',xsel(sit,p.site,'rcsP(\'site\',this.value)','170px'))+f('Dépôt',xsel(dep,p.dep,'rcsP(\'dep\',this.value)','220px'))+f('Catégorie',xsel(cats,p.cat,'rcsP(\'cat\',this.value)','180px'))
    +(p.nat!=='q'?f('Valorisation',xsel(Object.keys(METH).map(k=>[k,METH[k]]),p.meth,'rcsP(\'meth\',this.value)','210px')):'')
    +'</div><div style="display:flex;gap:18px;flex-wrap:wrap;margin:4px 0 12px">'
    +xchk(p.ecarts,'rcsP(\'ecarts\',this.checked)','N\'afficher que les lignes en écart')
    +xchk(p.clos,'rcsP(\'clos\',this.checked)','Inclure les périodes clôturées (jusqu\'à '+(RC.clos?lbM(RC.clos):'—')+')')+'</div>';
  const note=xnote('Les <b>cumuls mémorisés</b> (entrées, sorties, stock de fin par mois, article et dépôt) sont comparés aux cumuls <b>recalculés</b> depuis le journal des mouvements. '
    +'Stock de fin du mois = stock réel actuel − mouvements postérieurs. Le réajustement remplace les cumuls en écart ; il ne modifie ni les documents ni le stock réel.','i');
  if(inv) return note+'<div style="height:12px"></div>'+barre+xnote('La période est invalide : le mois de début est postérieur au mois de fin.','w');
  const L=lignes(), E=L.filter(l=>l.ec), A=E.filter(l=>l.ok), V=p.ecarts?E:L, q=p.nat!=='v', v=p.nat!=='q';
  const dq=somme(A.filter(l=>l.sel&&l.dQ),l=>l.c.fq-l.s.fq), dv=somme(A.filter(l=>l.sel&&l.dV),l=>l.c.fv-l.s.fv);
  const S_=E.filter(l=>l.sel);
  const cols=['Réajuster','Période','Site','Dépôt','Article'].concat(q?['>Entrées','>Sorties','>Stock fin mémorisé','>Stock fin recalculé','>Écart qté']:[],
    v?['>Valeur fin mémorisée','>Valeur fin recalculée','>Écart valeur']:[],['Statut']);
  const ent=(s,c)=>s===c?fQ(c):'<span class="mini" style="text-decoration:line-through">'+fQ(s)+'</span> '+fQ(c);
  const coche=l=>l.ec&&l.ok?'<input type="checkbox" aria-label="Réajuster '+esc(l.a.d)+' '+lbM(l.m)+'"'+(l.sel?' checked':'')+' onchange="rcsSel(\''+esc(l.k)+'\',this.checked)">':'<span class="mini">—</span>';
  const rows=V.slice(0,300).map(l=>[coche(l),lbM(l.m),esc(l.site||'—'),esc(depO(l.dep).n)+'<div class="mini">'+esc(l.dep)+'</div>','<b>'+esc(l.a.d)+'</b><div class="mini">'+esc(l.a.r)+'</div>']
    .concat(q?[ent(l.s.eq,l.c.eq),ent(l.s.sq,l.c.sq),fQ(l.s.fq),'<b>'+fQ(l.c.fq)+'</b>',ce(l.dQ?l.c.fq-l.s.fq:0,fQ)]:[],
      v?[F(l.s.fv),'<b>'+F(l.c.fv)+'</b>',ce(l.dV?Math.round(l.c.fv-l.s.fv):0,F)]:[],
      [!l.ec?xb('À jour','o'):!l.ok?xb('Clôturée · protégée','n'):!l.sel?xb('Non retenue','n'):xb(l.absent?'Cumul absent':'À réajuster','w')]));
  /* Ligne TOTAL sur toutes les lignes filtrées (pas seulement les 300 affichées) */
  if(V.length) rows.push([TOT(S_.length+'/'+A.length),TOT('TOTAL'),'','',''].concat(q?[TOT(fQ(somme(V,l=>l.c.eq))),TOT(fQ(somme(V,l=>l.c.sq))),TOT(fQ(somme(V,l=>l.s.fq))),TOT(fQ(somme(V,l=>l.c.fq))),ce(somme(V,l=>l.dQ?l.c.fq-l.s.fq:0),fQ)]:[],
    v?[TOT(F(somme(V,l=>l.s.fv))),TOT(F(somme(V,l=>l.c.fv))),ce(Math.round(somme(V,l=>l.dV?l.c.fv-l.s.fv:0)),F)]:[],['']));
  const selBar=A.length?'<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><span class="mini"><b>'+S_.length+'</b> ligne(s) sur '+A.length+' retenue(s) pour le lancement</span>'
    +xbtn('Tout cocher','rcsTous(true)','s',1)+xbtn('Tout décocher','rcsTous(false)','s',1)+'</div>':'';
  const hist=RC.h.length?xtable(['Date','Utilisateur','Période','Nature','Valorisation','Périmètre','>Lignes','>Écart qté','>Écart valeur'],
      RC.h.map(h=>[esc(h.d),esc(h.u),esc(h.per)+(h.clos?' <span class="mini">(clôturées incluses)</span>':''),esc(h.nat),esc(h.meth),esc(h.perim),h.n,sg(h.dq,fQ),sg(Math.round(h.dv),F)]))
    :'<div class="mini">Aucun réajustement effectué.</div>';
  return note+'<div style="height:12px"></div>'+barre
    +xgrid(xkpi('Lignes analysées',L.length,'',mois(p.du,p.au>MCUR?MCUR:p.au).length+' période(s) · '+lbM(p.du)+' → '+lbM(p.au))
      +xkpi('Lignes en écart',E.length,'',(E.length-A.length)+' sur période clôturée (protégées)')
      +(q?xkpi('Écart de quantité',(dq>0?'+':'')+fQ(dq),'','stock de fin, lignes retenues'):'')
      +(v?xkpi('Écart de valeur',(dv>0?'+':'')+F(dv),'Ar',METH[p.meth]+' · lignes retenues'):'')
      +xcard('Cumuls par période ('+V.length+')',V.length?selBar+xtable(cols,rows,'<span>'+Math.min(V.length,300)+' ligne(s) affichée(s) sur '+V.length+'</span>'):'<div class="mini">Aucun écart : les cumuls de la période sont à jour.</div>','c12')
      +xcard('Clôture des périodes','<div style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap">'+f('Périodes clôturées jusqu\'à (inclus)','<input type="month" value="'+esc(RC.clos)+'" max="'+MCUR+'" onchange="rcsClos(this.value)" style="width:180px">')
        +'<div class="mini" style="max-width:520px">Les cumuls d\'une période clôturée ne sont pas réajustés, sauf si « Inclure les périodes clôturées » est coché.</div></div>','c12')
      +xcard('Historique des réajustements',hist,'c12'));
},{sub:'Recalcul des cumuls de stock en quantité et en valeur, par période, depuis le journal des mouvements',
   acts:()=>can('STOCK_INVENTAIRE_VALIDATION')?xbtn('Lancer le réajustement',"modal('rcs-conf')",'p'):''});
})();
