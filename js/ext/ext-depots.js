/* ══════════════════════════════════════════════════════════════════
   PARAMÉTRAGE — DÉPÔTS ET EMPLACEMENTS (gestion unique dépôt + WMS)
   • Sélection du site puis du dépôt ; création / modification / suppression d'un dépôt.
   • Structure du dépôt : allées › travées › niveaux › positions, paramétrées par allée :
     zone WMS (Réception, Réserve, Picking, Expédition, Quarantaine), capacité par position et
     masque du code d'emplacement ({A} allée, {T}/{T2} travée, {N} niveau, {P}/{P2} position).
   • Dépôt « géré par le WMS » : ses emplacements SONT ceux du WMS (X.w.loc) — plan de l'entrepôt,
     rangement guidé, picking, inventaire tournant… Toute modification ici (allée, dimensions,
     capacité, masque, blocage) s'applique immédiatement au WMS, et inversement.
     Dépôt non géré par le WMS : emplacements générés depuis la structure, blocage local.
    Navigation : fil d'Ariane Dépôts › Emplacements › Allées › Travées (un seul niveau affiché à la fois).
    Emplacements : création (« Nouvel emplacement ») et suppression individuelles ; le blocage se fait au niveau Travées.
   Données : DB.depots [{c, n, site, type, actif, wms}]
             DB.depStruct[dépôt] = {allees:[{c, lib, zone, trav, niv, pos, cap, mask}], bloq:{code:true}, excl:{allée|travée|niveau|position:true}, ajouts:[{code, all, t, n, p, cap}]}
             X.w.loc [{id, dep, zone, all, rack (= travée), niv, pos, cap, bloque}]   (ext-wms.js)
   Remplace l'écran générique /parametrage/depots (patrons.js).
   ══════════════════════════════════════════════════════════════════ */
