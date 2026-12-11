/* ══════════════════════════════════════════════════════════════════
   PRODUCTION GPAO — PILOTAGE ET PRÉPARATION
   Tableau de bord (F01), planning de production (Gantt / calendrier),
   charge des ateliers (CRP), calcul des besoins multi-niveaux (F02),
   plan de production, propositions de fabrication et d'achat.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const PR=X.prod, U=PX.ui, {dn,fd,fds,T0,ouvre,ouvres,plusOuvres,semaine,lundi,JOURS,MOIS}=PX;
const art=PX.art, nomDe=PX.nomDe, ofDe=PX.ofDe, P='STOCK_GESTION';
const prodRef = o => nomDe(o).ref;
const atProd = r => { const n=PX.nomIdx(r); return n>=0?X.nom[n].at:''; };
const PFS = () => Object.values(PR.art).filter(a=>a.type==='PF');
const iso = n => { const x=fd(n); return x.slice(6,10)+'-'+x.slice(3,5)+'-'+x.slice(0,2); };
PX.isoDe = iso;
PX.machDe('MC-ETIQ01').fin = '18/08/2026';

/* ══ TABLEAU DE BORD ══════════════════════════════════════════════ */
PR.fdb = {per:'30',at:'*',prod:'*',fam:'*',dep:'*',st:'*'};
const okProd = r => { const f=PR.fdb; return (f.prod==='*'||r===f.prod)&&(f.fam==='*'||art(r).fam===f.fam)&&(f.at==='*'||atProd(r)===f.at); };
const okOF = o => { const f=PR.fdb; return !!o&&okProd(prodRef(o))&&(f.dep==='*'||o.dep===f.dep)&&(f.st==='*'||o.st===f.st); };
function fenetre(){ const f=PR.fdb; if(f.per==='mois') return [dn('01/'+fd(T0).slice(3)),T0]; if(f.per==='tout') return [dn('01/01/2026'),T0]; return [T0-(+f.per)+1,T0]; }
/* Production prévue / réalisée par jour : historique archivé + déclarations validées + plans des OF */
function serie(d0,d1){ const m={}; for(let d=d0;d<=d1;d++) m[d]={p:0,q:0,c:0,reb:0,prod:{},at:{},cout:0};
  PR.histo.forEach(h=>{ if(h.d<d0||h.d>d1||!okProd(h.r)) return; const x=m[h.d]; x.p+=h.p; x.q+=h.q; x.c+=h.q-h.reb; x.reb+=h.reb; x.prod[h.r]=(x.prod[h.r]||0)+h.q; const a=atProd(h.r); x.at[a]=(x.at[a]||0)+h.q; x.cout+=h.q*h.cu; });
  PR.decl.forEach(d=>{ if(d.st!=='Validée') return; const o=ofDe(d.of); if(!o||d.op!==PX.lastOp(o)) return; const dd=dn(d.date); if(dd<d0||dd>d1||!okOF(o)) return;
    const r=prodRef(o), x=m[dd]; x.q+=d.qp; x.c+=d.qc; x.reb+=d.qr; x.prod[r]=(x.prod[r]||0)+d.qp; x.at[o.at]=(x.at[o.at]||0)+d.qp; x.cout+=d.cout.tot; });
  X.of.forEach(o=>{ if(['Brouillon','Annulé'].includes(o.st)||!okOF(o)) return; const a=dn(o.deb), b=Math.max(dn(o.fin),a), nj=Math.max(1,ouvres(a,b));
    for(let d=Math.max(a,d0); d<=Math.min(b,d1); d++) if(ouvre(d)) m[d].p+=o.q/nj; });
  return m; }
PX.serie = serie;
const somme = (m,k) => Object.values(m).reduce((s,x)=>s+x[k],0);
PX.listeOF = g => { PR.fof={st:'*',at:'*',q:'',prio:'*',grp:g}; go('/production/ordres'); };
function grapheProd(){ const g=xt('pdbg'), lab=[], S=[{n:'Prévu',c:'var(--pc2)',v:[]},{n:'Réalisé',c:'var(--pc1)',v:[]}];
  if(g===0){ const ds=[]; for(let d=T0-27; d<=T0; d++) if(ouvre(d)) ds.push(d); const m=serie(ds[0],T0); ds.slice(-16).forEach(d=>{ lab.push(fds(d)); S[0].v.push(Math.round(m[d].p)); S[1].v.push(Math.round(m[d].q)); }); }
  else if(g===1){ const w0=semaine(T0)-11, m=serie(lundi(w0),T0); for(let w=w0; w<=semaine(T0); w++){ let p=0,q=0; for(let d=lundi(w); d<lundi(w)+7; d++) if(m[d]){ p+=m[d].p; q+=m[d].q; } lab.push('S'+w); S[0].v.push(Math.round(p)); S[1].v.push(Math.round(q)); } }
  else { const m=serie(dn('01/03/2026'),T0); for(let k=2;k<=7;k++){ let p=0,q=0; Object.keys(m).forEach(d=>{ if(new Date(d*864e5).getUTCMonth()===k){ p+=m[d].p; q+=m[d].q; } }); lab.push(MOIS[k]); S[0].v.push(Math.round(p)); S[1].v.push(Math.round(q)); } }
  return U.tabs('pdbg',['Par jour','Par semaine','Par mois'])+U.barsV(lab,S,{u:'unités',w:960,h:260,titre:'Production prévue et réalisée'}); }
function grapheRebut(){ const w0=semaine(T0)-9, m=serie(lundi(w0),T0), lab=[], v=[];
  for(let w=w0; w<=semaine(T0); w++){ let q=0,r=0; for(let d=lundi(w); d<lundi(w)+7; d++) if(m[d]){ q+=m[d].q; r+=m[d].reb; } lab.push('S'+w); v.push(q?Math.round(r/q*1000)/10:null); }
  return U.lines(lab,[{n:'Taux de rebut',c:'var(--pc4)',v:v}],{u:'%',seuil:PR.par.seuilRdt,h:220,w:440,titre:'Taux de rebut hebdomadaire'}); }
function grapheCout(){ const lab=[], S=[]; PFS().filter(a=>okProd(a.r)).forEach(a=>{ const v=[]; for(let k=2;k<=7;k++){ let q=0,c=0; PR.histo.forEach(h=>{ if(h.r===a.r&&new Date(h.d*864e5).getUTCMonth()===k){ q+=h.q; c+=h.q*h.cu; } });
    PR.decl.forEach(d=>{ const o=ofDe(d.of); if(d.st==='Validée'&&o&&prodRef(o)===a.r&&d.op===PX.lastOp(o)&&new Date(dn(d.date)*864e5).getUTCMonth()===k){ q+=d.qc; c+=d.cout.tot; } }); v.push(q?Math.round(c/q):null); }
    S.push({n:a.d,c:U.cProd(a.r),v:v}); }); for(let k=2;k<=7;k++) lab.push(MOIS[k]);
  return U.lines(lab,S,{u:'Ar',zero:false,h:240,w:700,titre:'Coût de revient unitaire réel'}); }
function grapheConso(d0,d1){ const m={}; PR.decl.filter(d=>d.st==='Validée'&&dn(d.date)>=d0&&dn(d.date)<=d1&&okOF(ofDe(d.of))).forEach(d=>d.cons.forEach(l=>{ const k=l.r; m[k]=m[k]||{th:0,re:0}; m[k].th+=l.qth*l.cu; m[k].re+=l.qre*l.cu; }));
  const L=Object.keys(m).sort((a,b)=>m[b].re-m[a].re).slice(0,6);
  if(!L.length) return U.empty('Aucune consommation déclarée sur la période');
  return U.barsV(L.map(r=>art(r).d.replace(/ \(.*\)/,'').slice(0,14)),[{n:'Théorique',c:'var(--pc2)',v:L.map(r=>Math.round(m[r].th))},{n:'Réelle',c:'var(--pc1)',v:L.map(r=>Math.round(m[r].re))}],{u:'Ar',h:240,w:700,maxLab:6,titre:'Consommation matière'}); }
function chargeSemaine(){ const d0=lundi(semaine(T0)), d1=d0+6, ch=PX.charge(d0,d1);
  return U.hbars(PR.postes.map(p=>{ let h=0,c=0; for(let d=d0;d<=d1;d++) if(ouvre(d)){ h+=ch[p.c][d]; c+=PX.capJour(p.c); } const pc=c?h/c*100:0; return {l:p.n,s:FQ(Math.round(h))+' h / '+FQ(c)+' h',v:Math.round(pc),c:pc>100?'var(--danger)':pc>85?'var(--warn)':'var(--pc3)'}; }),{u:'%'}); }
