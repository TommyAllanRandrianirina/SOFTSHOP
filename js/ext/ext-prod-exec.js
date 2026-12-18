/* ══════════════════════════════════════════════════════════════════
   PRODUCTION GPAO — EXÉCUTION
   Ordres de fabrication (F05) : liste, fiche à onglets, workflow, création,
   modification, fractionnement. Suivi des OF, opérations (Kanban),
   déclarations de production (F06/F07), consommations, retours matières.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const PR=X.prod, U=PX.ui, {dn,fd,fds,T0}=PX, art=PX.art, nomDe=PX.nomDe, ofDe=PX.ofDe, P='STOCK_GESTION', R3=PX.R3, R2=PX.R2;
const peutValider = () => { const p=PR.perms.find(x=>x[0]==='PROD_VALIDATION'); return !PR.par.valObl || (p&&p[2].includes(S.role)); };
PX.peutValider = peutValider;
const tPrevu = (o,op) => { const so=o.snap.ops.find(p=>p.n===op.n)||{}; return Math.round((so.tp||0)+(so.tu||0)*o.q); };

/* ══ CRÉATION / MODIFICATION / FRACTIONNEMENT ═════════════════════ */
function simTable(nom,q){ const N=X.nom[nom];
  return xtable(['Composant','>Besoin','>Stock libre','État','Substitut'],N.comp.map(c=>{ const b=R3(PX.qb(c)*q), a=art(c.r), libre=R3(PX.stock(c.r)-PX.rsvTot(c.r)), m=R3(Math.max(0,b-libre)), s=c.sub?art(c.sub):null, sl=s?R3(PX.stock(c.sub)-PX.rsvTot(c.sub)):0;
    return ['<b>'+esc(a.d)+'</b>',FQ(b)+' '+a.u,FQ(libre),m>0?xb('Manque '+FQ(m),'d'):xb('Disponible','o'),s?esc(s.d)+' <span class="mini">('+FQ(sl)+' libre)</span>':'—']; }),
    '<span>Coût standard estimé <b>'+U.ar(PX.coutNom(nom,q).tot*q)+'</b></span>'); }
PX.nouvelOF = (nom,q) => { const n=nom!=null?nom:0, a=art(X.nom[n].ref), d0=PX.prochainOuvre(T0+1);
  PR.ofd={nom:n,q:q||a.lot||100,deb:PX.isoDe(d0),fin:PX.isoDe(PX.plusOuvres(d0,Math.max(1,a.delai-1))),prio:'Normale',at:X.nom[n].at,dep:a.type==='PF'?'DEP-RESERVE':'DEP-WIP',lot:'',orig:'Manuel',st:'Planifié'}; modal('pr-ofnew'); };
