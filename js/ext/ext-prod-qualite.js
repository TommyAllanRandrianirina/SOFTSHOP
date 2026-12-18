/* ══════════════════════════════════════════════════════════════════
   PRODUCTION GPAO — QUALITÉ, ANALYSE ET MENU
   Contrôles qualité, non-conformités, quarantaine, libération (F08),
   bons de fabrication, rendement, rebuts, coûts (F10), traçabilité (F09),
   rapports (F11). Réorganisation du menu Production en six sous-menus.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const PR=X.prod, U=PX.ui, {dn,fd,fds,T0,MOIS}=PX, art=PX.art, nomDe=PX.nomDe, ofDe=PX.ofDe, P='STOCK_GESTION', R3=PX.R3;
PX.cqBadge = r => xb(r,{'Conforme':'o','Non conforme':'d','En attente':'w','À contrôler':'i','Annulé':'n'}[r]||'n');
PX.gravBadge = g => xb(g,{'Mineure':'i','Majeure':'w','Critique':'d'}[g]||'n');
PX.ncBadge = s => xb(s,{'Ouverte':'d','En traitement':'w','Clôturée':'o'}[s]||'n');
PX.lotBadge = s => xb(s==='Quarantaine'?'Quarantaine (bloqué)':s,{'Disponible':'o','Libéré':'o','Quarantaine':'w','Bloqué':'w','Rejeté':'d','Épuisé':'n','Annulé':'n'}[s]||'n');
const lotsOK = () => PR.lots.filter(l=>l.qd>0&&!['Épuisé','Annulé','Rejeté'].includes(l.st));

/* ══ CONTRÔLES QUALITÉ ════════════════════════════════════════════ */
PX.cqSaisie = id => { PR.cqv={id:id,val:'',ctrl:PX.user()}; modal('pr-cqs'); };
xmodal('pr-cqs',()=>{ const c=PR.cq.find(x=>x.id===PR.cqv.id), v=PR.cqv.val;
  return {s:'s',t:'Résultat · '+c.id,b:'<div class="psum"><span><b>'+esc(c.crit)+'</b></span><span>Attendu <b>'+(c.min!=null?c.min:'')+' – '+(c.max!=null?c.max:'')+' '+esc(c.u||'')+'</b></span><span>'+(c.lot?'Lot '+esc(c.lot):esc(c.op))+'</span></div>'
   +U.f('Valeur mesurée ('+esc(c.u||'')+')','<input class="num" value="'+esc(v)+'" oninput="X.prod.cqv.val=this.value;document.getElementById(\'cq-res\').innerHTML=PX.cqPrev()" data-k="cqv">',1)
   +U.f('Contrôleur',U.sel(PR.opr.map(o=>o.n).concat([PX.user()]).filter((x,i,a)=>a.indexOf(x)===i),PR.cqv.ctrl,'X.prod.cqv.ctrl=this.value'))
   +'<div id="cq-res" style="margin-top:10px">'+PX.cqPrev()+'</div>',f:xpied(1,'PX.cqSaisieOk()','Enregistrer le résultat')}; });
PX.cqPrev = () => { const c=PR.cq.find(x=>x.id===PR.cqv.id), v=String(PR.cqv.val).replace(',','.'); if(v===''||isNaN(v)) return '<span class="mini">Saisissez la valeur mesurée</span>';
  const ok=(c.min==null||+v>=c.min)&&(c.max==null||+v<=c.max); return ok?xb('Conforme','o'):xb('Non conforme','d')+' <span class="mini">une non-conformité pourra être ouverte</span>'; };
PX.cqSaisieOk = () => { const D=PR.cqv, v=String(D.val).replace(',','.'), e=PX.cqSaisir(D.id,v===''?'':+v,D.ctrl); if(e) return toast('Saisie refusée',e,'err');
  const c=PR.cq.find(x=>x.id===D.id); closeModal(); render();
  if(c.res==='Non conforme') PX.confirmer({t:'Contrôle non conforme',b:xnote(esc(c.crit)+' = '+FQ(c.val)+' '+esc(c.u)+' (attendu '+c.min+' – '+c.max+'). Ouvrir une non-conformité ?','w'),lib:'Ouvrir une NC'},()=>{ closeModal(); PX.ncNouv({of:c.of,lot:c.lot,cq:c.id,cause:c.crit+' hors tolérance ('+c.val+' '+c.u+')',type:c.type==='Réception'?'Matière':'Produit'}); });
  else toast('Contrôle conforme',c.id+' · '+c.crit+(c.lot&&PX.cqLot(c.lot).every(x=>x.res==='Conforme')?' · lot '+c.lot+' prêt à libérer':'')); };
