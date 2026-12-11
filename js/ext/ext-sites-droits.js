/* ══════════════════════════════════════════════════════════════════
   DROITS UTILISATEURS PAR SITE (Paramétrage › Utilisateurs, sélecteur de site du bandeau)
   • Chaque compte (un par profil de la maquette, ROLES) est rattaché à un ou plusieurs sites, avec un site principal.
     L'administrateur accède toujours à tous les sites.
   • Niveau d'accès déduit des profils existants (rien n'est remplacé) : Administrateur (ADMIN),
     Manager (profil qui détient un droit de validation : TRANSFERT_VALIDATION, TOURNEE_VALIDATION), Utilisateur.
   • Site actif = DB.site (déjà utilisé par les écrans) ; dépôt actif = DB.depot, pris dans les dépôts du site.
     Changement de site : seuls les sites autorisés sont proposés ; les écrans sont recalculés.
   • Périmètre : les listes à pastilles (filtrer) ne montrent que les lignes du site actif (champ site,
     ou site du dépôt) ; une pièce d'un site non autorisé ne s'ouvre pas ; Stock disponible et État de stock
     restent dans les sites autorisés ; nouveaux documents créés sur le site et le dépôt actifs.
   Données : X.usr = {ROLE:{sites:[…], principal, actif, h:[[date, par, texte]]}} · API : window.SITES
   Chargé après app.js (enveloppes render, renderCtx, filtrer).
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;

/* ── Droits de validation (nouveaux, accordés au gérant ; administrateur = tous) ── */
const NV = {TRANSFERT_VALIDATION:['STOCKS','Valider ou rejeter un transfert de stock'], TOURNEE_VALIDATION:['ACHATS / VENTES','Valider ou rejeter une tournée']};
Object.keys(NV).forEach(p=>{ if(Array.isArray(PERMS.GERANT) && PERMS.GERANT.indexOf(p)<0) PERMS.GERANT.push(p);
  const g=PERM_LIST.find(x=>x[0]===NV[p][0]); if(g && g[1].indexOf(p)<0) g[1].push(p); });
{ const lb0=W.PERM_LBL; W.PERM_LBL = p => NV[p] ? NV[p][1] : lb0(p); }

/* ── Sites et rattachements ── */
const tous = () => (W.DEP_API ? W.DEP_API.sites() : [...new Set([DB.site].concat(DB.depots.map(d=>d.site)).filter(Boolean))]);
const siteDep = c => (DB.depots.find(d=>d.c===c)||{}).site||'';
const deps = s => DB.depots.filter(d=>d.actif!==false && d.site===s);
const T0 = tous();
const DEF = {GERANT:T0, GEST_STOCK:T0, COMPTABLE:T0, ACHETEUR:[T0[0]], VENDEUR:[T0[0]], CAISSIER:[T0[0]], RESP_CAISSE:[T0[0]]};
const U = X.usr = X.usr || {};
Object.keys(ROLES).forEach(r=>{ if(!U[r]) U[r]={sites:(DEF[r]||[T0[0]]).slice(), principal:(DEF[r]||T0)[0], actif:true, h:[]}; });
const fiche = r => U[r] || (U[r]={sites:[T0[0]], principal:T0[0], actif:true, h:[]});
const autorises = r => { r=r||S.role; if(r==='ADMIN' || PERMS[r]==='*') return tous(); const t=tous(); return fiche(r).sites.filter(s=>t.indexOf(s)>=0); };
const principal = r => { r=r||S.role; const A=autorises(r), p=fiche(r).principal; return A.indexOf(p)>=0 ? p : A[0]; };
const ok = (s,r) => !s || autorises(r).indexOf(s)>=0;
const okDep = (c,r) => ok(siteDep(c), r);
const niveau = r => r==='ADMIN'||PERMS[r]==='*' ? 'Administrateur' : Object.keys(NV).some(p=>(PERMS[r]||[]).indexOf(p)>=0) ? 'Manager' : 'Utilisateur';
/* site d'une ligne de liste : champ site (s'il désigne un site connu), sinon site de son dépôt */
const siteLigne = x => { if(!x || typeof x!=='object') return ''; const t=tous();
  if(typeof x.site==='string' && t.indexOf(x.site)>=0) return x.site;
  return typeof x.dep==='string' ? siteDep(x.dep) : ''; };
