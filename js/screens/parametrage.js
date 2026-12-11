/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — PARAMÉTRAGE
   Profils et habilitations, journal d'audit.
   ══════════════════════════════════════════════════════════════════ */

/* ─── Profils et habilitations (ADM-05) ──────────────────────────── */
/* Les modifications s'appliquent pendant la session : le menu latéral d'un
   profil modifié change dès qu'on le choisit dans le bandeau « Maquette ». */
/* ─── Registre des profils : sauvegarde dans le navigateur, relue au chargement (avant app.js : le bandeau « Maquette » la reflète) ─── */
const LS_PROFILS = 'softshop.profils.v1';
function profilsSauver(){ try{ const o={roles:{},perms:{},acces:{}};
  Object.keys(ROLES).filter(k=>k!=='ADMIN').forEach(k=>{ o.roles[k]=ROLES[k]; o.perms[k]=PERMS[k]; o.acces[k]=ACCES[k]||{}; });
  localStorage.setItem(LS_PROFILS,JSON.stringify(o)); }catch(e){} }
(function(){ try{ const o=JSON.parse(localStorage.getItem(LS_PROFILS)||'null'); if(!o) return;
  Object.keys(o.roles||{}).forEach(k=>{ ROLES[k]=o.roles[k]; PERMS[k]=Array.isArray(o.perms[k])?o.perms[k]:[]; ACCES[k]=(o.acces&&o.acces[k])||{}; }); }catch(e){} })();
/* Liste « Profil » du bandeau « Maquette » reconstruite à chaque changement du registre */
function majBandeauProfils(){ const sel=document.getElementById('roleSel'); if(!sel) return;
  sel.innerHTML=Object.keys(ROLES).map(k=>'<option value="'+k+'"'+(k===S.role?' selected':'')+'>'+esc(ROLES[k].n)+'</option>').join(''); }
/* Point d'application unique : sauvegarde, bandeau, puis menu et écran. Si le profil connecté perd l'accès à l'écran affiché,
   il est redirigé vers son écran de démarrage (ou le premier écran autorisé). */
function profilsAppliquer(){ profilsSauver(); majBandeauProfils();
  const k=key(); if(!ecranAutorise(S.role,k,(SCR[k]||{}).perm||'') && typeof accueilProfil==='function'){ const h=accueilProfil(); if(h&&h!==S.route){ go(h); return; } }
  render(); }
const TOUTES_PERMS = () => permModules().flatMap(m=>m[1]);
/* Menus et écrans lus dans NAV : un menu ou un écran ajouté plus tard apparaît tout seul dans la matrice.
   Permission d'un écran = celle déclarée dans SCR, à défaut celle de son menu. */
/* Entrée de NAV = [libellé, route, routes liées, sous-entrées, icône] ; « # » = intitulé sans écran. Les groupes sont aplatis (g = groupe). */
const feuillesNav = (l, g) => (l||[]).flatMap(x=>!Array.isArray(x)||x[1]==='#' ? [] : Array.isArray(x[3]) ? feuillesNav(x[3],x[0]) : typeof x[1]==='string' ? [{lb:x[0],r:x[1],g:g||''}] : []);
const menusProfil = () => NAV.filter(n=>n.lb).map(n=>{
  const ecrans=feuillesNav(n.sub).map(f=>({lb:f.lb,g:f.g,r:f.r,p:permEcran(n,f.r),k:f.r}));
  return {n:n, ecrans:ecrans.length?ecrans:[{lb:n.lb,r:n.r||'',p:n.perm||'',k:n.r||'menu:'+n.lb}]};
});
/* PERM_LIST + permissions exigées par des écrans mais absentes de la matrice (module « AUTRES_ECRANS ») */
function permModules(){
  const connues=PERM_LIST.flatMap(m=>m[1]), autres=[];
  menusProfil().forEach(m=>m.ecrans.forEach(e=>{ if(e.p&&!connues.includes(e.p)&&!autres.includes(e.p)) autres.push(e.p); }));
  return autres.length ? PERM_LIST.concat([['AUTRES_ECRANS',autres]]) : PERM_LIST;
}
const permLbl = p => PERM_LBL(p)||p;
/* Accès d'un écran pour un profil : règle commune ecranAutorise() (data.js). Accorder ou retirer un écran (ou un menu)
   n'agit sur aucun autre, même si la permission est partagée. */