xscr('/production/tableau','Tableau de bord Production',['Production','Pilotage','Tableau de bord'],P,()=>{
  const f=PR.fdb, [d0,d1]=fenetre(), m=serie(d0,d1), L=X.of.filter(okOF);
  const q=somme(m,'q'), c=somme(m,'c'), reb=somme(m,'reb');
  const D=PR.decl.filter(d=>d.st==='Validée'&&dn(d.date)>=d0&&dn(d.date)<=d1&&okOF(ofDe(d.of)));
  let th=0,re=0,pv=0,rl=0; D.forEach(d=>{ d.cons.forEach(l=>{ th+=l.qth; re+=l.qre; }); const o=ofDe(d.of); if(d.op===PX.lastOp(o)) pv+=o.estU.tot*d.qp; rl+=d.cout.tot; });
  const ec=rl-pv, aF=PX.alertes().filter(a=>!a.of||okOF(ofDe(a.of)));
  const nPl=L.filter(o=>PX.PREP.includes(o.st)).length, nEc=L.filter(o=>PX.ACTIFS.includes(o.st)).length, nRt=L.filter(PX.enRetard).length, nTe=L.filter(o=>(o.st==='Terminé'||o.st==='Clôturé')&&dn(o.fin)>=d0).length;
  const aProd=L.filter(o=>!PX.FINIS.includes(o.st)&&o.st!=='Brouillon').reduce((s,o)=>s+PX.reste(o),0);
  const filtres='<div class="pfbar">'
    +U.f('Période',U.sel([['7','7 derniers jours'],['30','30 derniers jours'],['mois','Mois en cours'],['90','90 derniers jours'],['tout','Depuis le 1er janvier']],f.per,"X.prod.fdb.per=this.value;render()"))
    +U.f('Atelier',U.sel([['*','Tous les ateliers']].concat(PR.ateliers.map(a=>[a.c,a.n])),f.at,"X.prod.fdb.at=this.value;render()"))
    +U.f('Produit',U.sel([['*','Tous les produits']].concat(PFS().map(a=>[a.r,a.d])),f.prod,"X.prod.fdb.prod=this.value;render()"))
    +U.f('Famille',U.sel([['*','Toutes les familles']].concat([...new Set(PFS().map(a=>a.fam))]),f.fam,"X.prod.fdb.fam=this.value;render()"))
    +U.f('Dépôt de réception',U.sel([['*','Tous les dépôts']].concat(PR.depots),f.dep,"X.prod.fdb.dep=this.value;render()"))
    +U.f('Statut OF',U.sel([['*','Tous les statuts']].concat(PX.ST_OF),f.st,"X.prod.fdb.st=this.value;render()"))
    +'<button class="b b-s" onclick="X.prod.fdb={per:\'30\',at:\'*\',prod:\'*\',fam:\'*\',dep:\'*\',st:\'*\'};render()">Réinitialiser</button></div>';
  const enCours=L.filter(o=>PX.ACTIFS.includes(o.st)||o.st==='Terminé').slice(0,6);
  return filtres
   +xgrid(U.kpi('OF planifiés',nPl,'','à lancer · '+L.filter(o=>o.st==='Brouillon').length+' brouillon(s)',"PX.listeOF('prep')")
     +U.kpi('OF en cours',nEc,'',L.filter(o=>o.st==='Suspendu').length+' suspendu(s)',"PX.listeOF('actifs')")
     +U.kpi('OF en retard',nRt,'','date de fin dépassée',"PX.listeOF('retard')",nRt?'d':'')
     +U.kpi('OF terminés',nTe,'','sur la période',"PX.listeOF('finis')",'o')
     +U.kpi('Quantité à produire',F(aProd),'U / kg','reste des OF ouverts',"PX.listeOF('ouverts')")
     +U.kpi('Quantité produite',F(q),'U / kg','du '+fds(d0)+' au '+fds(d1),"go('/production/declarations')")
     +U.kpi('Quantité conforme',F(c),'U / kg',FQ(Math.round(U.pct(c,q)*10)/10)+' % de la production',"go('/production/declarations')",'o')
     +U.kpi('Quantité rebutée',F(reb),'U / kg',FQ(Math.round(U.pct(reb,q)*10)/10)+' % · seuil '+PR.par.seuilRdt+' %',"go('/production/rebuts')",U.pct(reb,q)>PR.par.seuilRdt?'d':'')
     +U.kpi('Taux de rendement matière',FQ(Math.round(U.pct(th,re)*10)/10),'%','consommation théorique / réelle',"go('/production/rendement')")
     +U.kpi('Taux de conformité',FQ(Math.round(U.pct(c,q)*10)/10),'%',PR.cq.filter(x=>x.res==='Non conforme').length+' contrôle(s) non conforme(s)',"go('/production/controles')")
     +U.kpi('Coût de production prévu',U.fmtK(pv),'Ar','standard × quantités déclarées',"go('/production/couts')")
     +U.kpi('Coût réel · écart',U.fmtK(rl),'Ar','écart '+(ec>0?'+':'')+U.fmtK(ec)+' Ar ('+U.fp(U.pct(ec,pv))+')',"go('/production/couts')",Math.abs(U.pct(ec,pv))>PR.par.seuilCout?'w':''))
   +'<div style="height:16px"></div>'
   +xgrid(xcard('Production prévue et réalisée',grapheProd(),'c8')
     +xcard('Alertes ('+aF.length+')','<div style="max-height:330px;overflow:auto">'+U.alertes(aF)+'</div>','c4'))
   +'<div style="height:16px"></div>'
   +xgrid(xcard('Production par produit',U.donut(PFS().map(a=>({l:a.d,v:Object.values(m).reduce((s,x)=>s+(x.prod[a.r]||0),0),c:U.cProd(a.r)})),{u:'unités',titre:'Production par produit'}),'c4')
     +xcard('Production par atelier',U.hbars(PR.ateliers.map(a=>({l:a.n,v:Object.values(m).reduce((s,x)=>s+(x.at[a.c]||0),0),c:U.cAt(a.c)})).filter(x=>x.v>0),{u:'U'}),'c4')
     +xcard('Taux de rebut',grapheRebut(),'c4'))
   +'<div style="height:16px"></div>'
   +xgrid(xcard('Consommation matière (valeur)',grapheConso(d0,d1),'c6','<button class="b b-g b-sm" onclick="go(\'/production/consommations\')">Détail ›</button>')
     +xcard('Évolution du coût de production',grapheCout(),'c6','<button class="b b-g b-sm" onclick="go(\'/production/couts\')">Détail ›</button>'))
   +'<div style="height:16px"></div>'
   +xgrid(xcard('Charge des postes · semaine '+semaine(T0),chargeSemaine(),'c6','<button class="b b-g b-sm" onclick="go(\'/production/charge\')">Charge ›</button>')
     +xcard('OF en cours d\'exécution',xtable(['OF','Produit','Statut','Avancement'],enCours.map(o=>[U.of(o.n),esc(nomDe(o).pf),U.st(o.st)+(PX.enRetard(o)?' '+xb('Retard','d'):''),U.prog(PX.avance(o))])),'c6','<button class="b b-g b-sm" onclick="go(\'/production/suivi\')">Suivi ›</button>'));
},{sub:'Indicateurs recalculés à partir des OF, déclarations, contrôles et coûts simulés · chaque indicateur ouvre la liste correspondante',
   acts:()=>xbtn('Planning',"go('/production/planning')")+' '+xbtn('Nouvel ordre de fabrication',"PX.nouvelOF()",'p')});

/* ══ PLANNING DE PRODUCTION ═══════════════════════════════════════ */
PR.pl = {vue:'gantt',ech:'mois',grp:'of',d0:lundi(semaine(T0))-7,at:'*'};
const CW = () => PR.pl.ech==='sem'?96:34;
const NJ = () => PR.pl.ech==='sem'?7:35;
const LANE = 36;
/* Conflits d'un OF : retard, surcharge d'un poste utilisé, machine indisponible */
function conflits(o,ch){ const out=[]; if(PX.enRetard(o)) out.push('En retard (fin '+o.fin+')');
  if(!PX.FINIS.includes(o.st)){ const a=dn(o.deb), b=dn(o.fin);
    o.snap.ops.forEach(op=>{ const st=(o.ops.find(p=>p.n===op.n)||{}).st; if(st==='Terminé') return;
      for(let d=a;d<=b;d++){ const v=ch&&ch[op.poste]&&ch[op.poste][d]; if(v!=null&&v>PX.capJour(op.poste)+1e-6&&ouvre(d)){ out.push('Surcharge '+PX.posteDe(op.poste).n+' le '+fds(d)); break; } }
      const m=PX.machDe(op.mach); if(m&&m.st!=='Disponible'&&(!m.fin||dn(m.fin)>=a)) out.push(m.n+' '+m.st.toLowerCase()+(m.fin?' jusqu\'au '+m.fin.slice(0,5):'')); });
    if(o.st==='Attente matières') out.push('Matières manquantes'); }
  return [...new Set(out)]; }
PX.conflits = conflits;
function lanes(items){ const ends=[]; items.sort((x,y)=>x.a-y.a).forEach(it=>{ let k=ends.findIndex(e=>e<it.a); if(k<0){ k=ends.length; ends.push(0); } ends[k]=it.b; it.lane=k; }); return Math.max(1,ends.length); }
function barre(o,a,b,lane,d0,d1,ch,op){ const cw=CW(), x=(Math.max(a,d0)-d0)*cw+2, w=(Math.min(b,d1)-Math.max(a,d0)+1)*cw-4, cf=conflits(o,ch), N=nomDe(o), drag=!PX.FINIS.includes(o.st);
  const lib=PR.pl.ech==='sem'?o.n+' · '+esc(N.pf)+'<small>'+FQ(o.q)+' '+N.u+' · '+o.st+' · '+o.prio+'</small>':o.n+'<small>'+esc(N.pf.slice(0,22))+' · '+FQ(o.q)+'</small>';
  return '<div class="pgb'+(cf.length?' cf':'')+'" style="left:'+x+'px;width:'+Math.max(10,w)+'px;top:'+(6+lane*LANE)+'px;background:'+U.cSt(o.st)+(o.st==='Brouillon'?';background-image:repeating-linear-gradient(45deg,transparent 0 6px,rgba(255,255,255,.22) 6px 12px)':'')+'"'
   +(drag?' draggable="true" ondragstart="PX.plDrag(event,\''+o.n+'\','+(op?op.n:'null')+','+Math.max(0,d0-a)+')"':'')+' onclick="PX.plEdit(\''+o.n+'\')"'
   +' title="'+esc(o.n+' · '+N.pf+' · '+FQ(o.q)+' '+N.u+'\nDu '+o.deb+' au '+o.fin+' · '+o.st+' · priorité '+o.prio+(op?'\nOpération '+op.n+' '+op.d:'')+(cf.length?'\n⚠ '+cf.join('\n⚠ '):''))+'">'+lib+'</div>'; }