W.SITES = {tous:tous, autorises:autorises, principal:principal, ok:ok, okDep:okDep, siteDep:siteDep, deps:deps, niveau:niveau, actif:()=>DB.site, siteLigne:siteLigne};

/* ── Site et dépôt actifs toujours dans le périmètre du compte ── */
function garantir(){ let ch=false;
  if(!ok(DB.site)){ DB.site=principal(); ch=true; }
  if(siteDep(DB.depot)!==DB.site){ const d=deps(DB.site)[0]; if(d){ DB.depot=d.c; ch=true; } }
  return ch; }
let dernierRole=S.role;
const r0 = W.render;
W.render = function(){ const rch=dernierRole!==S.role; dernierRole=S.role;
  if(garantir() && rch) setTimeout(()=>toast('Site actif : '+DB.site, ROLES[S.role].u+' · site principal du compte'),0);
  return r0.apply(this, arguments); };

/* ── Bandeau : sélecteurs de site et de dépôt réels ── */
const c0 = W.renderCtx;
W.renderCtx = function(){ const r=c0.apply(this, arguments), b=document.querySelectorAll('#ctx .ctxsel');
  if(b[1]){ b[1].onclick=()=>modal('site-actif'); b[1].title='Changer de site actif ('+autorises().length+' site(s) autorisé(s))';
    if(autorises().length>1) b[1].querySelector('.v').textContent=DB.site+' ▾'; }
  if(b[2]){ b[2].onclick=()=>modal('depot-actif'); b[2].title='Changer de dépôt (dépôts du site '+DB.site+')'; }
  return r; };
const carteChoix = (on,titre,sous,fn) => '<button type="button" onclick="'+fn+'" style="display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;text-align:left;padding:12px 14px;margin-bottom:8px;border:1px solid '+(on?'var(--accent)':'var(--line)')+';border-radius:10px;background:'+(on?'var(--surface-2,#f4f6fb)':'none')+';cursor:pointer;font:inherit;color:inherit">'
  +'<span><b>'+esc(titre)+'</b><div class="mini">'+sous+'</div></span>'+(on?xb('Actif','o'):'')+'</button>';