const accesEcran = (sel,e) => ecranAutorise(sel,e.k,e.p);
/* icône « visible / masqué » : même boîte 20 px pour toutes les lignes → alignées sur une même verticale */
const icoVue = on => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'
  +(on?'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
      :'<path d="M3 3l18 18"/><path d="M10.6 6.1A9.8 9.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.5 6.9C3.7 8.7 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>')+'</svg>';
(function(){ if(document.getElementById('pm-css')) return; const s=document.createElement('style'); s.id='pm-css'; s.textContent=
  '.pm-menu{margin-bottom:16px}.pm-mh{display:flex;align-items:center;gap:10px;margin-bottom:5px}.pm-mh b{font-size:13px}'
 +'.pm-row{display:grid;grid-template-columns:16px 20px minmax(0,1fr) auto;gap:10px;align-items:center;padding:5px 0;cursor:pointer}.pm-row input{width:16px;height:16px;margin:0}.pm-row input:disabled{cursor:default}'
 +'.pm-row code{font-family:var(--mono);font-size:11px;color:var(--ink-3,#6b7280)}'
 +'.pm-ic{display:flex;width:20px;height:20px;align-items:center;justify-content:center;color:var(--ink-3,#9ca3af)}.pm-ic.on{color:var(--accent,#2563eb)}.pm-ic svg{width:16px;height:16px;display:block}';
  document.head.appendChild(s); })();
/* Liaison permission → écrans : cocher ou décocher une permission accorde ou retire l'accès aux écrans qu'elle gouverne
   (ACCES prime sur PERMS : sans cela, un profil qui a des accès par écran ne réagit plus à ses cases de permission).
   Retourne le nombre d'écrans touchés. */
function accesPermission(sel, perms, coche){
  const a=ACCES[sel]=ACCES[sel]||{}, L=[].concat(perms); let n=0;
  menusProfil().forEach(m=>m.ecrans.forEach(e=>{ if(e.p && L.includes(e.p)){ a[e.k]=coche; n++; } }));
  return n;
}
function permBascule(p, coche){
  const sel=S.profil; if(PERMS[sel]==='*') return;
  PERMS[sel] = coche ? (PERMS[sel].includes(p)?PERMS[sel]:PERMS[sel].concat(p)) : PERMS[sel].filter(x=>x!==p);
  const n=accesPermission(sel,p,coche);
  profilsAppliquer();
  toast(coche?'Permission accordée':'Permission retirée', p+(n?' · '+n+' écran(s) '+(coche?'accordé(s)':'retiré(s)'):''));
}
function profilVerrou(){
  if(PERMS[S.profil]!=='*') return false;
  toast('Profil en lecture seule','Le profil Administrateur dispose de toutes les permissions.','warn'); return true;
}
function permAjout(list, titre, detail){
  const sel=S.profil; if(profilVerrou()) return;
  PERMS[sel]=PERMS[sel].concat([...new Set(list)].filter(p=>p&&!PERMS[sel].includes(p)));
  accesPermission(sel,list,true);
  profilsAppliquer(); toast(titre, detail);
}
function permModule(i){ const m=permModules()[i]; permAjout(m[1],'Module coché',m[0]); }
function ecranBascule(i, j, coche){
  const e=menusProfil()[i].ecrans[j]; if(profilVerrou()) return;
  (ACCES[S.profil]=ACCES[S.profil]||{})[e.k]=coche; profilsAppliquer(); toast(coche?'Écran accordé':'Écran retiré', e.lb);
}
function permEcrans(i, coche){
  const m=menusProfil()[i]; if(profilVerrou()) return;
  const a=ACCES[S.profil]=ACCES[S.profil]||{}; m.ecrans.forEach(e=>{ a[e.k]=coche; });
  profilsAppliquer(); toast(coche?'Menu coché':'Menu décoché', m.n.lb);
}
function permRecherche(el){
  const pos=el.selectionStart; S.permQ=el.value; render();
  const i=document.querySelector('#pg .perm-q'); if(i){ i.focus(); try{ i.setSelectionRange(pos,pos); }catch(e){} }
}
/* Crée un profil (Nouveau profil, Dupliquer) et l'affiche dans la matrice. */
function creerProfil(code, libelle, perms){
  ROLES[code]={n:libelle,u:'—',i:libelle.slice(0,2).toUpperCase(),home:'/accueil',nu:0};
  PERMS[code]=perms; S.profil=code; profilsAppliquer();
}
function dupliquerProfil(){
  const src=S.profil; let code=src+'_COPIE', n=2;
  while(ROLES[code]) code=src+'_COPIE'+(n++);
  creerProfil(code, 'Copie de « '+ROLES[src].n+' »', PERMS[src]==='*'?TOUTES_PERMS():PERMS[src].slice());
  if(ACCES[src]) ACCES[S.profil]=Object.assign({},ACCES[src]);
  profilsAppliquer();
  toast('Profil dupliqué','Les permissions et les accès par écran sont copiés');
}
function renommerProfil(){ const v=String((document.getElementById('pr-nom')||{}).value||'').trim(), sel=S.profil;
  if(!v) return toast('Libellé obligatoire','Saisissez le nom du profil','err');
  if(Object.keys(ROLES).some(k=>k!==sel&&normLb(ROLES[k].n)===normLb(v))) return toast('Nom déjà utilisé',v,'err');
  ROLES[sel].n=v; ROLES[sel].i=v.slice(0,2).toUpperCase(); closeModal(); profilsAppliquer(); toast('Profil renommé',v); }