(function(){
  const TYPES_DEP = ['Rayon','Réserve','Quarantaine','Transit','Production'];
  X.depTypes = TYPES_DEP;   /* repris par l'import Excel (ext-docs-import.js) */
  const ZONES_W = ['Réception','Réserve','Picking','Expédition','Quarantaine'];
  const LIB_Z = {Réception:'Quais de réception',Réserve:'Racks de réserve',Picking:'Picking',Expédition:'Quais d\'expédition',Quarantaine:'Quarantaine'};
  const MASQUES = ['{A}-{T2}-{N}-{P2}','{A}-{T2}-{N}','{A}-{T}','{A}{T2}{N}{P}'];
  const S_ = X.dep = X.dep || {site:'*', dep:null, all:null, cel:null, q:'', lq:'', et:'*', pg:1, pp:25, exp:false, lv:1, tr:null, hl:null, pe:1};
  S_.lv = S_.lv||1; S_.pe = S_.pe||1;
  const WM = () => X.w || {loc:[], stk:[], t:[]};
  const W = window;

  /* ── Outils ── */
  const p2 = n => String(n).padStart(2,'0');
  const fmt = (m,a,t,n,p) => m.replace(/\{A\}/g,a).replace(/\{T2\}/g,p2(t)).replace(/\{T\}/g,t).replace(/\{N\}/g,n).replace(/\{P2\}/g,p2(p)).replace(/\{P\}/g,p);
  const grille = a => { const L=[]; for(let t=1;t<=a.trav;t++) for(let n=1;n<=a.niv;n++) for(let p=1;p<=a.pos;p++) L.push({t:t,n:n,p:p,code:fmt(a.mask,a.c,t,n,p)}); return L; };
  const nbEmp = a => a.trav*a.niv*a.pos;
  const key = (a,t,n,p) => a+'|'+t+'|'+n+'|'+p;   /* clé d'une position de la grille d'une allée */
  const qteLoc = id => WM().stk.filter(r=>r.loc===id).reduce((s,r)=>s+r.qte,0);
  const st = c => { const S = DB.depStruct[c] || (DB.depStruct[c] = {allees:[], bloq:{}}); S.excl = S.excl||{}; S.ajouts = S.ajouts||[]; return S; };
  const dep = c => DB.depots.find(d=>d.c===c);
  const sites = () => [...new Set([DB.site].concat(DB.depots.map(d=>d.site)).filter(Boolean))];
  const depsSite = () => DB.depots.filter(d=>S_.site==='*'||d.site===S_.site);
  const q1 = s => String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/"/g,'&quot;');
  const val = id => { const e=document.getElementById(id); return e ? String(e.value).trim() : ''; };
  const locsAllee = (d,c) => WM().loc.filter(l=>l.dep===d&&l.all===c);
  const depsFiltre = () => { const q=S_.lq.toUpperCase(); return depsSite().filter(d=>(!q||(d.c+' '+d.n).toUpperCase().indexOf(q)>=0)&&(S_.et==='*'||(d.actif!==false)===(S_.et==='1'))); };

  /* ── Icônes SVG : un seul gabarit (16 px, trait 2), alignées sur la même verticale dans toutes les colonnes d'actions ── */
  const IC = {eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    edit:'<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.4 2.6a2 2 0 0 1 3 3L12 15l-4 1 1-4z"/>',
    trash:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6M14 11v6"/>',
    plus:'<path d="M5 12h14M12 5v14"/>',
    dl:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
    lock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', unlock:'<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>',
    chev:'<path d="m6 9 6 6 6-6"/>', prev:'<path d="m15 18-6-6 6-6"/>', next:'<path d="m9 18 6-6-6-6"/>'};
  const svg = n => '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+IC[n]+'</svg>';
  const btnI = (n,l,f,v) => '<button class="b b-'+v+'" onclick="'+f+'">'+svg(n)+l+'</button>';
  /* 3e action : suppression par défaut, ou {n:icône, l:libellé} (ex. cadenas pour bloquer un emplacement) */
  const act = (voir,modif,suppr,alt) => '<span style="display:inline-flex;justify-content:flex-end">'+[['eye','Voir',voir],['edit','Modifier',modif],[alt?alt.n:'trash',alt?alt.l:'Supprimer',suppr]]
    .map(a=>'<button class="ra" title="'+a[1]+'" aria-label="'+a[1]+'" onclick="'+a[2]+'" style="border-color:var(--neutral-200)">'+svg(a[0])+'</button>').join('')+'</span>';
  const etat = a => '<span class="bg '+(a?'bg-i':'bg-n')+'"><span class="dot"></span>'+(a?'Actif':'Inactif')+'</span>';
  const LBL = 'font-size:12px;letter-spacing:.06em;text-transform:uppercase';

  /* ── Initialisation : la structure des dépôts WMS est lue depuis les emplacements du WMS ── */
  DB.depStruct = DB.depStruct || {};
  DB.depots.forEach(d=>{ if(d.actif===undefined) d.actif=true; d.wms = WM().loc.some(l=>l.dep===d.c); });
  DB.depots.filter(d=>d.wms).forEach(d=>{
    const S=st(d.c); if(S.allees.length) return;
    const L=WM().loc.filter(l=>l.dep===d.c);
    [...new Set(L.map(l=>l.all))].forEach(c=>{ const LA=L.filter(l=>l.all===c);
      const a={c:c, zone:LA[0].zone, lib:LIB_Z[LA[0].zone]||'', trav:Math.max(...LA.map(l=>l.rack)), niv:Math.max(...LA.map(l=>l.niv)), pos:Math.max(...LA.map(l=>l.pos||1)), cap:LA[0].cap};
      /* masque qui reproduit les codes existants du WMS */
      a.mask = ['{A}-{T}','{A}-{T2}','{A}-{T2}-{N}','{A}-{T}-{N}','{A}-{T2}-{N}-{P2}'].find(m=>LA.every(l=>fmt(m,c,l.rack,l.niv,l.pos||1)===l.id)) || '{A}-{T2}-{N}-{P2}';
      S.allees.push(a); });
  });
  if(!st('DEP-IVATO').allees.length && dep('DEP-IVATO')) st('DEP-IVATO').allees.push({c:'IV',lib:'Réserve Ivato',zone:'Réserve',trav:6,niv:3,pos:2,cap:350,mask:'{A}-{T2}-{N}-{P2}'});

  /* Emplacements d'un dépôt, vue unique : WMS ou structure locale */
  const emps = c => { const d=dep(c), S=st(c);
    if(d&&d.wms) return WM().loc.filter(l=>l.dep===c).map(l=>({code:l.id,all:l.all,t:l.rack,n:l.niv,p:l.pos||1,cap:l.cap,bloque:!!l.bloque,zone:l.zone,qte:qteLoc(l.id),wms:true}));
    const base=S.allees.flatMap(a=>grille(a).filter(e=>!S.excl[key(a.c,e.t,e.n,e.p)]).map(e=>({code:e.code,all:a.c,t:e.t,n:e.n,p:e.p,cap:a.cap,bloque:!!S.bloq[e.code],zone:a.zone,qte:0,wms:false}))), have=new Set(base.map(e=>e.code));
    return base.concat(S.ajouts.filter(x=>!have.has(x.code)).map(x=>({code:x.code,all:x.all,t:x.t,n:x.n,p:x.p,cap:x.cap,bloque:!!S.bloq[x.code],zone:(S.allees.find(a=>a.c===x.all)||{}).zone,qte:0,wms:false}))); };

  /* Génère / met à jour les emplacements WMS d'une allée (renommage si le masque change, stock suivi) */
  /* capTous : la capacité de l'allée remplace aussi celle des emplacements existants (sinon : valeur par défaut des nouveaux) */
  function appliquerWms(d, a, ancien, capTous){
    const M=WM(), S=st(d), aj=new Set(S.ajouts.map(x=>x.code)), cur=locsAllee(d, ancien||a.c), G=grille(a), autres=new Set(M.loc.filter(l=>cur.indexOf(l)<0).map(l=>l.id));
    const conflit=G.find(e=>autres.has(e.code)); if(conflit) return 'Le code '+conflit.code+' existe déjà dans un autre emplacement du WMS : changez le code de l\'allée ou le masque';
    const hors=cur.filter(l=>(l.rack>a.trav||l.niv>a.niv||(l.pos||1)>a.pos)&&!aj.has(l.id)).find(l=>qteLoc(l.id)>0); if(hors) return hors.id+' contient du stock et sortirait de la structure : videz-le d\'abord';
    const plein=capTous&&cur.find(l=>qteLoc(l.id)>a.cap); if(plein) return plein.id+' contient '+qteLoc(plein.id)+' unités, plus que la capacité '+a.cap+' : décochez « appliquer à tous » ou augmentez la capacité';
    G.forEach(e=>{ const l=cur.find(x=>x.rack===e.t&&x.niv===e.n&&(x.pos||1)===e.p);
      if(l){ if(l.id!==e.code){ const o=l.id, n=e.code;
               /* le code suit partout : stock, tâches, lignes de vagues, quais des réceptions, vagues et retours */
               M.stk.forEach(r=>{ if(r.loc===o) r.loc=n; });
               (M.t||[]).forEach(t=>{ if(t.de===o) t.de=n; if(t.vers===o) t.vers=n; });
               (M.vg||[]).forEach(v=>{ if(v.quai===o) v.quai=n; (v.lignes||[]).forEach(x=>{ if(x.loc===o) x.loc=n; }); });
               (M.rec||[]).forEach(r=>{ if(r.quai===o) r.quai=n; });
               (M.rma||[]).forEach(r=>{ if(r.quai===o) r.quai=n; });
               if(M.sel===o) M.sel=n; l.id=n; }
             Object.assign(l,{zone:a.zone,all:a.c}); if(capTous) l.cap=a.cap; }
      else if(!S.excl[key(a.c,e.t,e.n,e.p)]) M.loc.push({id:e.code,dep:d,zone:a.zone,all:a.c,rack:e.t,niv:e.n,pos:e.p,cap:a.cap,bloque:false}); });
    cur.filter(l=>(l.rack>a.trav||l.niv>a.niv||(l.pos||1)>a.pos)&&!aj.has(l.id)).forEach(l=>M.loc.splice(M.loc.indexOf(l),1));
    return null; }

  /* ── Sélection ── */
  W.depSite = v => { S_.site=v; S_.pg=1; S_.all=null; S_.cel=null; S_.tr=null; S_.lv=1; const L=depsSite(); if(!L.some(d=>d.c===S_.dep)) S_.dep=L.length?L[0].c:null; render(); };
  W.depChoix = c => { S_.dep=c; S_.all=null; S_.cel=null; S_.tr=null; S_.hl=null; S_.q=''; S_.pe=1; S_.lv=2; render(); };
  W.depAllee = c => { S_.all=c; S_.cel=null; S_.tr=null; S_.hl=null; S_.lv=4; render(); };
  W.depTrav = t => { S_.tr = S_.tr===t ? null : t; S_.hl=null; render(); };
  W.depCel = t => W.depTrav(t);   /* compatibilité : l'ancien plan sélectionnait une case (travée, niveau) */
  /* Fil d'Ariane : retour à un niveau précédent (1 Dépôts · 2 Emplacements · 3 Allées) */
  W.depNiv = n => { S_.lv=n; S_.all=null; S_.cel=null; S_.tr=null; S_.hl=null; render(); };
  W.depRech = v => { S_.q=v; S_.pe=1; render(); };
  W.depRechL = v => { S_.lq=v; S_.pg=1; render(); };
  W.depEtat = v => { S_.et=v; S_.pg=1; render(); };
  W.depPage = n => { S_.pg=n; render(); };
  W.depPageE = n => { S_.pe=n; render(); };
  W.depPP = v => { S_.pp=+v; S_.pg=1; S_.pe=1; render(); };
  W.depExpMenu = () => { S_.exp=!S_.exp; render(); };
  /* Export : porte sur la liste affichée au niveau courant (dépôts, emplacements, allées ou travées) */
  const expInfo = () => { const lv=S_.lv||1, d=dep(S_.dep);
    if(lv===1||!d) return [depsFiltre().length,'dépôt(s)','liste filtrée'];
    const E=emps(d.c);
    if(lv===2){ const q=S_.q.toUpperCase(); return [E.filter(e=>!q||e.code.indexOf(q)>=0).length,'emplacement(s)','liste filtrée']; }
    if(lv===3) return [st(d.c).allees.length,'allée(s)','liste affichée'];
    return [new Set(E.filter(e=>e.all===S_.all).map(e=>e.t)).size,'travée(s)','liste affichée']; };
  W.depExport = f => { S_.exp=false; render(); const x=expInfo(); toast('Export '+f, FQ(x[0])+' '+x[1]+' · '+x[2],'ok'); };
  W.depBloq = cd => { const d=dep(S_.dep); let on;
    if(d.wms){ const l=WM().loc.find(x=>x.id===cd); l.bloque=!l.bloque; on=l.bloque; }
    else { const B=st(d.c).bloq; if(B[cd]) delete B[cd]; else B[cd]=true; on=!!B[cd]; }
    render(); toast(on?'Emplacement bloqué':'Emplacement débloqué', cd+(on?' · exclu du rangement'+(d.wms?' (WMS)':''):' · de nouveau disponible'), on?'warn':'ok'); };
  /* Voir un emplacement : ouvre le niveau « Travées » de son allée, sur sa travée */
  W.depVoirEmp = cd => { const e=emps(S_.dep).find(x=>x.code===cd); if(!e) return; S_.all=e.all; S_.tr=e.t; S_.hl=cd; S_.cel=null; S_.lv=4; render(); };
  W.depModifEmp = cd => { const e=emps(S_.dep).find(x=>x.code===cd); if(!e) return; if(dep(S_.dep).wms) modal('w-cap',cd); else modal('dep-allee',e.all); };
  W.depVoirWms = cd => { const M=WM(); M.sel=cd; M.f=M.f||{}; M.f.dep=S_.dep; go('/logistique/entrepot'); };

  /* ── Emplacement : création / suppression individuelle ──
     Un emplacement créé à la main s'ajoute à la structure de l'allée (DB.depStruct[dépôt].ajouts) et, pour un dépôt géré par le WMS,
     au WMS (X.w.loc). Un emplacement supprimé est exclu de la grille de l'allée (DB.depStruct[dépôt].excl, clé allée|travée|niveau|position),
     pour ne pas être régénéré quand l'allée est modifiée ; le stock empêche la suppression. */
  const empCalc = () => { const al=st(S_.dep).allees.find(x=>x.c===val('de-a')); if(!al) return null;
    const t=Math.round(xnum(val('de-t'))), n=Math.round(xnum(val('de-n'))), p=Math.round(xnum(val('de-p')));
    return {al:al, t:t, n:n, p:p, code:(t>0&&n>0&&p>0)?fmt(al.mask,al.c,t,n,p):''}; };
  const empApercu = r => { if(!r||!r.code) return {c:'note note-i', h:'Saisissez des nombres positifs'};
    return emps(S_.dep).some(e=>e.code===r.code)
      ? {c:'note note-w', h:'Le code <b class="mono">'+r.code+'</b> existe déjà dans ce dépôt : changez la travée, le niveau ou la position'}
      : {c:'note note-i', h:'Code généré : <b class="mono">'+r.code+'</b> · zone '+esc(r.al.zone||'—')}; };
  xmodal('dep-emp', () => { const d=dep(S_.dep), S=st(d.c), al=S.allees.find(x=>x.c===S_.all)||S.allees[0], t0=S_.tr||1;
    const ch=(id,l,v,h)=>'<div class="f"><label>'+l+' <span class="req">*</span></label><input id="'+id+'" class="num" value="'+v+'" oninput="depEmpApercu()">'+(h?'<span class="hint">'+h+'</span>':'')+'</div>';
    const ap=empApercu({al:al,code:fmt(al.mask,al.c,t0,1,1)});
    return {s:'m', t:'Nouvel emplacement · '+d.c, b:
      '<div class="frow fr2"><div class="f"><label>Allée <span class="req">*</span></label><select id="de-a" onchange="depEmpAllee()">'
      +S.allees.map(x=>'<option value="'+esc(x.c)+'"'+(x.c===al.c?' selected':'')+'>'+esc(x.c+(x.lib?' — '+x.lib:''))+'</option>').join('')+'</select>'
      +'<span class="hint">La zone et le masque du code sont ceux de l\'allée</span></div>'
      +'<div class="f"><label>Dépôt</label><input readonly value="'+esc(d.c+' — '+d.n)+'" style="background:var(--neutral-100)"></div></div>'
      +'<div class="frow fr4">'+ch('de-t','Travée',t0,'1 à 99')+ch('de-n','Niveau',1,'1 à 9')+ch('de-p','Position',1,'1 à 99')+ch('de-k','Capacité',al.cap,'unités')+'</div>'
      +'<div id="de-apercu" class="'+ap.c+'" style="margin-top:6px">'+ap.h+'</div>'
      +(d.wms?xnote('Dépôt géré par le WMS : l\'emplacement est créé dans le WMS (plan de l\'entrepôt, rangement guidé, picking).','i'):''),
      f:xpied(1,'depEmpSave()','Créer l\'emplacement')}; });
  W.depEmpNouv = () => { const d=dep(S_.dep); if(!d) return;
    if(!st(d.c).allees.length) return toast('Aucune allée','Créez d\'abord une allée dans '+d.c+' (Allées › Nouvelle allée) : ses travées, niveaux et positions accueillent les emplacements','warn');
    modal('dep-emp'); };
  W.depEmpAllee = () => { const al=st(S_.dep).allees.find(x=>x.c===val('de-a')), k=document.getElementById('de-k'); if(al&&k) k.value=al.cap; depEmpApercu(); };
  W.depEmpApercu = () => { const e=document.getElementById('de-apercu'); if(!e) return; const r=empApercu(empCalc()); e.className=r.c; e.innerHTML=r.h; };
  W.depEmpSave = () => { const d=dep(S_.dep), S=st(d.c), r=empCalc();
    if(!r) return toast('Allée obligatoire','Choisissez l\'allée de l\'emplacement','err');
    const k=Math.round(xnum(val('de-k')));
    if(!(r.t>=1&&r.t<=99&&r.n>=1&&r.n<=9&&r.p>=1&&r.p<=99)) return toast('Coordonnées invalides','Travée 1-99, niveau 1-9, position 1-99','err');
    if(!(k>0)) return toast('Capacité invalide','Indiquez la capacité de l\'emplacement','err');
    if(emps(d.c).some(e=>e.code===r.code)) return toast('Emplacement existant', r.code+' existe déjà dans '+d.c,'err');
    if(d.wms && WM().loc.some(l=>l.id===r.code)) return toast('Code déjà utilisé', r.code+' existe déjà dans un autre emplacement du WMS','err');
    S.ajouts.push({code:r.code,all:r.al.c,t:r.t,n:r.n,p:r.p,cap:k});
    if(d.wms) WM().loc.push({id:r.code,dep:d.c,zone:r.al.zone,all:r.al.c,rack:r.t,niv:r.n,pos:r.p,cap:k,bloque:false});
    xfin(['Emplacement créé', d.c+' · '+r.code+' · allée '+r.al.c+' · travée '+p2(r.t)+(d.wms?' · ajouté au WMS':'')]); };
  /* retrait d'un emplacement (renvoie de quoi annuler) */
  const retirerEmp = cd => { const d=dep(S_.dep), S=st(d.c), e=emps(d.c).find(x=>x.code===cd); if(!e) return null;
    const k=key(e.all,e.t,e.n,e.p), u={dep:d.c, cd:cd, k:k, ex:!!S.excl[k], bq:!!S.bloq[cd], aj:null, loc:null};
    if(d.wms){ const i=WM().loc.findIndex(l=>l.id===cd); if(i>=0) u.loc=WM().loc.splice(i,1)[0]; }
    const j=S.ajouts.findIndex(x=>x.code===cd); if(j>=0) u.aj=S.ajouts.splice(j,1)[0];
    S.excl[k]=true; delete S.bloq[cd]; return u; };
  const annulerEmp = u => { if(!u) return; const S=st(u.dep);
    if(!u.ex) delete S.excl[u.k]; if(u.aj) S.ajouts.push(u.aj); if(u.loc) WM().loc.push(u.loc); else if(u.bq) S.bloq[u.cd]=true; };
  W.depEmpSuppr = cd => { const d=dep(S_.dep);
    if(qteLoc(cd)>0) return toast('Suppression impossible', cd+' contient du stock : videz l\'emplacement d\'abord','err');
    const u=retirerEmp(cd); if(!u) return; if(S_.hl===cd) S_.hl=null; render();
    toast('Emplacement supprimé', d.c+' · '+cd+(d.wms?' · retiré du WMS':''),'ok', ()=>{ annulerEmp(u); render(); }); };
  W.depTravSuppr = t => { const d=dep(S_.dep), cds=emps(d.c).filter(e=>e.all===S_.all&&e.t===t).map(e=>e.code);
    const occ=cds.find(c=>qteLoc(c)>0); if(occ) return toast('Suppression impossible', occ+' contient du stock : videz la travée d\'abord','err');
    const U=cds.map(retirerEmp); if(S_.tr===t) S_.tr=null; render();
    toast('Travée supprimée', d.c+' · allée '+S_.all+' · travée '+p2(t)+' · '+FQ(cds.length)+' emplacements retirés'+(d.wms?' du WMS':''),'ok', ()=>{ U.forEach(annulerEmp); render(); }); };

  /* ── Dépôt : création / modification / suppression / WMS ── */
  xmodal('dep-fiche', c => { const d=c?dep(c):null, site=d?d.site:(S_.site!=='*'?S_.site:DB.site);
    return {s:'m', t:d?'Modifier le dépôt '+d.c:'Nouveau dépôt', b:
      '<div class="frow fr2"><div class="f"><label>Code <span class="req">*</span></label><input id="dp-c" class="mono" value="'+esc(d?d.c:'DEP-')+'"'+(d?' readonly style="background:var(--neutral-100)"':'')+'></div>'
      +'<div class="f"><label>Libellé <span class="req">*</span></label><input id="dp-n" value="'+esc(d?d.n:'')+'" placeholder="ex. Réserve nord"></div></div>'
      +'<div class="frow fr2"><div class="f"><label>Site <span class="req">*</span></label><select id="dp-s">'+sites().map(s=>'<option'+(s===site?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select>'
      +'<span class="hint">Un nouveau site se crée dans Paramétrage › Site</span></div>'
      +'<div class="f"><label>Type <span class="req">*</span></label><select id="dp-t">'+TYPES_DEP.map(t=>'<option'+(d&&d.type===t?' selected':'')+'>'+t+'</option>').join('')+'</select></div></div>'
      /* catégorie comptable stock du dépôt : comptes de stock et de variation des articles qui y sont stockés */
      +(()=>{ const C=W.ccatStock?W.ccatStock():[], cur=d?d.catStock:(C[0]||{}).id, k=C.find(x=>x.id===cur);
        return '<div class="frow fr2"><div class="f"><label>Catégorie comptable stock <span class="req">*</span></label><select id="dp-cs" onchange="depCsInfo(this.value)"><option value="">— Choisir —</option>'
          +C.map(x=>'<option value="'+esc(x.id)+'"'+(x.id===cur?' selected':'')+'>'+esc(x.id+' — '+x.lib)+'</option>').join('')
          +(cur&&!k?'<option value="'+esc(cur)+'" selected>'+esc(cur)+' (inactive)</option>':'')+'</select>'
          +'<span class="hint">Catégories du domaine Stock (Comptabilité › Catégories comptables)</span></div>'
          +'<div class="f"><label>Comptes repris</label><input id="dp-cs-info" readonly value="'+esc(k?'Stock '+(k.cptGen||'—')+' · Variation '+(k.cptVar||'—')+(k.cptAna?' · '+k.cptAna:''):'—')+'"></div></div>'; })()
      +'<label class="perm"><input type="checkbox" id="dp-a"'+(!d||d.actif!==false?' checked':'')+'> <span>Dépôt actif (proposé dans les documents et les mouvements de stock)</span></label>'
      +'<label class="perm"><input type="checkbox" id="dp-w"'+(d&&d.wms?' checked':'')+'> <span><b>Géré par le WMS</b> : ses emplacements alimentent le plan de l\'entrepôt, le rangement guidé, le picking et l\'inventaire tournant</span></label>',
      f:xpied(1,'depSave('+(d?'\''+q1(d.c)+'\'':'null')+')', d?'Enregistrer':'Créer le dépôt')}; });
  W.depCsInfo = id => { const k=W.ccatDe?W.ccatDe(id):null, e=document.getElementById('dp-cs-info'); if(e) e.value = k?'Stock '+(k.cptGen||'—')+' · Variation '+(k.cptVar||'—')+(k.cptAna?' · '+k.cptAna:''):'—'; };
  W.depSave = c => { const cd=(c||val('dp-c')).toUpperCase(), n=val('dp-n'), s=val('dp-s'), t=val('dp-t'), a=!!(document.getElementById('dp-a')||{}).checked, w=!!(document.getElementById('dp-w')||{}).checked;
    if(!/^[A-Z0-9-]{3,20}$/.test(cd)) return toast('Code invalide','3 à 20 caractères : lettres, chiffres, tirets','err');
    if(!n) return toast('Libellé obligatoire','Nommez le dépôt','err');
    if(!c && dep(cd)) return toast('Code déjà utilisé', cd+' existe déjà','err');
    const cs=val('dp-cs'); if(W.ccatStock && !cs) return toast('Catégorie comptable stock obligatoire','Choisissez la catégorie comptable stock du dépôt','err');
    const d = c ? dep(c) : {c:cd, wms:false};
    /* Bascule WMS */
    if(w && !d.wms){ const cf=st(cd).ajouts.find(x=>WM().loc.some(l=>l.id===x.code)); if(cf) return toast('Activation WMS impossible','Le code '+cf.code+' existe déjà dans un autre emplacement du WMS','err');
      for(const al of st(cd).allees){ const e=appliquerWms(cd, al); if(e) return toast('Activation WMS impossible', e, 'err'); }
      st(cd).ajouts.forEach(x=>{ if(WM().loc.some(l=>l.id===x.code)) return; const al=st(cd).allees.find(y=>y.c===x.all)||{}; WM().loc.push({id:x.code,dep:cd,zone:al.zone,all:x.all,rack:x.t,niv:x.n,pos:x.p,cap:x.cap,bloque:!!st(cd).bloq[x.code]}); }); }
    if(!w && d.wms){ const occ=WM().loc.filter(l=>l.dep===cd).find(l=>qteLoc(l.id)>0); if(occ) return toast('Désactivation WMS impossible', occ.id+' contient du stock : videz les emplacements d\'abord','err');
      st(cd).bloq={}; WM().loc.filter(l=>l.dep===cd&&l.bloque).forEach(l=>st(cd).bloq[l.id]=true);
      for(let i=WM().loc.length-1;i>=0;i--) if(WM().loc[i].dep===cd) WM().loc.splice(i,1); }
    Object.assign(d,{n:n,site:s,type:t,actif:a,wms:w}); if(cs) d.catStock=cs;
    if(!c){ DB.depots.push(d); st(cd); S_.dep=cd; S_.site=s; S_.all=null; }
    xfin([c?'Dépôt modifié':'Dépôt créé', cd+' · '+n+' · '+s+(w?' · géré par le WMS':'')]); };
  W.depSuppr = c => { const d=dep(c), nbStk=Object.keys(DB.stkDep||{}).filter(r=>DB.stkDep[r][c]&&DB.stkDep[r][c].re>0).length, occ=WM().loc.filter(l=>l.dep===c).find(l=>qteLoc(l.id)>0);
    if(nbStk||occ) return toast('Suppression impossible', c+' contient du stock'+(occ?' (emplacement '+occ.id+')':'')+' : transférez-le ou désactivez le dépôt','err');
    const i=DB.depots.indexOf(d), s=DB.depStruct[c], L=WM().loc.filter(l=>l.dep===c);
    DB.depots.splice(i,1); delete DB.depStruct[c]; L.forEach(l=>WM().loc.splice(WM().loc.indexOf(l),1)); S_.dep=null; render();
    toast('Dépôt supprimé', c, 'ok', ()=>{ DB.depots.splice(i,0,d); DB.depStruct[c]=s; WM().loc.push(...L); S_.dep=c; render(); }); };

  /* ── Allée : création / modification / suppression ── */
  xmodal('dep-allee', c => { const a=c?st(S_.dep).allees.find(x=>x.c===c):null, d=dep(S_.dep);
    const ch=(id,l,v,h)=>'<div class="f"><label>'+l+' <span class="req">*</span></label><input id="'+id+'" class="num" value="'+v+'" oninput="depApercu()">'+(h?'<span class="hint">'+h+'</span>':'')+'</div>';
    return {s:'l', t:(a?'Modifier l\'allée '+a.c:'Nouvelle allée')+' · '+S_.dep, b:
      '<div class="frow fr3"><div class="f"><label>Code de l\'allée <span class="req">*</span></label><input id="da-c" class="mono" value="'+esc(a?a.c:'')+'" placeholder="ex. RD"'+(a?' readonly style="background:var(--neutral-100)"':'')+' oninput="depApercu()"></div>'
      +'<div class="f"><label>Libellé</label><input id="da-l" value="'+esc(a?a.lib:'')+'" placeholder="ex. Racks lourds"></div>'
      +'<div class="f"><label>Zone WMS <span class="req">*</span></label><select id="da-z">'+ZONES_W.map(z=>'<option'+((a?a.zone:'Réserve')===z?' selected':'')+'>'+z+'</option>').join('')+'</select>'
      +'<span class="hint">'+(d&&d.wms?'Rôle de l\'allée dans le WMS (rangement, picking, quais…)':'Utilisée si le dépôt passe sous WMS')+'</span></div></div>'
      +'<div class="frow fr4">'+ch('da-t','Travées',a?a.trav:4,'1 à 99')+ch('da-n','Niveaux',a?a.niv:3,'1 à 9, du sol vers le haut')+ch('da-p','Positions',a?a.pos:2,'par niveau, 1 à 99')+ch('da-k','Capacité',a?a.cap:400,'unités par position')+'</div>'
      +'<div class="frow fr2"><div class="f"><label>Masque du code d\'emplacement <span class="req">*</span></label><input id="da-m" class="mono" list="da-ml" value="'+esc(a?a.mask:MASQUES[0])+'" oninput="depApercu()"><datalist id="da-ml">'+MASQUES.map(m=>'<option value="'+m+'">').join('')+'</datalist>'
      +'<span class="hint">{A} allée · {T} / {T2} travée · {N} niveau · {P} / {P2} position (2 = sur 2 chiffres)</span></div><div></div></div>'
      +(a&&d&&d.wms?'<label class="perm"><input type="checkbox" id="da-ka"> <span>Appliquer la capacité à <b>tous</b> les emplacements existants de l\'allée (sinon : capacité des nouveaux emplacements, chaque emplacement gardant la sienne)</span></label>':'')
      +'<div id="da-apercu" class="note note-i" style="margin-top:6px"></div>'
      +(a&&d&&d.wms?xnote('Dépôt géré par le WMS : les emplacements existants sont mis à jour (le stock suit en cas de changement de code). Un emplacement qui contient du stock ne peut pas sortir de la structure.','w'):''),
      f:xpied(1,'depAlleeSave('+(a?'\''+q1(a.c)+'\'':'null')+')', a?'Enregistrer':'Créer l\'allée')}; });
  W.depApercu = () => { const e=document.getElementById('da-apercu'); if(!e) return;
    const c=val('da-c').toUpperCase()||'?', t=xnum(val('da-t')), n=xnum(val('da-n')), p=xnum(val('da-p')), m=val('da-m')||MASQUES[0];
    if(!(t>0&&n>0&&p>0)) { e.innerHTML='Saisissez des nombres positifs'; return; }
    const G=grille({c:c,trav:t,niv:n,pos:p,mask:m}), uniq=new Set(G.map(x=>x.code)).size===G.length;
    e.className='note '+(uniq?'note-i':'note-w');
    e.innerHTML = '<b>'+FQ(G.length)+' emplacements</b> : de <span class="mono">'+G[0].code+'</span> à <span class="mono">'+G[G.length-1].code+'</span>'
      +(uniq?'':' · <b>le masque produit des codes en double</b> : ajoutez {N} et/ou {P}'); };
  W.depAlleeSave = c => { const d=dep(S_.dep), S=st(d.c), cd=(c||val('da-c')).toUpperCase(), t=Math.round(xnum(val('da-t'))), n=Math.round(xnum(val('da-n'))), p=Math.round(xnum(val('da-p'))), k=Math.round(xnum(val('da-k'))), m=val('da-m');
    if(!/^[A-Z0-9]{1,4}$/.test(cd)) return toast('Code d\'allée invalide','1 à 4 lettres ou chiffres','err');
    if(!c && S.allees.some(a=>a.c===cd)) return toast('Allée existante','L\'allée '+cd+' existe déjà dans '+d.c,'err');
    if(!(t>=1&&t<=99&&n>=1&&n<=9&&p>=1&&p<=99)) return toast('Dimensions invalides','Travées 1-99, niveaux 1-9, positions 1-99','err');
    if(!(k>0)) return toast('Capacité invalide','Indiquez la capacité d\'une position','err');
    if(m.indexOf('{A}')<0) return toast('Masque invalide','Le masque doit contenir {A} (code de l\'allée)','err');
    const o={c:cd,lib:val('da-l'),zone:val('da-z'),trav:t,niv:n,pos:p,cap:k,mask:m}, G=grille(o);
    if(new Set(G.map(x=>x.code)).size!==G.length) return toast('Masque insuffisant','Des emplacements auraient le même code : ajoutez {N} et/ou {P} au masque','err');
    if(d.wms){ const e=appliquerWms(d.c,o,c,!c||!!(document.getElementById('da-ka')||{}).checked); if(e) return toast('Modification refusée', e, 'err'); }
    else { const ok=new Set(G.map(x=>x.code)); if(c){ const old=S.allees.find(a=>a.c===c); grille(old).forEach(x=>{ if(!ok.has(x.code)) delete S.bloq[x.code]; }); } }
    if(c) Object.assign(S.allees.find(a=>a.c===c),o); else S.allees.push(o);
    Object.keys(S.excl).filter(k=>k.indexOf(cd+'|')===0).forEach(k=>{ const q=k.split('|'); if(+q[1]>t||+q[2]>n||+q[3]>p) delete S.excl[k]; });
    S_.all=cd; S_.cel=null; xfin([c?'Allée modifiée':'Allée créée', d.c+' · allée '+cd+' · '+FQ(G.length)+' emplacements'+(d.wms?' · WMS à jour':'')]); };
  W.depAlleeSuppr = c => { const d=dep(S_.dep), S=st(d.c), i=S.allees.findIndex(a=>a.c===c), a=S.allees[i], nb=emps(d.c).filter(e=>e.all===c).length;
    let L=[];
    if(d.wms){ L=locsAllee(d.c,c); const occ=L.find(l=>qteLoc(l.id)>0); if(occ) return toast('Suppression impossible', occ.id+' contient du stock : videz l\'allée d\'abord','err');
      L.forEach(l=>WM().loc.splice(WM().loc.indexOf(l),1)); }
    const aj=S.ajouts.filter(x=>x.all===c), ex=Object.keys(S.excl).filter(k=>k.indexOf(c+'|')===0);
    S.ajouts=S.ajouts.filter(x=>x.all!==c); ex.forEach(k=>{ delete S.excl[k]; });
    S.allees.splice(i,1); S_.all=null; S_.cel=null; S_.tr=null; if(S_.lv===4) S_.lv=3; render();
    toast('Allée supprimée', d.c+' · '+c+' · '+FQ(nb)+' emplacements retirés'+(d.wms?' du WMS':''),'ok', ()=>{ S.allees.splice(i,0,a); WM().loc.push(...L); S.ajouts.push(...aj); ex.forEach(k=>{ S.excl[k]=true; }); S_.all=c; render(); }); };

  /* ── Écran : navigation hiérarchique Dépôts › Emplacements › Allées › Travées ──
     Un seul niveau est affiché à la fois ; le fil d'Ariane (même présentation que le chemin de l'en-tête) ramène à un niveau précédent.
     1 Dépôts : filtres Site / Recherche / État + liste · 2 Emplacements du dépôt (recherche de code) · 3 Allées du dépôt · 4 Travées de l'allée
     (liste des travées, emplacements de la travée choisie, plan de l'allée). Les filtres sont ceux d'avant, inchangés. */
  const NIVS = ['Dépôts','Emplacements','Allées','Travées'];
  const pagin = (n, pg) => { const np=Math.max(1,Math.ceil(n/S_.pp)), p=Math.min(Math.max(1,pg),np); return {pg:p, np:np, deb:(p-1)*S_.pp}; };
  const pagerHtml = (n, P, fn) => { let nums=''; for(let i=Math.max(1,P.pg-2); i<=Math.min(P.np,P.pg+2); i++) nums+='<button class="b b-sm '+(i===P.pg?'b-p':'b-s')+'" onclick="'+fn+'('+i+')">'+i+'</button>';
    return '<span>Affichage de '+(n?P.deb+1:0)+' à '+Math.min(P.deb+S_.pp,n)+' sur '+n+' éléments</span>'
      +'<span style="margin-left:auto;display:flex;align-items:center;gap:8px">Lignes par page '+xsel([['10','10'],['25','25'],['50','50'],['100','100']],String(S_.pp),'depPP(this.value)')
      +'<button class="b b-s b-sm" onclick="'+fn+'('+(P.pg-1)+')"'+(P.pg<=1?' disabled':'')+'>'+svg('prev')+'Précédent</button>'+nums
      +'<button class="b b-s b-sm" onclick="'+fn+'('+(P.pg+1)+')"'+(P.pg>=P.np?' disabled':'')+'>Suivant'+svg('next')+'</button></span>'; };
  xscr('/parametrage/depots','Dépôts',['Paramétrage','Dépôts'],'REFERENTIEL_GESTION',()=>{
    const L=depsSite();
    if(!L.some(d=>d.c===S_.dep)) S_.dep = L.length ? L[0].c : null;
    const d=dep(S_.dep);

    const S=d?st(d.c):null, E=d?emps(d.c):[], a=d?S.allees.find(x=>x.c===S_.all):null;
    let lv=d?(S_.lv||1):1; if(lv===4&&!a) lv=3; S_.lv=lv;

    /* Fil d'Ariane hiérarchique (les niveaux précédents sont cliquables) à gauche, actions de page (Exporter, boutons du niveau) à droite */
    const trail='<nav aria-label="Navigation hiérarchique" style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-size:14px;color:var(--ink-3)">'
      +NIVS.slice(0,lv).map((x,i)=>i<lv-1?'<a href="javascript:void(0)" onclick="depNiv('+(i+1)+')" style="color:inherit;text-decoration:none">'+x+'</a><span aria-hidden="true">›</span>':'<b aria-current="page" style="color:#1b2559">'+x+'</b>').join('')+'</nav>';
    const exporter='<div style="position:relative"><button class="b b-s" onclick="depExpMenu()" aria-haspopup="true" aria-expanded="'+!!S_.exp+'">'+svg('dl')+'Exporter'+svg('chev')+'</button>'
      +(S_.exp?'<div class="fpop-veil" onclick="depExpMenu()"></div><div class="fpop" style="position:absolute;top:48px;right:0;width:180px">'+['Excel','CSV','PDF'].map(f=>'<button class="fpop-i" onclick="depExport(\''+f+'\')"><span>'+f+'</span></button>').join('')+'</div>':'')+'</div>';
    const barre=btns=>'<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:16px">'+trail+'<div style="display:flex;align-items:center;gap:8px">'+exporter+btns+'</div></div>';

    const filtres='<div class="card" style="margin-bottom:24px;padding:16px 20px"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px">'
      +'<div class="f"><label style="'+LBL+'">Site</label>'+xsel([['*','Tous les sites']].concat(sites()),S_.site,'depSite(this.value)')+'</div>'
      +'<div class="f"><label style="'+LBL+'">Recherche</label><input placeholder="Code ou désignation…" value="'+esc(S_.lq)+'" onchange="depRechL(this.value)"></div>'
      +'<div class="f"><label style="'+LBL+'">État</label>'+xsel([['*','Tous les états'],['1','Actif'],['0','Inactif']],S_.et,'depEtat(this.value)')+'</div></div></div>';

    const LF=depsFiltre(), np=Math.max(1,Math.ceil(LF.length/S_.pp)); if(S_.pg>np) S_.pg=np;
    const deb=(S_.pg-1)*S_.pp, pv=LF.slice(deb,deb+S_.pp);
    let nums=''; for(let i=Math.max(1,S_.pg-2); i<=Math.min(np,S_.pg+2); i++) nums+='<button class="b b-sm '+(i===S_.pg?'b-p':'b-s')+'" onclick="depPage('+i+')">'+i+'</button>';
    const pager='<span>Affichage de '+(LF.length?deb+1:0)+' à '+Math.min(deb+S_.pp,LF.length)+' sur '+LF.length+' éléments</span>'
      +'<span style="margin-left:auto;display:flex;align-items:center;gap:8px">Lignes par page '+xsel([['10','10'],['25','25'],['50','50'],['100','100']],String(S_.pp),'depPP(this.value)')
      +'<button class="b b-s b-sm" onclick="depPage('+(S_.pg-1)+')"'+(S_.pg<=1?' disabled':'')+'>'+svg('prev')+'Précédent</button>'+nums
      +'<button class="b b-s b-sm" onclick="depPage('+(S_.pg+1)+')"'+(S_.pg>=np?' disabled':'')+'>Suivant'+svg('next')+'</button></span>';

    const liste=xtable(['Site','Code','Désignation','Type','Catégorie comptable stock','Gestion','>Emplacements','>Allées','État','>Actions'],pv.map(x=>{ const E=emps(x.c), k=W.ccatDe?W.ccatDe(x.catStock):null;
        return [esc(x.site),'<a href=\"javascript:void(0)\" class=\"bg bg-i mono\" style=\"text-decoration:none\" onclick=\"depChoix(\''+q1(x.c)+'\')\">'+esc(x.c)+'</a>'+(x.c===S_.dep?' '+xb('sélectionné','n'):''),esc(x.n),
          xb(x.type,x.type==='Quarantaine'?'w':'n'),
          k?esc(k.id+' — '+k.lib)+'<div class=\"mini\">Stock '+esc(k.cptGen||'—')+' · Var. '+esc(k.cptVar||'—')+'</div>':'<span style=\"color:var(--danger)\">Non renseignée</span>',x.wms?xb('WMS','i'):'<span class=\"mini\">Simple</span>',FQ(E.length),st(x.c).allees.length,etat(x.actif!==false),
          act("depChoix('"+q1(x.c)+"')","modal('dep-fiche','"+q1(x.c)+"')","depSuppr('"+q1(x.c)+"')")]; }),pager);
    if(lv===1) return barre(btnI('plus','Nouveau dépôt',"modal('dep-fiche')",'p'))+filtres+liste;

    const nbB=E.filter(e=>e.bloque).length, occT=E.reduce((s,e)=>s+e.qte,0), capT=E.reduce((s,e)=>s+e.cap,0);
    const grid=inner=>'<div class="grid">'+inner+'</div>';

    /* ── Niveau 2 : emplacements du dépôt ── */
    if(lv===2){
      const kpis=xkpi('Emplacements',FQ(E.length),'',nbB+' bloqué(s)')
        +xkpi('Allées',S.allees.length,'',d.wms?'zones WMS : '+[...new Set(S.allees.map(x=>x.zone))].join(', '):'dépôt simple')
        +xkpi('Capacité',FQ(capT),'unités','')
        +xkpi('Occupation',d.wms?Math.round(occT/Math.max(1,capT)*100)+' %':'—','',d.wms?FQ(occT)+' unités rangées (WMS)':'stock suivi par dépôt, sans emplacement');
      const q=S_.q.toUpperCase(), F_=E.filter(e=>!q||e.code.indexOf(q)>=0), P=pagin(F_.length,S_.pe); S_.pe=P.pg;
      const V=F_.slice(P.deb,P.deb+S_.pp);
      const empl=xcard('Emplacements de '+esc(d.c),
        '<div class="filters" style="margin-bottom:8px"><input placeholder="Rechercher un code (ex. RA-02)" value="'+esc(S_.q)+'" onchange="depRech(this.value)" style="max-width:260px"></div>'
        +xtable(['Emplacement','Allée','Zone','Travée','Niveau','Position',d.wms?'>Occupé':'','>Capacité','État','>Actions'],V.map(e=>['<span class="mono">'+e.code+'</span>',
          '<a href="javascript:void(0)" onclick="depAllee(\''+q1(e.all)+'\')">'+esc(e.all)+'</a>',esc(e.zone||'—'),p2(e.t),e.n,p2(e.p),d.wms?FQ(e.qte):'',FQ(e.cap),e.bloque?xb('Bloqué','d'):xb('Disponible','o'),
          act("depVoirEmp('"+q1(e.code)+"')","depModifEmp('"+q1(e.code)+"')","depEmpSuppr('"+q1(e.code)+"')")]),
          pagerHtml(F_.length,P,'depPageE')),'c12');
      return barre('<button class="b b-s" onclick="depNiv(3)">Allées'+svg('next')+'</button>'+btnI('plus','Nouvel emplacement',"depEmpNouv()",'p'))+grid(kpis+empl);
    }

    /* ── Niveau 3 : allées du dépôt ── */
    if(lv===3){
      const allees=xcard('Allées de '+esc(d.c)+' · '+esc(d.n)+' '+(d.wms?xb('géré par le WMS','i'):xb('dépôt simple','n')),
        (d.wms?xnote('Les emplacements de ce dépôt sont ceux du <b>WMS</b> : plan de l\'entrepôt, rangement guidé, picking, inventaire tournant. Toute modification ici s\'y applique aussitôt. <a href="#/logistique/entrepot" onclick="X.w.f.dep=\''+q1(d.c)+'\'">Ouvrir le plan WMS</a>','i')
               :xnote('Dépôt non géré par le WMS : les emplacements servent au repérage. Cochez « Géré par le WMS » dans la fiche du dépôt pour les utiliser dans le rangement et le picking.','i'))
        +(S.allees.length ? xtable(['Allée','Libellé','Zone WMS','>Travées','>Niveaux','>Positions','>Emplacements','>Capacité / pos.','Masque du code',d.wms?'>Occupation':'','>Actions'],S.allees.map(x=>{
            const Ex=E.filter(e=>e.all===x.c), oc=Ex.reduce((s,e)=>s+e.qte,0), cp=Ex.reduce((s,e)=>s+e.cap,0);
            return ['<a href="javascript:void(0)" onclick="depAllee(\''+q1(x.c)+'\')"><b class="mono">'+esc(x.c)+'</b></a>',esc(x.lib||'—'),esc(x.zone||'—'),new Set(Ex.map(e=>e.t)).size,new Set(Ex.map(e=>e.n)).size,Math.max(0,...Ex.map(e=>e.p)),'<b>'+FQ(Ex.length)+'</b>',FQ(x.cap),
              '<span class="mono mini">'+esc(x.mask)+'</span><br><span class="mono mini" style="color:var(--ink-3)">'+esc(fmt(x.mask,x.c,1,1,1))+'</span>',
              d.wms?(cp?Math.round(oc/cp*100)+' %':'—'):'',
              act("depAllee('"+q1(x.c)+"')","modal('dep-allee','"+q1(x.c)+"')","depAlleeSuppr('"+q1(x.c)+"')")]; }),
            '<span>'+S.allees.length+' allée(s) · <b>'+FQ(E.length)+'</b> emplacements · '+nbB+' bloqué(s)</span>')
          : xnote('Ce dépôt n\'est pas encore structuré. Ajoutez une allée : ses travées, niveaux et positions génèrent les emplacements.','i')),
        'c12');
      return barre(btnI('plus','Nouvelle allée',"modal('dep-allee')",'p'))+grid(allees);
    }

    /* ── Niveau 4 : travées de l'allée (liste, emplacements de la travée choisie, plan) ── */
    const EA=E.filter(e=>e.all===a.c), TR=[...new Set(EA.map(e=>e.t))].sort((x,y)=>x-y);
    if(S_.tr&&TR.indexOf(S_.tr)<0) S_.tr=null;
    const trRows=TR.map(t=>{ const Et=EA.filter(e=>e.t===t), oc=Et.reduce((s,e)=>s+e.qte,0), cp=Et.reduce((s,e)=>s+e.cap,0), bl=Et.filter(e=>e.bloque).length;
      return ['<a href="javascript:void(0)" onclick="depTrav('+t+')"><b class="mono">'+p2(t)+'</b></a>'+(t===S_.tr?' '+xb('affichée','i'):''),new Set(Et.map(e=>e.n)).size,FQ(Et.length),FQ(cp),
        d.wms?(cp?Math.round(oc/cp*100)+' %':'—'):'',bl?xb(bl+' bloqué(s)','d'):'<span class="mini">—</span>',
        act("depTrav("+t+")","modal('dep-allee','"+q1(a.c)+"')","depTravSuppr("+t+")")]; });
    const travees=xcard('Travées de l\'allée '+esc(a.c)+(a.lib?' · '+esc(a.lib):'')+' · '+esc(a.zone||'')+' · '+esc(d.c),
      TR.length ? xtable(['Travée','>Niveaux','>Emplacements','>Capacité',d.wms?'>Occupation':'','Bloqués','>Actions'],trRows,'<span>'+TR.length+' travée(s) · <b>'+FQ(EA.length)+'</b> emplacements</span>')
                : xnote('Cette allée n\'a plus d\'emplacement : créez un nouvel emplacement, ou supprimez l\'allée depuis la liste des allées.','i'),'c12');

    let detail='';
    if(S_.tr){ const Et=EA.filter(e=>e.t===S_.tr).sort((x,y)=>x.n-y.n||x.p-y.p);
      detail=xcard('Emplacements de la travée '+p2(S_.tr)+' · allée '+esc(a.c),
        xtable(['Emplacement','Travée','Niveau','Position',d.wms?'>Occupé / capacité':'>Capacité','État',''],Et.map(e=>['<b class="mono">'+e.code+'</b>'+(e.code===S_.hl?' '+xb('sélectionné','i'):''),p2(e.t),e.n,p2(e.p),d.wms?FQ(e.qte)+' / '+FQ(e.cap):FQ(e.cap),e.bloque?xb('Bloqué','d'):xb('Disponible','o'),
          xbtn(e.bloque?'Débloquer':'Bloquer',"depBloq('"+q1(e.code)+"')",'s',1)+(d.wms?' '+xbtn('Capacité',"modal('w-cap','"+q1(e.code)+"')",'s',1)+' '+xbtn('Contenu WMS',"depVoirWms('"+q1(e.code)+"')",'s',1):'')])),'c12'); }

    /* Plan de l'allée : niveaux (haut → bas) × travées ; une pastille par position ; une case sélectionne sa travée */
    let plan='';
    if(EA.length){
      const maxN=Math.max(...EA.map(e=>e.n)), maxP=Math.max(...EA.map(e=>e.p)), at=(t,n,p)=>EA.find(e=>e.t===t&&e.n===n&&e.p===p);
      let g='<div style="overflow:auto"><table style="border-collapse:separate;border-spacing:4px;min-width:100%"><thead><tr><th style="font-size:11px;color:var(--ink-3);text-align:left">Niveau</th>';
      TR.forEach(t=>{ g+='<th style="font-size:11px;color:var(--ink-3)">Travée '+p2(t)+'</th>'; });
      g+='</tr></thead><tbody>';
      for(let n=maxN;n>=1;n--){
        g+='<tr><td style="font-size:12px;font-weight:600;white-space:nowrap">N'+n+'</td>';
        TR.forEach(t=>{
          let pos=''; for(let p=1;p<=maxP;p++){ const e=at(t,n,p); if(!e) continue; const r=e.cap?Math.min(1,e.qte/e.cap):0;
            pos+='<span title="'+e.code+(e.bloque?' · bloqué':d.wms?' · '+e.qte+'/'+e.cap:'')+'" style="display:inline-block;width:16px;height:16px;margin:1px;border-radius:3px;border:1px solid '+(e.bloque?'var(--danger)':'#2e9e5b')+';background:'+(e.bloque?'var(--danger)':'rgba(46,158,91,'+(.12+r*.75).toFixed(2)+')')+'"></span>'; }
          g+='<td onclick="depTrav('+t+')" title="Travée '+p2(t)+' · niveau '+n+'" style="cursor:pointer;text-align:center;padding:6px;border-radius:8px;outline:'+(S_.tr===t?'2px solid #1b2559':'none')+';border:1px solid var(--line);background:var(--bg-2)">'+pos+'</td>';
        });
        g+='</tr>';
      }
      g+='</tbody></table></div><div class="mini" style="margin-top:6px">Pastille verte : '+(d.wms?'plus elle est foncée, plus l\'emplacement est rempli':'disponible')+' · rouge : bloqué · cliquez une case pour afficher les emplacements de la travée</div>';
      plan=xcard('Plan de l\'allée '+esc(a.c)+(a.lib?' · '+esc(a.lib):'')+' · '+esc(a.zone||''),g,'c12','<span class="mini">'+maxN+' niveau(x) × '+TR.length+' travée(s) × '+maxP+' position(s)</span>');
    }
    return barre(btnI('edit','Modifier l\'allée',"modal('dep-allee','"+q1(a.c)+"')",'s')+btnI('plus','Nouvel emplacement',"depEmpNouv()",'p'))+grid(travees+detail+plan);
  },{sub:'Paramétrage · entrepôts rattachés aux sites'});

  /* API pour les documents (site, dépôt, emplacement : ext-doc-lieux.js) */
  W.DEP_API = {emps:emps, dep:dep, st:st, sites:sites, qteLoc:qteLoc};

  /* La création et la structure des dépôts et emplacements se font uniquement ici (Paramétrage › Dépôts) :
     l'ancien écran Stocks › Dépôts et emplacements n'est plus au menu et son adresse redirige vers ce paramétrage. */
  SCR['/stocks/emplacements'] = Object.assign({}, SCR['/parametrage/depots'], {
    r(){ setTimeout(()=>{ if(location.hash==='#/stocks/emplacements') go('/parametrage/depots'); }, 0); return SCR['/parametrage/depots'].r(); }});
})();