function entete(d0,d1){ const cw=CW(); let h='<div class="pgr pgx" style="min-height:34px"><div class="pgl"><b>'+(PR.pl.grp==='of'?'Ordre de fabrication':PR.pl.grp==='at'?'Atelier':'Poste de travail')+'</b></div><div class="pgt" style="width:'+(d1-d0+1)*cw+'px">';
  for(let d=d0;d<=d1;d++) h+='<div style="left:'+(d-d0)*cw+'px;width:'+cw+'px;'+(d===T0?'color:var(--danger);font-weight:700;':'')+(ouvre(d)?'':'background:var(--surface-3)')+'">'+(PR.pl.ech==='sem'?JOURS[PX.dow(d)]+' '+fds(d):JOURS[PX.dow(d)].slice(0,1).toUpperCase()+'<br>'+fd(d).slice(0,2))+'</div>';
  return h+'</div></div>'; }
function fond(d0,d1){ const cw=CW(); let h=''; for(let d=d0;d<=d1;d++){ if(!ouvre(d)) h+='<div class="pgwe" style="left:'+(d-d0)*cw+'px;width:'+cw+'px"></div>'; else h+='<div class="pgd" style="left:'+(d-d0)*cw+'px"></div>'; }
  if(T0>=d0&&T0<=d1) h+='<div class="pgto" style="left:'+((T0-d0)*cw+cw/2)+'px" title="Aujourd\'hui"></div>'; return h; }
function gantt(){ const d0=PR.pl.d0, d1=d0+NJ()-1, cw=CW(), ch=PX.charge(d0,d1), W=(d1-d0+1)*cw;
  const OFS=X.of.filter(o=>o.st!=='Annulé'&&dn(o.deb)<=d1&&dn(o.fin)>=d0&&(PR.pl.at==='*'||o.at===PR.pl.at));
  let h='<div class="pgw">'+entete(d0,d1);
  const row=(lab,key,inner,nl,extra)=>'<div class="pgr"><div class="pgl">'+lab+'</div><div class="pgt" style="width:'+W+'px;height:'+(nl*LANE+10)+'px" ondragover="event.preventDefault()" ondrop="PX.plDrop(event,\''+key+'\')">'+fond(d0,d1)+(extra||'')+inner+'</div></div>';
  if(PR.pl.grp==='of'){ if(!OFS.length) h+=U.empty('Aucun OF sur la période');
    OFS.sort((a,b)=>dn(a.deb)-dn(b.deb)).forEach(o=>{ h+=row(U.of(o.n)+'<span class="mini">'+esc(nomDe(o).pf)+' · '+FQ(o.q)+' '+nomDe(o).u+'</span><span>'+U.st(o.st)+' '+(o.prio==='Haute'?U.prio('Haute'):'')+'</span>','OF:'+o.n,barre(o,dn(o.deb),dn(o.fin),0,d0,d1,ch),1); }); }
  else if(PR.pl.grp==='at'){ PR.ateliers.filter(a=>PR.pl.at==='*'||a.c===PR.pl.at).forEach(a=>{ const it=OFS.filter(o=>o.at===a.c).map(o=>({o:o,a:dn(o.deb),b:dn(o.fin)})), nl=lanes(it);
      h+=row('<b>'+esc(a.n)+'</b><span class="mini">'+it.length+' OF · glisser un OF ici pour le réaffecter</span>','AT:'+a.c,it.map(x=>barre(x.o,x.a,x.b,x.lane,d0,d1,ch)).join(''),nl); }); }
  else { PR.postes.filter(p=>PR.pl.at==='*'||p.at===PR.pl.at).forEach(p=>{ const it=[]; OFS.forEach(o=>o.snap.ops.filter(op=>op.poste===p.c).forEach(op=>it.push({o:o,op:op,a:dn(o.deb),b:dn(o.fin)}))); const nl=lanes(it);
      let ind=''; for(let d=d0;d<=d1;d++){ if(!ouvre(d)) continue; const v=ch[p.c][d], c=PX.capJour(p.c), pc=c?v/c*100:0; if(v>0) ind+='<div class="pgc" style="left:'+((d-d0)*cw+3)+'px;width:'+(cw-6)+'px;background:'+(pc>100?'var(--danger)':pc>85?'var(--warn)':'var(--ok)')+'" title="'+esc(p.n+' · '+fds(d)+' : '+FQ(Math.round(v*10)/10)+' h / '+c+' h ('+Math.round(pc)+' %)')+'"></div>'; }
      h+=row('<b>'+esc(p.n)+'</b><span class="mini">'+esc((PX.atDe(p.at)||{}).n||'')+' · '+PX.capJour(p.c)+' h/j</span>','PT:'+p.c,it.map(x=>barre(x.o,x.a,x.b,x.lane,d0,d1,ch,x.op)).join(''),nl,ind); }); }
  return h+'</div>'; }
function calendrier(){ const ref=PR.pl.d0+10, x=fd(ref), m1=dn('01/'+x.slice(3)), mois=new Date(m1*864e5).getUTCMonth(), start=m1-((PX.dow(m1)+6)%7);
  let h='<div class="pcal">'+['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'].map(j=>'<div class="dh">'+j+'</div>').join('');
  for(let d=start; d<start+42; d++){ const ofs=X.of.filter(o=>o.st!=='Annulé'&&dn(o.deb)<=d&&dn(o.fin)>=d&&ouvre(d)&&(PR.pl.at==='*'||o.at===PR.pl.at)), hors=new Date(d*864e5).getUTCMonth()!==mois;
    h+='<div class="d'+(ouvre(d)?'':' we')+(d===T0?' td':'')+'" style="'+(hors?'opacity:.45':'')+'"><div class="n">'+fd(d).slice(0,2)+'</div>'+ofs.slice(0,4).map(o=>'<div class="ev" style="background:'+U.cSt(o.st)+'" onclick="PX.plEdit(\''+o.n+'\')" title="'+esc(o.n+' · '+nomDe(o).pf+' · '+o.st)+'">'+o.n.slice(-4)+' · '+esc(nomDe(o).pf)+'</div>').join('')+(ofs.length>4?'<div class="mini">+ '+(ofs.length-4)+' autre(s)</div>':'')+'</div>'; }
  return '<div style="font-weight:600;margin:4px 2px 8px">'+MOIS[mois].replace('.','')+' 2026</div>'+h+'</div>'; }
PX.plDrag = (e,n,op,off) => { const r=e.target.getBoundingClientRect(); PR.drag={n:n,op:op,off:Math.floor((e.clientX-r.left)/CW())+off}; e.dataTransfer.effectAllowed='move'; try{ e.dataTransfer.setData('text/plain',n); }catch(x){} };
PX.plDrop = (e,key) => { e.preventDefault(); const D=PR.drag; if(!D) return; const o=ofDe(D.n), r=e.currentTarget.getBoundingClientRect(), day=PR.pl.d0+Math.floor((e.clientX-r.left)/CW());
  const a=dn(o.deb), b=dn(o.fin), k=Math.max(0,ouvres(a,b)-1), nd=PX.prochainOuvre(day-D.off), msg=[];
  if(nd!==a){ o.deb=fd(nd); o.fin=fd(plusOuvres(nd,k)); o.d=o.fin; msg.push('du '+o.deb+' au '+o.fin); }
  const [t,v]=key.split(':');
  if(t==='AT'&&v!==o.at){ o.at=v; msg.push('atelier '+PX.atDe(v).n); }
  if(t==='PT'&&D.op!=null){ const op=o.snap.ops.find(p=>p.n===D.op); if(op&&op.poste!==v){ msg.push('opération '+op.n+' → '+PX.posteDe(v).n); op.poste=v; } }
  PR.drag=null; if(!msg.length){ render(); return; }
  PX.hist(o,'Réplanification',msg.join(' · ')); PX.jr(o.n,'Réplanification (planning)',msg.join(' · '));
  const cf=conflits(o,PX.charge(dn(o.deb),dn(o.fin))); render(); toast(cf.length?'OF déplacé · conflit détecté':'OF déplacé',o.n+' · '+msg.join(' · ')+(cf.length?' · '+cf.join(' · '):''),cf.length?'warn':'ok'); };