const jsq = s => esc(s).replace(/'/g,"\\'");
xmodal('site-actif',()=>{ const A=autorises(), t=tous();
  return {s:'s', t:'Site actif', b:'<div class="mini" style="margin-bottom:10px">'+esc(ROLES[S.role].u)+' · '+niveau(S.role)+' · '+A.length+' site(s) autorisé(s) sur '+t.length+'</div>'
    +A.map(s=>carteChoix(s===DB.site, s, deps(s).length+' dépôt(s) · '+(s===principal()?'site principal':'site secondaire'), "siteChoisir('"+jsq(s)+"')")).join('')
    +(t.length>A.length?'<div class="mini" style="margin-top:6px">Non autorisé(s) : '+esc(t.filter(s=>A.indexOf(s)<0).join(', '))+' (Paramétrage › Utilisateurs)</div>':''),
    f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}; });
xmodal('depot-actif',()=>({s:'s', t:'Dépôt actif · site '+esc(DB.site), b:deps(DB.site).map(d=>carteChoix(d.c===DB.depot, d.c+' · '+d.n, esc(d.type||''), "depotChoisir('"+jsq(d.c)+"')")).join('')||'<div class="mini">Aucun dépôt actif sur ce site.</div>',
  f:'<button class="b b-s" onclick="closeModal()">Fermer</button>'}));
W.siteChoisir = s => { if(!ok(s)) return toast('Site non autorisé', s+' n\'est pas dans le périmètre de '+ROLES[S.role].u,'err');
  DB.site=s; garantir();
  if(X.dispo) X.dispo.depot='SITE:'+s;
  if(X.etStk) { X.etStk.p.site=s; X.etStk.p.mag=''; }
  if(X.trf) X.trf.dep='*';
  closeModal(); render(); toast('Site actif : '+s, 'Listes, stocks et documents affichés pour ce site · dépôt '+DB.depot); };
W.depotChoisir = c => { if(siteDep(c)!==DB.site) return toast('Dépôt hors site','Choisissez un dépôt du site '+DB.site,'err'); DB.depot=c; closeModal(); render(); toast('Dépôt actif', c); };

/* ── Périmètre des listes à pastilles : site actif ── */
const f0 = W.filtrer;
W.filtrer = function(key, rows, ignore){ return f0.call(this, key, (rows||[]).filter(x=>{ const s=siteLigne(x); return !s || s===DB.site; }), ignore); };

/* ── Pièces d'un site non autorisé : ouverture refusée ── */
if(SCR['/document']){ const b=SCR['/document'], rd=b.r;
  b.r = function(){ const d=typeof docCourant==='function' ? docCourant() : null, s=siteLigne(d);
    if(d && s && !ok(s)) return xnote('<b>Accès refusé.</b> La pièce '+esc(d.n)+' appartient au site <b>'+esc(s)+'</b>, hors du périmètre de '+esc(ROLES[S.role].u)+' (sites autorisés : '+esc(autorises().join(', '))+').','w');
    return rd.apply(this, arguments); }; }

/* ── Nouveaux documents : site et dépôt actifs ── */
['nouveauDocVente','nouveauDocAchat'].forEach(fn=>{ const o=W[fn]; if(typeof o!=='function') return;
  W[fn] = function(){ const L=fn==='nouveauDocVente'?DB.docs:(DB.achats||[]), avant=L.length, r=o.apply(this, arguments);
    if(L.length>avant){ const d=L[0], D=deps(DB.site), p=fn==='nouveauDocVente'?D.find(x=>x.type==='Rayon'):D.find(x=>x.type==='Réserve');
      d.site=DB.site; if(siteDep(d.dep)!==DB.site) d.dep=((p||D[0])||{}).c||d.dep; render(); }
    return r; }; });

/* ── Stock disponible : filtre ramené au périmètre autorisé ── */
if(SCR['/stocks/disponible']){ const b=SCR['/stocks/disponible'], rs=b.r;
  b.r = function(){ const v=X.dispo&&X.dispo.depot, s=!v||v==='*' ? null : v.indexOf('SITE:')===0 ? v.slice(5) : siteDep(v);
    if(X.dispo && (v==='*' ? autorises().length<tous().length : s && !ok(s))){ X.dispo.depot='SITE:'+DB.site; setTimeout(()=>toast('Périmètre limité','Stock affiché pour le site '+DB.site+' (sites autorisés : '+autorises().join(', ')+')','warn'),0); }
    return rs.apply(this, arguments); }; }

/* ── Paramétrage › Utilisateurs ── */
const histo = (r,txt) => fiche(r).h.unshift([typeof heureNow==='function'?heureNow():aujourdhui, ROLES[S.role].u, txt]);
xscr('/parametrage/utilisateurs','Utilisateurs',['Paramétrage','Utilisateurs'],'ADMIN_UTILISATEURS',()=>{
  const t=tous(), R=Object.keys(ROLES);
  const nb=n=>R.filter(r=>niveau(r)===n).length;
  return xnote('Chaque compte est rattaché à un ou plusieurs <b>sites</b> avec un <b>site principal</b> (site actif à la connexion). '
      +'Le compte ne voit et ne manipule que les données de ses sites ; s\'il en a plusieurs, il change de site par le sélecteur « Site » du bandeau. '
      +'Le niveau découle du profil (Paramétrage › Profils et habilitations) : <b>Manager</b> = profil qui détient un droit de validation (transferts, tournées).','i')
    +xgrid(xkpi('Comptes',R.length,'',R.filter(r=>fiche(r).actif!==false).length+' actif(s)')+xkpi('Administrateurs',nb('Administrateur'),'','tous les sites')
      +xkpi('Managers',nb('Manager'),'','valident transferts et tournées')+xkpi('Sites',t.length,'',t.join(' · ')))
    +'<div style="height:16px"></div>'
    +xtable(['Utilisateur','Profil','Niveau','Site principal'].concat(t).concat(['Statut','']), R.map(r=>{ const A=autorises(r), adm=niveau(r)==='Administrateur';
        return ['<b>'+esc(ROLES[r].u)+'</b>'+(r===S.role?' <span class="mini">(connecté)</span>':''), esc(ROLES[r].n),
          xb(niveau(r), adm?'d':niveau(r)==='Manager'?'i':'n'), esc(principal(r)||'—')]
          .concat(t.map(s=>A.indexOf(s)>=0?'<b style="color:var(--ok)">✓</b>':'<span class="mini">—</span>'))
          .concat([fiche(r).actif===false?xb('Inactif','n'):xb('Actif','o'), xbtn('Sites et accès',"modal('usr-sites','"+r+"')",'s',1)]); }),
      '<span>'+R.length+' compte(s)</span><span class="mini">Profils et droits : Paramétrage › Profils et habilitations</span>');
},{sub:'Comptes, sites autorisés, site principal et niveau d\'accès',acts:()=>xbtn('Profils et habilitations',"go('/parametrage/profils')",'s')});
xmodal('usr-sites', r=>{ const t=tous(), A=autorises(r), adm=niveau(r)==='Administrateur', f=fiche(r);
  return {s:'m', t:'Sites et accès · '+esc(ROLES[r].u), b:
    '<div class="frow fr3"><div class="f"><label>Profil</label><input readonly value="'+esc(ROLES[r].n)+'"></div><div class="f"><label>Niveau</label><input readonly value="'+niveau(r)+'"></div>'
    +'<div class="f"><label>Statut</label><select data-k="ua"'+(adm?' disabled':'')+'><option value="1"'+(f.actif!==false?' selected':'')+'>Actif</option><option value="0"'+(f.actif===false?' selected':'')+'>Inactif</option></select></div></div>'
    +'<div class="f" style="margin-top:12px"><label>Sites autorisés <span class="req">*</span></label>'
    +(adm?'<div class="mini">L\'administrateur accède à tous les sites.</div>':'<div style="display:flex;gap:8px;flex-wrap:wrap">'+t.map(s=>'<label style="display:flex;gap:8px;align-items:center;border:1px solid var(--line);border-radius:8px;padding:8px 12px;cursor:pointer"><input type="checkbox" data-site="'+esc(s)+'"'+(A.indexOf(s)>=0?' checked':'')+'> '+esc(s)+' <span class="mini">'+deps(s).length+' dépôt(s)</span></label>').join('')+'</div>')+'</div>'
    +'<div class="f" style="margin-top:12px"><label>Site principal <span class="req">*</span></label><select data-k="up">'+t.map(s=>'<option'+(s===principal(r)?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select><span class="hint">Doit faire partie des sites autorisés · site actif à la connexion</span></div>'
    +(f.h.length?'<div style="margin-top:14px"><b>Historique</b>'+xtable(['Date','Par','Modification'],f.h.slice(0,8).map(h=>[esc(h[0]),esc(h[1]),esc(h[2])]))+'</div>':''),
    f:xpied(1,"usrSitesOk('"+r+"')",'Enregistrer')}; });
W.usrSitesOk = r => { const m=document.querySelector('#overlay .mod'), f=fiche(r), adm=niveau(r)==='Administrateur';
  const sites=adm?tous():[...m.querySelectorAll('[data-site]')].filter(x=>x.checked).map(x=>x.getAttribute('data-site')), p=m.querySelector('[data-k=up]').value, act=adm||m.querySelector('[data-k=ua]').value==='1';
  if(!sites.length) return toast('Aucun site','Autorisez au moins un site','err');
  if(sites.indexOf(p)<0) return toast('Site principal invalide','Le site principal doit faire partie des sites autorisés','err');
  if(r===S.role && !act) return toast('Compte connecté','Vous ne pouvez pas désactiver votre propre compte','err');
  const av=JSON.stringify([f.sites,f.principal,f.actif!==false]);
  f.sites=sites; f.principal=p; f.actif=act;
  if(av!==JSON.stringify([sites,p,act])) histo(r,'Sites : '+sites.join(', ')+' · principal '+p+(act?'':' · inactif'));
  closeModal(); render(); toast('Accès enregistrés', ROLES[r].u+' · '+sites.length+' site(s) · principal '+p); };
})();