PX.ofdQ = v => { PR.ofd.q=Math.max(0,xnum(v)); const e=document.getElementById('ofd-sim'); if(e) e.innerHTML=simTable(PR.ofd.nom,PR.ofd.q); };
xmodal('pr-ofnew',()=>{ const D=PR.ofd, N=X.nom[D.nom], s=k=>'X.prod.ofd.'+k+'=this.value';
  return {s:'l',t:'Nouvel ordre de fabrication',b:'<div class="frow fr2">'+U.f('Produit fabriqué',U.sel(X.nom.map((x,i)=>[i,x.pf+' · '+x.id+' v'+x.v]).filter(x=>X.nom[x[0]].st==='Validée'),D.nom,"X.prod.ofd.nom=+this.value;X.prod.ofd.at=X.nom[+this.value].at;renderOverlay()",'100%'),1)
    +U.f('Quantité à produire ('+N.u+')','<input class="num" value="'+FQ(D.q)+'" oninput="PX.ofdQ(this.value)" data-k="ofq">',1)+'</div>'
   +'<div class="frow fr3">'+U.f('Date de début','<input type="date" value="'+D.deb+'" onchange="'+s('deb')+'">',1)+U.f('Date de fin','<input type="date" value="'+D.fin+'" onchange="'+s('fin')+'">',1)+U.f('Priorité',U.sel(['Haute','Normale','Basse'],D.prio,s('prio')))+'</div>'
   +'<div class="frow fr3">'+U.f('Atelier',U.sel(PR.ateliers.map(a=>[a.c,a.n]),D.at,s('at')))+U.f('Dépôt de réception',U.sel(PR.depots,D.dep,s('dep')))+U.f('Lot cible',U.in(D.lot,s('lot'),{ph:'Automatique'}))+'</div>'
   +'<div class="frow fr2">'+U.f('Demande d\'origine',U.sel(['Manuel'].concat(X.mrp.cpf.filter(c=>c.st==='Validée').map(c=>'Commande '+c.n+' · '+c.cl)),D.orig,s('orig'),'100%'))+'</div>'
   +U.f('Statut à la création',xchoix('of-st',[{v:'Brouillon',l:'Brouillon',d:'Modifiable, à planifier plus tard',ic:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'},
      {v:'Planifié',l:'Planifié',d:'Approuvé et daté : réserve les matières',ic:'<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4M9 15l2 2 4-4"/>'}],D.st,s('st')))
   +'<div class="ch" style="margin-top:10px"><h3>Simulation matières · nomenclature v'+N.v+' figée dans l\'OF</h3></div><div id="ofd-sim">'+simTable(D.nom,D.q)+'</div>',
   f:xpied(1,'PX.ofCreer()','Créer l\'ordre')}; });
PX.ofCreer = () => { const D=PR.ofd, a=dn(PX.iso2fr(D.deb)), b=dn(PX.iso2fr(D.fin));
  if(!(D.q>0)) return toast('Quantité invalide','La quantité doit être positive','err'); if(!a||!b||b<a) return toast('Dates invalides','La date de fin doit suivre la date de début','err');
  const no='OF-2026-'+String(PR.seq.of++).padStart(4,'0'), o=PX.initOf({n:no,nom:D.nom,q:D.q,deb:fd(a),fin:fd(b),st:D.st,prio:D.prio,at:D.at,dep:D.dep,lot:D.lot,orig:D.orig});
  X.of.unshift(o); PX.hist(o,'Création',D.orig+' · '+FQ(D.q)+' '+nomDe(o).u); if(D.st==='Planifié') PX.hist(o,'Planification','Du '+o.deb+' au '+o.fin);
  PX.jr(no,'Création d\'OF',nomDe(o).pf+' × '+FQ(D.q),'',D.st); PR.cur=no; closeModal(); go('/production/ordre'); toast('Ordre de fabrication créé',no+' · '+nomDe(o).pf+' × '+FQ(D.q)+' · '+D.st); };
PX.ofModif = n => { const o=ofDe(n); PR.ofm={n:n,q:o.q,deb:PX.isoDe(dn(o.deb)),fin:PX.isoDe(dn(o.fin)),prio:o.prio,at:o.at,dep:o.dep,lot:o.lot,maj:false}; modal('pr-ofmod'); };
xmodal('pr-ofmod',()=>{ const D=PR.ofm, o=ofDe(D.n), N=nomDe(o), s=k=>'X.prod.ofm.'+k+'=this.value', diff=o.snap.v!==N.v;
  return {s:'m',t:'Modifier '+o.n,b:(['Validé','Attente matières'].includes(o.st)?xnote('OF '+o.st.toLowerCase()+' : un changement de quantité le renvoie au statut <b>Planifié</b> pour revalidation (changement significatif).','w'):'')
   +'<div class="frow fr2">'+U.f('Quantité ('+N.u+')',U.in(D.q,'X.prod.ofm.q=xnum(this.value)',{num:1}),1)+U.f('Priorité',U.sel(['Haute','Normale','Basse'],D.prio,s('prio')))+'</div>'
   +'<div class="frow fr2">'+U.f('Date de début','<input type="date" value="'+D.deb+'" onchange="'+s('deb')+'">')+U.f('Date de fin','<input type="date" value="'+D.fin+'" onchange="'+s('fin')+'">')+'</div>'
   +'<div class="frow fr3">'+U.f('Atelier',U.sel(PR.ateliers.map(a=>[a.c,a.n]),D.at,s('at')))+U.f('Dépôt de réception',U.sel(PR.depots,D.dep,s('dep')))+U.f('Lot cible',U.in(D.lot,s('lot'),{ph:'Automatique'}))+'</div>'
   +(diff?'<div style="margin-top:8px">'+xchk(D.maj,'X.prod.ofm.maj=this.checked','Mettre à jour vers la nomenclature applicable (v'+o.snap.v+' → v'+N.v+')')+'</div>':''),
   f:xpied(1,'PX.ofModifOk()','Enregistrer')}; });
PX.ofModifOk = () => { const D=PR.ofm, o=ofDe(D.n), a=dn(PX.iso2fr(D.deb)), b=dn(PX.iso2fr(D.fin)), msg=[];
  if(!(D.q>0)) return toast('Quantité invalide','','err'); if(!a||!b||b<a) return toast('Dates invalides','','err');
  if(D.q!==o.q){ msg.push('quantité '+FQ(o.q)+' → '+FQ(D.q)); o.q=D.q; o.estU=PX.coutStruct(o.snap.comp,o.snap.ops,o.snap.frais,o.q); }
  if(fd(a)!==o.deb||fd(b)!==o.fin){ o.deb=fd(a); o.fin=fd(b); o.d=o.fin; msg.push('dates '+o.deb.slice(0,5)+' → '+o.fin.slice(0,5)); }
  ['prio','at','dep','lot'].forEach(k=>{ if(D[k]!==o[k]){ msg.push(k+' '+(o[k]||'—')+' → '+(D[k]||'—')); o[k]=D[k]; } });
  if(D.maj){ o.snap=PX.snapOf(o.nom); o.ops=o.snap.ops.map(op=>({n:op.n,st:'À faire',opr:op.resp,real:0,qd:0})); o.estU=PX.coutStruct(o.snap.comp,o.snap.ops,o.snap.frais,o.q); msg.push('nomenclature v'+o.snap.v); }
  if(!msg.length) return closeModal();
  let st=''; if(['Validé','Attente matières'].includes(o.st)&&(msg.some(m=>m.indexOf('quantité')===0)||D.maj)){ const av=o.st; o.st='Planifié'; st=' · revalidation requise'; PX.jr(o.n,'Retour en planification','Changement significatif',av,'Planifié'); }
  PX.hist(o,'Modification',msg.join(' · ')+st); PX.jr(o.n,'Modification d\'OF',msg.join(' · ')); PX.res('','OF modifié',o.n+' · '+msg.join(' · ')+st,st?'warn':'ok'); };
PX.ofFract = n => { PR.frq={n:n,q:Math.floor(ofDe(n).q/2)}; modal('pr-offr'); };
xmodal('pr-offr',()=>{ const o=ofDe(PR.frq.n); return {s:'s',t:'Fractionner '+o.n,b:xnote('Crée un second OF au même statut avec la quantité indiquée ; la quantité de l\'OF d\'origine est réduite d\'autant.','i')
  +U.f('Quantité du nouvel OF (sur '+FQ(o.q)+')',U.in(PR.frq.q,'X.prod.frq.q=xnum(this.value)',{num:1}),1),f:xpied(1,'PX.ofFractOk()','Fractionner')}; });
PX.ofFractOk = () => { const o=ofDe(PR.frq.n), q=PR.frq.q; if(!(q>0&&q<o.q)) return toast('Quantité invalide','Doit être comprise entre 0 et '+FQ(o.q),'err');
  const no='OF-2026-'+String(PR.seq.of++).padStart(4,'0'), x=PX.initOf({n:no,nom:o.nom,q:q,deb:o.deb,fin:o.fin,st:o.st,prio:o.prio,at:o.at,dep:o.dep,orig:'Fractionnement de '+o.n,snap:JSON.parse(JSON.stringify(o.snap))});
  o.q=R3(o.q-q); o.estU=PX.coutStruct(o.snap.comp,o.snap.ops,o.snap.frais,o.q); X.of.splice(X.of.indexOf(o),0,x);
  PX.hist(o,'Fractionnement','Quantité réduite à '+FQ(o.q)+' · nouvel OF '+no); PX.hist(x,'Création','Fractionnement de '+o.n); PX.jr(o.n,'Fractionnement',no+' · '+FQ(q));
  PX.res('','OF fractionné',o.n+' : '+FQ(o.q)+' · '+no+' : '+FQ(q)); };
/* Répartiteur d'actions de workflow */
PX.ofAct = (n,a) => { const o=ofDe(n);
  if(a==='modifier') return PX.ofModif(n); if(a==='replanifier') return PX.plEdit(n); if(a==='fractionner') return PX.ofFract(n); if(a==='declarer') return PX.declarer(n);
  if(a==='suspendre') return PX.motif({t:'Suspendre '+n,l:'Motif de suspension',opts:['Panne machine','Matière manquante ou bloquée','Absence de personnel','Problème qualité','Priorité donnée à un autre OF','Autre']},m=>PX.res(PX.act(n,'suspendre',{motif:m}),'OF suspendu',n+' · '+m,'warn'));
  if(a==='annuler') return PX.motif({t:'Annuler '+n,l:'Motif d\'annulation',opts:['Commande client annulée','Erreur de saisie','Remplacé par un autre OF','Matières indisponibles','Autre'],info:'Les réservations seront libérées (RG-PR-07). Un OF avec production déclarée ne peut être annulé qu\'après contrepassation.'},m=>PX.res(PX.act(n,'annuler',{motif:m}),'OF annulé',n+' · réservations libérées','warn'));
  if(a==='terminer'){ const r=PX.reste(o); if(r>0) return PX.motif({t:'Terminer '+n+' avec un solde',l:'Motif du solde non produit',info:'Il reste <b>'+FQ(r)+' '+nomDe(o).u+'</b> à produire. L\'OF sera soldé.',opts:['Commande ajustée','Rendement inférieur','Fin de matière','Autre']},m=>PX.res(PX.act(n,'terminer',{motif:m}),'OF terminé',n+' · solde de '+FQ(r)+' non produit'));
    return PX.res(PX.act(n,'terminer'),'OF terminé',n); }
  if(a==='cloturer'){ const re=PX.coutReel(o), pv=PX.coutPrevu(o,o.qp), ec=re.tot-pv.tot, att=PR.decl.filter(d=>d.of===n&&d.st==='Brouillon').length;
    if(att) return toast('Clôture impossible',att+' déclaration(s) en attente de validation','err');
    return PX.confirmer({t:'Clôturer '+n,s:'m',lib:'Clôturer l\'OF',b:'<div class="psum"><span>Produit <b>'+FQ(o.qp)+'</b></span><span>Conforme <b>'+FQ(o.qc)+'</b></span><span>Rebuts <b>'+FQ(o.qr)+'</b></span><span>Coût réel <b>'+U.ar(re.tot)+'</b></span><span>Prévu <b>'+U.ar(pv.tot)+'</b></span><span>Écart <b style="color:'+(ec>0?'var(--danger)':'var(--ok)')+'">'+U.fp(U.pct(ec,pv.tot))+'</b></span></div>'
      +xnote('La clôture fige le coût final, libère les réservations restantes et rend l\'OF non modifiable. Les corrections passeront par une procédure contrôlée.','i')},()=>PX.res(PX.act(n,'cloturer'),'OF clôturé',n+' · coût unitaire final '+U.ar(o.qc?PX.coutReel(o).tot/o.qc:0))); }
  const lib={planifier:'OF planifié',valider:'OF validé',controler:'Disponibilité confirmée',lancer:'OF lancé',demarrer:'Fabrication démarrée',reprendre:'OF repris'}[a];
  const err=PX.act(n,a); if(err&&(a==='valider'||a==='controler'||a==='lancer')&&ofDe(n).st==='Attente matières'){ render(); return toast('Matières manquantes',err,'warn'); }
  PX.res(err,lib,n+(a==='lancer'?' · matières réservées · fiche OF éditée':a==='valider'?' · matières disponibles':'')); };
const btnAct = (o,a,k) => '<button class="b b-'+(k||'s')+' b-sm" onclick="PX.ofAct(\''+o.n+'\',\''+a+'\')">'+PX.LIB_ACT[a]+'</button>';
const actionPrincipale = o => PX.actions(o).find(a=>!['modifier','replanifier','fractionner','annuler','suspendre'].includes(a));
PX.btnsOF = (o,prim) => PX.actions(o).map(a=>btnAct(o,a,a===actionPrincipale(o)?'p':a==='annuler'?'g':'s')).join('');

/* ══ LISTE DES OF ══════════════════════════════════════════════════ */
PR.fof = {st:'*',at:'*',q:'',prio:'*',grp:'*'};
const GRP = {prep:['OF planifiés',o=>PX.PREP.includes(o.st)],actifs:['OF en cours',o=>PX.ACTIFS.includes(o.st)],retard:['OF en retard',PX.enRetard],finis:['OF terminés',o=>o.st==='Terminé'||o.st==='Clôturé'],ouverts:['OF ouverts',o=>!PX.FINIS.includes(o.st)]};
xscr('/production/ordres','Ordres de fabrication',['Production','Exécution','Ordres de fabrication'],P,()=>{
  const f=PR.fof, q=sansAccent(f.q), L=X.of.filter(o=>(f.grp==='*'||!GRP[f.grp]||GRP[f.grp][1](o))&&(f.st==='*'||o.st===f.st)&&(f.at==='*'||o.at===f.at)&&(f.prio==='*'||o.prio===f.prio)&&(!q||sansAccent(o.n+' '+nomDe(o).pf+' '+o.orig).includes(q)));
  const chip=(g,l,n)=>'<button class="'+(f.grp===g?'on':'')+'" onclick="X.prod.fof.grp=\''+g+'\';render()">'+l+' <b>'+n+'</b></button>';
  return '<div class="pfbar"><div class="ptabs2">'+chip('*','Tous',X.of.length)+Object.keys(GRP).map(g=>chip(g,GRP[g][0],X.of.filter(GRP[g][1]).length)).join('')+'</div></div>'
   +'<div class="pfbar"><input class="fsearch" placeholder="N° OF, produit, origine…" value="'+esc(f.q)+'" oninput="X.prod.fof.q=this.value;renderGardeFocus(this)" style="min-width:230px">'
   +U.sel([['*','Tous les statuts']].concat(PX.ST_OF),f.st,"X.prod.fof.st=this.value;render()",'190px')+U.sel([['*','Tous les ateliers']].concat(PR.ateliers.map(a=>[a.c,a.n])),f.at,"X.prod.fof.at=this.value;render()",'220px')
   +U.sel([['*','Toutes priorités'],'Haute','Normale','Basse'],f.prio,"X.prod.fof.prio=this.value;render()",'150px')+'<button class="b b-g b-sm" onclick="X.prod.fof={st:\'*\',at:\'*\',q:\'\',prio:\'*\',grp:\'*\'};render()">Effacer les filtres</button></div>'
   +xtable(['Numéro','Produit','>Qté prévue','>Produite','>Conforme','>Rebuts','>Restante','Date prévue','Atelier','Priorité','Statut','Avancement',''],L.map(o=>{ const a=actionPrincipale(o);
     return [U.of(o.n)+'<div class="mini">'+esc(o.orig)+'</div>','<b>'+esc(nomDe(o).pf)+'</b>',FQ(o.q),FQ(o.qp),FQ(o.qc),o.qr?'<span style="color:var(--danger)">'+FQ(o.qr)+'</span>':'0','<b>'+FQ(PX.reste(o))+'</b>',
       '<span style="'+(PX.enRetard(o)?'color:var(--danger);font-weight:600':'')+'">'+o.fin+'</span>'+(PX.enRetard(o)?' '+xb('Retard','d'):''),esc((PX.atDe(o.at)||{}).n||''),U.prio(o.prio),U.st(o.st),U.prog(PX.avance(o),o.st==='Suspendu'?'var(--warn)':''),
       '<span class="pacts"><button class="b b-s b-sm" onclick="PX.ouvrirOF(\''+o.n+'\')">Ouvrir</button>'+(a?btnAct(o,a,'p'):'')+'</span>']; }),
     '<span>'+L.length+' ordre(s)</span><span>Reste à produire <b>'+FQ(L.filter(o=>!PX.FINIS.includes(o.st)).reduce((s,o)=>s+PX.reste(o),0))+'</b></span>');
},{sub:'Création manuelle, depuis le MRP, une commande ou le plan · workflow Brouillon → Planifié → Validé → Lancé → En cours → Terminé → Clôturé',
   acts:()=>xbtn('Planning',"go('/production/planning')")+' '+xbtn('Nouvel ordre',"PX.nouvelOF()",'p')});

/* ══ FICHE OF ═════════════════════════════════════════════════════ */
const ETAPES = ['Brouillon','Planifié','Validé','Lancé','En cours','Terminé','Clôturé'];
function stepper(o){ const pos={'Attente matières':2,'Partiellement produit':4,'Suspendu':Math.max(3,ETAPES.indexOf(o.prevSt||'En cours')),'Annulé':-1}, k=pos[o.st]!=null?pos[o.st]:ETAPES.indexOf(o.st);
  if(o.st==='Annulé') return '<div class="pstep"><span class="s ko">Annulé</span><span class="mini">'+esc((o.hist.find(h=>h.act==='Annulation')||{}).mot||'')+'</span></div>';
  return '<div class="pstep">'+ETAPES.map((e,i)=>(i?'<span class="ar">›</span>':'')+'<span class="s '+(i<k?'ok':i===k?(['Attente matières','Suspendu'].includes(o.st)?'al':'cur'):'')+'">'+(i===k&&o.st!==e?esc(o.st):e)+'</span>').join('')+'</div>'; }
function codeBarre(s){ let x=0, h=''; String(s).split('').forEach((c,i)=>{ const v=c.charCodeAt(0); for(let k=0;k<4;k++){ const w=1+((v>>k)&1)+((i+k)%3===0?1:0); if(k%2===0) h+='<rect x="'+x+'" y="0" width="'+w+'" height="40" fill="currentColor"/>'; x+=w; } });
  return '<svg viewBox="0 0 '+x+' 40" style="width:220px;height:44px;color:var(--ink)" aria-label="Code-barres '+esc(s)+'">'+h+'</svg><div class="mono" style="font-size:11px;letter-spacing:2px">'+esc(s)+'</div>'; }
xmodal('pr-fiche',n=>{ const o=ofDe(n), N=nomDe(o);
  return {s:'l',t:'Fiche de lancement · '+o.n,b:'<div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap"><div><h3 style="margin:0">'+esc(N.pf)+'</h3><div class="mini">'+N.ref+' · nomenclature v'+o.snap.v+' · gamme '+o.snap.gam+' v'+o.snap.gv+'</div>'
    +'<div class="psum" style="margin-top:8px"><span>Quantité <b>'+FQ(o.q)+' '+N.u+'</b></span><span>Du <b>'+o.deb+'</b> au <b>'+o.fin+'</b></span><span>Atelier <b>'+esc(PX.atDe(o.at).n)+'</b></span><span>Priorité <b>'+o.prio+'</b></span></div></div><div style="text-align:center">'+codeBarre(o.n)+'</div></div>'
   +'<div class="ch"><h3>Picking matières (lots FEFO)</h3></div>'+xtable(['Composant','>Quantité','Lots proposés','Dépôt','Prélevé'],o.snap.comp.map(c=>{ const q=R3(PX.qb(c)*PX.reste(o)); return [esc(art(c.r).d),FQ(q)+' '+art(c.r).u,PX.fefo(c.r,q).map(x=>(x.lot||'<b style="color:var(--danger)">manque</b>')+' · '+FQ(x.q)).join('<br>'),c.dep,'☐']; }))
   +'<div class="ch" style="margin-top:10px"><h3>Opérations et instructions</h3></div>'+xtable(['Op.','Opération','Poste / machine','Instructions','Contrôle','Visa'],o.snap.ops.map(p=>[p.n,'<b>'+esc(p.d)+'</b>',esc(PX.posteDe(p.poste).n)+(p.mach?'<br><span class="mini">'+esc(PX.machDe(p.mach).n)+'</span>':''),'<span class="mini">'+esc(p.instr||'')+'</span>',p.cq?esc(p.cq.crit)+' ('+p.cq.min+'–'+p.cq.max+' '+esc(p.cq.u)+')':'—','☐'])),
   f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp"><button class="b b-s" onclick="PX.exporter(\'PDF\',\'Fiche OF '+o.n+'\')">Exporter en PDF</button><button class="b b-p" onclick="window.print()">Imprimer</button></div>'}; });
PX.opAct = (n,opn,a) => { const o=ofDe(n), op=o.ops.find(p=>p.n===opn), so=o.snap.ops.find(p=>p.n===opn), i=o.ops.indexOf(op);
  if(a==='demarrer'){ if(!['Lancé','En cours','Partiellement produit'].includes(o.st)) return toast('Démarrage impossible','L\'OF doit être lancé ('+o.st+')','err'); if(op.st!=='Prêt') return toast('Opération non prête','L\'opération précédente doit être démarrée','err');
    op.st='En cours'; op.deb=PX.heure(); if(o.ops[i+1]&&o.ops[i+1].st==='À faire') o.ops[i+1].st='Prêt';
    if(o.st==='Lancé'){ o.st='En cours'; PX.jr(o.n,'Statut automatique','Démarrage de l\'opération '+opn,'Lancé','En cours'); }
    PX.hist(o,'Démarrage opération '+opn,so.d+' · '+(op.opr||'')); return PX.res('','Opération démarrée',o.n+' · '+opn+' '+so.d); }
  if(a==='suspendre') return PX.motif({t:'Suspendre l\'opération '+opn,l:'Motif d\'arrêt',opts:['Panne machine','Attente matière','Réglage','Pause équipe','Problème qualité','Autre']},m=>{ op.st='Suspendu'; op.arret=m; PX.hist(o,'Arrêt opération '+opn,so.d,m); PX.jr(o.n,'Arrêt d\'opération',opn+' '+so.d,'En cours','Suspendu',m); PX.res('','Opération suspendue',so.d+' · '+m,'warn'); });
  if(a==='reprendre'){ if(o.st==='Suspendu') return toast('OF suspendu','Reprenez d\'abord l\'OF','err'); op.st='En cours'; op.arret=''; PX.hist(o,'Reprise opération '+opn,so.d); return PX.res('','Opération reprise',so.d); }
  if(a==='terminer'){ op.st='Terminé'; if(!op.real) op.real=tPrevu(o,op); if(o.ops[i+1]&&o.ops[i+1].st==='À faire') o.ops[i+1].st='Prêt'; PX.hist(o,'Fin opération '+opn,so.d+' · '+FQ(op.real)+' min');
    const fin=opn===PX.lastOp(o)&&PX.reste(o)>0; return PX.res('','Opération terminée',so.d+(fin?' · pensez à déclarer la production restante':'')); }
};
PX.opOpr = (n,opn,v) => { const op=ofDe(n).ops.find(p=>p.n===opn); op.opr=v; render(); };
const OPCL = {'À faire':'n','Prêt':'i','En cours':'i','Suspendu':'w','Terminé':'o','Annulé':'d'};
function opBtns(o,op){ const b=(a,l,k)=>'<button class="b b-'+(k||'s')+' b-sm" onclick="PX.opAct(\''+o.n+'\','+op.n+',\''+a+'\')">'+l+'</button>';
  if(PX.FINIS.includes(o.st)||o.st==='Brouillon') return '';
  return (op.st==='Prêt'?b('demarrer','Démarrer','p'):'')+(op.st==='En cours'?b('suspendre','Suspendre')+b('terminer','Terminer','p'):'')+(op.st==='Suspendu'?b('reprendre','Reprendre','p'):'')
    +(['En cours','Prêt','Suspendu'].includes(op.st)&&['Lancé','En cours','Partiellement produit'].includes(o.st)?'<button class="b b-g b-sm" onclick="PX.declarer(\''+o.n+'\','+op.n+')">Déclarer</button>':''); }
PX.opBtns = opBtns; PX.tPrevu = tPrevu; PX.OPCL = OPCL;
function timelineDecl(o){ const D=PR.decl.filter(d=>d.of===o.n).slice().reverse(); let cum=0;
  if(!D.length) return U.empty('Aucune déclaration pour cet OF.');
  return '<div class="ptl">'+D.map(d=>{ const fin=d.op===PX.lastOp(o)&&d.st==='Validée'; if(fin) cum+=d.qp;
    return '<div class="e '+(d.st==='Validée'?'o':d.st==='Annulée'?'d':'w')+'"><div class="h">'+d.date+(d.hval?' · validée '+esc(d.hval)+' par '+esc(d.val):'')+'</div>'
      +'<b>'+d.n+'</b> · op. '+d.op+' · '+xb(d.st,d.st==='Validée'?'o':d.st==='Annulée'?'d':'w')+' · '+esc(d.opr)
      +'<div class="mini">'+FQ(d.qc)+' conforme(s)'+(d.qr?' · '+FQ(d.qr)+' rebut(s) ('+esc(d.motifRebut)+')':'')+(d.qt?' · '+FQ(d.qt)+' à retoucher':'')+(d.lotPF?' · lot '+d.lotPF:'')+(d.cout?' · coût '+U.ar(d.cout.tot):'')+(d.st==='Annulée'?' · contrepassée : '+esc(d.motifAnn):'')+'</div>'
      +(fin?'<div style="max-width:360px;margin-top:4px">'+U.prog(cum/o.q*100)+'<span class="mini">Cumul '+FQ(cum)+' / '+FQ(o.q)+' '+nomDe(o).u+'</span></div>':'')+'</div>'; }).join('')+'</div>'; }
PX.timelineDecl = timelineDecl;
xscr('/production/ordre','Ordre de fabrication',['Production','Exécution','Ordres de fabrication'],P,()=>{
  const o=ofDe(PR.cur)||X.of[0]; PR.cur=o.n; const N=nomDe(o), t=xt('of'), B=PX.besoins(o), D=PR.decl.filter(d=>d.of===o.n), cf=PX.conflits?PX.conflits(o,PX.charge(dn(o.deb),dn(o.fin))):[];
  const tete='<div class="pfbar"><button class="b b-s b-sm" onclick="go(\'/production/ordres\')">‹ Liste des OF</button><b style="font-size:17px">'+o.n+'</b>'+U.st(o.st)+U.prio(o.prio)+(PX.enRetard(o)?xb('En retard','d'):'')
    +'<span class="mini">'+esc(N.pf)+' · '+esc(o.orig)+'</span><span style="margin-left:auto" class="pacts">'+PX.btnsOF(o)+'<button class="b b-s b-sm" onclick="modal(\'pr-fiche\',\''+o.n+'\')">Fiche OF</button></span></div>';
  const resume='<div class="psum"><span>Prévu <b>'+FQ(o.q)+' '+N.u+'</b></span><span>Produit <b>'+FQ(o.qp)+'</b></span><span>Conforme <b style="color:var(--ok)">'+FQ(o.qc)+'</b></span><span>Rebuts <b style="color:'+(o.qr?'var(--danger)':'inherit')+'">'+FQ(o.qr)+'</b></span><span>Retouches <b>'+FQ(o.qt)+'</b></span><span>Reste <b>'+FQ(PX.reste(o))+'</b></span>'
    +'<span style="min-width:200px;flex:1">'+U.prog(PX.avance(o),o.st==='Suspendu'?'var(--warn)':'')+'</span><span>Du <b>'+o.deb+'</b> au <b>'+o.fin+'</b></span><span>'+esc(PX.atDe(o.at).n)+'</span></div>'
    +(o.st==='Suspendu'?xnote('<b>OF suspendu</b> · '+esc(o.susp||''),'w'):'')+(cf.length?xnote('<b>Points d\'attention :</b> '+cf.map(esc).join(' · '),'w'):'');
  const tabs=xtabs('of',['Général','Nomenclature','Matières','Gamme','Opérations','Réservations','Déclarations ('+D.length+')','Consommations','Qualité','Lots','Coûts','Historique']);
  let b='';
  if(t===0){ b=xgrid(xcard('Informations',xtable(['Propriété','Valeur'],[['Produit','<b>'+esc(N.pf)+'</b> · '+N.ref],['Quantité / unité',FQ(o.q)+' '+N.u],['Version nomenclature / gamme','v'+o.snap.v+' / '+o.snap.gam+' v'+o.snap.gv+' <span class="mini">(figées à la création · RG-PR-03)</span>'],
      ['Dates','Début '+o.deb+' · fin '+o.fin+(o.lance?' · lancé le '+o.lance:'')+(o.clos?' · clôturé le '+o.clos:'')],['Priorité',U.prio(o.prio)],['Atelier',esc(PX.atDe(o.at).n)],['Dépôts','Consommation '+o.depC+' → réception '+o.dep],
      ['Lot cible',o.lot||'<span class="mini">Automatique</span>'],['Demande d\'origine',esc(o.orig)],['Coût standard unitaire',U.ar(o.estU.tot)]]),'c6')
     +xcard('Avancement',xgrid(U.kpi('Avancement',FQ(Math.round(PX.avance(o))),'%',FQ(o.qp)+' / '+FQ(o.q))+U.kpi('Taux de conformité',FQ(Math.round(U.pct(o.qc,o.qp)*10)/10),'%',FQ(o.qr)+' rebut(s)'))
       +'<div style="height:10px"></div>'+o.ops.map(p=>{ const so=o.snap.ops.find(x=>x.n===p.n); return '<div class="phb"><div class="t"><span>'+p.n+' · '+esc(so.d)+' '+xb(p.st,OPCL[p.st])+'</span><b>'+FQ(Math.round(Math.min(100,p.qd/o.q*100)))+' %</b></div><div class="pbar" style="height:8px"><i style="width:'+Math.min(100,p.qd/o.q*100)+'%;background:'+(p.st==='Terminé'?'var(--ok)':p.st==='Suspendu'?'var(--warn)':'var(--accent)')+'"></i></div></div>'; }).join(''),'c6')); }
  else if(t===1){ const diff=o.snap.v!==N.v;
    b=(diff?xnote('Nomenclature applicable : <b>v'+N.v+'</b> · l\'OF conserve la <b>v'+o.snap.v+'</b> figée à sa création (RG-PR-03).'+(['Brouillon','Planifié'].includes(o.st)?' <button class="b b-s b-sm" onclick="PX.ofModif(\''+o.n+'\')">Mettre à jour</button>':''),'w'):xnote('Instantané de la nomenclature <b>'+N.id+' v'+o.snap.v+'</b> figé à la création de l\'OF.','i'))
     +xtable(['Composant','Type','>Qté / '+N.u,'>Perte %','>Qté brute / '+N.u,'>Besoin OF','Dépôt','Étape','Substitut'],o.snap.comp.map(c=>{ const a=art(c.r); return ['<b>'+esc(a.d)+'</b>',xb(a.type==='SF'?'Semi-fini':'Matière',a.type==='SF'?'i':'w'),FQ(c.q),FQ(c.perte),FQ(R3(PX.qb(c))),'<b>'+FQ(R3(PX.qb(c)*o.q))+' '+a.u+'</b>',c.dep,c.op,c.sub?esc(art(c.sub).d):'—']; }))
     +'<div class="ch" style="margin-top:10px"><h3>Frais de la nomenclature</h3></div>'+xtable(['Frais','Méthode','>Montant'],o.snap.frais.map(f=>[esc(f.l),esc(f.t||'Par unité'),F(f.pu)])); }
  else if(t===2){ b=xtable(['Composant','>Théorique OF','>Consommé','>Reste à consommer','>Réservé','>Stock libre','>Manque','>Coût unitaire','>Coût théorique'],B.map(x=>['<b>'+esc(x.a.d)+'</b>',FQ(x.th)+' '+x.a.u,FQ(x.cons),FQ(x.rest),FQ(x.rs),FQ(x.libre),x.manque?'<b style="color:var(--danger)">'+FQ(x.manque)+'</b>':'<span style="color:var(--ok)">0</span>',F(x.cu),F(x.th*x.cu)]),
      '<span>Coût matière théorique <b>'+U.ar(B.reduce((s,x)=>s+x.th*x.cu,0))+'</b></span><span>Consommé <b>'+U.ar(PX.coutReel(o).mat)+'</b></span>')
     +(B.some(x=>x.manque)?'<div style="margin-top:8px">'+xnote('<b>Matières manquantes.</b> Générez les achats depuis le <a style="cursor:pointer;color:var(--accent)" onclick="go(\'/production/besoins\')">calcul des besoins</a> puis cliquez « Contrôler la disponibilité ».','w')+'</div>':''); }
  else if(t===3){ b=xcard('Gamme '+o.snap.gam+' v'+o.snap.gv+' (instantané)','<div class="pwf">'+o.snap.ops.map((p,i)=>(i?'<span class="pfa">→</span>':'')+'<div class="n'+(p.cq?' cq':'')+'"><span class="mini">Op. '+p.n+'</span><b>'+esc(p.d)+'</b><span class="mini">'+esc(PX.posteDe(p.poste).n)+(p.mach?' · '+esc(PX.machDe(p.mach).n):'')+'</span><span class="mini">Prépa '+p.tp+' min · '+p.tu+' min/U · machine '+p.tm+' min/U</span>'+(p.cq?'<span class="mini" style="color:var(--warn)">✓ '+esc(p.cq.crit)+'</span>':'')+'</div>').join('')+'</div>'
     +'<div style="height:10px"></div>'+xtable(['Op.','Opération','Poste','Machine','Responsable','Instructions','>Temps prévu OF'],o.snap.ops.map(p=>[p.n,'<b>'+esc(p.d)+'</b>',esc(PX.posteDe(p.poste).n),esc((PX.machDe(p.mach)||{}).n||'—'),esc(p.resp||''),'<span class="mini">'+esc(p.instr||'')+'</span>',FQ(Math.round((p.tp+Math.max(p.tu,p.tm)*o.q)/6)/10)+' h'])),'c12'); }
  else if(t===4){ b=xtable(['Op.','Opération','Poste','Opérateur','Statut','>Temps prévu','>Temps réalisé','Avancement',''],o.ops.map(p=>{ const so=o.snap.ops.find(x=>x.n===p.n), tp=tPrevu(o,p);
      return [p.n,'<b>'+esc(so.d)+'</b>'+(p.arret?'<div class="mini" style="color:var(--warn)">Arrêt : '+esc(p.arret)+'</div>':''),esc(PX.posteDe(so.poste).n),PX.FINIS.includes(o.st)?esc(p.opr||'—'):U.sel(['']. concat(PR.opr.map(x=>x.n)),p.opr||'',"PX.opOpr('"+o.n+"',"+p.n+",this.value)",'130px'),
        xb(p.st,OPCL[p.st]),FQ(Math.round(tp))+' min',p.real?'<b style="color:'+(p.real>tp*1.1?'var(--danger)':'var(--ink)')+'">'+FQ(Math.round(p.real))+' min</b>':'—',U.prog(Math.min(100,p.qd/o.q*100),p.st==='Terminé'?'var(--ok)':''),'<span class="pacts">'+opBtns(o,p)+'</span>']; }),
      '<span>Démarrer une opération rend la suivante « Prête » (chevauchement autorisé) · les quantités de l\'OF sont déclarées sur la dernière opération</span>'); }
  else if(t===5){ const act=PX.ACTIFS.includes(o.st);
    b=(act?'':xnote(o.st==='Clôturé'||o.st==='Annulé'?'Réservations libérées.':'Les matières seront réservées au <b>lancement</b> de l\'OF.','i'))
     +xtable(['Composant','>Réservé','>Reste à consommer','Lots proposés (FEFO)','Dépôt',''],B.map(x=>['<b>'+esc(x.a.d)+'</b>','<b>'+FQ(x.rs)+'</b> '+x.a.u,FQ(x.rest),act?PX.fefo(x.c.r,x.rs).map(l=>(l.lot?U.lot(l.lot):'<b style="color:var(--danger)">non couvert</b>')+' · '+FQ(l.q)).join('<br>'):'—',x.c.dep,
       act&&x.rs>0?'<button class="b b-g b-sm" onclick="PX.dereserver(\''+o.n+'\',\''+x.c.r+'\')">Dé-réserver</button>':act&&x.rest>x.rs?'<button class="b b-s b-sm" onclick="PX.reserver1(\''+o.n+'\',\''+x.c.r+'\')">Réserver</button>':'']),'<span>Réservations totales de l\'article = somme des OF lancés ; disponible = stock − réservations</span>')
     +(act?'<div class="pacts" style="margin-top:10px"><button class="b b-p" onclick="PX.picking(\''+o.n+'\')">Préparer le picking et transférer en zone de production</button>'+(o.pick?'<span class="mini">Picking effectué le '+esc(o.pick)+'</span>':'')+'</div>':''); }
  else if(t===6){ b=xgrid(xcard('Chronologie des déclarations',timelineDecl(o),'c6',['Lancé','En cours','Partiellement produit'].includes(o.st)?'<button class="b b-p b-sm" onclick="PX.declarer(\''+o.n+'\')">+ Déclarer</button>':'')
     +xcard('Déclarations',xtable(['N°','Date','Op.','>Conf.','>Rebut','>Retouche','>Coût','Statut',''],D.map(d=>['<span class="mono">'+d.n+'</span>',d.date,d.op,FQ(d.qc),FQ(d.qr),FQ(d.qt),d.cout?F(d.cout.tot):'—',xb(d.st,d.st==='Validée'?'o':d.st==='Annulée'?'d':'w'),PX.declBtns(d)])),'c6')); }
  else if(t===7){ const E={}; D.filter(d=>d.st==='Validée').forEach(d=>d.cons.forEach(l=>{ const e=E[l.r]=E[l.r]||{th:0,re:0,v:0}; e.th+=l.qth; e.re+=l.qre; e.v+=l.qre*l.cu; })); const R=PR.ret.filter(x=>x.of===o.n);
    b=xtable(['Composant','>Théorique','>Réel','>Écart','>Écart %','>Retours','>Net','>Valeur nette'],Object.keys(E).map(r=>{ const e=E[r], ret=R.filter(x=>x.r===r).reduce((s,x)=>s+x.q,0), p=e.th?(e.re-e.th)/e.th*100:0;
      return ['<b>'+esc(art(r).d)+'</b>',FQ(R3(e.th)),FQ(R3(e.re)),(e.re-e.th>0?'+':'')+FQ(R3(e.re-e.th)),U.ecart(p),FQ(ret),FQ(R3(e.re-ret)),F(e.v-ret*PX.cuArt(r))]; }),'<span>Consommations des déclarations validées · seuil d\'écart '+PR.par.seuilConso+' %</span>')
     +'<div style="height:12px"></div>'+xcard('Retours matières',xtable(['N°','Date','Article','Lot','>Quantité','Motif'],R.map(x=>['<span class="mono">'+x.n+'</span>',x.date,esc(art(x.r).d),U.lot(x.lot),FQ(x.q),esc(x.motif)])),'c12',Object.keys(E).length&&!PX.FINIS.includes(o.st)||o.st==='Terminé'?'<button class="b b-s b-sm" onclick="PX.retourNouv(\''+o.n+'\')">+ Retour matière</button>':''); }
  else if(t===8){ const C=PR.cq.filter(c=>c.of===o.n), NC=PR.nc.filter(x=>x.of===o.n);
    b=xcard('Contrôles qualité',xtable(['N°','Type','Opération','Critère','Attendu','>Mesuré','Résultat','Lot','Contrôleur',''],C.map(c=>['<span class="mono">'+c.id+'</span>',c.type,esc(c.op),esc(c.crit),c.min+' – '+c.max+' '+esc(c.u),c.val==null?'—':FQ(c.val),PX.cqBadge(c.res),U.lot(c.lot),esc(c.ctrl||'—'),c.res==='En attente'?'<button class="b b-p b-sm" onclick="PX.cqSaisie(\''+c.id+'\')">Saisir</button>':''])),'c12','<button class="b b-s b-sm" onclick="PX.cqNouv(\''+o.n+'\')">+ Contrôle</button>')
     +'<div style="height:12px"></div>'+xcard('Non-conformités',xtable(['N°','Date','Type','Gravité','Cause','>Qté','Décision','Statut'],NC.map(x=>['<span class="mono">'+x.id+'</span>',x.date,x.type,PX.gravBadge(x.grav),esc(x.cause),FQ(x.q),esc(x.dec||'—'),PX.ncBadge(x.st)])),'c12','<button class="b b-s b-sm" onclick="PX.ncNouv({of:\''+o.n+'\'})">+ Non-conformité</button>'); }
  else if(t===9){ const Lp=PR.lots.filter(l=>l.of===o.n), Lc={}; D.filter(d=>d.st==='Validée').forEach(d=>d.cons.forEach(l=>{ if(l.lot){ const k=l.lot; Lc[k]=Lc[k]||{r:l.r,q:0}; Lc[k].q+=l.qre; } }));
    b=xgrid(xcard('Lots produits',xtable(['Lot','Fabrication','DLC','>Qté initiale','>Disponible','Statut qualité'],Lp.map(l=>[U.lot(l.lot),l.fab||l.rec,l.dlc||'—',FQ(l.qi),FQ(l.qd),PX.lotBadge(l.st)])),'c6')
     +xcard('Lots matières consommés',xtable(['Lot','Article','Fournisseur','>Consommé'],Object.keys(Lc).map(k=>{ const l=PX.lotDe(k)||{}; return [U.lot(k),esc(art(Lc[k].r).d),esc(l.four||'—'),FQ(R3(Lc[k].q))]; })),'c6')); }
  else if(t===10){ const re=PX.coutReel(o), pv=PX.coutPrevu(o,o.qp||null), pt=PX.coutPrevu(o), K=[['mat','Matières'],['mo','Main-d\'œuvre'],['mach','Machine'],['fd','Frais directs'],['fi','Frais indirects'],['tot','Coût total']];
    b=xgrid(xcard('Coût estimé, réel et écarts',xtable(['Composante','>Prévu (OF complet)','>Prévu (qté produite)','>Réel','>Écart','>Écart %'],K.map(k=>[k[1]==='Coût total'?'<b>'+k[1]+'</b>':k[1],F(pt[k[0]]),F(pv[k[0]]),'<b>'+F(re[k[0]])+'</b>',(re[k[0]]-pv[k[0]]>0?'+':'')+F(re[k[0]]-pv[k[0]]),U.ecart(U.pct(re[k[0]]-pv[k[0]],pv[k[0]]),PR.par.seuilCout)]),
      '<span>Coût unitaire standard <b>'+U.ar(o.estU.tot)+'</b></span><span>Coût unitaire réel <b>'+(o.qc?U.ar(re.tot/o.qc):'—')+'</b> (rebuts '+(PR.par.rebuts==='absorbes'?'absorbés':'isolés')+')</span>'),'c8')
     +xcard('Prévu vs réel',U.barsV(K.slice(0,5).map(k=>k[1].replace('Frais ','F. ')),[{n:'Prévu',c:'var(--pc2)',v:K.slice(0,5).map(k=>Math.round(pv[k[0]]))},{n:'Réel',c:'var(--pc1)',v:K.slice(0,5).map(k=>Math.round(re[k[0]]))}],{u:'Ar',h:230,w:420,maxLab:5}),'c4')); }
  else { const J=PR.journal.filter(j=>j.doc===o.n||(j.det||'').indexOf(o.n)>=0);
    b=xgrid(xcard('Historique de l\'OF','<div class="ptl">'+o.hist.map(h=>'<div class="e '+(/Annul|Suspens|refus/i.test(h.act)?'d':/Déclaration|Clôture|Validation/.test(h.act)?'o':'i')+'"><div class="h">'+esc(h.h)+' · '+esc(h.u)+'</div><b>'+esc(h.act)+'</b>'+(h.det?'<div class="mini">'+esc(h.det)+'</div>':'')+(h.mot?'<div class="mini">Motif : '+esc(h.mot)+'</div>':'')+'</div>').join('')+'</div>','c6')
     +xcard('Journal d\'audit (avant / après)',xtable(['Date','Utilisateur','Action','Avant','Après','Motif'],J.map(j=>[esc(j.h),esc(j.u),esc(j.act),esc(j.av||'—'),esc(j.ap||'—'),esc(j.mot||'—')])),'c6')); }
  return tete+stepper(o)+resume+tabs+'<div style="margin-top:12px">'+b+'</div>';
},{sub:'Fiche détaillée : nomenclature et gamme figées, matières, opérations, réservations, déclarations, consommations, qualité, lots, coûts et historique'});
PX.dereserver = (n,r) => { const o=ofDe(n), q=o.rsv[r]; o.rsv[r]=0; PX.hist(o,'Dé-réservation',art(r).d+' · '+FQ(q)); PX.jr(n,'Dé-réservation',art(r).d,FQ(q),'0'); PX.res('','Réservation libérée',art(r).d+' · '+FQ(q)+' de nouveau disponible(s)'); };
PX.reserver1 = (n,r) => { const o=ofDe(n), b=PX.besoins(o).find(x=>x.c.r===r), dispo=Math.max(0,b.libre), q=Math.min(b.rest-b.rs,dispo); if(q<=0) return toast('Stock insuffisant','Aucune quantité libre pour '+art(r).d,'err');
  o.rsv[r]=R3(b.rs+q); PX.hist(o,'Réservation',art(r).d+' · '+FQ(q)); PX.res('','Matière réservée',art(r).d+' · '+FQ(q)+(q<b.rest-b.rs?' (partielle)':'')); };
PX.picking = n => { const o=ofDe(n); o.pick=fds(T0)+' '+PX.heure(); PX.hist(o,'Picking et transfert en zone de production','Lots FEFO prélevés vers DEP-WIP'); PX.jr(n,'Picking matières','Transfert DEP-MP → DEP-WIP'); render(); modal('pr-fiche',n); toast('Picking préparé','Bon de prélèvement édité · transfert vers la zone de production'); };

/* ══ SUIVI DES OF ═════════════════════════════════════════════════ */
xscr('/production/suivi','Suivi des OF',['Production','Exécution','Suivi des OF'],P,()=>{
  const L=X.of.filter(o=>PX.ACTIFS.includes(o.st)||o.st==='Terminé'||o.st==='Validé'), rt=L.filter(PX.enRetard);
  return xgrid(U.kpi('OF suivis',L.length,'','validés, lancés, en cours, terminés')+U.kpi('En retard',rt.length,'',rt.map(o=>o.n).join(', ')||'aucun',"PX.listeOF('retard')",rt.length?'d':'o')
     +U.kpi('Suspendus',L.filter(o=>o.st==='Suspendu').length,'','motif obligatoire',"PX.listeOF('actifs')",L.some(o=>o.st==='Suspendu')?'w':'')+U.kpi('À clôturer',L.filter(o=>o.st==='Terminé').length,'','quantité finale déclarée',"PX.listeOF('finis')"))
   +'<div style="height:14px"></div>'
   +xtable(['OF','Produit','Statut','Opérations','Avancement','>Reste','Fin prévue','Dernière déclaration','Alerte',''],L.map(o=>{ const d=PR.decl.filter(x=>x.of===o.n&&x.st!=='Annulée')[0], cf=PX.conflits(o,PX.charge(dn(o.deb),dn(o.fin)));
     return [U.of(o.n),'<b>'+esc(nomDe(o).pf)+'</b><div class="mini">'+FQ(o.q)+' '+nomDe(o).u+'</div>',U.st(o.st),
       '<div style="display:flex;gap:3px;flex-wrap:wrap">'+o.ops.map(p=>'<span class="pchip" style="background:'+({'Terminé':'var(--ok-soft)','En cours':'var(--accent-soft)','Suspendu':'var(--warn-soft)','Prêt':'var(--info-soft)'})[p.st]+';color:'+({'Terminé':'var(--ok)','En cours':'var(--accent)','Suspendu':'var(--warn)'})[p.st]+'" title="'+esc(p.n+' · '+o.snap.ops.find(x=>x.n===p.n).d+' · '+p.st)+'">'+p.n+'</span>').join('')+'</div>',
       U.prog(PX.avance(o),o.st==='Suspendu'?'var(--warn)':''),FQ(PX.reste(o)),'<span style="'+(PX.enRetard(o)?'color:var(--danger);font-weight:600':'')+'">'+o.fin+'</span>'+(PX.enRetard(o)?'<div class="mini" style="color:var(--danger)">'+(T0-dn(o.fin))+' j de retard</div>':''),
       d?'<span class="mono">'+d.n+'</span><div class="mini">'+d.date+' · '+FQ(d.qc)+' conf.</div>':'—',cf.length?'<span class="mini" style="color:var(--danger)">⚠ '+esc(cf[0])+(cf.length>1?' (+'+(cf.length-1)+')':'')+'</span>':'—',
       '<span class="pacts">'+(actionPrincipale(o)?btnAct(o,actionPrincipale(o),'p'):'')+'<button class="b b-g b-sm" onclick="PX.ouvrirOF(\''+o.n+'\')">Fiche</button></span>']; }));
},{sub:'Avancement opération par opération, retards, dernières déclarations et alertes des OF en exécution',acts:()=>xbtn('Opérations (Kanban)',"go('/production/operations')",'p')});

/* ══ OPÉRATIONS DE FABRICATION (KANBAN) ═══════════════════════════ */
PR.fop = {poste:'*',at:'*',opr:'*'};
xscr('/production/operations','Opérations de fabrication',['Production','Exécution','Opérations de fabrication'],P,()=>{
  const f=PR.fop, cols=['À faire','Prêt','En cours','Suspendu','Terminé'], items=[];
  X.of.filter(o=>!['Brouillon','Annulé','Clôturé'].includes(o.st)).forEach(o=>o.ops.forEach(p=>{ const so=o.snap.ops.find(x=>x.n===p.n); if((f.poste==='*'||so.poste===f.poste)&&(f.at==='*'||o.at===f.at)&&(f.opr==='*'||p.opr===f.opr)) items.push({o:o,p:p,so:so}); }));
  const card=x=>{ const tp=tPrevu(x.o,x.p), av=Math.min(100,x.p.qd/x.o.q*100);
    return '<div class="pkx '+({'Suspendu':'w','Terminé':'o','À faire':'n'})[x.p.st]+'"><div class="h">'+U.of(x.o.n)+'<span class="mini">Op. '+x.p.n+'</span></div><b>'+esc(x.so.d)+'</b>'
      +'<div class="m">'+esc(nomDe(x.o).pf)+' · '+FQ(PX.reste(x.o)||x.o.q)+' '+nomDe(x.o).u+'</div><div class="m">'+esc(PX.posteDe(x.so.poste).n)+(x.so.mach?' · '+esc(PX.machDe(x.so.mach).n):'')+'</div>'
      +'<div class="m">Opérateur '+U.sel([''].concat(PR.opr.map(o=>o.n)),x.p.opr||'',"PX.opOpr('"+x.o.n+"',"+x.p.n+",this.value)",'120px')+'</div>'
      +'<div class="m">Prévu <b>'+FQ(Math.round(tp/6)/10)+' h</b> · réalisé <b style="color:'+(x.p.real>tp*1.1?'var(--danger)':'inherit')+'">'+FQ(Math.round(x.p.real/6)/10)+' h</b></div>'
      +(x.p.arret?'<div class="m" style="color:var(--warn)">Arrêt : '+esc(x.p.arret)+'</div>':'')+(x.o.st==='Suspendu'?'<div class="m" style="color:var(--warn)">OF suspendu</div>':'')
      +U.prog(av,x.p.st==='Terminé'?'var(--ok)':'')+'<div class="b">'+opBtns(x.o,x.p)+'</div></div>'; };
  return '<div class="pfbar">'+U.sel([['*','Tous les postes']].concat(PR.postes.map(p=>[p.c,p.n])),f.poste,"X.prod.fop.poste=this.value;render()",'200px')
    +U.sel([['*','Tous les ateliers']].concat(PR.ateliers.map(a=>[a.c,a.n])),f.at,"X.prod.fop.at=this.value;render()",'220px')+U.sel([['*','Tous les opérateurs']].concat(PR.opr.map(o=>o.n)),f.opr,"X.prod.fop.opr=this.value;render()",'180px')+'</div>'
   +'<div class="pkb">'+cols.map(c=>{ const L=items.filter(x=>x.p.st===c).sort((a,b)=>({Haute:0,Normale:1,Basse:2})[a.o.prio]-({Haute:0,Normale:1,Basse:2})[b.o.prio]);
     return '<div class="pkc"><h4>'+c+' '+xb(String(L.length),OPCL[c])+'</h4>'+(L.length?L.map(card).join(''):'<div class="mini" style="padding:8px">Aucune opération</div>')+'</div>'; }).join('')+'</div>';
},{sub:'Opérations des OF validés et lancés · démarrer, suspendre, reprendre, terminer, déclarer · temps prévus et réalisés'});

/* ══ DÉCLARATIONS DE PRODUCTION ═══════════════════════════════════ */
const declarables = () => X.of.filter(o=>['Lancé','En cours','Partiellement produit'].includes(o.st));
PX.declarer = (n,op) => { const L=declarables(); n=n||(L[0]||{}).n; if(!n) return toast('Aucun OF à déclarer','Lancez d\'abord un ordre de fabrication','warn');
  const o=ofDe(n); if(!['Lancé','En cours','Partiellement produit'].includes(o.st)) return toast('Déclaration impossible','L\'OF '+n+' est au statut « '+o.st+' »','err');
  PR.dd=PX.declBrouillon(n,op); PR.dd.iso=PX.isoDe(T0); modal('pr-decl'); };
const MOTR = ['','Boyau éclaté','Pot fêlé','Poids hors tolérance','Défaut d\'étanchéité','Cuisson insuffisante','Étiquetage','Chute de production','Autre'];
const MOTA = ['','Panne machine','Réglage','Attente matière','Nettoyage','Pause','Problème qualité','Autre'];
function ddRecalc(){ const d=PR.dd, o=ofDe(d.of); d.qp=R3((+d.qc||0)+(+d.qr||0)+(+d.qt||0)); if(d.op!==PX.lastOp(o)) return;
  o.snap.comp.forEach(c=>{ const th=R3(PX.qb(c)*d.qp), L=d.cons.filter(l=>l.r===c.r);
    if(!L.length||(!L.some(l=>l.ed)&&PR.par.consoMode!=='manuel')){ d.cons=d.cons.filter(l=>l.r!==c.r).concat(PX.fefo(c.r,th).map((x,i)=>({r:c.r,lot:x.lot,qth:i===0?th:0,qre:x.q,cu:PX.cuArt(c.r)}))); }
    else { L.forEach((l,i)=>{ l.qth=i===0?th:0; }); if(PR.par.consoMode==='theorique'){ L.forEach((l,i)=>{ l.qre=i===0?th:0; }); } } });
  d.cons.sort((a,b)=>o.snap.comp.findIndex(c=>c.r===a.r)-o.snap.comp.findIndex(c=>c.r===b.r)); }
function ddCons(){ const d=PR.dd, o=ofDe(d.of); if(d.op!==PX.lastOp(o)) return xnote('Déclaration de temps sur une opération intermédiaire : les consommations matières et les quantités de l\'OF se déclarent sur la <b>dernière opération</b> ('+PX.lastOp(o)+').','i');
  const E=PX.ecartsDecl(d), sup=E.filter(e=>Math.abs(e.p)>PR.par.seuilConso);
  return xtable(['Article','Lot (FEFO)','>Théorique','>Réelle','>Écart','>Écart %','>Coût',''],d.cons.map((l,i)=>{ const a=art(l.r), lots=PX.lotsFefo(l.r), e=E.find(x=>x.r===l.r), first=d.cons.findIndex(x=>x.r===l.r)===i;
    return [first?'<b>'+esc(a.d)+'</b>':'<span class="mini">↳ lot complémentaire</span>',U.sel([['','— choisir —']].concat(lots.map(x=>[x.lot,x.lot+' · '+FQ(x.qd)+' '+a.u+(x.dlc?' · DLC '+x.dlc.slice(0,5):'')])),l.lot,'PX.ddLot('+i+',this.value)','190px'),
      first?FQ(R3(e.th))+' '+a.u:'','<input class="num" style="width:84px" value="'+FQ(l.qre)+'" oninput="PX.ddQre('+i+',this.value)">',first?(e.ec>0?'+':'')+FQ(e.ec):'',first?U.ecart(e.p):'',F(l.qre*l.cu),
      '<button class="b b-g b-sm" onclick="PX.ddSplit('+i+')" title="Ajouter un lot">+ lot</button>'+(first?'':' <button class="b b-g b-sm" onclick="PX.ddDel('+i+')" aria-label="Retirer">×</button>')]; }),
    '<span>Consommation '+(PR.par.consoMode==='theorique'?'théorique automatique (ajustable)':'réelle saisie')+' · coût matière <b>'+U.ar(d.cons.reduce((s,l)=>s+l.qre*l.cu,0))+'</b></span>')
   +(sup.length?'<div style="margin-top:8px">'+xnote('<b>Écart supérieur à '+PR.par.seuilConso+' %</b> sur '+sup.map(e=>esc(e.d)).join(', ')+' : justification obligatoire.','w')+U.f('Justification de l\'écart','<input value="'+esc(d.just)+'" oninput="X.prod.dd.just=this.value" placeholder="ex. perte au parage, erreur de pesée…">',1)+'</div>':''); }
function ddSum(){ const d=PR.dd, o=ofDe(d.of), fin=d.op===PX.lastOp(o), c=PX.coutDecl(o,Object.assign({},d,{qp:d.qp})), cum=o.qp+(fin?d.qp:0);
  return '<div class="psum"><span>Produit <b>'+FQ(d.qp)+' '+nomDe(o).u+'</b></span><span>Coût de la déclaration <b>'+U.ar(c.tot)+'</b></span>'+(fin?'<span>Coût unitaire <b>'+(d.qc?U.ar(c.tot/d.qc):'—')+'</b> (std '+F(o.estU.tot)+')</span>'
    +'<span>Cumul après validation <b>'+FQ(cum)+' / '+FQ(o.q)+'</b></span><span>Reste <b>'+FQ(Math.max(0,R3(o.q-cum)))+'</b></span><span style="min-width:180px;flex:1">'+U.prog(cum/o.q*100)+'</span>':'')
    +'</div>'+(fin&&cum>o.q*(1+PR.par.surprod/100)?xnote('Surproduction au-delà de la tolérance de '+PR.par.surprod+' % : la validation sera refusée.','w'):'')
    +(fin&&!PR.par.recPart&&cum<o.q?xnote('Réception partielle désactivée : seule la déclaration soldant l\'OF peut être validée.','w'):''); }
function ddMaj(){ ddRecalc(); const a=document.getElementById('dd-cons'), b=document.getElementById('dd-sum'); if(a) a.innerHTML=ddCons(); if(b) b.innerHTML=ddSum(); }
PX.ddQ = (k,v) => { PR.dd[k]=Math.max(0,xnum(v)); ddMaj(); };
PX.ddT = (k,v) => { PR.dd[k]=Math.max(0,xnum(v)); const b=document.getElementById('dd-sum'); if(b) b.innerHTML=ddSum(); };
PX.ddQre = (i,v) => { const l=PR.dd.cons[i]; l.qre=Math.max(0,xnum(v)); l.ed=true; const b=document.getElementById('dd-sum'); if(b) b.innerHTML=ddSum(); };
PX.ddLot = (i,v) => { PR.dd.cons[i].lot=v; PR.dd.cons[i].ed=true; renderOverlay(); };
PX.ddSplit = i => { const l=PR.dd.cons[i]; PR.dd.cons.splice(i+1,0,{r:l.r,lot:'',qth:0,qre:0,cu:l.cu,ed:true}); l.ed=true; renderOverlay(); };
PX.ddDel = i => { PR.dd.cons.splice(i,1); renderOverlay(); };
PX.ddOF = n => { PR.dd=PX.declBrouillon(n); renderOverlay(); };
PX.ddOp = v => { const d=PR.dd, n=d.of; PR.dd=PX.declBrouillon(n,+v); renderOverlay(); };
xmodal('pr-decl',()=>{ const d=PR.dd, o=ofDe(d.of), N=nomDe(o), fin=d.op===PX.lastOp(o), s=k=>'X.prod.dd.'+k+'=this.value';
  return {s:'xl',t:'Déclaration de production · '+o.n,b:'<div class="frow fr3">'+U.f('Ordre de fabrication',U.sel(declarables().map(x=>[x.n,x.n+' · '+nomDe(x).pf+' · reste '+FQ(PX.reste(x))]),d.of,'PX.ddOF(this.value)','100%'),1)
     +U.f('Opération',U.sel(o.snap.ops.map(p=>[p.n,p.n+' · '+p.d+(p.n===PX.lastOp(o)?' (déclaration de production)':'')]),d.op,'PX.ddOp(this.value)','100%'),1)
     +U.f('Date','<input type="date" value="'+(d.iso||PX.isoDe(T0))+'" onchange="X.prod.dd.iso=this.value;X.prod.dd.date=PX.iso2fr(this.value)">',1)+'</div>'
   +'<div class="frow fr3" style="grid-template-columns:repeat(4,1fr)">'+U.f('Opérateur',U.sel(PR.opr.map(x=>x.n),d.opr,s('opr')),1)+U.f('Poste',U.sel(PR.postes.map(p=>[p.c,p.n]),d.poste,s('poste')))+U.f('Machine',U.sel([['','Aucune']].concat(PR.mach.map(m=>[m.c,m.n+(m.st!=='Disponible'?' ('+m.st.toLowerCase()+')':'')])),d.mach,s('mach')))
     +U.f('Opérateurs affectés',U.in(d.nOpr,'X.prod.dd.nOpr=Math.max(1,xnum(this.value))',{num:1}))+'</div>'
   +'<div class="ch" style="margin-top:10px"><h3>Quantités'+(fin?' · reste à produire '+FQ(PX.reste(o))+' '+N.u:' traitées sur l\'opération')+'</h3></div>'
   +'<div class="frow fr3" style="grid-template-columns:repeat(4,1fr)">'+U.f('Quantité conforme','<input class="num" value="'+FQ(d.qc)+'" oninput="PX.ddQ(\'qc\',this.value)">',1)+U.f('Quantité rebutée','<input class="num" value="'+FQ(d.qr)+'" oninput="PX.ddQ(\'qr\',this.value)">')
     +U.f('Quantité retouchée','<input class="num" value="'+FQ(d.qt)+'" oninput="PX.ddQ(\'qt\',this.value)">')+U.f('Motif du rebut',U.sel(MOTR,d.motifRebut,s('motifRebut')))+'</div>'
   +'<div class="frow fr3" style="grid-template-columns:repeat(5,1fr)">'+U.f('Préparation (min)','<input class="num" value="'+d.tPrep+'" oninput="PX.ddT(\'tPrep\',this.value)">')+U.f('Fabrication (min)','<input class="num" value="'+d.tFab+'" oninput="PX.ddT(\'tFab\',this.value)">')
     +U.f('Temps machine (min)','<input class="num" value="'+d.tMach+'" oninput="PX.ddT(\'tMach\',this.value)">')+U.f('Arrêt (min)','<input class="num" value="'+d.tArr+'" oninput="PX.ddT(\'tArr\',this.value)">')+U.f('Motif d\'arrêt',U.sel(MOTA,d.motifArr,s('motifArr')))+'</div>'
   +U.f('Commentaire','<input value="'+esc(d.com)+'" oninput="X.prod.dd.com=this.value" placeholder="Facultatif">')
   +'<div style="margin-top:8px">'+xchk(d.opTerm,'X.prod.dd.opTerm=this.checked','Terminer l\'opération '+d.op+' avec cette déclaration')+'</div>'
   +'<div class="ch" style="margin-top:12px"><h3>Consommations matières · théorique et réel par lot</h3></div><div id="dd-cons">'+ddCons()+'</div>'
   +'<div style="margin-top:12px" id="dd-sum">'+ddSum()+'</div>'
   +(!peutValider()?xnote('Votre profil saisit la déclaration ; la <b>validation</b> (mouvements de stock, lots, coûts) est réservée à un responsable (PROD_VALIDATION).','i'):''),
   f:'<button class="b b-s" onclick="closeModal()">Annuler</button><div class="sp"><button class="b b-s" onclick="PX.ddSave(false)">Enregistrer sans valider</button>'+(peutValider()?'<button class="b b-p" onclick="PX.ddSave(true)">Valider la déclaration</button>':'')+'</div>'}; });
PX.ddSave = v => { const d=PR.dd; d.date=PX.iso2fr(d.iso||PX.isoDe(T0)); d.qc=+d.qc||0; d.qr=+d.qr||0; d.qt=+d.qt||0; d.cons=d.cons.filter(l=>l.qre>0||l.qth>0);
  const o=ofDe(d.of), fin=d.op===PX.lastOp(o); if(fin&&d.qc+d.qr+d.qt<=0) return toast('Quantité nulle','Saisissez au moins une quantité','err');
  if(!fin&&!(d.tPrep+d.tFab>0)) return toast('Temps nul','Saisissez le temps passé sur l\'opération','err');
  const err=PX.declEnregistrer(d,v); if(err) return toast('Validation refusée',err,'err');
  const msg=v?(fin?FQ(d.qc)+' conforme(s)'+(d.qr?' · '+FQ(d.qr)+' rebut(s)':'')+(d.lotPF?' · lot '+d.lotPF+(PR.par.libObl&&art(nomDe(o).ref).type==='PF'?' en quarantaine':''):'')+' · '+o.n+' : '+FQ(o.qp)+'/'+FQ(o.q)+' ('+o.st+')':'Temps de l\'opération '+d.op+' enregistrés'):'En attente de validation par un responsable';
  PX.res('',v?'Déclaration '+d.n+' validée':'Déclaration '+d.n+' enregistrée',msg); };
PX.declValid = n => { const d=PR.decl.find(x=>x.n===n); if(!peutValider()) return toast('Droit insuffisant','Validation réservée à PROD_VALIDATION','err'); const e=PX.declValider(d); PX.res(e,'Déclaration validée',n+' · mouvements de stock, lot et coûts enregistrés'); };
PX.declAnn = n => { const d=PR.decl.find(x=>x.n===n); PX.motif({t:'Contrepasser '+n,l:'Motif de la contrepassation',info:'Les mouvements (consommations, entrée du lot produit, quantités et coûts de l\'OF) sont inversés. Le document validé n\'est jamais effacé (RG-PR-01).',opts:['Erreur de quantité','Erreur de lot','Erreur d\'OF','Doublon','Autre']},m=>PX.res(PX.declAnnuler(d,m),'Déclaration contrepassée',n+' → '+n+'-CP','warn')); };
PX.declSupp = n => { const i=PR.decl.findIndex(x=>x.n===n); PR.decl.splice(i,1); PX.jr(n,'Suppression de brouillon',''); render(); toast('Brouillon supprimé',n); };
PX.declBtns = d => d.st==='Brouillon'?(peutValider()?'<button class="b b-p b-sm" onclick="PX.declValid(\''+d.n+'\')">Valider</button> ':'')+'<button class="b b-g b-sm" onclick="PX.declSupp(\''+d.n+'\')">Supprimer</button>'
  :d.st==='Validée'?'<button class="b b-g b-sm" onclick="modal(\'pr-declv\',\''+d.n+'\')">Voir</button> <button class="b b-g b-sm" onclick="PX.declAnn(\''+d.n+'\')">Contrepasser</button>':'<button class="b b-g b-sm" onclick="modal(\'pr-declv\',\''+d.n+'\')">Voir</button>';
xmodal('pr-declv',n=>{ const d=PR.decl.find(x=>x.n===n), o=ofDe(d.of), c=d.cout||PX.Z();
  return {s:'l',t:'Bon de fabrication · '+d.n,b:'<div class="psum"><span>OF '+U.of(o.n)+'</span><span>'+esc(nomDe(o).pf)+'</span><span>Opération <b>'+d.op+'</b></span><span>Date <b>'+d.date+'</b></span><span>Déclarant <b>'+esc(d.opr)+'</b></span><span>Validateur <b>'+esc(d.val||'—')+'</b></span><span>'+xb(d.st,d.st==='Validée'?'o':d.st==='Annulée'?'d':'w')+'</span></div>'
   +xtable(['Conforme','Rebut','Retouche','Produit','Prépa','Fabrication','Machine','Arrêt','Lot produit','Entrée en stock'],[[FQ(d.qc),FQ(d.qr)+(d.motifRebut?' <span class="mini">'+esc(d.motifRebut)+'</span>':''),FQ(d.qt),'<b>'+FQ(d.qp)+'</b>',d.tPrep+' min',d.tFab+' min',d.tMach+' min',d.tArr+' min'+(d.motifArr?' <span class="mini">'+esc(d.motifArr)+'</span>':''),U.lot(d.lotPF),esc(d.ent||'—')]])
   +'<div class="ch" style="margin-top:10px"><h3>Consommations prévues et réelles</h3></div>'+xtable(['Article','Lot','>Théorique','>Réelle','>Coût'],d.cons.map(l=>[esc(art(l.r).d),U.lot(l.lot),FQ(l.qth),FQ(l.qre),F(l.qre*l.cu)]))
   +(d.just?xnote('Justification de l\'écart : '+esc(d.just),'i'):'')
   +'<div class="psum" style="margin-top:10px"><span>Matières <b>'+F(c.mat)+'</b></span><span>Main-d\'œuvre <b>'+F(c.mo)+'</b></span><span>Machine <b>'+F(c.mach)+'</b></span><span>Frais directs <b>'+F(c.fd)+'</b></span><span>Frais indirects <b>'+F(c.fi)+'</b></span><span>Total <b>'+U.ar(c.tot)+'</b></span></div>',
   f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp"><button class="b b-s" onclick="PX.exporter(\'PDF\',\'Bon de fabrication '+d.n+'\')">PDF</button><button class="b b-p" onclick="window.print()">Imprimer</button></div>'}; });
PR.fdec = {of:'*',st:'*'};
xscr('/production/declarations','Déclarations de production',['Production','Exécution','Déclarations de production'],P,()=>{
  const f=PR.fdec, L=PR.decl.filter(d=>(f.of==='*'||d.of===f.of)&&(f.st==='*'||d.st===f.st)), o=f.of!=='*'?ofDe(f.of):null, att=PR.decl.filter(d=>d.st==='Brouillon');
  return '<div class="pfbar">'+U.sel([['*','Tous les OF']].concat([...new Set(PR.decl.map(d=>d.of))].map(n=>[n,n+' · '+nomDe(ofDe(n)).pf])),f.of,"X.prod.fdec.of=this.value;render()",'280px')
    +U.sel([['*','Tous les statuts'],'Brouillon','Validée','Annulée'],f.st,"X.prod.fdec.st=this.value;render()",'180px')+'</div>'
   +(att.length?xnote('<b>'+att.length+' déclaration(s) en attente de validation</b> par un responsable : '+att.map(d=>d.n+' ('+d.of+')').join(', '),'w'):'')
   +(o?xgrid(xcard('Chronologie · '+o.n+' · '+esc(nomDe(o).pf),'<div class="psum"><span>Prévu <b>'+FQ(o.q)+'</b></span><span>Produit cumulé <b>'+FQ(o.qp)+'</b></span><span>Conforme <b>'+FQ(o.qc)+'</b></span><span>Rebuts <b>'+FQ(o.qr)+'</b></span><span>Reste <b>'+FQ(PX.reste(o))+'</b></span><span>Coût cumulé <b>'+U.ar(PX.coutReel(o).tot)+'</b></span><span>'+U.st(o.st)+'</span></div>'+timelineDecl(o),'c12',['Lancé','En cours','Partiellement produit'].includes(o.st)?'<button class="b b-p b-sm" onclick="PX.declarer(\''+o.n+'\')">+ Déclarer</button>':'')+'')+'<div style="height:14px"></div>':'')
   +xtable(['N°','OF','Produit','Op.','Date','Opérateur','>Produit','>Conforme','>Rebut','>Retouche','>Temps','>Coût','Lot','Statut',''],L.map(d=>{ const x=ofDe(d.of);
     return ['<span class="mono">'+d.n+'</span>',U.of(d.of),esc(nomDe(x).pf),d.op,d.date,esc(d.opr),FQ(d.qp),FQ(d.qc),d.qr?'<span style="color:var(--danger)">'+FQ(d.qr)+'</span>':'0',FQ(d.qt),FQ(d.tPrep+d.tFab)+' min',d.cout?F(d.cout.tot):'—',U.lot(d.lotPF),xb(d.st,d.st==='Validée'?'o':d.st==='Annulée'?'d':'w'),PX.declBtns(d)]; }),
     '<span>'+L.length+' déclaration(s)</span><span>Un OF peut recevoir plusieurs déclarations partielles · validation transactionnelle : contrôles, mouvements, lot, valorisation, journal</span>');
},{sub:'Déclarations par opération, opérateur et poste · quantités conformes, rebutées, retouchées · temps et arrêts · consommations par lot',acts:()=>xbtn('Nouvelle déclaration',"PX.declarer()",'p')});

/* ══ CONSOMMATIONS ════════════════════════════════════════════════ */
PR.fcons = {of:'*',r:'*'};
xscr('/production/consommations','Consommations',['Production','Exécution','Consommations'],P,()=>{
  const f=PR.fcons, L=[]; PR.decl.filter(d=>d.st==='Validée'&&(f.of==='*'||d.of===f.of)).forEach(d=>d.cons.forEach(l=>{ if(f.r==='*'||l.r===f.r) L.push({d:d,l:l}); }));
  const R=PR.ret.filter(x=>x.st!=='Annulé'&&(f.of==='*'||x.of===f.of)&&(f.r==='*'||x.r===f.r)), A={};
  L.forEach(x=>{ const e=A[x.l.r]=A[x.l.r]||{th:0,re:0,v:0,vth:0}; e.th+=x.l.qth; e.re+=x.l.qre; e.v+=x.l.qre*x.l.cu; e.vth+=x.l.qth*x.l.cu; });
  const vt=Object.values(A).reduce((s,e)=>s+e.v,0), vth=Object.values(A).reduce((s,e)=>s+e.vth,0);
  return '<div class="pfbar">'+U.sel([['*','Tous les OF']].concat([...new Set(PR.decl.map(d=>d.of))].map(n=>[n,n])),f.of,"X.prod.fcons.of=this.value;render()",'200px')
    +U.sel([['*','Toutes les matières']].concat(Object.values(PR.art).filter(a=>a.type!=='PF').map(a=>[a.r,a.d])),f.r,"X.prod.fcons.r=this.value;render()",'260px')+'</div>'
   +xgrid(U.kpi('Valeur consommée',U.fmtK(vt),'Ar',L.length+' ligne(s) de consommation')+U.kpi('Valeur théorique',U.fmtK(vth),'Ar','selon nomenclatures figées')
     +U.kpi('Écart valeur',(vt-vth>0?'+':'')+U.fmtK(vt-vth),'Ar',U.fp(U.pct(vt-vth,vth)),'',Math.abs(U.pct(vt-vth,vth))>PR.par.seuilConso?'d':'')+U.kpi('Retours matières',R.length,'',U.ar(R.reduce((s,x)=>s+x.q*x.cu,0)),"go('/production/retours')"))
   +'<div style="height:14px"></div>'
   +xgrid(xcard('Écart par matière',xtable(['Matière','>Théorique','>Réelle','>Écart','>Écart %','>Valeur'],Object.keys(A).map(r=>{ const e=A[r], p=e.th?(e.re-e.th)/e.th*100:0; return ['<b>'+esc(art(r).d)+'</b>',FQ(R3(e.th)),FQ(R3(e.re)),(e.re-e.th>0?'+':'')+FQ(R3(e.re-e.th)),U.ecart(p),F(e.v)]; })),'c8')
     +xcard('Écart de consommation (%)',U.hbars(Object.keys(A).map(r=>{ const e=A[r], p=e.th?(e.re-e.th)/e.th*100:0; return {l:art(r).d.replace(/ \(.*\)/,''),v:Math.round(p*10)/10,c:Math.abs(p)>PR.par.seuilConso?'var(--danger)':'var(--pc1)'}; }).sort((a,b)=>Math.abs(b.v)-Math.abs(a.v)),{fmt:v=>U.fp(v)}),'c4'))
   +'<div style="height:14px"></div>'
   +xcard('Détail des consommations',xtable(['Date','Déclaration','OF','Matière','Lot','>Théorique','>Réelle','>Écart','>Coût'],L.map(x=>[x.d.date,'<span class="mono">'+x.d.n+'</span>',U.of(x.d.of),esc(art(x.l.r).d),U.lot(x.l.lot),FQ(x.l.qth),FQ(x.l.qre),x.l.qth?(x.l.qre-x.l.qth>0?'+':'')+FQ(R3(x.l.qre-x.l.qth)):'',F(x.l.qre*x.l.cu)])
     .concat(R.map(x=>[x.date,'<span class="mono">'+x.n+'</span>',U.of(x.of),esc(art(x.r).d)+' '+xb('Retour','i'),U.lot(x.lot),'','<span style="color:var(--ok)">−'+FQ(x.q)+'</span>','','−'+F(x.q*x.cu)]))),'c12');
},{sub:'Consommations réelles par lot, théorique vs réel, écarts et retours · reliées à la déclaration, à l\'OF, au dépôt et au lot (RG-PR-05)'});

/* ══ RETOURS MATIÈRES ═════════════════════════════════════════════ */
PX.retourNouv = n => { const ofs=X.of.filter(o=>PR.decl.some(d=>d.of===o.n&&d.st==='Validée')&&o.st!=='Clôturé'&&o.st!=='Annulé'); n=n||(ofs[0]||{}).n; if(!n) return toast('Aucun OF','Aucune consommation à retourner','warn');
  PR.rt={of:n,r:'',lot:'',q:'',motif:''}; PX.rtInit(); modal('pr-ret'); };
PX.rtInit = () => { const D=PR.rt, o=ofDe(D.of), rs=o.snap.comp.map(c=>c.r).filter(r=>PX.consOf(o,r)>0); if(!rs.includes(D.r)) D.r=rs[0]||''; const ls=lotsCons(o,D.r); if(!ls.includes(D.lot)) D.lot=ls[0]||''; };
const lotsCons = (o,r) => [...new Set(PR.decl.filter(d=>d.of===o.n&&d.st==='Validée').flatMap(d=>d.cons.filter(l=>l.r===r&&l.lot).map(l=>l.lot)))];
xmodal('pr-ret',()=>{ const D=PR.rt, o=ofDe(D.of), ofs=X.of.filter(x=>PR.decl.some(d=>d.of===x.n&&d.st==='Validée')&&x.st!=='Clôturé'&&x.st!=='Annulé');
  return {s:'m',t:'Retour de matière non consommée',b:'<div class="frow fr2">'+U.f('Ordre de fabrication',U.sel(ofs.map(x=>[x.n,x.n+' · '+nomDe(x).pf]),D.of,'X.prod.rt.of=this.value;PX.rtInit();renderOverlay()','100%'),1)
    +U.f('Matière',U.sel(o.snap.comp.filter(c=>PX.consOf(o,c.r)>0).map(c=>[c.r,art(c.r).d+' · consommé '+FQ(PX.consOf(o,c.r))]),D.r,'X.prod.rt.r=this.value;PX.rtInit();renderOverlay()','100%'),1)+'</div>'
   +'<div class="frow fr2">'+U.f('Lot d\'origine',U.sel(lotsCons(o,D.r),D.lot,'X.prod.rt.lot=this.value'),1)+U.f('Quantité retournée ('+art(D.r).u+')',U.in(D.q,'X.prod.rt.q=this.value',{num:1}),1)+'</div>'
   +U.f('Motif',U.sel(['','Matière non utilisée','Surplus de picking','Erreur de prélèvement','Fin d\'OF','Autre'],D.motif,'X.prod.rt.motif=this.value'),1)
   +xnote('Le retour réintègre la quantité dans le lot d\'origine et diminue la consommation nette et le coût matière de l\'OF.','i'),f:xpied(1,'PX.rtOk()','Enregistrer le retour')}; });
PX.rtOk = () => { const D=PR.rt; PX.res(PX.retour({of:D.of,r:D.r,lot:D.lot,q:xnum(D.q),motif:D.motif}),'Retour matière enregistré',art(D.r).d+' · '+FQ(xnum(D.q))+' '+art(D.r).u+' réintégré(s) au lot '+D.lot); };
xscr('/production/retours','Retours matières',['Production','Exécution','Retours matières'],P,()=>
  xnote('Les matières sorties et non utilisées sont <b>restituées</b> selon la procédure (RG-PR-07) : réintégration dans le lot d\'origine, diminution de la consommation et du coût de l\'OF.','i')
  +xtable(['N°','Date','OF','Matière','Lot','>Quantité','>Valeur','Motif','Utilisateur','Statut'],PR.ret.map(x=>['<span class="mono">'+x.n+'</span>',x.date,U.of(x.of),'<b>'+esc(art(x.r).d)+'</b>',U.lot(x.lot),FQ(x.q)+' '+art(x.r).u,F(x.q*x.cu),esc(x.motif),esc(x.u),xb(x.st,'o')]),
    '<span>'+PR.ret.length+' retour(s) · valeur '+U.ar(PR.ret.reduce((s,x)=>s+x.q*x.cu,0))+'</span>'),
  {sub:'Restitution des matières non consommées vers le magasin',acts:()=>xbtn('Nouveau retour',"PX.retourNouv()",'p')});
})();