PX.plEdit = n => { const o=ofDe(n); PR.rp={n:n,deb:iso(dn(o.deb)),fin:iso(dn(o.fin)),at:o.at,prio:o.prio,postes:{},motif:''}; o.snap.ops.forEach(p=>{ PR.rp.postes[p.n]=p.poste; }); modal('pr-repl'); };
xmodal('pr-repl',()=>{ const R=PR.rp, o=ofDe(R.n), N=nomDe(o), fin=PX.FINIS.includes(o.st), cf=conflits(o,PX.charge(dn(o.deb),dn(o.fin)));
  return {s:'m',t:'Réplanifier '+o.n,b:'<div class="psum"><span>'+esc(N.pf)+'</span><span><b>'+FQ(o.q)+'</b> '+N.u+'</span><span>'+U.st(o.st)+'</span><span>Avancement <b>'+FQ(Math.round(PX.avance(o)))+' %</b></span></div>'
   +(cf.length?xnote('<b>Conflits :</b> '+cf.map(esc).join(' · '),'w'):'')
   +(fin?xnote('OF '+o.st.toLowerCase()+' : réplanification impossible.','i'):'')
   +'<div class="frow fr2">'+U.f('Date de début','<input type="date" value="'+R.deb+'" onchange="X.prod.rp.deb=this.value"'+(fin?' disabled':'')+'>',1)+U.f('Date de fin','<input type="date" value="'+R.fin+'" onchange="X.prod.rp.fin=this.value"'+(fin?' disabled':'')+'>',1)+'</div>'
   +'<div class="frow fr2">'+U.f('Atelier',U.sel(PR.ateliers.map(a=>[a.c,a.n]),R.at,'X.prod.rp.at=this.value'))+U.f('Priorité',U.sel(['Haute','Normale','Basse'],R.prio,'X.prod.rp.prio=this.value'))+'</div>'
   +'<div class="ch" style="margin-top:10px"><h3>Affectation des opérations aux postes</h3></div>'
   +xtable(['Op.','Désignation','Poste de travail','Machine'],o.snap.ops.map(p=>[p.n,esc(p.d),U.sel(PR.postes.map(x=>[x.c,x.n]),R.postes[p.n],'X.prod.rp.postes['+p.n+']=this.value'),esc((PX.machDe(p.mach)||{}).n||'—')]))
   +'<div class="f" style="margin-top:10px"><label>Motif de la réplanification</label><input oninput="X.prod.rp.motif=this.value" placeholder="Facultatif · journalisé"></div>',
   f:'<button class="b b-s" onclick="closeModal()">Fermer</button><button class="b b-g" onclick="PX.ouvrirOF(\''+o.n+'\')">Ouvrir la fiche OF</button><div class="sp">'+(fin?'':'<button class="b b-p" onclick="PX.plSave()">Enregistrer</button>')+'</div>'}; });
PX.plSave = () => { const R=PR.rp, o=ofDe(R.n), a=dn(PX.iso2fr(R.deb)), b=dn(PX.iso2fr(R.fin));
  if(!a||!b||b<a){ toast('Dates invalides','La date de fin doit suivre la date de début','err'); return; }
  const msg=[]; if(fd(a)!==o.deb||fd(b)!==o.fin){ o.deb=fd(a); o.fin=fd(b); o.d=o.fin; msg.push('du '+o.deb+' au '+o.fin); }
  if(R.at!==o.at){ o.at=R.at; msg.push('atelier '+PX.atDe(R.at).n); } if(R.prio!==o.prio){ msg.push('priorité '+o.prio+' → '+R.prio); o.prio=R.prio; }
  o.snap.ops.forEach(p=>{ if(R.postes[p.n]&&R.postes[p.n]!==p.poste){ msg.push('op. '+p.n+' → '+PX.posteDe(R.postes[p.n]).n); p.poste=R.postes[p.n]; } });
  if(!msg.length){ closeModal(); return; }
  PX.hist(o,'Réplanification',msg.join(' · '),R.motif); PX.jr(o.n,'Réplanification',msg.join(' · '),'','',R.motif);
  const cf=conflits(o,PX.charge(a,b)); PX.res('','OF réplanifié',o.n+' · '+msg.join(' · ')+(cf.length?' · conflit : '+cf.join(', '):''),cf.length?'warn':'ok'); };
xscr('/production/planning','Planning de production',['Production','Pilotage','Planning de production'],P,()=>{
  const p=PR.pl, d0=p.d0, d1=d0+NJ()-1, sc=PX.surcharges(d0,d1), ch=PX.charge(d0,d1), OFS=X.of.filter(o=>o.st!=='Annulé'&&dn(o.deb)<=d1&&dn(o.fin)>=d0), cfs=OFS.map(o=>({o:o,c:conflits(o,ch)})).filter(x=>x.c.length);
  const pas=p.vue==='cal'?28:p.ech==='sem'?7:14;
  const nav='<div class="pfbar">'
    +'<div class="ptabs2">'+[['gantt','Diagramme de Gantt'],['cal','Vue calendrier']].map(v=>'<button class="'+(p.vue===v[0]?'on':'')+'" onclick="X.prod.pl.vue=\''+v[0]+'\';render()">'+v[1]+'</button>').join('')+'</div>'
    +(p.vue==='gantt'?'<div class="ptabs2">'+[['sem','Vue semaine'],['mois','Vue mois']].map(v=>'<button class="'+(p.ech===v[0]?'on':'')+'" onclick="X.prod.pl.ech=\''+v[0]+'\';render()">'+v[1]+'</button>').join('')+'</div>'
      +'<div class="ptabs2">'+[['of','Par OF'],['at','Par atelier'],['poste','Par poste']].map(v=>'<button class="'+(p.grp===v[0]?'on':'')+'" onclick="X.prod.pl.grp=\''+v[0]+'\';render()">'+v[1]+'</button>').join('')+'</div>':'')
    +U.sel([['*','Tous les ateliers']].concat(PR.ateliers.map(a=>[a.c,a.n])),p.at,"X.prod.pl.at=this.value;render()",'200px')
    +'<span style="margin-left:auto" class="pacts"><button class="b b-s b-sm" onclick="X.prod.pl.d0-='+pas+';render()" aria-label="Période précédente">◀</button><button class="b b-s b-sm" onclick="X.prod.pl.d0='+(lundi(semaine(T0))-(p.ech==='sem'?0:7))+';render()">Aujourd\'hui</button><button class="b b-s b-sm" onclick="X.prod.pl.d0+='+pas+';render()" aria-label="Période suivante">▶</button>'
    +'<span class="mini">'+(p.vue==='gantt'?'Du '+fds(d0)+' au '+fd(d1):'')+'</span></span></div>';
  return nav+xnote('<b>Glisser-déposer</b> un bloc pour changer ses dates'+(p.grp==='at'?' ou son atelier':p.grp==='poste'?' ou le poste de l\'opération':'')+' · <b>clic</b> pour réplanifier (dates, atelier, postes, priorité). Les blocs encadrés de rouge présentent un conflit. Couleur = statut ; hachures = brouillon.','i')
   +(p.vue==='gantt'?gantt():calendrier())
   +U.legend([['Planifié / validé','Planifié'],['Lancé / en cours','En cours'],['Attente / suspendu','Suspendu'],['Terminé','Terminé'],['Brouillon / clôturé','Brouillon']].map(x=>({n:x[0],c:U.cSt(x[1])})))
   +'<div style="height:16px"></div>'
   +xgrid(xcard('Conflits de planning ('+cfs.length+')',cfs.length?xtable(['OF','Produit','Période','Conflit(s)',''],cfs.map(x=>[U.of(x.o.n),esc(nomDe(x.o).pf),x.o.deb.slice(0,5)+' → '+x.o.fin.slice(0,5),x.c.map(c=>'<div class="mini" style="color:var(--danger)">⚠ '+esc(c)+'</div>').join(''),'<button class="b b-s b-sm" onclick="PX.plEdit(\''+x.o.n+'\')">Réplanifier</button>'])):U.empty('Aucun conflit sur la période'),'c8')
     +xcard('Surcharges de capacité ('+sc.length+')',sc.length?xtable(['Poste','Jour','>Charge'],sc.map(s=>[esc(PX.posteDe(s.poste).n),fds(s.d),'<b style="color:var(--danger)">'+FQ(Math.round(s.h*10)/10)+' h / '+s.cap+' h</b>'])):U.empty('Aucune surcharge'),'c4','<button class="b b-g b-sm" onclick="go(\'/production/charge\')">Lisser ›</button>'));
},{sub:'OF positionnés dans le temps · vues semaine, mois, calendrier, par OF, atelier ou poste · déplacement, réaffectation et détection des conflits',
   acts:()=>xbtn('Charge des ateliers',"go('/production/charge')")+' '+xbtn('Nouvel ordre',"PX.nouvelOF()",'p')});

/* ══ CHARGE DES ATELIERS (CRP) ════════════════════════════════════ */
PR.ch = {d0:lundi(semaine(T0)),sel:'PT-ETUV'};
const prioRang = p => ({Basse:0,Normale:1,Haute:2})[p]||1;
PX.lisser = () => { const d0=PR.ch.d0, d1=d0+13, mv=[];
  for(let it=0; it<25; it++){ const sc=PX.surcharges(d0,d1); if(!sc.length) break; const s=sc[0];
    const cand=X.of.filter(o=>['Brouillon','Planifié','Validé','Attente matières'].includes(o.st)&&dn(o.deb)<=s.d&&dn(o.fin)>=s.d&&o.snap.ops.some(p=>p.poste===s.poste))
      .sort((a,b)=>prioRang(a.prio)-prioRang(b.prio)||dn(b.deb)-dn(a.deb));
    if(!cand.length) break; const o=cand[0], a=dn(o.deb), b=dn(o.fin), k=ouvres(a,b)-1, seul=PX.chargeOf(o).filter(c=>c.op.poste===s.poste).reduce((x,c)=>x+c.hj,0);
    if(seul>PX.capJour(s.poste)+1e-6){ o.fin=fd(plusOuvres(b,1)); mv.push(o.n+' allongé au '+o.fin.slice(0,5)); }
    else { const nd=plusOuvres(a,1); o.deb=fd(nd); o.fin=fd(plusOuvres(nd,k)); mv.push(o.n+' décalé au '+o.deb.slice(0,5)); }
    o.d=o.fin; PX.hist(o,'Lissage de charge','Du '+o.deb+' au '+o.fin); }
  if(!mv.length){ toast('Aucun lissage possible','Seuls les OF non lancés peuvent être déplacés automatiquement','warn'); return; }
  PX.jr('CRP','Lissage de charge',[...new Set(mv)].join(' · ')); render();
  const rest=PX.surcharges(d0,d1).length; toast(rest?'Lissage partiel':'Charge lissée',[...new Set(mv)].slice(-4).join(' · ')+(rest?' · '+rest+' surcharge(s) restante(s)':' · plus aucune surcharge'),rest?'warn':'ok'); };