function supprimerProfil(){ const sel=S.profil;
  if(sel==='ADMIN') return profilVerrou();
  if(sel===S.role) return toast('Suppression impossible','Ce profil est celui de la session en cours : changez de profil dans le bandeau « Maquette ».','err');
  if((ROLES[sel].nu||0)>0) return toast('Suppression impossible','Un profil encore affecté à un utilisateur ne peut pas être supprimé.','err');
  const n=ROLES[sel].n; delete ROLES[sel]; delete PERMS[sel]; delete ACCES[sel];
  S.profil=Object.keys(ROLES).find(k=>k!=='ADMIN')||'ADMIN'; closeModal(); profilsAppliquer(); toast('Profil supprimé',n); }
window.addEventListener('load',()=>{ if(typeof xmodal!=='function') return;
  xmodal('profil-ren',()=>({s:'s',t:'Renommer le profil',b:'<div class="f"><label>Libellé du profil <span class="req">*</span></label><input id="pr-nom" value="'+esc(ROLES[S.profil].n)+'" onkeydown="if(event.key===\'Enter\')renommerProfil()"></div>',f:xpied(1,'renommerProfil()','Renommer')}));
  xmodal('profil-sup',()=>({s:'s',t:'Supprimer le profil',b:xnote('Le profil « '+esc(ROLES[S.profil].n)+' » et ses accès par écran seront supprimés. Cette action est définitive.','w'),f:xpied(1,'supprimerProfil()','Supprimer')})); });