PX.cqNouv = of => { PR.cqn={type:of?'En cours':'Produit fini',of:of||'',lot:'',op:'',crit:'',min:'',max:'',u:''}; modal('pr-cqn'); };
xmodal('pr-cqn',()=>{ const D=PR.cqn, s=k=>'X.prod.cqn.'+k+'=this.value', o=D.of&&ofDe(D.of);
  return {s:'m',t:'Nouveau contrôle qualité',b:U.f('Type de contrôle',xchoix('cq-ty',[
      {v:'Réception',d:'Matière reçue du fournisseur',ic:'<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'},
      {v:'En cours',d:'Opération d\'un ordre de fabrication',ic:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.8H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.8-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.8H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'},
      {v:'Produit fini',d:'Lot fabriqué avant libération',ic:'<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/>'}].map(t=>Object.assign({l:t.v},t)),D.type,s('type')),1)
    +'<div class="frow fr2" style="margin-top:12px">'+U.f('OF',U.sel([['','—']].concat(X.of.filter(x=>!['Brouillon','Annulé'].includes(x.st)).map(x=>[x.n,x.n+' · '+nomDe(x).pf])),D.of,s('of')+';renderOverlay()'))
    +U.f('Lot',U.sel([['','—']].concat(lotsOK().map(l=>[l.lot,l.lot+' · '+art(l.r).d])),D.lot,s('lot')))+'</div>'
   +(o?U.f('Opération',U.sel([''].concat(o.snap.ops.map(p=>p.n+' · '+p.d)),D.op,s('op'))):'')
   +'<div class="frow fr3" style="grid-template-columns:2fr 1fr 1fr 1fr">'+U.f('Critère',U.in(D.crit,s('crit'),{ph:'ex. Poids net'}),1)+U.f('Minimum',U.in(D.min,s('min')))+U.f('Maximum',U.in(D.max,s('max')))+U.f('Unité',U.in(D.u,s('u')))+'</div>',
   f:xpied(1,'PX.cqNouvOk()','Planifier le contrôle')}; });
PX.cqNouvOk = () => { const D=PR.cqn; if(!(D.crit||'').trim()) return toast('Critère obligatoire','','err'); if(!D.of&&!D.lot) return toast('OF ou lot obligatoire','Le contrôle doit être rattaché','err');
  const id=PX.num('cq','CQ-2026-'), l=D.lot&&PX.lotDe(D.lot);
  PR.cq.unshift({id:id,type:D.type,of:D.of,r:l?l.r:(D.of?nomDe(ofDe(D.of)).ref:''),op:D.op||(D.type==='Réception'?'Réception matière':'—'),crit:D.crit.trim(),min:D.min===''?null:+D.min,max:D.max===''?null:+D.max,u:D.u,val:null,res:'À contrôler',ctrl:'',date:aujourdhui,lot:D.lot});
  PX.jr(id,'Contrôle planifié',D.crit); PX.res('','Contrôle créé',id+' · '+D.crit); };
PR.fcq = {res:'*',type:'*'};
xscr('/production/controles','Contrôles qualité',['Production','Qualité','Contrôles qualité'],P,()=>{
  const f=PR.fcq, L=PR.cq.filter(c=>c.res!=='Annulé'&&(f.res==='*'||c.res===f.res||(f.res==='att'&&['En attente','À contrôler'].includes(c.res)))&&(f.type==='*'||c.type===f.type)), n=r=>PR.cq.filter(c=>c.res===r).length;
  return xgrid(U.kpi('En attente',n('En attente')+n('À contrôler'),'','contrôles à réaliser',"X.prod.fcq.res='att';render()",n('En attente')?'w':'')+U.kpi('Conformes',n('Conforme'),'','',"X.prod.fcq.res='Conforme';render()",'o')
     +U.kpi('Non conformes',n('Non conforme'),'','',"X.prod.fcq.res='Non conforme';render()",n('Non conforme')?'d':'')+U.kpi('Taux de conformité',FQ(Math.round(U.pct(n('Conforme'),n('Conforme')+n('Non conforme'))*10)/10),'%','sur les contrôles réalisés'))
   +'<div style="height:12px"></div><div class="pfbar">'+U.sel([['*','Tous les résultats'],['att','En attente / à contrôler'],'Conforme','Non conforme'],f.res,"X.prod.fcq.res=this.value;render()",'220px')
   +U.sel([['*','Tous les types'],'Réception','En cours','Produit fini'],f.type,"X.prod.fcq.type=this.value;render()",'180px')+'</div>'
   +xtable(['N°','Type','OF','Produit / article','Opération','Critère','Valeur attendue','>Mesurée','Résultat','Lot','Statut du lot','Contrôleur','Date',''],L.map(c=>{ const l=c.lot&&PX.lotDe(c.lot);
     return ['<span class="mono">'+c.id+'</span>',c.type,c.of?U.of(c.of):'—',esc(art(c.r).d),'<span class="mini">'+esc(c.op)+'</span>','<b>'+esc(c.crit)+'</b>',(c.min!=null?c.min:'')+' – '+(c.max!=null?c.max:'')+' '+esc(c.u||''),c.val==null?'—':'<b>'+FQ(c.val)+'</b>',PX.cqBadge(c.res),U.lot(c.lot),l?PX.lotBadge(l.st):'—',esc(c.ctrl||'—'),c.date,
       ['En attente','À contrôler'].includes(c.res)?'<button class="b b-p b-sm" onclick="PX.cqSaisie(\''+c.id+'\')">Saisir</button>':c.res==='Non conforme'&&!PR.nc.some(x=>x.cq===c.id)?'<button class="b b-s b-sm" onclick="PX.ncNouv({of:\''+c.of+'\',lot:\''+c.lot+'\',cq:\''+c.id+'\',cause:\''+esc(c.crit).replace(/'/g,' ')+' hors tolérance\'})">Ouvrir une NC</button>':'']; }),
     '<span>Plans de contrôle attachés aux opérations de gamme · contrôles créés automatiquement à la déclaration</span>');
},{sub:'Contrôles à réception, en cours de production et sur produit fini · valeurs mesurées, seuils et résultats',acts:()=>xbtn('Nouveau contrôle',"PX.cqNouv()",'p')});

/* ══ NON-CONFORMITÉS ══════════════════════════════════════════════ */
PX.ncNouv = x => { x=x||{}; PR.ncd={type:x.type||'Produit',grav:'Majeure',of:x.of||'',lot:x.lot||'',cause:x.cause||'',q:'',action:'',resp:PX.user(),cq:x.cq||''}; modal('pr-nc'); };
xmodal('pr-nc',()=>{ const D=PR.ncd, s=k=>'X.prod.ncd.'+k+'=this.value';
  return {s:'m',t:'Enregistrer une non-conformité',b:'<div class="frow fr3">'+U.f('Type',U.sel(['Produit','Matière','Process'],D.type,s('type')),1)+U.f('Gravité',U.sel(['Mineure','Majeure','Critique'],D.grav,s('grav')),1)+U.f('Quantité concernée',U.in(D.q,s('q'),{num:1}))+'</div>'
   +'<div class="frow fr2">'+U.f('OF',U.sel([['','—']].concat(X.of.filter(x=>x.st!=='Brouillon').map(x=>[x.n,x.n+' · '+nomDe(x).pf])),D.of,s('of')))+U.f('Lot',U.sel([['','—']].concat(PR.lots.filter(l=>l.qd>0).map(l=>[l.lot,l.lot+' · '+art(l.r).d+' · '+FQ(l.qd)])),D.lot,s('lot')))+'</div>'
   +U.f('Cause / description',U.in(D.cause,s('cause')),1)+U.f('Action corrective',U.in(D.action,s('action'),{ph:'ex. Recalibrage de la sonde, tri à 100 %'}))+U.f('Responsable',U.sel(PR.opr.map(o=>o.n),D.resp,s('resp'))),
   f:xpied(1,'PX.ncOk()','Enregistrer')}; });
PX.ncOk = () => { const D=PR.ncd, e=PX.ncCreer(D); PX.res(e,'Non-conformité enregistrée',e?'':PR.nc[0].id+' · '+D.grav); };
PX.ncDec = id => { const n=PR.nc.find(x=>x.id===id); PR.ncdec={id:id,dec:n.lot?'Quarantaine':'Rejet',q:n.q||'',motif:''}; modal('pr-ncdec'); };
xmodal('pr-ncdec',()=>{ const D=PR.ncdec, n=PR.nc.find(x=>x.id===D.id), l=n.lot&&PX.lotDe(n.lot);
  return {s:'m',t:'Décision · '+n.id,b:'<div class="psum"><span>'+PX.gravBadge(n.grav)+'</span><span>'+esc(n.cause)+'</span>'+(l?'<span>Lot <b>'+l.lot+'</b> · '+FQ(l.qd)+' '+art(l.r).u+' · '+l.st+'</span>':'')+(n.of?'<span>OF '+n.of+'</span>':'')+'</div>'
   +U.f('Décision',U.sel([['Quarantaine','Quarantaine (blocage du lot)'],['Retouche','Retouche (reprise sur opération)'],['Rejet','Rejet (destruction, rebut)'],['Libération','Libération (dérogation)']],D.dec,'X.prod.ncdec.dec=this.value;renderOverlay()'),1)
   +(['Retouche','Rejet'].includes(D.dec)?U.f('Quantité',U.in(D.q,'X.prod.ncdec.q=this.value',{num:1}),1):'')
   +U.f('Motif / commentaire',U.in(D.motif,'X.prod.ncdec.motif=this.value'),1)
   +(!l&&D.dec!=='Rejet'?xnote('Aucun lot rattaché : la décision est enregistrée sur la NC sans mouvement de stock.','i'):''),f:xpied(1,'PX.ncDecOk()','Appliquer la décision')}; });
PX.ncDecOk = () => { const D=PR.ncdec, n=PR.nc.find(x=>x.id===D.id), q=xnum(D.q); if(!(D.motif||'').trim()) return toast('Motif obligatoire','','err'); let e='';
  if(n.lot){ if(D.dec==='Quarantaine') e=PX.lotQuarantaine(n.lot,'NC '+n.id+' · '+D.motif); else if(D.dec==='Retouche') e=PX.lotRetouche(n.lot,q,'NC '+n.id); else if(D.dec==='Rejet') e=PX.lotRejeter(n.lot,q,'NC '+n.id+' · '+D.motif); else e=PX.lotLiberer(n.lot,'Dérogation NC '+n.id+' · '+D.motif); }
  else if(D.dec==='Rejet'&&n.of){ const o=ofDe(n.of); if(q>0&&o.qc>=q){ o.qc=R3(o.qc-q); o.qr=R3(o.qr+q); PX.hist(o,'Rebut qualité','NC '+n.id+' · '+FQ(q),D.motif); } }
  if(e) return toast('Décision refusée',e,'err');
  n.dec=D.dec; n.st=D.dec==='Libération'?'Clôturée':'En traitement'; n.h.push([fds(T0)+' '+PX.heure(),PX.user(),'Décision : '+D.dec.toLowerCase()+' · '+D.motif]); PX.jr(n.id,'Décision NC',D.dec,'',n.st,D.motif);
  PX.res('','Décision appliquée',n.id+' · '+D.dec+(n.lot?' · lot '+n.lot:'')); };
PX.ncRetFin = id => { const n=PR.nc.find(x=>x.id===id), l=PX.lotDe(n.lot); PR.nrf={id:id,ok:l?l.qret:0}; modal('pr-ncrf'); };
xmodal('pr-ncrf',()=>{ const n=PR.nc.find(x=>x.id===PR.nrf.id), l=PX.lotDe(n.lot); return {s:'s',t:'Fin de retouche · '+n.lot,b:xnote(FQ(l.qret)+' '+art(l.r).u+' en retouche. Les quantités non récupérées passent en rebut.','i')+U.f('Quantité récupérée conforme',U.in(PR.nrf.ok,'X.prod.nrf.ok=xnum(this.value)',{num:1}),1),f:xpied(1,'PX.ncRetFinOk()','Terminer la retouche')}; });
PX.ncRetFinOk = () => { const n=PR.nc.find(x=>x.id===PR.nrf.id), e=PX.retoucheFin(n.lot,PR.nrf.ok); if(e) return toast('Erreur',e,'err'); n.h.push([fds(T0)+' '+PX.heure(),PX.user(),'Retouche terminée · '+FQ(PR.nrf.ok)+' récupéré(s)']); PX.res('','Retouche terminée',n.lot+' · '+FQ(PR.nrf.ok)+' réintégré(s)'); };
PX.ncClore = id => { const n=PR.nc.find(x=>x.id===id); if(!(n.action||'').trim()) return PX.motif({t:'Clôturer '+id,l:'Action corrective réalisée'},m=>{ n.action=m; closeModal(); PX.ncClore(id); });
  const l=n.lot&&PX.lotDe(n.lot); if(l&&l.qret) return toast('Clôture impossible','Retouche en cours sur le lot '+n.lot,'err');
  n.st='Clôturée'; n.h.push([fds(T0)+' '+PX.heure(),PX.user(),'Clôture']); PX.jr(id,'Clôture de NC',n.action,'En traitement','Clôturée'); PX.res('','Non-conformité clôturée',id); };
xscr('/production/non-conformites','Non-conformités',['Production','Qualité','Non-conformités'],P,()=>{
  const n=s=>PR.nc.filter(x=>x.st===s).length;
  return xgrid(U.kpi('Ouvertes',n('Ouverte'),'','à décider','',n('Ouverte')?'d':'')+U.kpi('En traitement',n('En traitement'),'','quarantaine, retouche…','',n('En traitement')?'w':'')+U.kpi('Clôturées',n('Clôturée'),'','','','o')
     +U.kpi('Quantité concernée',FQ(PR.nc.filter(x=>x.st!=='Clôturée').reduce((s,x)=>s+x.q,0)),'','NC non clôturées'))
   +'<div style="height:12px"></div>'
   +xtable(['N°','Date','Type','Gravité','Cause','OF','Lot','>Qté','Action corrective','Responsable','Décision','Statut','Historique',''],PR.nc.map(x=>{ const l=x.lot&&PX.lotDe(x.lot);
     return ['<span class="mono">'+x.id+'</span>',x.date,x.type,PX.gravBadge(x.grav),'<b>'+esc(x.cause)+'</b>',x.of?U.of(x.of):'—',U.lot(x.lot),FQ(x.q),'<span class="mini">'+esc(x.action||'—')+'</span>',esc(x.resp),esc(x.dec||'—'),PX.ncBadge(x.st),
       '<span class="mini">'+x.h.slice(-2).map(h=>esc(h[0]+' '+h[2])).join('<br>')+'</span>',
       x.st==='Ouverte'?'<button class="b b-p b-sm" onclick="PX.ncDec(\''+x.id+'\')">Décider</button>':x.st==='En traitement'?(l&&l.qret?'<button class="b b-p b-sm" onclick="PX.ncRetFin(\''+x.id+'\')">Fin de retouche</button> ':'<button class="b b-s b-sm" onclick="PX.ncDec(\''+x.id+'\')">Décision</button> ')+'<button class="b b-g b-sm" onclick="PX.ncClore(\''+x.id+'\')">Clôturer</button>':'']; }));
},{sub:'Type, gravité, cause, quantité, lot, action corrective, responsable · décisions : quarantaine, retouche, rejet, libération',acts:()=>xbtn('Nouvelle non-conformité',"PX.ncNouv()",'p')});

/* ══ LOTS EN QUARANTAINE ══════════════════════════════════════════ */
const cqRes = l => { const c=PX.cqLot(l.lot); return {n:c.length,ok:c.filter(x=>x.res==='Conforme').length,att:c.filter(x=>['En attente','À contrôler'].includes(x.res)).length,ko:c.filter(x=>x.res==='Non conforme').length}; };
const cqTxt = l => { const r=cqRes(l); return r.n?(r.ok?xb(r.ok+' conforme(s)','o')+' ':'')+(r.att?xb(r.att+' en attente','w')+' ':'')+(r.ko?xb(r.ko+' non conforme(s)','d'):''):'<span class="mini">Aucun contrôle</span>'; };
PX.lotLib = c => { const l=PX.lotDe(c), r=cqRes(l);
  if(r.att||r.ko) return PX.motif({t:'Libérer '+c+' sur dérogation',l:'Motif de la dérogation',info:'Contrôles '+(r.att?r.att+' en attente ':'')+(r.ko?r.ko+' non conforme(s)':'')+' : la libération exige une dérogation motivée, journalisée avec l\'utilisateur.'},m=>PX.res(PX.lotLiberer(c,m),'Lot libéré sur dérogation',c+' · '+FQ(PX.lotDe(c).qd)+' '+art(l.r).u+' disponible(s)','warn'));
  PX.confirmer({t:'Libérer le lot '+c,b:'<div class="psum"><span>'+esc(art(l.r).d)+'</span><span><b>'+FQ(l.qd)+'</b> '+art(l.r).u+'</span><span>'+cqTxt(l)+'</span></div>'+xnote('Le lot passe du dépôt Quarantaine au dépôt '+(art(l.r).type==='PF'?'Réserve (stock vendable)':'Magasin matières')+'.','i'),lib:'Libérer'},()=>PX.res(PX.lotLiberer(c),'Lot libéré',c+' · entrée en stock disponible')); };
PX.lotRej = c => { const l=PX.lotDe(c); PX.motif({t:'Rejeter le lot '+c,l:'Motif du rejet',info:FQ(l.qd)+' '+art(l.r).u+' seront détruit(s) et comptabilisé(s) en rebut.',opts:['Contrôle non conforme','DLC dépassée','Contamination','Emballage endommagé','Autre']},m=>PX.res(PX.lotRejeter(c,l.qd,m),'Lot rejeté',c+' · '+m,'warn')); };
PX.lotRet = c => { const l=PX.lotDe(c); PX.motif({t:'Retoucher le lot '+c,l:'Opération de retouche',info:FQ(l.qd)+' '+art(l.r).u+' renvoyé(s) en retouche.',opts:['Ré-étiquetage','Re-conditionnement','Tri à 100 %','Recuisson','Autre']},m=>PX.res(PX.lotRetouche(c,l.qd,m),'Lot en retouche',c+' · '+m)); };
PX.lotRetFin = c => { const l=PX.lotDe(c); PX.res(PX.retoucheFin(c,l.qret),'Retouche terminée',c+' · de nouveau en quarantaine pour contrôle'); };
PX.lotBloq = () => { PR.lb={lot:'',motif:''}; modal('pr-lotb'); };
xmodal('pr-lotb',()=>({s:'m',t:'Mettre un lot en quarantaine',b:U.f('Lot',U.sel([['','Choisir…']].concat(PR.lots.filter(l=>l.qd>0&&PX.LOT_OK.includes(l.st)).map(l=>[l.lot,l.lot+' · '+art(l.r).d+' · '+FQ(l.qd)+' '+art(l.r).u])),PR.lb.lot,'X.prod.lb.lot=this.value','100%'),1)
  +U.f('Motif',U.in(PR.lb.motif,'X.prod.lb.motif=this.value',{ph:'ex. suspicion de contamination, réclamation client'}),1),f:xpied(1,'PX.lotBloqOk()','Bloquer le lot')}));
PX.lotBloqOk = () => { if(!PR.lb.lot) return toast('Lot obligatoire','','err'); PX.res(PX.lotQuarantaine(PR.lb.lot,PR.lb.motif),'Lot mis en quarantaine',PR.lb.lot+' · indisponible pour la production et la vente','warn'); };
xscr('/production/quarantaine','Lots en quarantaine',['Production','Qualité','Lots en quarantaine'],P,()=>{
  const Q=PR.lots.filter(l=>l.st==='Quarantaine'||l.st==='Bloqué'||l.qret>0);
  return xnote('Un lot en quarantaine est <b>exclu du stock disponible</b> (production, MRP, vente). Libération ou rejet par un utilisateur autorisé (PROD_QUALITE).','i')
   +xtable(['Lot','Article','Type','Origine','Date','>Quantité','>En retouche','Contrôles','Motif','Statut',''],Q.map(l=>{ const a=art(l.r);
     return [U.lot(l.lot),'<b>'+esc(a.d)+'</b>',xb(a.type==='PF'?'Produit fini':a.type==='SF'?'Semi-fini':'Matière',a.type==='MP'?'w':'i'),l.of?U.of(l.of):esc(l.four),l.fab||l.rec,FQ(l.qd)+' '+a.u,l.qret?FQ(l.qret):'—',cqTxt(l),'<span class="mini">'+esc(l.motif||'')+'</span>',PX.lotBadge(l.st),
       '<span class="pacts">'+(l.qret?'<button class="b b-p b-sm" onclick="PX.lotRetFin(\''+l.lot+'\')">Fin de retouche</button>':'')+(l.st==='Quarantaine'&&l.qd>0?'<button class="b b-p b-sm" onclick="PX.lotLib(\''+l.lot+'\')">Libérer</button><button class="b b-s b-sm" onclick="PX.lotRet(\''+l.lot+'\')">Retoucher</button><button class="b b-g b-sm" onclick="PX.lotRej(\''+l.lot+'\')">Rejeter</button>':'')
       +(cqRes(l).att?'<button class="b b-g b-sm" onclick="X.prod.fcq.res=\'att\';go(\'/production/controles\')">Contrôles</button>':'')+'</span>']; }),
     '<span>'+Q.length+' lot(s) bloqué(s)</span>');
},{sub:'Blocage des lots, contrôles en attente, libération, retouche ou rejet',acts:()=>xbtn('Mettre un lot en quarantaine',"PX.lotBloq()",'p')});

/* ══ LIBÉRATION DES PRODUITS ══════════════════════════════════════ */
xscr('/production/liberation','Libération des produits',['Production','Qualité','Libération des produits'],P,()=>{
  const A=PR.lots.filter(l=>l.st==='Quarantaine'&&art(l.r).type!=='MP'&&l.qd>0), H=PR.lots.filter(l=>l.lib).reverse();
  const ck=(ok,l)=>'<div class="mini" style="color:'+(ok?'var(--ok)':'var(--danger)')+'">'+(ok?'✓':'✗')+' '+l+'</div>';
  return xnote('Les produits finis déclarés entrent en <b>quarantaine</b> (paramètre « libération qualité obligatoire »). La libération vérifie les contrôles du plan, la déclaration validée et la DLC, puis transfère le lot en stock vendable.','i')
   +xcard('Lots à libérer ('+A.length+')',A.length?xtable(['Lot','Produit','OF','Fabrication','DLC','>Quantité','Vérifications',''],A.map(l=>{ const r=cqRes(l), d=PR.decl.find(x=>x.lotPF===l.lot), ok=r.n>0&&!r.att&&!r.ko, ca=PX.cqLot(l.lot).find(x=>['En attente','À contrôler'].includes(x.res));
      return [U.lot(l.lot),'<b>'+esc(art(l.r).d)+'</b>',l.of?U.of(l.of):'—',l.fab||l.rec,l.dlc||'—',FQ(l.qd)+' '+art(l.r).u,ck(r.n>0&&!r.att,'Contrôles réalisés ('+r.ok+'/'+r.n+')')+ck(!r.ko,'Aucun contrôle non conforme')+ck(!d||d.st==='Validée','Déclaration '+(d?d.n:'')+' validée')+ck(!!l.dlc,'DLC renseignée'),
        '<span class="pacts">'+(ca?'<button class="b b-s b-sm" onclick="PX.cqSaisie(\''+ca.id+'\')">Saisir le contrôle</button>':'')+'<button class="b b-'+(ok?'p':'g')+' b-sm" onclick="PX.lotLib(\''+l.lot+'\')">'+(ok?'Libérer':'Libérer sur dérogation')+'</button></span>']; })):U.empty('Aucun produit en attente de libération.'),'c12')
   +'<div style="height:14px"></div>'
   +xcard('Historique des libérations',xtable(['Lot','Produit','>Quantité','Libéré le','Par','Dérogation'],H.map(l=>[U.lot(l.lot),esc(art(l.r).d),FQ(l.qi),esc(l.lib.h),esc(l.lib.u),l.lib.derog?'<span style="color:var(--warn)">'+esc(l.lib.derog)+'</span>':'—'])),'c12');
},{sub:'Contrôles, déclaration et DLC vérifiés avant mise à disposition · libération ou dérogation motivée'});

/* ══ BONS / DÉCLARATIONS DE FABRICATION ═══════════════════════════ */
xscr('/production/bons','Bons et déclarations de fabrication',['Production','Analyse','Bons / déclarations'],P,()=>{
  const D=PR.decl.filter(d=>d.st!=='Brouillon');
  return xnote('Le bon de fabrication devient un <b>document de déclaration d\'exécution</b> : un OF peut en recevoir plusieurs (déclarations partielles). Un document validé est immuable ; la correction se fait par contrepassation.','i')
   +xtable(['N° document','OF','Produit','Op.','>Qté entrée','>Rebuts','>Coût total','>Coût unitaire','Lot','Date','Déclarant / validateur','Statut',''],D.map(d=>{ const o=ofDe(d.of), fin=d.op===PX.lastOp(o);
     return ['<span class="mono">'+d.n+'</span>'+(d.st==='Annulée'?'<div class="mini">contrepassé par '+esc(d.cp)+'</div>':''),U.of(d.of),esc(nomDe(o).pf),d.op+(fin?'':' <span class="mini">temps</span>'),FQ(d.qc),FQ(d.qr),F(d.cout.tot),d.qc?F(d.cout.tot/d.qc):'—',U.lot(d.lotPF),d.date,esc(d.opr)+' / '+esc(d.val||'—'),xb(d.st,d.st==='Validée'?'o':'d'),
       '<button class="b b-g b-sm" onclick="modal(\'pr-declv\',\''+d.n+'\')">Voir</button>']; }),'<span>'+D.length+' document(s)</span>')
   +'<div style="height:14px"></div>'
   +xcard('Bons de fabrication historiques (version 1.0)',xtable(['N° bon','Ordre','Produit fini','>Qté entrée','>Frais engagés','>Coût de revient unitaire','Date','Utilisateur','Déclaration liée'],X.bf.map(b=>['<span class="mono">'+b.n+'</span>',ofDe(b.of)?U.of(b.of):b.of,'<b>'+esc(X.nom[b.nom].pf)+'</b>',FQ(b.q),F(b.frais),F(b.cc),b.d,esc(b.u),b.decl?'<span class="mono">'+b.decl+'</span>':'—'])),'c12');
},{sub:'Documents de déclaration : consommations, productions, lots, temps, frais, coûts · bons historiques conservés',acts:()=>xbtn('Exporter',"PX.exporter('Excel','Bons de fabrication')")});

/* ══ RENDEMENT ════════════════════════════════════════════════════ */
function agreg(cle){ const m={}; PR.decl.filter(d=>d.st==='Validée').forEach(d=>{ const o=ofDe(d.of); if(d.op!==PX.lastOp(o)) return; const k=cle(d,o); const e=m[k]=m[k]||{qp:0,qc:0,qr:0,qt:0,th:0,re:0,n:0,t:0};
  e.qp+=d.qp; e.qc+=d.qc; e.qr+=d.qr; e.qt+=d.qt; e.n++; e.t+=d.tPrep+d.tFab; d.cons.forEach(l=>{ e.th+=l.qth*l.cu; e.re+=l.qre*l.cu; }); }); return m; }
xscr('/production/rendement','Rendement',['Production','Analyse','Rendement'],P,()=>{
  const ofs=X.of.filter(o=>o.qp>0), parP=agreg((d,o)=>nomDe(o).ref), parO=agreg(d=>d.opr), parPo=agreg(d=>d.poste), parOF=agreg(d=>d.of);
  const tot=Object.values(parP).reduce((s,e)=>({qp:s.qp+e.qp,qc:s.qc+e.qc,th:s.th+e.th,re:s.re+e.re}),{qp:0,qc:0,th:0,re:0});
  const ligne=(l,e,std)=>[l,FQ(e.qp),FQ(e.qc),'<b>'+FQ(Math.round(U.pct(e.qc,e.qp)*10)/10)+' %</b>'+(std?' <span class="mini">std '+std+' %</span>':''),'<b>'+FQ(Math.round(U.pct(e.th,e.re)*10)/10)+' %</b>',e.qc?FQ(Math.round(e.t/e.qc*100)/100)+' min':'—'];
  const sous=ofs.filter(o=>U.pct(o.qc,o.qp)<nomDe(o).rdt);
  return xgrid(U.kpi('Rendement production',FQ(Math.round(U.pct(tot.qc,tot.qp)*10)/10),'%','conformes / produits')+U.kpi('Rendement matière',FQ(Math.round(U.pct(tot.th,tot.re)*10)/10),'%','théorique / réel (valeur)')
     +U.kpi('OF analysés',ofs.length,'','avec production déclarée')+U.kpi('Sous le standard',sous.length,'','OF sous le rendement de nomenclature','',sous.length?'w':'o'))
   +'<div style="height:14px"></div>'
   +xgrid(xcard('Par produit',xtable(['Produit','>Produit','>Conforme','>Rendement prod.','>Rendement matière','>Temps / unité'],Object.keys(parP).map(r=>ligne('<b>'+esc(art(r).d)+'</b>',parP[r],(X.nom[PX.nomIdx(r)]||{}).rdt))),'c6')
     +xcard('Rendement de production par produit',U.hbars(Object.keys(parP).map(r=>({l:art(r).d,v:Math.round(U.pct(parP[r].qc,parP[r].qp)*10)/10,c:U.cProd(r)})),{u:'%'}),'c6'))
   +'<div style="height:14px"></div>'
   +xcard('Par OF',xtable(['OF','Produit','Statut','>Prévu','>Produit','>Conforme','>Rebut','>Rendement','Standard','>Rendement matière'],ofs.map(o=>{ const e=parOF[o.n]||{th:0,re:0}, r=U.pct(o.qc,o.qp), std=nomDe(o).rdt;
     return [U.of(o.n),esc(nomDe(o).pf),U.st(o.st),FQ(o.q),FQ(o.qp),FQ(o.qc),FQ(o.qr),'<b style="color:'+(r<std-PR.par.seuilRdt?'var(--danger)':r<std?'var(--warn)':'var(--ok)')+'">'+FQ(Math.round(r*10)/10)+' %</b>',std+' %',e.re?FQ(Math.round(U.pct(e.th,e.re)*10)/10)+' %':'—']; })),'c12')
   +'<div style="height:14px"></div>'
   +xgrid(xcard('Par opérateur',xtable(['Opérateur','>Produit','>Conforme','>Rendement','>Rdt matière','>Temps / unité'],Object.keys(parO).map(k=>ligne(esc(k),parO[k]))),'c6')
     +xcard('Par poste',xtable(['Poste','>Produit','>Conforme','>Rendement','>Rdt matière','>Temps / unité'],Object.keys(parPo).map(k=>ligne(esc((PX.posteDe(k)||{n:k}).n),parPo[k]))),'c6'));
},{sub:'Rendement de production (conformes / produits) et rendement matière (théorique / réel) par produit, OF, opérateur et poste'});

/* ══ REBUTS ═══════════════════════════════════════════════════════ */
xscr('/production/rebuts','Rebuts',['Production','Analyse','Rebuts'],P,()=>{
  const D=PR.decl.filter(d=>d.st==='Validée'&&d.qr>0), cause={}, prod={}, opr={}, poste={};
  D.forEach(d=>{ const o=ofDe(d.of); [[cause,d.motifRebut||'Non précisé'],[prod,nomDe(o).ref],[opr,d.opr],[poste,d.poste]].forEach(([m,k])=>{ m[k]=(m[k]||0)+d.qr; }); });
  PR.lots.filter(l=>l.rej).forEach(l=>{ cause['Rejet qualité (lot)']=(cause['Rejet qualité (lot)']||0)+l.rej; prod[l.r]=(prod[l.r]||0)+l.rej; });
  const tq=PR.decl.filter(d=>d.st==='Validée'&&d.op===PX.lastOp(ofDe(d.of))).reduce((s,d)=>s+d.qp,0), tr=Object.values(cause).reduce((s,v)=>s+v,0);
  const val=D.reduce((s,d)=>s+d.qr*ofDe(d.of).estU.tot,0), tri=m=>Object.keys(m).sort((a,b)=>m[b]-m[a]);
  return xgrid(U.kpi('Quantité rebutée',FQ(tr),'','déclarations et rejets qualité','',U.pct(tr,tq)>PR.par.seuilRdt?'d':'')+U.kpi('Taux de rebut',FQ(Math.round(U.pct(tr,tq)*10)/10),'%','seuil '+PR.par.seuilRdt+' %')
     +U.kpi('Valeur des rebuts',U.fmtK(val),'Ar','au coût standard')+U.kpi('Causes distinctes',Object.keys(cause).length,'',tri(cause)[0]?'principale : '+tri(cause)[0]:''))
   +'<div style="height:14px"></div>'
   +xgrid(xcard('Rebuts par cause (Pareto)',U.hbars(tri(cause).map(k=>({l:k,v:cause[k],c:'var(--pc4)'}))),'c6')
     +xcard('Rebuts par produit',U.donut(tri(prod).map(k=>({l:art(k).d,v:prod[k],c:U.cProd(k)})),{u:'unités',titre:'Rebuts par produit'}),'c6'))
   +'<div style="height:14px"></div>'
   +xgrid(xcard('Par opérateur',U.hbars(tri(opr).map(k=>({l:k,v:opr[k],c:'var(--pc1)'}))),'c6')+xcard('Par poste',U.hbars(tri(poste).map(k=>({l:(PX.posteDe(k)||{n:k}).n,v:poste[k],c:'var(--pc3)'}))),'c6'))
   +'<div style="height:14px"></div>'
   +xcard('Déclarations avec rebuts',xtable(['Déclaration','Date','OF','Produit','Cause','Opérateur','>Rebut','>Taux','>Valeur'],D.map(d=>{ const o=ofDe(d.of); return ['<span class="mono">'+d.n+'</span>',d.date,U.of(d.of),esc(nomDe(o).pf),esc(d.motifRebut||'—'),esc(d.opr),FQ(d.qr),FQ(Math.round(U.pct(d.qr,d.qp)*10)/10)+' %',F(d.qr*o.estU.tot)]; })),'c12');
},{sub:'Rebuts par cause, produit, OF, opérateur et poste · valeur au coût standard'});

/* ══ COÛTS DE PRODUCTION ══════════════════════════════════════════ */
const K=[['mat','Matières'],['mo','Main-d\'œuvre'],['mach','Machine'],['fd','Frais directs'],['fi','Frais indirects'],['tot','Coût total']];
xmodal('pr-cout',n=>{ const o=ofDe(n), re=PX.coutReel(o), pv=PX.coutPrevu(o,o.qp), D=PR.decl.filter(d=>d.of===n&&d.st==='Validée');
  return {s:'xl',t:'Détail du calcul de coût · '+n,b:xnote('<b>Matières</b> = Σ quantité consommée × coût de valorisation · <b>Main-d\'œuvre</b> = (préparation + fabrication) / 60 × taux du poste × opérateurs · <b>Machine</b> = temps machine / 60 × taux machine · <b>Frais directs</b> = frais de nomenclature × quantité · <b>Frais indirects</b> = '+PR.par.fiTaux+' % des coûts '+(PR.par.fiCle==='direct'?'directs':'de conversion')+' · <b>Coût unitaire</b> = total ÷ quantité conforme (rebuts '+(PR.par.rebuts==='absorbes'?'absorbés':'isolés')+').','i')
   +xtable(['Déclaration','Date','>Qté','>Matières','>MO','>Machine','>Frais dir.','>Frais ind.','>Total'],D.map(d=>['<span class="mono">'+d.n+'</span>',d.date,FQ(d.qp),F(d.cout.mat),F(d.cout.mo),F(d.cout.mach),F(d.cout.fd),F(d.cout.fi),'<b>'+F(d.cout.tot)+'</b>'])
     .concat(PR.ret.filter(x=>x.of===n).map(x=>['<span class="mono">'+x.n+'</span>',x.date,'<span class="mini">retour</span>','−'+F(x.q*x.cu),'','','','','−'+F(x.q*x.cu)])),
     '<span>Réel <b>'+U.ar(re.tot)+'</b></span><span>Prévu au prorata <b>'+U.ar(pv.tot)+'</b></span><span>Coût unitaire réel <b>'+(o.qc?U.ar(re.tot/o.qc):'—')+'</b> · standard '+U.ar(o.estU.tot)+'</span>')
   +'<div class="ch" style="margin-top:10px"><h3>Matières consommées</h3></div>'+xtable(['Matière','>Théorique','>Réelle','>Coût unitaire','>Valeur'],PX.besoins(o).map(b=>{ const re_=D.reduce((s,d)=>s+d.cons.filter(l=>l.r===b.c.r).reduce((x,l)=>x+l.qre,0),0), th=D.reduce((s,d)=>s+d.cons.filter(l=>l.r===b.c.r).reduce((x,l)=>x+l.qth,0),0);
     return [esc(b.a.d),FQ(R3(th)),FQ(R3(re_)),F(b.cu),F(re_*b.cu)]; })),
   f:'<button class="b b-s" onclick="closeModal()">Fermer</button><div class="sp"><button class="b b-s" onclick="PX.exporter(\'Excel\',\'Coût '+n+'\')">Excel</button><button class="b b-p" onclick="PX.ouvrirOF(\''+n+'\')">Ouvrir l\'OF</button></div>'}; });
xscr('/production/couts','Coûts de production',['Production','Analyse','Coûts de production'],P,()=>{
  const L=X.of.filter(o=>o.qp>0), T={pv:PX.Z(),re:PX.Z()}; L.forEach(o=>{ const re=PX.coutReel(o), pv=PX.coutPrevu(o,o.qp); K.forEach(k=>{ T.pv[k[0]]+=pv[k[0]]; T.re[k[0]]+=re[k[0]]; }); });
  const ec=T.re.tot-T.pv.tot, qc=L.reduce((s,o)=>s+o.qc,0), bad=Math.abs(U.pct(ec,T.pv.tot))>PR.par.seuilCout;
  const lab=[], S=[{n:'Prévu',c:'var(--pc2)',v:[]},{n:'Réel',c:'var(--pc1)',v:[]}]; L.forEach(o=>{ lab.push(o.n.slice(-4)); S[0].v.push(Math.round(PX.coutPrevu(o,o.qp).tot)); S[1].v.push(Math.round(PX.coutReel(o).tot)); });
  const ev=[], EV=[]; ['ART-03001','ART-03003'].forEach(r=>{ const v=[]; for(let k=2;k<=7;k++){ let q=0,c=0; PR.histo.forEach(h=>{ if(h.r===r&&new Date(h.d*864e5).getUTCMonth()===k){ q+=h.q; c+=h.q*h.cu; } }); PR.decl.forEach(d=>{ const o=ofDe(d.of); if(d.st==='Validée'&&nomDe(o).ref===r&&d.op===PX.lastOp(o)&&new Date(dn(d.date)*864e5).getUTCMonth()===k){ q+=d.qc; c+=d.cout.tot; } }); v.push(q?Math.round(c/q):null); }
    EV.push({n:art(r).d,c:U.cProd(r),v:v}); }); for(let k=2;k<=7;k++) ev.push(MOIS[k]);
  return xgrid(U.kpi('Coût matières',U.fmtK(T.re.mat),'Ar','prévu '+U.fmtK(T.pv.mat)+' · '+U.fp(U.pct(T.re.mat-T.pv.mat,T.pv.mat)))
     +U.kpi('Main-d\'œuvre + machine',U.fmtK(T.re.mo+T.re.mach),'Ar','prévu '+U.fmtK(T.pv.mo+T.pv.mach)+' · '+U.fp(U.pct(T.re.mo+T.re.mach-T.pv.mo-T.pv.mach,T.pv.mo+T.pv.mach)))
     +U.kpi('Coût total réel',U.fmtK(T.re.tot),'Ar','écart '+(ec>0?'+':'')+U.fmtK(ec)+' Ar','',bad?'d':'')
     +U.kpi('Taux d\'écart',U.fp(U.pct(ec,T.pv.tot)),'','coût unitaire moyen '+(qc?F(T.re.tot/qc):'—')+' Ar','',bad?'d':'o'))
   +'<div style="height:14px"></div>'
   +xgrid(xcard('Prévisionnel vs réel par OF',U.barsV(lab,S,{u:'Ar',h:240,w:720,titre:'Coût prévu et réel par OF'}),'c8')
     +xcard('Écart par composante',U.hbars(K.slice(0,5).map(k=>({l:k[1],v:Math.round(U.pct(T.re[k[0]]-T.pv[k[0]],T.pv[k[0]])*10)/10,s:(T.re[k[0]]-T.pv[k[0]]>0?'+':'')+U.fmtK(T.re[k[0]]-T.pv[k[0]])+' Ar',c:Math.abs(U.pct(T.re[k[0]]-T.pv[k[0]],T.pv[k[0]]))>PR.par.seuilCout?'var(--danger)':'var(--pc3)'})),{fmt:v=>U.fp(v)}),'c4'))
   +'<div style="height:14px"></div>'
   +xgrid(xcard('Évolution du coût de revient unitaire',U.lines(ev,EV,{u:'Ar',zero:false,h:220,w:640}),'c6')
     +xcard('Synthèse par composante',xtable(['Composante','>Prévu','>Réel','>Écart','>Taux'],K.map(k=>[k[1]==='Coût total'?'<b>'+k[1]+'</b>':k[1],F(T.pv[k[0]]),'<b>'+F(T.re[k[0]])+'</b>',(T.re[k[0]]-T.pv[k[0]]>0?'+':'')+F(T.re[k[0]]-T.pv[k[0]]),U.ecart(U.pct(T.re[k[0]]-T.pv[k[0]],T.pv[k[0]]),PR.par.seuilCout)])),'c6'))
   +'<div style="height:14px"></div>'
   +xcard('Coût par OF',xtable(['OF','Produit','Statut','>Qté conforme','>Matières','>MO','>Machine','>Frais','>Coût total','>Prévu','>Écart','>Coût unitaire',''],L.map(o=>{ const re=PX.coutReel(o), pv=PX.coutPrevu(o,o.qp);
     return [U.of(o.n),esc(nomDe(o).pf),U.st(o.st),FQ(o.qc),F(re.mat),F(re.mo),F(re.mach),F(re.fd+re.fi),'<b>'+F(re.tot)+'</b>',F(pv.tot),U.ecart(U.pct(re.tot-pv.tot,pv.tot),PR.par.seuilCout),o.qc?F(re.tot/o.qc):'—','<button class="b b-g b-sm" onclick="modal(\'pr-cout\',\''+o.n+'\')">Détail</button>']; })),'c12');
},{sub:'Coût estimé vs réel : matières, main-d\'œuvre, machine, frais directs et indirects · coût unitaire, écarts et détail du calcul',acts:()=>xbtn('Exporter',"PX.exporter('Excel','Coûts de production')")});

/* ══ TRAÇABILITÉ ══════════════════════════════════════════════════ */
PR.tr = {lot:'CONF-0813',sens:'asc'};
const declsConso = c => PR.decl.filter(d=>d.st==='Validée'&&d.cons.some(l=>l.lot===c));
function amont(c,prof,acc){ const d=PR.decl.find(x=>x.lotPF===c&&x.st==='Validée'); if(!d||prof>4) return acc;
  acc.push({lot:c,d:d,prof:prof}); d.cons.forEach(l=>{ const L=PX.lotDe(l.lot); if(L&&art(L.r).type==='SF') amont(L.lot,prof+1,acc); }); return acc; }
function aval(c,prof,acc){ if(prof>4) return acc; declsConso(c).forEach(d=>{ acc.push({src:c,d:d,prof:prof}); if(d.lotPF) aval(d.lotPF,prof+1,acc); }); return acc; }
const noeud = (t,b,m,on,fn) => '<div class="pfn'+(on?' on':'')+(fn?' lk':'')+'"'+(fn?' onclick="'+fn+'"':'')+'><span class="pfh">'+t+'</span><b>'+b+'</b>'+(m?'<span class="mini">'+m+'</span>':'')+'</div>';
const col = (h,items) => '<div class="pfc"><div class="pfh" style="text-align:center">'+h+'</div>'+(items.length?items.join(''):'<span class="mini" style="text-align:center">—</span>')+'</div>';
const fl = '<div class="pfa">→</div>';
function graphe(){ const c=PR.tr.lot, L=PX.lotDe(c); if(!L) return U.empty('Lot introuvable');
  const lotN=(l,on)=>{ const x=PX.lotDe(l)||{r:'',qi:0}; return noeud('Lot '+(art(x.r).type==='MP'?'matière':art(x.r).type==='SF'?'semi-fini':'produit fini'),esc(l),esc(art(x.r).d)+' · '+FQ(x.qi)+' '+art(x.r).u+'<br>'+(art(x.r).type==='MP'?esc(x.four||'')+' · reçu '+x.rec:'fab. '+(x.fab||x.rec))+(x.dlc?' · DLC '+x.dlc:''),on,"PX.tracer('"+l+"')"); };
  let cols=[], impact=[];
  if(PR.tr.sens==='asc'){ const A=amont(c,0,[]); if(!A.length){ PR.trImpact=[]; return xnote('Lot <b>'+esc(c)+'</b> : '+(art(L.r).type==='MP'?'lot matière reçu de '+esc(L.four)+' le '+L.rec+'. Utilisez la traçabilité descendante.':'aucune déclaration rattachée (OF archivé).'),'i')+'<div class="pfl">'+lotN(c,true)+'</div>'; }
    const cons=[], ofs=[], dec=[], pf=[], src=[];
    A.slice().reverse().forEach(a=>{ a.d.cons.forEach(l=>{ src.push(lotN(l.lot,false)); cons.push(noeud('Consommation',FQ(l.qre)+' '+art(l.r).u+' · '+esc(art(l.r).d),'lot '+esc(l.lot||'—')+' → '+a.d.n)); });
      ofs.push(noeud('Ordre de fabrication',a.d.of,esc(nomDe(ofDe(a.d.of)).pf)+' · '+ofDe(a.d.of).st,false,"PX.ouvrirOF('"+a.d.of+"')"));
      dec.push(noeud('Déclaration',a.d.n,a.d.date+' · '+FQ(a.d.qc)+' conforme(s) · '+esc(a.d.opr),false,"modal('pr-declv','"+a.d.n+"')")); pf.push(lotN(a.lot,a.lot===c)); });
    const liv=PR.livr.filter(x=>x.lot===c).map(x=>noeud('Livraison client',esc(x.cl),x.doc+' · '+x.d+' · '+FQ(x.q)));
    cols=[col('Lots matières et fournisseurs',src),col('Consommations',cons),col('Ordres de fabrication',ofs),col('Déclarations',dec),col('Lots produits',pf),col('Clients livrés',liv)]; impact=[c]; }
  else { const V=aval(c,0,[]), dec=[], ofs=[], pf=[], cons=[];
    V.forEach(v=>{ const l=v.d.cons.find(x=>x.lot===v.src); cons.push(noeud('Consommation',FQ(l.qre)+' '+art(l.r).u,'lot '+esc(v.src)+' → '+v.d.n)); ofs.push(noeud('Ordre de fabrication',v.d.of,esc(nomDe(ofDe(v.d.of)).pf),false,"PX.ouvrirOF('"+v.d.of+"')"));
      dec.push(noeud('Déclaration',v.d.n,v.d.date+' · '+FQ(v.d.qc)+' conforme(s)',false,"modal('pr-declv','"+v.d.n+"')")); if(v.d.lotPF){ pf.push(lotN(v.d.lotPF,false)); impact.push(v.d.lotPF); } });
    const liv=PR.livr.filter(x=>impact.includes(x.lot)).map(x=>noeud('Livraison client',esc(x.cl),x.doc+' · lot '+x.lot+' · '+FQ(x.q)));
    cols=[col('Lot recherché',[lotN(c,true)]),col('Consommations',cons),col('Ordres de fabrication',ofs),col('Déclarations',dec),col('Lots produits',pf),col('Clients livrés',liv)]; }
  PR.trImpact=impact;
  return '<div class="pfl">'+cols.join(fl)+'</div>'; }
PX.rappel = () => { const imp=(PR.trImpact||[]).filter(l=>{ const x=PX.lotDe(l); return x&&x.qd>0&&PX.LOT_OK.includes(x.st); }), liv=PR.livr.filter(x=>(PR.trImpact||[]).includes(x.lot));
  if(!imp.length) return toast('Aucun lot à bloquer','Les lots impactés sont épuisés, livrés ou déjà bloqués'+(liv.length?' · '+liv.length+' livraison(s) client à rappeler':''),'warn');
  PX.motif({t:'Rappel produit · blocage des lots',l:'Motif du rappel',info:'Lots impactés encore en stock : <b>'+imp.join(', ')+'</b>. Ils passeront en quarantaine.'+(liv.length?' Clients livrés à prévenir : '+[...new Set(liv.map(x=>x.cl))].join(', ')+'.':'')},m=>{ imp.forEach(l=>PX.lotQuarantaine(l,'Rappel produit · '+m)); PX.res('','Lots bloqués',imp.join(', ')+(liv.length?' · '+liv.length+' livraison(s) à rappeler':''),'warn'); }); };
xscr('/production/tracabilite','Traçabilité',['Production','Analyse','Traçabilité'],P,()=>{
  const t=xt('trac'), mp=PR.lots.filter(l=>art(l.r).type==='MP'), pf=PR.lots.filter(l=>art(l.r).type!=='MP');
  const rech='<div class="pfbar">'+U.f('Numéro de lot',U.sel(PR.lots.map(l=>[l.lot,l.lot+' · '+art(l.r).d]),PR.tr.lot,"X.prod.tr.lot=this.value;render()",'320px'))
    +'<div class="ptabs2">'+[['asc','Ascendante (vers les matières)'],['desc','Descendante (vers les produits et clients)']].map(s=>'<button class="'+(PR.tr.sens===s[0]?'on':'')+'" onclick="X.prod.tr.sens=\''+s[0]+'\';render()">'+s[1]+'</button>').join('')+'</div>'
    +'<span style="margin-left:auto" class="pacts"><button class="b b-s b-sm" onclick="window.print()">Imprimer l\'état de traçabilité</button><button class="b b-p b-sm" onclick="PX.rappel()">Simuler un rappel produit</button></span></div>';
  const tLot=L=>xtable(['Lot','Article','Fournisseur / origine','Réception / fabrication','DLC','>Qté initiale','>Disponible','Dépôt','Statut'],L.map(l=>[U.lot(l.lot),'<b>'+esc(art(l.r).d)+'</b>',l.of?U.of(l.of):esc(l.four),l.fab||l.rec,
    l.dlc?'<span style="'+(dn(l.dlc)-T0<=3&&l.qd>0?'color:var(--danger);font-weight:600':'')+'">'+l.dlc+'</span>':'—',FQ(l.qi)+' '+art(l.r).u,FQ(l.qd),l.dep,PX.lotBadge(l.st)]));
  return xtabs('trac',['Recherche de traçabilité','Lots de matières ('+mp.length+')','Lots produits finis et semi-finis ('+pf.length+')'])+'<div style="margin-top:12px">'
   +(t===0?rech+xcard((PR.tr.sens==='asc'?'Traçabilité ascendante':'Traçabilité descendante')+' · '+esc(PR.tr.lot),graphe(),'c12')+'<div class="mini" style="margin-top:6px">Cliquez un lot pour poursuivre la recherche, un OF ou une déclaration pour l\'ouvrir. FIFO/FEFO selon le paramétrage du stock.</div>'
    :t===1?tLot(mp):tLot(pf))+'</div>';
},{sub:'Lot matière → consommation → OF → déclaration → lot produit fini → client · traçabilité ascendante, descendante et rappel'});

/* ══ RAPPORTS ═════════════════════════════════════════════════════ */
PR.filtres = [{n:'OF en retard',f:{st:'*',at:'*',q:'',prio:'*',grp:'retard'}},{n:'Charcuterie · priorité haute',f:{st:'*',at:'AT-CHARC',q:'',prio:'Haute',grp:'*'}}];
PX.filtreSauver = () => PX.motif({t:'Sauvegarder le filtre de la liste des OF',l:'Nom du filtre',ph:'ex. OF suspendus de l\'atelier cuisson'},m=>{ PR.filtres.push({n:m,f:Object.assign({},PR.fof)}); PX.res('','Filtre sauvegardé',m); });
PX.filtreAppl = i => { PR.fof=Object.assign({},PR.filtres[i].f); go('/production/ordres'); };
PX.ficheActive = () => { const o=X.of.find(x=>PX.ACTIFS.includes(x.st))||X.of[0]; modal('pr-fiche',o.n); };
xscr('/production/rapports','Rapports et éditions',['Production','Analyse','Rapports'],P,()=>{
  const t=xt('rap'), R=[
    ['Documents','Fiche OF et fiche de lancement / picking','Composants, lots FEFO, opérations, instructions, code-barres',"PX.ficheActive()"],
    ['Documents','Bon de fabrication / déclaration partielle','Consommations, productions, lots, temps, coûts',"go('/production/bons')"],
    ['Planification','Planning par période, atelier, poste, produit et statut','Gantt, calendrier, conflits',"go('/production/planning')"],
    ['Planification','Charge des postes et capacité','Surcharges et lissage',"go('/production/charge')"],
    ['Consommations','Consommation matière prévue / réelle et écarts','Par matière, OF et lot',"go('/production/consommations')"],
    ['Performance','Rendement, pertes et rebuts','Par produit, OF, opérateur, poste et cause',"go('/production/rendement')"],
    ['Performance','Rebuts par cause (Pareto)','Valeur au coût standard',"go('/production/rebuts')"],
    ['Coûts','Coût estimé vs réel et analyse de variance','Par composante et par OF',"go('/production/couts')"],
    ['Traçabilité','État de traçabilité de lot','Ascendante, descendante, rappel',"go('/production/tracabilite')"],
    ['Stocks','État du stock en-cours (WIP)','Valeur engagée dans les OF non clôturés',"X.tab.rap=1;render()"],
    ['Audit','Historique et journal d\'audit','Utilisateur, date, document, action, avant / après, motif',"X.tab.rap=2;render()"]];
  const wip=X.of.filter(o=>PX.ACTIFS.includes(o.st)||o.st==='Terminé').map(o=>{ const eng=PX.coutReel(o).tot, sortie=o.qc*o.estU.tot; return {o:o,eng:eng,sortie:sortie,wip:Math.max(0,eng-sortie)}; });
  return xtabs('rap',['Catalogue des rapports','Stock en-cours (WIP)','Journal d\'audit ('+PR.journal.length+')','Filtres sauvegardés ('+PR.filtres.length+')'])+'<div style="margin-top:12px">'
   +(t===0?xtable(['Domaine','Rapport','Contenu',''],R.map(r=>[xb(r[0],'i'),'<b>'+r[1]+'</b>','<span class="mini">'+r[2]+'</span>','<span class="pacts"><button class="b b-p b-sm" onclick="'+r[3]+'">Consulter</button><button class="b b-g b-sm" onclick="PX.exporter(\'Excel\',\''+r[1].replace(/'/g,' ')+'\')">Excel</button><button class="b b-g b-sm" onclick="PX.exporter(\'PDF\',\''+r[1].replace(/'/g,' ')+'\')">PDF</button></span>']))
    :t===1?xnote('En-cours = coûts engagés (matières consommées, temps, frais) − valeur standard des produits conformes déjà entrés en stock.','i')+xtable(['OF','Produit','Statut','Avancement','>Coûts engagés','>Sorti en stock (std)','>Valeur en-cours'],wip.map(x=>[U.of(x.o.n),esc(nomDe(x.o).pf),U.st(x.o.st),U.prog(PX.avance(x.o)),F(x.eng),F(x.sortie),'<b>'+F(x.wip)+'</b>']),'<span>Valeur totale de l\'en-cours <b>'+U.ar(wip.reduce((s,x)=>s+x.wip,0))+'</b></span>')
    :t===2?xtable(['Date','Utilisateur','Document','Action','Détail','Avant','Après','Motif'],PR.journal.map(j=>[esc(j.h),esc(j.u),'<span class="mono">'+esc(j.doc)+'</span>','<b>'+esc(j.act)+'</b>','<span class="mini">'+esc(j.det)+'</span>',esc(j.av||'—'),esc(j.ap||'—'),esc(j.mot||'—')]),'<span>Toute action sensible est journalisée (RG-PR-09)</span>')
    :xtable(['Filtre','Critères',''],PR.filtres.map((x,i)=>['<b>'+esc(x.n)+'</b>','<span class="mini">'+Object.keys(x.f).filter(k=>x.f[k]!=='*'&&x.f[k]!=='').map(k=>k+' = '+esc(x.f[k])).join(' · ')+'</span>','<button class="b b-p b-sm" onclick="PX.filtreAppl('+i+')">Appliquer</button> <button class="b b-g b-sm" onclick="X.prod.filtres.splice('+i+',1);render()">Supprimer</button>']))+'<div style="margin-top:10px"><button class="b b-s" onclick="PX.filtreSauver()">Sauvegarder les filtres actuels de la liste des OF</button></div>')
   +'</div>';
},{sub:'Fiches et bons, planning, consommations, rendement, rebuts, coûts, traçabilité, en-cours, audit · export Excel / PDF et filtres sauvegardés'});

/* ══ MENU PRODUCTION : six sous-menus ═════════════════════════════ */
IC.ppil = '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>';
IC.pprep= '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M8 18h8"/>';
IC.pref = '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>';
IC.pexe = '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>';
IC.pqua = '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>';
IC.pana = '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>';
(function(){
  const m=NAV.find(n=>n.id==='prod'); if(!m) return;
  const G=[
    ['Pilotage','ppil',[['Tableau de bord','/production/tableau'],['Planning de production','/production/planning'],['Charge des ateliers','/production/charge']]],
    ['Préparation','pprep',[['Calcul des besoins (MRP)','/production/besoins'],['Plan de production','/production/plan'],['Propositions de fabrication','/production/prop-fab'],['Propositions d\'achat','/production/prop-achat']]],
    ['Référentiels','pref',[['Nomenclatures','/production/nomenclatures'],['Gammes de fabrication','/production/gammes'],['Postes de travail','/production/postes'],['Machines et ressources','/production/machines'],['Paramètres de production','/production/parametres']]],
    ['Exécution','pexe',[['Ordres de fabrication','/production/ordres',['/production/ordre']],['Suivi des OF','/production/suivi'],['Opérations de fabrication','/production/operations'],['Déclarations de production','/production/declarations'],['Consommations','/production/consommations'],['Retours matières','/production/retours']]],
    ['Qualité','pqua',[['Contrôles qualité','/production/controles'],['Non-conformités','/production/non-conformites'],['Lots en quarantaine','/production/quarantaine'],['Libération des produits','/production/liberation']]],
    ['Analyse','pana',[['Bons / déclarations de fabrication','/production/bons'],['Rendement','/production/rendement'],['Rebuts','/production/rebuts'],['Coûts de production','/production/couts'],['Traçabilité','/production/tracabilite'],['Rapports','/production/rapports']]]];
  m.r='/production/tableau';
  m.sub=G.map(([g,ic,items])=>{ const it=items.map(x=>[x[0],x[1],x[2]||[]]); it.forEach(x=>{ [x[1]].concat(x[2]).forEach(r=>{ if(SCR[r]) SCR[r].bc=['Production',g,x[0]]; }); });
    return [g,it[0][1],it.reduce((a,x)=>a.concat(x[1],x[2]),[]),it,ic]; });
  Object.defineProperty(SCR['/production/ordre'],'bc',{get:()=>['Production','Exécution','Ordres de fabrication',PR.cur||''],configurable:true});
})();
})();