xscr('/production/charge','Charge des ateliers',['Production','Pilotage','Charge des ateliers'],P,()=>{
  const d0=PR.ch.d0, d1=d0+13, ch=PX.charge(d0,d1), J=[]; for(let d=d0;d<=d1;d++) if(ouvre(d)) J.push(d);
  const sc=PX.surcharges(d0,d1), cell=(p,d)=>{ const v=ch[p.c][d], c=PX.capJour(p.c), pc=c?v/c*100:0, col=pc>100?'var(--danger)':pc>85?'var(--warn)':'var(--ok)';
    return v>0?'<div title="'+esc(FQ(Math.round(v*10)/10)+' h / '+c+' h')+'" style="min-width:52px"><b style="font-size:12px;color:'+(pc>100?'var(--danger)':'var(--ink)')+'">'+Math.round(pc)+' %</b><div class="pbar" style="min-width:40px;margin-top:3px"><i style="width:'+Math.min(100,pc)+'%;background:'+col+'"></i></div><span class="mini">'+FQ(Math.round(v*10)/10)+' h</span></div>':'<span class="mini">—</span>'; };
  const rows=[]; PR.ateliers.forEach(a=>{ rows.push(['<b style="color:var(--ink-2)">'+esc(a.n)+'</b>','',''].concat(J.map(()=>''))); PR.postes.filter(p=>p.at===a.c).forEach(p=>{ const tot=J.reduce((s,d)=>s+ch[p.c][d],0), cap=J.length*PX.capJour(p.c);
    rows.push(['<a style="cursor:pointer;'+(PR.ch.sel===p.c?'font-weight:700;color:var(--accent)':'')+'" onclick="X.prod.ch.sel=\''+p.c+'\';render()">'+esc(p.n)+'</a>',PX.capJour(p.c)+' h/j',U.prog(cap?tot/cap*100:0,tot>cap?'var(--danger)':'var(--accent)')].concat(J.map(d=>cell(p,d)))); }); });
  const sel=PX.posteDe(PR.ch.sel), contrib=[]; X.of.filter(o=>!PX.FINIS.includes(o.st)&&dn(o.deb)<=d1&&dn(o.fin)>=d0).forEach(o=>PX.chargeOf(o).filter(c=>c.op.poste===PR.ch.sel&&c.h>0).forEach(c=>contrib.push({o:o,c:c})));
  const ind=PR.mach.filter(m=>m.st!=='Disponible');
  return '<div class="pfbar"><span class="pacts"><button class="b b-s b-sm" onclick="X.prod.ch.d0-=7;render()">◀ Semaine précédente</button><button class="b b-s b-sm" onclick="X.prod.ch.d0='+lundi(semaine(T0))+';render()">Cette semaine</button><button class="b b-s b-sm" onclick="X.prod.ch.d0+=7;render()">Semaine suivante ▶</button></span>'
    +'<span class="mini">Semaines '+semaine(d0)+' et '+semaine(d0+7)+' · du '+fds(d0)+' au '+fd(d1)+'</span></div>'
   +xgrid(U.kpi('Surcharges',sc.length,'',sc.length?[...new Set(sc.map(s=>PX.posteDe(s.poste).n))].join(', '):'aucune','',sc.length?'d':'o')
     +U.kpi('Charge totale',FQ(Math.round(J.reduce((s,d)=>s+PR.postes.reduce((x,p)=>x+ch[p.c][d],0),0))),'h','sur '+J.length+' jours ouvrés')
     +U.kpi('Capacité totale',FQ(J.length*PR.postes.reduce((s,p)=>s+PX.capJour(p.c),0)),'h','postes actifs × équipes')
     +U.kpi('Machines indisponibles',ind.length,'',ind.map(m=>m.n).join(', ')||'aucune',"go('/production/machines')",ind.length?'w':''))
   +'<div style="height:14px"></div>'
   +xcard('Charge par poste et par jour (heures planifiées / capacité)',xtable(['Poste','Capacité','Charge période'].concat(J.map(d=>JOURS[PX.dow(d)]+' '+fds(d))),rows),'c12','<button class="b b-p b-sm" onclick="PX.lisser()"'+(sc.length?'':' disabled')+'>Proposer un lissage</button>')
   +'<div style="height:16px"></div>'
   +xgrid(xcard('Contributions au poste « '+esc(sel.n)+' »',xtable(['OF','Produit','Statut','Opération','Période','>Heures'],contrib.map(x=>[U.of(x.o.n),esc(nomDe(x.o).pf),U.st(x.o.st),x.c.op.n+' · '+esc(x.c.op.d),x.o.deb.slice(0,5)+' → '+x.o.fin.slice(0,5),FQ(Math.round(x.c.h*10)/10)])),'c8')
     +xcard('Charge de la période par poste',U.hbars(PR.postes.map(p=>{ const t=J.reduce((s,d)=>s+ch[p.c][d],0), c=J.length*PX.capJour(p.c), pc=c?t/c*100:0; return {l:p.n,v:Math.round(pc),c:pc>100?'var(--danger)':pc>85?'var(--warn)':'var(--pc3)'}; }),{u:'%'}),'c4'));
},{sub:'Charge = temps de préparation + temps unitaire × quantité restante, répartie sur les jours ouvrés de l\'OF · capacité = heures par équipe × équipes',
   acts:()=>xbtn('Postes de travail',"go('/production/postes')")+' '+xbtn('Planning',"go('/production/planning')",'p')});

/* ══ CALCUL DES BESOINS (MRP) ═════════════════════════════════════ */
PR.mrpUI = {sel:{}};
const TYPC = {Fabrication:'o',Achat:'w',Transfert:'i'};
const calc = () => PX.calcCour();
PX.mrpLancer = sim => { const c=PX.mrpRun(PR.mrpPar,sim); if(c.err) return toast('Calcul impossible',c.err,'err'); PR.mrpUI.sel={}; render();
  toast(sim?'Simulation terminée':'Calcul des besoins terminé',c.id+' · '+c.props.length+' proposition(s)'+(sim?' · aucun document ne sera généré':''),sim?'warn':'ok'); };
PX.mrpPar = (k,v) => { PR.mrpPar[k]=v; render(); };
PX.mrpQ = (id,v) => { const c=calc(), p=c.props.find(x=>x.id===id), n=Math.max(0,xnum(v)); if(!p||n===p.q) return;
  PX.motif({t:'Ajustement de la quantité proposée',l:'Justification de l\'ajustement',opts:['Arrondi commercial','Anticipation de commandes','Capacité de l\'atelier','Constitution de stock','Minimum de commande fournisseur','Autre'],
    info:esc(art(p.r).d)+' : '+FQ(p.qc)+' calculé → <b>'+FQ(n)+'</b> proposé'},m=>{ p.q=n; p.just=m; PX.jr(c.id,'Ajustement de proposition',art(p.r).d+' '+FQ(p.qc)+' → '+FQ(n),'','',m); PX.res('','Quantité ajustée',art(p.r).d+' · '+FQ(n)); }); };
PX.mrpEx = id => { const c=calc(), p=c.props.find(x=>x.id===id); if(p.st==='Générée') return; p.st=p.st==='Exclue'?'Proposée':'Exclue'; PX.jr(c.id,p.st==='Exclue'?'Exclusion de proposition':'Réintégration',art(p.r).d); render(); };
PX.mrpChk = (id,on) => { PR.mrpUI.sel[id]=on; };
const coche = p => p.st==='Proposée' && PR.mrpUI.sel[p.id]!==false;
PX.mrpGen = types => { const c=calc(), ids=c.props.filter(p=>types.includes(p.type)&&coche(p)).map(p=>p.id); if(!ids.length) return toast('Aucune proposition sélectionnée','Cochez au moins une proposition','warn');
  const r=types.includes('Fabrication')?PX.mrpGenOF(c,ids):PX.mrpGenAchat(c,ids); if(r.err) return toast('Génération refusée',r.err,'err');
  render(); toast(types.includes('Fabrication')?'Ordres de fabrication créés':'Propositions d\'achat générées',r.cr.join(' · ')+(types.includes('Fabrication')?' · statut Planifié':' · commandes en brouillon par fournisseur')); };