SCR['/parametrage/profils'] = {
  t:'Profils et habilitations', perm:'ADMIN_UTILISATEURS', bc:['Paramétrage','Profils et habilitations'],
  sub:()=>Object.keys(ROLES).length+' profils · '+TOUTES_PERMS().length+' permissions · matrice du chapitre 12.2',
  acts:()=>'<button class="b b-p" onclick="modal(\'profil-new\')">Nouveau profil</button>'
    +'<button class="b b-s" onclick="dupliquerProfil()">Dupliquer</button>'
    +'<button class="b b-s"'+(S.profil==='ADMIN'?' disabled':'')+' onclick="modal(\'profil-ren\')">Renommer</button>'
    +'<button class="b b-s"'+(S.profil==='ADMIN'?' disabled':'')+' onclick="modal(\'profil-sup\')">Supprimer</button>',
  r(){
    const prof=Object.keys(ROLES).filter(k=>k!=='ADMIN');
    const sel=S.profil, perms=PERMS[sel]==='*'?[]:PERMS[sel];
    const q=sansAccent((S.permQ||'').trim());
    const nbPerms=TOUTES_PERMS().length, menus=menusProfil();
    const nbEcr=menus.reduce((a,m)=>a+m.ecrans.length,0), nbOk=menus.reduce((a,m)=>a+m.ecrans.filter(e=>accesEcran(sel,e)).length,0);
    const vue=permModules().map(([mod,list],i)=>[mod,list.filter(p=>!q||sansAccent(permLbl(p)+' '+p).includes(q)),i]).filter(m=>m[1].length);
    return '<div class="split">'
    +'<div><div class="lst">'
      +prof.map(p=>'<button class="lsti '+(p===sel?'on':'')+'" onclick="S.profil=\''+p+'\';render()">'
        +esc(ROLES[p].n)+'<small>'+(PERMS[p]==='*'?'toutes':PERMS[p].length)+' permissions · '
        +(ROLES[p].nu||0)+' utilisateurs</small></button>').join('')
      +(prof.length?'':'<div class="mini" style="padding:12px 14px">Aucun profil créé : utilisez « Nouveau profil ».</div>')
      +'<button class="lsti'+(sel==='ADMIN'?' on':'')+'" onclick="S.profil=\'ADMIN\';render()" style="border-bottom:0">'
      +'Administrateur<small>accès sans restriction · lecture seule</small></button></div>'
      +'<div class="note note-w" style="margin-top:12px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
      +'<div>Un profil encore affecté à un utilisateur ne peut pas être supprimé.</div></div></div>'
    +'<div class="card"><div class="ch"><h3>Permissions du profil « '+esc(ROLES[sel].n)+' »</h3>'
      +'<span class="mini">'+(PERMS[sel]==='*'?nbPerms+' sur '+nbPerms:perms.length+' sur '+nbPerms)+'</span>'
      +'<button class="more" onclick="profilsSauver();toast(\'Modifications enregistrées\',\'Inscrit au journal d\\\'audit (ACC-10)\')">Enregistrer</button></div>'
      +'<input class="fsearch perm-q" placeholder="Rechercher une permission…" style="width:100%;margin-bottom:14px" value="'+esc(S.permQ||'')+'" oninput="permRecherche(this)">'
      +(vue.length?'':'<div class="empty" style="padding:28px 10px"><h4>Aucune permission</h4><p>Aucune permission ne correspond à « '+esc(S.permQ)+' ».</p></div>')
      +vue.map(([mod,list,i])=>'<div style="margin-bottom:16px">'
        +'<div style="display:flex;align-items:center;gap:10px;margin-bottom:5px">'
        +'<span class="mini" style="letter-spacing:.1em">'+mod+'</span>'
        +'<span style="flex:1;height:1px;background:var(--line)"></span>'
        +'<button class="more" style="font-size:11px" onclick="permModule('+i+')">Tout cocher</button></div>'
        +list.map(p=>{const on=PERMS[sel]==='*'||perms.includes(p);
          return '<label class="perm"><input type="checkbox" '+(on?'checked':'')+(sel==='ADMIN'?' disabled':'')
          +' onchange="permBascule(\''+p+'\',this.checked)">'
          +'<span>'+permLbl(p)+'</span><code>'+p+'</code></label>';}).join('')
        +'</div>').join('')
      +'<hr class="hr"><div class="ch"><h3>Menus et écrans accessibles pour ce profil</h3><span class="mini">'+nbOk+' sur '+nbEcr+' écrans</span></div>'
      +'<div class="mini" style="margin-bottom:10px">Chaque menu et chaque écran s\'accorde séparément : cocher l\'un n\'agit sur aucun autre, et ces choix priment sur les permissions ci-dessus.</div>'
      +menus.map((m,i)=>{ const ok=m.ecrans.filter(e=>accesEcran(sel,e)).length;
        return '<div class="pm-menu"><div class="pm-mh"><b>'+esc(m.n.lb)+'</b><span class="mini">'+ok+' sur '+m.ecrans.length+'</span>'
        +'<span style="flex:1;height:1px;background:var(--line)"></span>'
        +'<button class="more" style="font-size:11px" onclick="permEcrans('+i+',true)">Tout cocher</button>'
        +'<button class="more" style="font-size:11px" onclick="permEcrans('+i+',false)">Tout décocher</button></div>'
        +m.ecrans.map((e,j)=>{const on=accesEcran(sel,e);
          return '<label class="pm-row"><input type="checkbox" '+(on?'checked':'')+(sel==='ADMIN'?' disabled':'')
          +' onchange="ecranBascule('+i+','+j+',this.checked)">'
          +'<span class="pm-ic'+(on?' on':'')+'">'+icoVue(on)+'</span><span>'+esc(e.g?e.g+' › '+e.lb:e.lb)+'</span><code>'+(e.p||'accès libre')+'</code></label>';}).join('')
        +'</div>';}).join('')
      +'</div></div>';
  }
};