function tabProps(L,types){ const c=calc();
  if(!L.length) return U.empty('Aucune proposition : les stocks, approvisionnements attendus et OF couvrent les besoins.');
  return xtable(['','Article','Type','>Besoin brut','>Stock dispo.','>Stock réservé','>Appro. attendu','>Stock projeté','>Besoin net','>Quantité proposée','Date besoin','Date lancement','Fournisseur / atelier','Statut',''],
    L.map(p=>{ const r=c.rows.find(x=>x.r===p.r), late=p.lance<T0;
      return [p.st==='Proposée'?'<input type="checkbox" aria-label="Sélectionner"'+(coche(p)?' checked':'')+' onchange="PX.mrpChk(\''+p.id+'\',this.checked)">':'',
        '<b>'+esc(art(p.r).d)+'</b><br><span class="mini">'+p.r+' · niveau '+p.lv+'</span>',xb(p.type,TYPC[p.type]),FQ(r.brut),FQ(r.stk),FQ(r.rs),FQ(r.appro),
        '<b style="color:'+(r.proj<0?'var(--danger)':r.proj<r.cible?'var(--warn)':'var(--ink)')+'">'+FQ(r.proj)+'</b>','<b>'+FQ(r.net)+'</b>',
        p.st==='Proposée'&&!c.sim?'<input class="num" style="width:84px" value="'+FQ(p.q)+'" onchange="PX.mrpQ(\''+p.id+'\',this.value)">'+(p.just?'<div class="mini" title="'+esc(p.just)+'">ajusté</div>':''):'<b>'+FQ(p.q)+'</b>',
        fds(p.need),'<span style="'+(late?'color:var(--danger);font-weight:600':'')+'">'+fds(p.lance)+'</span>'+(late?' '+xb('en retard','d'):''),esc(p.four||'—'),
        p.st==='Générée'?xb('Générée','o')+'<div class="mini">'+(p.doc.indexOf('OF-')===0?U.of(p.doc):esc(p.doc))+'</div>':p.st==='Exclue'?xb('Exclue','n'):xb(c.sim?'Simulée':'Proposée','w'),
        '<button class="b b-g b-sm" onclick="PX.mrpDetail(\''+p.r+'\')">Détail</button>'+(p.st!=='Générée'&&!c.sim?' <button class="b b-g b-sm" onclick="PX.mrpEx(\''+p.id+'\')">'+(p.st==='Exclue'?'Réintégrer':'Exclure')+'</button>':'')]; }),
    '<span>'+L.length+' proposition(s) · '+L.filter(coche).length+' sélectionnée(s)</span>'+(types[0]!=='Fabrication'?'<span>Montant estimé <b>'+U.ar(L.filter(p=>p.type==='Achat'&&p.st!=='Exclue').reduce((s,p)=>s+p.q*art(p.r).cu,0))+'</b></span>':''));
}
function tabDetail(){ const c=calc();
  return xtable(['Niv.','Article','Type','>Besoin brut','>Stock','>Réservé','>Disponible','>Appro. attendu','>Cible (min/sécu)','>Stock projeté','>Besoin net','>Proposé','Sources de la demande'],
    c.rows.filter(r=>r.brut||r.q||r.appro||r.dispo<r.cible).sort((a,b)=>a.lv-b.lv).map(r=>[r.lv,'<b>'+esc(r.a.d)+'</b><br><span class="mini">'+r.r+'</span>',xb(r.a.type==='PF'?'Produit fini':r.a.type==='SF'?'Semi-fini':'Matière',r.a.type==='PF'?'o':r.a.type==='SF'?'i':'w'),
      FQ(r.brut),FQ(r.stk),FQ(r.rs),FQ(r.dispo),FQ(r.appro),FQ(r.cible),'<b style="color:'+(r.proj<0?'var(--danger)':'var(--ink)')+'">'+FQ(r.proj)+'</b>','<b style="color:'+(r.net>0?'var(--danger)':'var(--ok)')+'">'+FQ(r.net)+'</b>',r.q?'<b>'+FQ(r.q)+'</b>':'—',
      '<div class="mini" style="max-width:260px">'+r.dm.slice(0,4).map(d=>esc(d.src)+' : '+FQ(d.q)).join('<br>')+(r.dm.length>4?'<br>+ '+(r.dm.length-4)+' autre(s)':'')+'</div>']),
    '<span>Projeté = (stock − réservé) + approvisionnements attendus − besoin brut · Net = cible − projeté (si positif) · arrondi au lot / conditionnement · explosion par niveau (low-level code)</span>'); }
/* Graphe d'explosion : besoins des produits finis → semi-finis → matières */
function explosion(){ const c=calc(), act=c.rows.filter(r=>r.brut>0||r.q>0), byL={}; act.forEach(r=>{ (byL[r.lv]=byL[r.lv]||[]).push(r); });
  const ls=Object.keys(byL).map(Number).sort(), CW_=250, NH=66, pos={}; let H=0;
  ls.forEach(l=>{ byL[l].forEach((r,i)=>{ pos[r.r]={x:l*CW_+8,y:i*(NH+12)+30}; }); H=Math.max(H,byL[l].length*(NH+12)+40); });
  const E={}; c.peg.forEach(e=>{ if(!pos[e.de]||!pos[e.vers]) return; const k=e.de+'>'+e.vers; E[k]=(E[k]||0)+e.q; });
  let svg=''; Object.keys(E).forEach(k=>{ const [a,b]=k.split('>'), p=pos[a], q=pos[b], x1=p.x+212, y1=p.y+NH/2, x2=q.x, y2=q.y+NH/2, mx=(x1+x2)/2;
    svg+='<path d="M'+x1+' '+y1+' C'+mx+' '+y1+' '+mx+' '+y2+' '+x2+' '+y2+'" fill="none" stroke="var(--accent-line)" stroke-width="'+Math.min(5,1.5+Math.log10(1+E[k])).toFixed(1)+'"><title>'+esc(art(a).d+' → '+art(b).d+' : '+FQ(Math.round(E[k]*100)/100)+' '+art(b).u)+'</title></path>'; });
  const nodes=act.map(r=>{ const p=pos[r.r]; return '<div class="pfn lk'+(r.q>0?' on':'')+'" onclick="PX.mrpDetail(\''+r.r+'\')" style="position:absolute;left:'+p.x+'px;top:'+p.y+'px;width:212px;height:'+NH+'px;box-sizing:border-box;'+(r.proj<0?'border-color:var(--danger)':'')+'">'
    +'<b style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(r.a.d)+'</b><span class="mini">Brut '+FQ(r.brut)+' · dispo '+FQ(r.dispo)+' · net '+FQ(r.net)+'</span>'
    +(r.q>0?'<span class="mini" style="color:var(--accent);font-weight:600">'+(r.type==='Fabrication'?'À fabriquer':'À acheter')+' : '+FQ(r.q)+' '+r.a.u+'</span>':'<span class="mini" style="color:var(--ok)">Couvert</span>')+'</div>'; }).join('');
  const heads=ls.map(l=>'<div class="pfh" style="position:absolute;left:'+(l*CW_+8)+'px;top:4px">Niveau '+l+(l===0?' · produits finis':'')+'</div>').join('');
  return '<div style="overflow-x:auto"><div style="position:relative;width:'+(ls.length*CW_+20)+'px;height:'+H+'px"><svg style="position:absolute;inset:0;width:100%;height:100%;overflow:visible">'+svg+'</svg>'+heads+nodes+'</div></div>'
    +'<div class="mini" style="margin-top:6px">Épaisseur du lien = quantité transmise par l\'explosion · cadre accentué = fabrication ou achat proposé · cadre rouge = rupture projetée · cliquez un article pour sa couverture.</div>'; }