/* ─── Profils prédéfinis supprimés : plus de plan d'accès statique (ACCES_PROFILS). Les accès viennent du registre (ROLES, PERMS, ACCES). ─── */
const normLb = t => sansAccent(String(t).replace(/[’‘]/g,"'")).trim().toLowerCase();
const cleDe = (o,lb) => Object.keys(o).find(k=>normLb(k)===normLb(lb));

/* ─── Journal d'audit (ADM-10) ───────────────────────────────────── */
LISTES['/parametrage/audit'] = {
  rows:()=>DB.audit,
  chips:[{l:'Utilisateur',k:'val',v:a=>a.u},{l:'7 derniers jours',k:'per',on:true},
         {l:"Nature d'action",k:'val',v:a=>a.a},{l:'Entité',k:'val',v:a=>a.e},{l:'Critique',k:'per',on:true}],
  q:{ph:'Référence, poste, adresse réseau…',txt:a=>[a.ref,a.p,a.ip,a.u,a.mo,a.a,a.e].join(' ')}
};
SCR['/parametrage/audit'] = {
  t:"Journal d'audit", perm:'ADMIN_AUDIT', bc:['Paramétrage',"Journal d'audit"],
  sub:()=>'Écriture seule · rétention minimale de trois ans',
  acts:()=>'<button class="b b-s" onclick="modal(\'export\')">Exporter</button>'
    +(S.role==='ADMIN'?'<button class="b b-d" onclick="modal(\'purge-audit\')">Purger</button>':''),
  r(){
    const K='/parametrage/audit';
    const cl={3:['bg-d','Critique'],2:['bg-w','Sensible'],1:['bg-n','Information']};
    const rows=filtrer(K,DB.audit), modif=filtresModifies(K);
    return '<div class="note note-d"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
      +"<div><b>Table en écriture seule.</b> Aucune action de modification ni de suppression n'est proposée. "
      +'Le déclencheur <code style="font-family:var(--mono)">sys_.TR_JournalAudit_Immuable</code> et un refus de droit '
      +"au rôle applicatif l'interdisent en base. Seule la procédure de purge tracée peut supprimer, au-delà de trois ans.</div></div>"
    +barreFiltres(K)
    +(!rows.length ? aucunResultat(K) :
     '<div class="tw"><table><thead><tr><th>Date et heure</th><th>Utilisateur</th><th>Poste</th><th>Adresse réseau</th>'
      +'<th>Module</th><th>Action</th><th>Entité</th><th>Référence</th><th>Criticité</th><th></th></tr></thead><tbody>'
    +rows.map(a=>{const[c,l]=cl[a.c];
      return '<tr class="clk" onclick="modal(\'audit-detail\')">'
      +'<td class="mono">'+esc(a.d)+'</td><td>'+esc(a.u)+'</td><td class="mini">'+esc(a.p)+'</td>'
      +'<td class="mono" style="font-size:11.5px">'+esc(a.ip)+'</td><td class="mini">'+esc(a.mo)+'</td>'
      +'<td><b style="font-size:12.5px">'+esc(a.a)+'</b></td><td class="mini">'+esc(a.e)+'</td>'
      +'<td class="mono">'+esc(a.ref)+'</td><td><span class="bg '+c+'">'+l+'</span></td>'
      +'<td class="act"><button class="ra" title="Voir avant / après" onclick="event.stopPropagation();modal(\'audit-detail\')">👁</button></td></tr>';}).join('')
    +'</tbody></table>'+(modif?pager(rows.length,rows.length):pager(6,1842))+'</div>');
  }
};