PX.mrpDetail = r => { PR.mrpDet=r; modal('pr-mrpdet'); };
xmodal('pr-mrpdet',()=>{ const c=calc(), r=c.rows.find(x=>x.r===PR.mrpDet), cv=PX.couverture(PR.mrpDet,c), par=c.peg.filter(e=>e.vers===PR.mrpDet);
  return {s:'l',t:'Couverture · '+r.a.d,b:'<div class="psum"><span>Niveau <b>'+r.lv+'</b></span><span>Stock <b>'+FQ(r.stk)+'</b></span><span>Réservé <b>'+FQ(r.rs)+'</b></span><span>Appro. attendu <b>'+FQ(r.appro)+'</b></span><span>Cible <b>'+FQ(r.cible)+'</b></span><span>Besoin net <b style="color:'+(r.net>0?'var(--danger)':'var(--ok)')+'">'+FQ(r.net)+'</b></span><span>Proposé <b>'+FQ(r.q)+' '+r.a.u+'</b></span></div>'
   +'<div class="ch"><h3>Stock projeté par date</h3></div>'
   +xtable(['Date','Mouvement','>Quantité','>Stock projeté','Risque'],cv.map(e=>[fd(e.date),esc(e.l),(e.q>0?'+':'')+FQ(e.q),'<b style="color:'+(e.rupture?'var(--danger)':'var(--ink)')+'">'+FQ(e.solde)+'</b>',e.rupture?xb('Rupture','d'):e.sousMin?xb('Sous le minimum','w'):xb('Couvert','o')]))
   +(par.length?'<div class="ch" style="margin-top:12px"><h3>Besoins dépendants (articles parents)</h3></div>'+xtable(['Article parent','Origine','>Quantité'],par.map(e=>[esc(art(e.de).d),e.of?U.of(e.of):'Proposition du calcul',FQ(e.q)])):''),
   f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'}; });
xscr('/production/besoins','Calcul des besoins nets (MRP)',['Production','Préparation','Calcul des besoins (MRP)'],P,()=>{
  const c=calc(), Pp=PR.mrpPar, t=xt('mrp2'), props=c.props, fab=props.filter(p=>p.type==='Fabrication'), ach=props.filter(p=>p.type==='Achat'), tr=props.filter(p=>p.type==='Transfert');
  const ch=(k,l)=>xchk(Pp[k],"PX.mrpPar('"+k+"',this.checked)",l);
  const params='<div class="card c12" style="margin-bottom:14px"><div class="ch"><h3>Paramètres du calcul</h3><span class="mini">Calcul exécuté côté serveur et historisé (RG-PR-11)</span></div><div style="padding:12px 14px">'
    +'<div class="pfbar">'+U.f('Horizon',U.sel([['7','7 jours'],['14','14 jours'],['30','30 jours'],['60','60 jours'],['90','90 jours']],String(Pp.h),"PX.mrpPar('h',+this.value)"))
    +U.f('Date de calcul','<input type="date" value="'+iso(T0)+'" disabled>')
    +U.f('Dépôts',U.sel([['*','Tous les dépôts de production']].concat(PR.depots),Pp.dep,"PX.mrpPar('dep',this.value)"))
    +U.f('Calcul affiché',U.sel(PR.calcs.map(x=>[x.id,x.id+' · '+x.h.slice(0,10)+' '+x.h.slice(11)+(x.sim?' · simulation':'')]),c.id,"X.prod.calcSel=this.value;render()",'260px'))+'</div>'
    +'<div style="display:flex;flex-wrap:wrap;gap:4px 18px">'+ch('min','Reconstituer le <b>stock minimal</b>')+ch('secu','Ajouter le <b>stock de sécurité</b>')+ch('ofPlan','Inclure les <b>OF planifiés</b>')+ch('ofCours','Inclure les <b>OF en cours</b>')
    +ch('achats','Inclure les <b>commandes d\'achat</b>')+ch('rsv','Déduire les <b>réservations</b>')+ch('arr','Arrondir aux <b>lots</b>')+ch('prev','Inclure les <b>prévisions</b>')+ch('transf','Proposer des <b>transferts</b>')+'</div>'
    +'<div class="pacts" style="margin-top:12px"><button class="b b-p" onclick="PX.mrpLancer(false)">Lancer le calcul</button><button class="b b-s" onclick="PX.mrpLancer(true)">Simuler</button><button class="b b-s" onclick="X.prod.mrpPar=Object.assign({},PX.calcCour().par);PX.mrpLancer(PX.calcCour().sim)">Recalculer</button>'
    +'<span class="mini">'+c.id+' · '+esc(c.h)+' · '+esc(c.u)+'</span>'+(c.sim?' '+xb('Simulation','w'):'')+'</div></div></div>';
  const tabs=['Besoins de production ('+fab.length+')','Besoins en matières','Besoins d\'achat ('+ach.length+')','Besoins de transfert ('+tr.length+')','Détail du calcul','Explosion des nomenclatures'];
  const mat=c.rows.filter(r=>r.a.type==='MP'&&(r.brut>0||r.q>0));
  return params
   +xgrid(U.kpi('Fabrications proposées',fab.length,'',F(fab.filter(p=>p.st!=='Exclue').reduce((s,p)=>s+p.q,0))+' unités / kg','X.tab.mrp2=0;render()')
     +U.kpi('Achats proposés',ach.length,'',U.ar(ach.filter(p=>p.st!=='Exclue').reduce((s,p)=>s+p.q*art(p.r).cu,0)),'X.tab.mrp2=2;render()')
     +U.kpi('Ruptures projetées',c.rows.filter(r=>r.proj<0).length,'','articles à stock projeté négatif','X.tab.mrp2=4;render()',c.rows.some(r=>r.proj<0)?'d':'')
     +U.kpi('Commandes prises en compte',c.nCmd,'','commandes validées + prévisions',"go('/production/plan')"))
   +'<div style="margin-top:12px">'+xtabs('mrp2',tabs)+'</div><div style="margin-top:12px">'
   +(t===0?xcard('Propositions de fabrication (produits finis et semi-finis)',tabProps(fab,['Fabrication']),'c12','<button class="b b-p" onclick="PX.mrpGen([\'Fabrication\'])"'+(c.sim||!fab.some(coche)?' disabled':'')+'>Générer les OF</button>')
    :t===1?xcard('Besoins en matières premières',xtable(['Matière','>Besoin brut','>Stock','>Réservé','>Appro.','>Projeté','>Net','>Proposé','Fournisseur'],mat.map(r=>['<b>'+esc(r.a.d)+'</b>',FQ(r.brut),FQ(r.stk),FQ(r.rs),FQ(r.appro),'<b style="color:'+(r.proj<0?'var(--danger)':'var(--ink)')+'">'+FQ(r.proj)+'</b>',FQ(r.net),r.q?'<b>'+FQ(r.q)+' '+r.a.u+'</b>':'—',esc(r.a.four)]),'<span>'+mat.length+' matière(s) concernée(s) par l\'explosion</span>'),'c12')
    :t===2?xcard('Propositions d\'achat',tabProps(ach,['Achat']),'c12','<button class="b b-p" onclick="PX.mrpGen([\'Achat\',\'Transfert\'])"'+(c.sim||!ach.concat(tr).some(coche)?' disabled':'')+'>Générer les propositions d\'achat</button>')
    :t===3?xcard('Propositions de transfert inter-dépôts',tabProps(tr,['Transfert']),'c12','<button class="b b-p" onclick="PX.mrpGen([\'Transfert\'])"'+(c.sim||!tr.some(coche)?' disabled':'')+'>Générer les transferts</button>')
    :t===4?xcard('Détail du calcul des besoins nets',tabDetail(),'c12')
    :xcard('Explosion multi-niveaux : produits finis → semi-finis → matières',explosion(),'c12'))
   +'</div><div style="height:16px"></div>'
   +xcard('Historique des calculs',xtable(['Calcul','Date','Utilisateur','Horizon','Mode','>Propositions','>Générées',''],PR.calcs.map(x=>['<span class="mono">'+x.id+'</span>',esc(x.h),esc(x.u),x.par.h+' j',x.sim?xb('Simulation','w'):xb('Calcul','o'),x.props.length,x.props.filter(p=>p.st==='Générée').length,
     '<button class="b b-g b-sm" onclick="X.prod.calcSel=\''+x.id+'\';render()">Consulter</button>'])),'c12');
},{sub:'Explosion récursive des nomenclatures (détection des cycles) · demandes, stocks, réservations, OF et achats confirmés · propositions de fabrication, d\'achat et de transfert',
   acts:()=>xbtn('Plan de production',"go('/production/plan')")+' '+xbtn('Lancer le calcul',"PX.mrpLancer(false)",'p')});

/* ══ PLAN DE PRODUCTION (PDP) ═════════════════════════════════════ */
const SEM = () => { const w=semaine(T0); return [w,w+1,w+2,w+3,w+4]; };
function pdp(r){ const W=SEM(), a=art(r), n=PX.nomIdx(r); let s=PX.stock(r); const out=[];
  W.forEach((w,i)=>{ const d0=lundi(w), d1=d0+6, cmd=X.mrp.cpf.filter(c=>c.st==='Validée'&&X.nom[c.nom]&&X.nom[c.nom].ref===r&&(i===0?dn(c.date)<=d1:dn(c.date)>=d0&&dn(c.date)<=d1)).reduce((x,c)=>x+c.qte,0);
    const prev=(PR.prev[r]||{})[w]||0, ofs=X.of.filter(o=>o.nom===n&&!PX.FINIS.includes(o.st)&&(i===0?dn(o.fin)<=d1:dn(o.fin)>=d0&&dn(o.fin)<=d1)), of=ofs.reduce((x,o)=>x+PX.reste(o),0);
    const bes=Math.max(cmd,prev), deb=s; s=s+of-bes; out.push({w:w,cmd:cmd,prev:prev,bes:bes,of:of,ofs:ofs,deb:deb,fin:s,min:a.min}); });
  return out; }
PX.pdpPrev = (r,w,v) => { (PR.prev[r]=PR.prev[r]||{})[w]=Math.max(0,xnum(v)); PX.jr('PDP','Prévision modifiée',art(r).d+' S'+w+' = '+FQ(PR.prev[r][w])); render(); };
PX.pdpOF = (r,w) => { const L=pdp(r), x=L.find(y=>y.w===w), a=art(r), def=Math.max(0,a.min-x.fin), q=Math.ceil(def/(a.lot||1))*(a.lot||1); if(q<=0) return toast('Aucun besoin','Le stock projeté couvre le minimum','warn');
  const d0=PX.prochainOuvre(Math.max(lundi(w),T0+1)), no='OF-2026-'+String(PR.seq.of++).padStart(4,'0');
  const o=PX.initOf({n:no,nom:PX.nomIdx(r),q:q,deb:fd(d0),fin:fd(plusOuvres(d0,Math.max(1,a.delai-1))),st:'Brouillon',orig:'Plan de production S'+w});
  X.of.unshift(o); PX.hist(o,'Création','Plan de production S'+w); PX.jr(no,'Création d\'OF','Plan de production · '+a.d+' × '+FQ(q)); render(); toast('OF créé en brouillon',no+' · '+a.d+' × '+FQ(q)+' · à planifier'); };
xscr('/production/plan','Plan de production',['Production','Préparation','Plan de production'],P,()=>{
  const W=SEM();
  return xnote('Plan directeur sur 5 semaines : besoin = max(commandes validées, prévisions) · stock projeté = stock début + OF (reste à produire) − besoin. Les <b>prévisions sont modifiables</b> et alimentent le calcul des besoins.','i')
   +PFS().map(a=>{ const L=pdp(a.r), alerte=L.find(x=>x.fin<a.min);
    return xcard(esc(a.d)+' <span class="mini">· stock disponible '+FQ(PX.stock(a.r))+' '+a.u+' · minimum '+FQ(a.min)+' · lot '+FQ(a.lot)+'</span>',
      xtable([''].concat(W.map(w=>'S'+w+' · '+fds(lundi(w)))),[
        ['Prévisions'].concat(L.map(x=>'<input class="num" style="width:80px" aria-label="Prévision S'+x.w+'" value="'+FQ(x.prev)+'" onchange="PX.pdpPrev(\''+a.r+'\','+x.w+',this.value)">')),
        ['Commandes clients validées'].concat(L.map(x=>FQ(x.cmd))),
        ['<b>Besoin retenu</b>'].concat(L.map(x=>'<b>'+FQ(x.bes)+'</b>')),
        ['OF prévus (reste)'].concat(L.map(x=>x.of?FQ(x.of)+'<div class="mini">'+x.ofs.map(o=>U.of(o.n)).join(' ')+'</div>':'—')),
        ['<b>Stock projeté fin de semaine</b>'].concat(L.map(x=>'<b style="color:'+(x.fin<0?'var(--danger)':x.fin<x.min?'var(--warn)':'var(--ok)')+'">'+FQ(Math.round(x.fin))+'</b>')),
        ['Action'].concat(L.map(x=>x.fin<x.min?'<button class="b b-s b-sm" onclick="PX.pdpOF(\''+a.r+'\','+x.w+')">Créer un OF</button>':''))]),
      'c12',alerte?xb('Sous le minimum en S'+alerte.w,'w'):xb('Couvert','o'))+'<div style="height:12px"></div>'; }).join('');
},{sub:'Prévisions, commandes et OF par semaine · stock projeté et création d\'OF depuis le plan',acts:()=>xbtn('Lancer le calcul des besoins',"go('/production/besoins');PX.mrpLancer(false)",'p')});

/* ══ PROPOSITIONS DE FABRICATION / D'ACHAT ════════════════════════ */
xscr('/production/prop-fab','Propositions de fabrication',['Production','Préparation','Propositions de fabrication'],P,()=>{
  const c=calc(), L=c.props.filter(p=>p.type==='Fabrication'), gen=X.of.filter(o=>/^MRP-/.test(o.orig));
  return xnote('Propositions issues du calcul <b>'+c.id+'</b> ('+esc(c.h)+(c.sim?', simulation':'')+'). Disponibilité des composants vérifiée pour la quantité proposée.','i')
   +xcard('Propositions à traiter',L.length?xtable(['','Article','Niveau','>Quantité','Lancement','Besoin','Composants','Origine de la demande','Statut',''],L.map(p=>{ const n=PX.nomIdx(p.r), N=X.nom[n], man=N.comp.filter(k=>PX.qb(k)*p.q>PX.stock(k.r)-PX.rsvTot(k.r)+1e-9);
      return [p.st==='Proposée'?'<input type="checkbox" aria-label="Sélectionner"'+(coche(p)?' checked':'')+' onchange="PX.mrpChk(\''+p.id+'\',this.checked)">':'','<b>'+esc(art(p.r).d)+'</b>',p.lv,
        p.st==='Proposée'&&!c.sim?'<input class="num" style="width:84px" value="'+FQ(p.q)+'" onchange="PX.mrpQ(\''+p.id+'\',this.value)">':FQ(p.q),
        '<span style="'+(p.lance<T0?'color:var(--danger);font-weight:600':'')+'">'+fds(p.lance)+'</span>',fds(p.need),
        man.length?xb(man.length+' en manque','d')+'<div class="mini">'+man.map(k=>esc(art(k.r).d)).join(', ')+'</div>':xb('Disponibles','o'),'<div class="mini">'+p.src.slice(0,3).map(esc).join('<br>')+'</div>',
        p.st==='Générée'?xb('Générée','o')+' '+U.of(p.doc):p.st==='Exclue'?xb('Exclue','n'):xb('Proposée','w'),
        p.st==='Proposée'&&!c.sim?'<button class="b b-p b-sm" onclick="PX.mrpGenUn(\''+p.id+'\')">Créer l\'OF</button> <button class="b b-g b-sm" onclick="PX.mrpEx(\''+p.id+'\')">Exclure</button>':p.st==='Exclue'?'<button class="b b-g b-sm" onclick="PX.mrpEx(\''+p.id+'\')">Réintégrer</button>':''];})):U.empty('Aucune proposition de fabrication dans ce calcul.'),'c12','<button class="b b-p" onclick="PX.mrpGen([\'Fabrication\'])"'+(c.sim||!L.some(coche)?' disabled':'')+'>Générer les OF sélectionnés</button>')
   +'<div style="height:16px"></div>'
   +xcard('OF générés par le calcul des besoins',xtable(['OF','Produit','>Quantité','Début','Fin','Calcul source','Statut'],gen.map(o=>[U.of(o.n),esc(nomDe(o).pf),FQ(o.q),o.deb,o.fin,'<span class="mono">'+esc(o.orig)+'</span>',U.st(o.st)])),'c12');
},{sub:'Fabrications proposées par le MRP : quantité modifiable, exclusion, génération des OF',acts:()=>xbtn('Ouvrir le calcul',"go('/production/besoins')")});
PX.mrpGenUn = id => { const c=calc(), r=PX.mrpGenOF(c,[id]); if(r.err) return toast('Génération refusée',r.err,'err'); render(); toast('OF créé',r.cr.join(', ')+' · statut Planifié'); };
PX.trpRecep = n => { const t=PR.transf.find(x=>x.n===n); t.st='Réceptionné'; PX.ajusterStock(t.r,t.q); PX.jr(n,'Réception de transfert',art(t.r).d+' · '+FQ(t.q)+' vers '+t.vers); render(); toast('Transfert réceptionné',n+' · '+FQ(t.q)+' '+art(t.r).u+' entrés au magasin matières'); };
xscr('/production/prop-achat','Propositions d\'achat',['Production','Préparation','Propositions d\'achat'],P,()=>{
  const c=calc(), L=c.props.filter(p=>p.type==='Achat'), T=c.props.filter(p=>p.type==='Transfert'), G={}; L.forEach(p=>{ (G[p.four]=G[p.four]||[]).push(p); });
  const N=[...new Set(X.mrp.bc.map(b=>b.n))];
  return xnote('Regroupement des besoins par <b>fournisseur</b> · les transferts depuis un autre dépôt sont proposés <b>avant</b> l\'achat. La génération crée des commandes d\'achat en brouillon reliées au calcul '+c.id+'.','i')
   +(Object.keys(G).length?Object.keys(G).map(f=>xcard(esc(f)+' <span class="mini">· '+G[f].length+' ligne(s) · '+U.ar(G[f].reduce((s,p)=>s+p.q*art(p.r).cu,0))+'</span>',
      xtable(['','Matière','>Quantité','>Prix unitaire','>Montant','Commander avant','Livraison souhaitée','Statut',''],G[f].map(p=>[p.st==='Proposée'?'<input type="checkbox" aria-label="Sélectionner"'+(coche(p)?' checked':'')+' onchange="PX.mrpChk(\''+p.id+'\',this.checked)">':'',
        '<b>'+esc(art(p.r).d)+'</b>',p.st==='Proposée'&&!c.sim?'<input class="num" style="width:84px" value="'+FQ(p.q)+'" onchange="PX.mrpQ(\''+p.id+'\',this.value)"> '+art(p.r).u:FQ(p.q),F(art(p.r).cu),F(p.q*art(p.r).cu),
        '<span style="'+(p.lance<T0?'color:var(--danger);font-weight:600':'')+'">'+fds(p.lance)+'</span>',fds(p.need),p.st==='Générée'?xb('Générée','o')+' <span class="mono">'+esc(p.doc)+'</span>':p.st==='Exclue'?xb('Exclue','n'):xb('Proposée','w'),
        p.st!=='Générée'&&!c.sim?'<button class="b b-g b-sm" onclick="PX.mrpEx(\''+p.id+'\')">'+(p.st==='Exclue'?'Réintégrer':'Exclure')+'</button>':''])),'c12')+'<div style="height:12px"></div>').join(''):xcard('Achats',U.empty('Aucune proposition d\'achat dans ce calcul.'),'c12')+'<div style="height:12px"></div>')
   +'<div class="pacts" style="margin-bottom:14px"><button class="b b-p" onclick="PX.mrpGen([\'Achat\',\'Transfert\'])"'+(c.sim||!L.concat(T).some(coche)?' disabled':'')+'>Générer les commandes par fournisseur et les transferts</button></div>'
   +xgrid(xcard('Transferts inter-dépôts',xtable(['N°','Matière','>Quantité','De','Vers','Date','Statut',''],T.filter(p=>p.st!=='Générée').map(p=>['<span class="mini">proposition</span>','<b>'+esc(art(p.r).d)+'</b>',FQ(p.q),art(p.r).autre.dep,'DEP-MP',fds(p.need),xb(p.st,'w'),''])
      .concat(PR.transf.map(t=>['<span class="mono">'+t.n+'</span>','<b>'+esc(art(t.r).d)+'</b>',FQ(t.q),t.de,t.vers,t.date,xb(t.st,t.st==='Réceptionné'?'o':'i'),t.st==='Proposé'?'<button class="b b-p b-sm" onclick="PX.trpRecep(\''+t.n+'\')">Réceptionner</button>':'']))),'c6')
     +xcard('Commandes d\'achat (approvisionnements attendus)',xtable(['Commande','Fournisseur','Lignes','Livraison','Statut',''],N.map(n=>{ const l=X.mrp.bc.filter(b=>b.n===n), b=l[0];
      return ['<span class="mono">'+n+'</span>'+(b.src?'<div class="mini">'+esc(b.src)+'</div>':''),esc(b.four),'<span class="mini">'+l.map(x=>esc(art(x.ref).d)+' × '+FQ(x.qte)).join('<br>')+'</span>',b.date,xb(b.st,b.st==='Confirmée'?'o':'w'),
        b.st==='Brouillon'?'<button class="b b-p b-sm" onclick="mrpConf(\''+n+'\')">Confirmer</button> <button class="b b-g b-sm" onclick="mrpSupp(\''+n+'\')">Supprimer</button>':'']; })),'c6'));
},{sub:'Besoins d\'achat regroupés par fournisseur et transferts inter-dépôts · génération et suivi des commandes',acts:()=>xbtn('Ouvrir le calcul',"go('/production/besoins')")});
})();
