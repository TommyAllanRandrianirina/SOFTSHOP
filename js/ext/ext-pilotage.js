/* ══════════════════════════════════════════════════════════════════════
   Pilotage — tableaux de bord dynamiques (inspirés de la proposition « TB »)
   Données 100 % fictives, générées de façon déterministe.
   Filtres (segments) : période, dépôt, représentant, groupe de produits.
   Les saisies du simulateur (vente, encaissement, retour) modifient les
   données : stocks, tableaux de bord et alertes se recalculent.
   ══════════════════════════════════════════════════════════════════════ */
(function(){
const MOIS = ['Janv.','Févr.','Mars','Avr.','Mai','Juin','Juil.','Août','Sept.','Oct.','Nov.','Déc.'];
const lbMois = i => i<0?'—':MOIS[i%12]+' '+(2025+Math.floor(i/12));   /* i : 0 = janv. 2025 */
const DEPS = ['Magasin Analakely','Dépôt Ivato','Réserve centrale'];
const DEPC = {'Magasin Analakely':'DEP-VENTE','Dépôt Ivato':'DEP-IVATO','Réserve centrale':'DEP-RESERVE'};
const REPS = ['Tiana Randria','Fara Rasoa','Hery Andrianina','Lanto Rabe'];
const FAMS = ['Épicerie','Hygiène','Boissons','Papeterie','Services'];
const COL  = ['var(--accent)','var(--info)','#AA9E39','#BE123C','#575D8F','var(--ok)'];
const ROT_REF = 40;                        /* rotation de référence (jours de stock) */
const MCUR = (DATE_SYS.date().getFullYear()-2025)*12+DATE_SYS.date().getMonth();   /* mois en cours */

/* ── Génération déterministe ─────────────────────────────────────── */
function prng(s){ return function(){ s|=0; s=s+0x6D2B79F5|0; let t=Math.imul(s^s>>>15,1|s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const R = prng(2026);
const wF=[1,.55,.8,.45,.12], wD=[.5,.28,.22], wR=[1.15,1,.85,.7], cm=[.80,.72,.76,.68,.1];  /* poids famille, dépôt, représentant ; coût/CA */
const dlMix=[[.4,.35,.2,.05],[.3,.4,.2,.1],[.25,.3,.3,.15],[.2,.25,.3,.25]];            /* part du CA par délai 0/30/60/90 j, par représentant */
const ROWS = [];
for(let i=0;i<=MCUR;i++){
  const sais = 1+.18*Math.sin((i%12)/12*6.283-1)+(i>=12?.22:0)+i*.004;
  FAMS.forEach((f,fi)=>DEPS.forEach((d,di)=>REPS.forEach((r,ri)=>{
    const ca = Math.round(0.975e6*wF[fi]*wD[di]*wR[ri]*sais*(.88+R()*.24)/1000)*1000;
    const pr = Math.round(ca*cm[fi]*(.97+R()*.06)/1000)*1000;
    const taux = Math.min(1,.62+ri*.07+R()*.12-(i===MCUR?.12:0));
    const enc = Math.round(ca*taux/1000)*1000;
    const ret = Math.round(ca*(.008+R()*.02+ri*.004)/1000)*1000;
    const dl = dlMix[ri].map(p=>Math.round(ca*p/1000)*1000);
    ROWS.push({i:i,dep:d,rep:r,fam:f,ca:ca,pr:pr,enc:enc,ret:ret,dl:dl});
  })));
}
window.PIL_ROWS = ROWS;   /* série mensuelle (mois × dépôt × représentant × famille), lue par États personnalisés */
/* Clients : chacun rattaché à un représentant, avec un poids sur son CA. */
const CLP = [['BOUTIQUE TANA CENTRE',0,.34],['EPICERIE MAHAMASINA',0,.3],['RESTAURANT LE JARDIN',0,.2],['HOTEL BELLEVUE',0,.16],
  ['SUPERETTE ANALAKELY',1,.4],['CANTINE SCOLAIRE FJKM',1,.3],['GARGOTE CHEZ LALA',1,.3],
  ['GROSSISTE ANDRAVOAHANGY',2,.55],['PHARMACIE CENTRALE',2,.25],['LODGE SAINTE-MARIE',2,.2],
  ['EPICERIE TSIAZOTAFO',3,.5],['KIOSQUE 67 HA',3,.5]].map(c=>({n:c[0],rep:REPS[c[1]],w:c[2]}));

/* ── État des filtres (segments) ─────────────────────────────────── */
const P = {mois:MCUR, dep:'Tous', rep:'Tous', fam:'Tous', tr:'Toutes', art:'Tous', tar:'Tous', cat:'Tous', per:'Mois'};
const ok = r => (P.dep==='Tous'||r.dep===P.dep)&&(P.rep==='Tous'||r.rep===P.rep)&&(P.fam==='Tous'||r.fam===P.fam);
const rows = f => ROWS.filter(r=>ok(r)&&f(r));
const S$ = (a,k) => a.reduce((s,r)=>s+(typeof k==='function'?k(r):r[k]),0);
const pct = (a,b) => b?a/b*100:0;
const an = m => Math.floor(m/12)*12;                                        /* indice de janvier de l'année de m */
const cum = (m,yo) => rows(r=>r.i>=an(m)-(yo||0)*12&&r.i<=m-(yo||0)*12);   /* cumul depuis janvier (yo=1 : N-1) */
const gp = (a,key,keys) => keys.map(k=>({l:k,a:a.filter(r=>r[key]===k)}));
const M0 = m => { const a=m<0?[]:rows(r=>r.i===m); return {ca:S$(a,'ca'),pr:S$(a,'pr'),enc:S$(a,'enc'),ret:S$(a,'ret')}; };
const sg = v => (v>=0?'+':'')+FQ(v)+' %';
const evo = (a,b) => b?((a-b)/b*100):0;

/* ── Composants graphiques (SVG, sans bibliothèque) ──────────────── */
const mio = v => FQ(v/1e6)+' M';
function legende(noms){ return '<div style="display:flex;flex-wrap:wrap;gap:4px 14px;font-size:11.5px;color:var(--ink-2);margin:6px 0 2px">'+noms.map((n,i)=>'<span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:'+COL[i%COL.length]+';margin-right:5px"></i>'+esc(n)+'</span>').join('')+'</div>'; }
function donut(items){
  const tot=S$(items,'v');
  if(!(tot>0)) return '<div class="mini">Aucune donnée pour ces segments.</div>';
  let a=-Math.PI/2; const R0=52,R1=33; let p='';
  items.forEach((it,i)=>{ if(!(it.v>0)) return; const d=it.v/tot*Math.PI*2, a2=a+Math.min(d,6.2829);
    const x=(r,t)=>(60+r*Math.cos(t)).toFixed(1), y=(r,t)=>(60+r*Math.sin(t)).toFixed(1), big=d>Math.PI?1:0;
    p+='<path d="M'+x(R0,a)+' '+y(R0,a)+' A'+R0+' '+R0+' 0 '+big+' 1 '+x(R0,a2)+' '+y(R0,a2)+' L'+x(R1,a2)+' '+y(R1,a2)+' A'+R1+' '+R1+' 0 '+big+' 0 '+x(R1,a)+' '+y(R1,a)+' Z" fill="'+COL[i%COL.length]+'"><title>'+esc(it.l)+' : '+F(Math.round(it.v))+' Ar</title></path>'; a+=d; });
  return '<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap"><svg viewBox="0 0 120 120" style="width:130px;height:130px;flex:none">'+p+'<text x="60" y="64" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">'+mio(tot)+'</text></svg>'
   +'<div style="flex:1;min-width:150px;font-size:12px">'+items.map((it,i)=>'<div style="display:flex;justify-content:space-between;gap:8px;padding:2px 0"><span><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:'+COL[i%COL.length]+';margin-right:6px"></i>'+esc(it.l)+'</span><b class="mini" style="color:var(--ink)">'+FQ(Math.max(0,it.v)/tot*100)+' %</b></div>').join('')+'</div></div>';
}
/* Colonnes groupées : cats = étiquettes, ser = [{n, v:[…]}] (ligne de référence optionnelle). */
function cols(cats,ser,ref){
  if(!cats.length) return '<div class="mini">Aucune donnée pour ces segments.</div>';
  const W=560,H=150,pad=22,max=Math.max(1,...ser.flatMap(s=>s.v),ref||0)*1.1, gw=(W-pad)/cats.length, bw=Math.min(26,gw*.8/ser.length); let g='';
  for(let i=0;i<=3;i++) g+='<line x1="'+pad+'" y1="'+(H*i/3)+'" x2="'+W+'" y2="'+(H*i/3)+'" stroke="var(--line)"/>';
  cats.forEach((c,ci)=>{ ser.forEach((s,si)=>{ const h=Math.max(0,s.v[ci])/max*H, x=pad+ci*gw+(gw-bw*ser.length)/2+si*bw;
      g+='<rect x="'+x.toFixed(1)+'" y="'+(H-h).toFixed(1)+'" width="'+(bw-2)+'" height="'+h.toFixed(1)+'" rx="2" fill="'+COL[si%COL.length]+'"><title>'+esc(s.n)+' · '+esc(c)+' : '+F(Math.round(s.v[ci]))+'</title></rect>'; });
    g+='<text x="'+(pad+ci*gw+gw/2).toFixed(1)+'" y="'+(H+14)+'" text-anchor="middle" font-size="10" fill="var(--ink-3)">'+esc(c.length>11?c.slice(0,10)+'…':c)+'</text>'; });
  if(ref!=null){ const y=H-ref/max*H; g+='<line x1="'+pad+'" y1="'+y.toFixed(1)+'" x2="'+W+'" y2="'+y.toFixed(1)+'" stroke="#BE123C" stroke-dasharray="5 3" stroke-width="1.6"/><text x="'+W+'" y="'+(y-4).toFixed(1)+'" text-anchor="end" font-size="10" fill="#BE123C">référence '+ref+'</text>'; }
  g+='<text x="0" y="10" font-size="9" fill="var(--ink-3)">'+(max>=2e6?mio(max/1.1):F(Math.round(max/1.1)))+'</text>';
  return (ser.length>1?legende(ser.map(s=>s.n)):'')+'<svg viewBox="0 0 '+W+' '+(H+22)+'" style="width:100%;height:auto;overflow:visible">'+g+'</svg>';
}
/* Barres horizontales (une ou deux séries) : items [{l, a, b}]. */
function hbars(items,na,nb){
  const max=Math.max(1,...items.map(i=>Math.max(i.a,i.b||0)));
  return items.length?(nb?legende([na,nb]):'')+items.map(i=>'<div style="margin-bottom:9px"><div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px"><span>'+esc(i.l)+'</span><span class="mini" style="color:var(--ink)"><b>'+F(Math.round(i.a))+'</b>'+(nb?' · '+F(Math.round(i.b)):'')+'</span></div>'
   +'<div class="bar"><i style="width:'+(Math.max(0,i.a)/max*100).toFixed(1)+'%;background:var(--accent)"></i></div>'
   +(nb?'<div class="bar" style="margin-top:2px"><i style="width:'+(Math.max(0,i.b)/max*100).toFixed(1)+'%;background:var(--info)"></i></div>':'')+'</div>').join(''):'<div class="mini">Aucune donnée pour ces segments.</div>';
}

/* ── Barre de segments ───────────────────────────────────────────── */
window.tbSet = (k,v) => { P[k]=(k==='mois'?+v:v); if(k==='fam') P.art='Tous'; render(); };
window.tbReset = () => { P.mois=MCUR; P.dep='Tous'; P.rep='Tous'; P.fam='Tous'; P.tr='Toutes'; P.art='Tous'; P.tar='Tous'; P.cat='Tous'; P.per='Mois'; render(); };
function segments(o){
  o=o||{}; const opt=(a,all)=>[['Tous',all]].concat(a), et=!!o.etiq;                       /* etiq : libellés au-dessus des filtres, grille régulière */
  const sel=(k,list,w)=>xsel(list,P[k],'tbSet(\''+k+'\',this.value)',et?'100%':w);
  const fld=(l,h)=>et?'<div class="pf-f"><label>'+l+'</label>'+h+'</div>':h;
  const mois=[]; for(let i=MCUR;i>=12;i--) mois.push([i,lbMois(i)]);
  const hd=(o.nomois?'':fld('Période',sel('mois',mois,'130px')))+fld('Dépôt',sel('dep',opt(DEPS,'Tous les dépôts'),'170px'))
   +(o.norep?'':fld('Représentant',sel('rep',opt(REPS,'Tous les représentants'),'190px')))+fld('Groupe de produits',sel('fam',opt(FAMS,'Tous les groupes'),'160px'))
   +(o.extra||[]).map(e=>fld(e[0],sel(e[1],e[2],e[3]))).join('');
  const rst='<button class="b b-g b-sm" onclick="tbReset()">Réinitialiser</button>';
  const rec='<span class="mini" style="margin-left:auto">'+(o.nomois?'Stock actuel':lbMois(P.mois))+' · '+(P.dep==='Tous'?'tous dépôts':P.dep)+(o.norep?'':' · '+(P.rep==='Tous'?'tous représentants':P.rep))+' · '+(P.fam==='Tous'?'tous groupes':P.fam)+'</span>';
  return et ? '<div class="pf-bar"><div class="pf-g">'+hd+'</div><div class="pf-ft">'+rst+rec+'</div></div>'
    : '<div class="filters" style="flex-wrap:wrap;gap:8px;align-items:center">'+hd+rst+rec+'</div>';
}
const acts = () => xbtn('Simulateur',"modal('tb-sim')",'p')+' '+xbtn('Exporter',"modal('export')");
const vide = () => xnote('Aucune donnée pour cette combinaison de segments : élargissez les filtres.','w');
const SUBS = {acts:acts};

/* ── Menu ────────────────────────────────────────────────────────── */
(function(){ const n=NAV.find(x=>x.id==='pilotage'); [['TB · Ventes et rentabilité','/pilotage/tb/ventes'],['TB · Évolution du CA','/pilotage/tb/evolution'],['TB · Représentants','/pilotage/tb/representants'],
  ['TB · Groupes par dépôt','/pilotage/tb/groupes'],['TB · Stocks et rotation','/pilotage/tb/stocks'],['TB · Encaissement et créances','/pilotage/tb/encaissement'],['TB · Retours','/pilotage/tb/retours']].forEach(s=>n.sub.push(s)); })();

/* Clients : répartition du CA des lignes filtrées sur les clients du représentant. */
function clients(a){ return CLP.map(c=>{ const l=a.filter(r=>r.rep===c.rep); return {n:c.n,rep:c.rep,ca:S$(l,'ca')*c.w,enc:S$(l,'enc')*c.w,ret:S$(l,'ret')*c.w}; }).filter(x=>x.ca>0).sort((x,y)=>y.ca-x.ca); }
const delais = a => [['Comptant',0],['≤ 30 j',1],['≤ 60 j',2],['≤ 90 j',3]].map(t=>({l:t[0],v:S$(a,r=>r.dl[t[1]])}));
const tendance = () => { const t=[]; for(let i=Math.max(12,P.mois-7);i<=P.mois;i++) t.push(i); return t; };

/* 1 · Ventes, marges et rentabilité */
xscr('/pilotage/tb/ventes','Ventes, marges et rentabilité',['Pilotage','Ventes et rentabilité'],'RAPPORTS_CONSULTATION',()=>{
  const a=rows(r=>r.i===P.mois); if(!a.length) return segments()+vide();
  const m=M0(P.mois), c=S$(cum(P.mois),'ca'), cN1=S$(cum(P.mois,1),'ca'), marge=m.ca-m.pr;
  const gr=gp(a,'fam',FAMS).filter(g=>g.a.length), tot=m.ca;
  const dep=gp(a,'dep',DEPS).map(g=>({l:g.l,v:S$(g.a,'ca')})).filter(x=>x.v);
  return segments()+xgrid(xkpi('Ventes du mois',F(m.ca),'Ar',sg(evo(m.ca,M0(P.mois-12).ca))+' vs N-1')+xkpi('Prix de revient',F(m.pr),'Ar',FQ(pct(m.pr,m.ca))+' % du CA')
    +xkpi('Marge brute',F(marge),'Ar',FQ(pct(marge,m.ca))+' % de marge')+xkpi('Cumul année',F(c),'Ar',sg(evo(c,cN1))+' vs N-1')
    +xcard('% de vente par groupe de produits',xtable(['Groupe','>% vente','>Ventes du mois','>Prix de revient','>Marge brute','>% marge'],gr.map(g=>{const ca=S$(g.a,'ca'),pr=S$(g.a,'pr');return [esc(g.l),FQ(pct(ca,tot))+' %',F(ca),F(pr),F(ca-pr),FQ(pct(ca-pr,ca))+' %'];}),'<span>Total <b>'+F(tot)+' Ar</b></span>'),'c8')
    +xcard('% de marge par groupe',hbars(gr.map(g=>({l:g.l,a:pct(S$(g.a,'ca')-S$(g.a,'pr'),S$(g.a,'ca'))})).sort((x,y)=>y.a-x.a)),'c4')
    +xcard('Pour aller plus loin','<div style="padding:4px 2px" class="mini">Ventes par dépôt : <b>Ventes par groupe et dépôt</b>. CA par client et délai de paiement : <b>Encaissements et créances</b>.</div>','c12'));
},SUBS);

/* 2 · Évolution du CA */
xscr('/pilotage/tb/evolution','Évolution du chiffre d\'affaires',['Pilotage','Évolution du CA'],'RAPPORTS_CONSULTATION',()=>{
  const m=P.mois, a=rows(r=>r.i===m); if(!a.length) return segments()+vide();
  const mc=M0(m).ca, mp=M0(m-12).ca, cN=S$(cum(m),'ca'), cP=S$(cum(m,1),'ca'), fl=FAMS.filter(f=>P.fam==='Tous'||f===P.fam);
  const fv=(mm,f)=>S$(rows(r=>r.i===mm&&r.fam===f),'ca'), fc=(f,yo)=>S$(cum(m,yo).filter(r=>r.fam===f),'ca'), tr=tendance();
  return segments()+xgrid(xkpi('Ventes '+lbMois(m),F(mc),'Ar',sg(evo(mc,M0(m-1).ca))+' vs mois précédent')+xkpi('Même mois N-1',F(mp),'Ar',sg(evo(mc,mp))+' d\'évolution')
    +xkpi('Cumul année N',F(cN),'Ar','janvier à '+MOIS[m%12].toLowerCase())+xkpi('Cumul N-1',F(cP),'Ar',sg(evo(cN,cP))+' d\'évolution')
    +xcard('Évolution des ventes sur 3 mois consécutifs',cols(fl,[{n:lbMois(m-2),v:fl.map(f=>fv(m-2,f))},{n:lbMois(m-1),v:fl.map(f=>fv(m-1,f))},{n:lbMois(m),v:fl.map(f=>fv(m,f))},{n:lbMois(m-12)+' (N-1)',v:fl.map(f=>fv(m-12,f))}]),'c8')
    +xcard('Tendance sur 8 mois',cols(tr.map(i=>MOIS[i%12]),[{n:'N',v:tr.map(i=>M0(i).ca)},{n:'N-1',v:tr.map(i=>M0(i-12).ca)}]),'c4')
    +xcard('Ventes du mois — comparatif exercice antérieur (N-1)',cols(fl,[{n:lbMois(m),v:fl.map(f=>fv(m,f))},{n:lbMois(m-12),v:fl.map(f=>fv(m-12,f))}]),'c6')
    +xcard('Cumul des ventes — comparatif N-1 (même période)',cols(fl,[{n:'Cumul N',v:fl.map(f=>fc(f,0))},{n:'Cumul N-1',v:fl.map(f=>fc(f,1))}]),'c6'));
},SUBS);

/* 3 · Représentants */
xscr('/pilotage/tb/representants','Performance des représentants',['Pilotage','Représentants'],'RAPPORTS_CONSULTATION',()=>{
  const a=rows(r=>r.i===P.mois); if(!a.length) return segments()+vide();
  const L=gp(a,'rep',REPS).filter(g=>g.a.length).map(g=>({n:g.l,ca:S$(g.a,'ca'),enc:S$(g.a,'enc'),ret:S$(g.a,'ret'),mb:S$(g.a,'ca')-S$(g.a,'pr')})).sort((x,y)=>y.ca-x.ca);
  const T={ca:S$(L,'ca'),enc:S$(L,'enc'),ret:S$(L,'ret')};
  return segments()+xgrid(xkpi('Meilleur représentant',esc(L[0].n),'',F(L[0].ca)+' Ar')+xkpi('CA total',F(T.ca),'Ar',L.length+' représentant(s)')
    +xkpi('Taux d\'encaissement',FQ(pct(T.enc,T.ca)),'%',F(T.ca-T.enc)+' Ar restent à encaisser')+xkpi('Taux de retour',FQ(pct(T.ret,T.ca)),'%',F(T.ret)+' Ar')
    +xcard('Chiffre d\'affaires et encaissement par représentant',hbars(L.map(x=>({l:x.n,a:x.ca,b:x.enc})),'CA','Encaissement'),'c12')
    +xcard('Classement',xtable(['#','Représentant','>CA','>Encaissé','>Taux enc.','>Retours','>Marge brute'],L.map((x,i)=>[i+1,esc(x.n),F(x.ca),F(x.enc),FQ(pct(x.enc,x.ca))+' %',F(x.ret),F(x.mb)]),'<span>Voir aussi : commissions des représentants</span>'),'c12'));
},SUBS);

/* 4 · Groupes par dépôt */
xscr('/pilotage/tb/groupes','Ventes par groupe de produits et par dépôt',['Pilotage','Groupes par dépôt'],'RAPPORTS_CONSULTATION',()=>{
  const a=rows(r=>r.i===P.mois); if(!a.length) return segments()+vide();
  const dd=gp(a,'dep',DEPS).filter(g=>g.a.length), fams=FAMS.filter(f=>a.some(r=>r.fam===f));
  return segments()+xgrid(dd.map(g=>xcard(esc(g.l),donut(fams.map(f=>({l:f,v:S$(g.a.filter(r=>r.fam===f),'ca')}))),dd.length>2?'c4':dd.length>1?'c6':'c12')).join('')
    +xcard('Matrice groupe × dépôt (Ar)',xtable(['Groupe'].concat(dd.map(g=>'>'+g.l),['>Total']),fams.map(f=>[esc(f)].concat(dd.map(g=>F(S$(g.a.filter(r=>r.fam===f),'ca'))),[F(S$(a.filter(r=>r.fam===f),'ca'))])),'<span>Total <b>'+F(S$(a,'ca'))+' Ar</b></span>'),'c12'));
},SUBS);

/* 5 · Stocks, rotation, stock mort (calculé en direct sur les articles et les stocks par dépôt) */
X.tbVentesArt = X.tbVentesArt||{};
function artStock(){
  return ARTS().filter(a=>a.q!=null&&a.s!=null&&(P.fam==='Tous'||a.c===P.fam)).map(a=>{
    const h=[...a.r].reduce((s,ch)=>s+ch.charCodeAt(0),0), vendu=Math.max(1,Math.round(a.s*(3+(h%9))+(X.tbVentesArt[a.r]||0)));          /* ventes annuelles estimées */
    const dd=DB.stkDep&&DB.stkDep[a.r];
    const q=Math.max(0,P.dep==='Tous'?a.q:(dd&&dd[DEPC[P.dep]]?dd[DEPC[P.dep]].re:0));
    const jours=Math.round(q/(vendu/365)), der=(h*7)%260;                 /* der : jours depuis la dernière vente */
    return {r:a.r,d:a.d,c:a.c,q:q,s:window.secuArt?secuArt(a.r):a.s,val:q*a.cmup,marge:q*(a.pv-a.cmup),jours:jours,der:der,mort:q>0&&der>180};
  });
}
xscr('/pilotage/tb/stocks','Stocks, rotation et stock mort',['Pilotage','Stocks et rotation'],'RAPPORTS_CONSULTATION',()=>{
  const S0={nomois:true,norep:true}, L=artStock().filter(x=>x.q>0||x.s>0); if(!L.length) return segments(S0)+vide();
  const val=S$(L,'val'), mort=L.filter(x=>x.mort), sous=L.filter(x=>x.q<x.s), top=L.slice().sort((x,y)=>y.marge-x.marge).slice(0,8);
  const fam=FAMS.map(f=>({l:f,v:S$(L.filter(x=>x.c===f),'marge')})).filter(x=>x.v>0), ar=L.slice().sort((x,y)=>y.val-x.val).slice(0,8);
  const act=L.filter(x=>x.q<x.s||x.mort||x.jours>ROT_REF*3).slice(0,10);
  return segments(S0)+xgrid(xkpi('Valeur du stock (CMUP)',F(val),'Ar',L.length+' articles')+xkpi('Marge attendue',F(S$(L,'marge')),'Ar','si tout le stock est vendu au prix public')
    +xkpi('Sous le stock de sécurité',sous.length,'',sous.length?'réapprovisionnement à lancer':'aucun')+xkpi('Stock mort',F(S$(mort,'val')),'Ar',mort.length+' article(s) sans vente depuis plus de 180 j')
    +xcard('Stock réel vs stock de sécurité',cols(ar.map(x=>x.d),[{n:'Stock de sécurité',v:ar.map(x=>x.s)},{n:'Stock réel',v:ar.map(x=>x.q)}]),'c8')
    +xcard('Jours de stock vs rotation de référence',cols(ar.map(x=>x.d),[{n:'Jours de stock',v:ar.map(x=>Math.min(x.jours,400))}],ROT_REF),'c4')
    +xcard('Marge attendue sur stock par produit',hbars(top.map(x=>({l:x.d,a:x.marge}))),'c4')+xcard('Marge sur stock par groupe',donut(fam),'c4')
    +xcard('Stock mort',mort.length?donut(mort.map(x=>({l:x.d,v:x.val}))):'<div class="mini">Aucun stock mort sur ces segments.</div>','c4')
    +xcard('Réapprovisionnement et liquidation',xtable(['Article','Groupe','>Stock','>Sécurité','>Jours de stock','>Dern. vente','Action'],act.map(x=>[esc(x.d),esc(x.c),F(x.q),F(x.s),x.jours,x.der+' j',x.q<x.s?xb('Réapprovisionner','w'):x.mort?xb('Liquider','d'):xb('Surstock','i')]),'<span>Les seuils viennent de la fiche article ; le stock vient des mouvements réels.</span>'),'c12'));
},SUBS);

/* 6 · Encaissement, créances, délai de paiement */
const TR = {'Toutes':[0,1e15],'< 1 M':[0,1e6],'1 à 5 M':[1e6,5e6],'> 5 M':[5e6,1e15]};
xscr('/pilotage/tb/encaissement','Encaissement, créances et délai de paiement',['Pilotage','Encaissement et créances'],'RAPPORTS_CONSULTATION',()=>{
  const a=rows(r=>r.i===P.mois); if(!a.length) return segments()+vide();
  const t=TR[P.tr], cl=clients(a).filter(x=>x.ca>=t[0]&&x.ca<t[1]), m=M0(P.mois), tr=tendance();
  const live = P.mois===MCUR ? S$((X.enc||[]).filter(e=>e.st!=='Rejeté'),'enc') : 0;
  const cr=CLIENTS(), r30=S$(cr,'r30'), r60=S$(cr,'r60'), r90=S$(cr,'r90'), rec=S$(X.rec||[],'reste');
  return segments()+'<div class="filters" style="gap:8px;align-items:center"><span class="mini">Segment « CA par client »</span>'+Object.keys(TR).map(v=>'<button class="b b-sm '+(P.tr===v?'b-p':'b-s')+'" onclick="tbSet(\'tr\',\''+v+'\')">'+v+'</button>').join('')+'</div>'
   +xgrid(xkpi('CA du mois',F(m.ca),'Ar','')+xkpi('Encaissé',F(m.enc),'Ar',FQ(pct(m.enc,m.ca))+' % du CA'+(live?' · dont '+F(live)+' Ar des livreurs':''))
    +xkpi('Reste à encaisser',F(m.ca-m.enc),'Ar','créances du mois')+xkpi('Créances en retard',F(r30+r60+r90),'Ar',F(r90)+' Ar à plus de 60 jours')
    +xcard('CA et encaissement par client',hbars(cl.slice(0,8).map(x=>({l:x.n,a:x.ca,b:x.enc})),'CA','Encaissement'),'c6')
    +xcard('Chiffre d\'affaires par délai de paiement',donut(delais(a)),'c6')
    +xcard('Encaissement vs CA sur 8 mois',cols(tr.map(i=>MOIS[i%12]),[{n:'CA',v:tr.map(i=>M0(i).ca)},{n:'Encaissement',v:tr.map(i=>M0(i).enc)}]),'c8')
    +xcard('Créances clients par ancienneté',cols(['≤ 30 j','≤ 60 j','≤ 90 j'],[{n:'Créances',v:[r30,r60,r90]}]),'c4')
    +xcard('Plus gros retards d\'échéance',xtable(['Facture','Client','>Reste dû','>Retard','Relance'],(X.rec||[]).slice().sort((x,y)=>y.jr-x.jr).slice(0,5).map(x=>[esc(x.fa),esc(x.cl),F(x.reste),x.jr+' j',x.rv?xb(x.rv,'i'):xb('À relancer','w')]),'<span>Reste à recouvrer (tournées) : <b>'+F(rec)+' Ar</b></span>'),'c12'));
},SUBS);

/* 7 · Retours */
X.tbRet = X.tbRet||[];
xscr('/pilotage/tb/retours','Retours et avoirs',['Pilotage','Retours'],'RAPPORTS_CONSULTATION',()=>{
  const a=rows(r=>r.i===P.mois); if(!a.length) return segments()+vide();
  const m=M0(P.mois), rp=M0(P.mois-1), tr=tendance();
  const byR=gp(a,'rep',REPS).filter(g=>g.a.length).map(g=>({l:g.l,a:S$(g.a,'ca'),b:S$(g.a,'ret')}));
  const byF=gp(a,'fam',FAMS).filter(g=>g.a.length).map(g=>({l:g.l,v:S$(g.a,'ret')}));
  const pire=byR.slice().sort((x,y)=>pct(y.b,y.a)-pct(x.b,x.a))[0];
  return segments()+xgrid(xkpi('Retours du mois',F(m.ret),'Ar',FQ(pct(m.ret,m.ca))+' % du CA')+xkpi('Mois précédent',F(rp.ret),'Ar',sg(evo(m.ret,rp.ret))+' d\'évolution')
    +xkpi('Taux de retour le plus élevé',esc(pire.l),'',FQ(pct(pire.b,pire.a))+' %')+xkpi('Retours saisis (simulateur)',X.tbRet.length,'','remis en stock')
    +xcard('Retour par représentant sur le mois',hbars(byR,'CA','Retours'),'c6')+xcard('Retours par groupe de produits',donut(byF),'c6')
    +xcard('Évolution des retours',cols(tr.map(i=>MOIS[i%12]),[{n:'Retours',v:tr.map(i=>M0(i).ret)}]),'c8')
    +xcard('Retours enregistrés',X.tbRet.length?xtable(['Date','Article','>Qté','>Montant','Dépôt'],X.tbRet.map(x=>[x.d,esc(x.a),x.q,F(x.m),esc(x.dep)])):'<div class="mini">Aucun retour saisi : utilisez le simulateur pour en enregistrer un et voir les tableaux se mettre à jour.</div>','c4'));
},SUBS);

/* 8 · Statistiques de prix (remplace « Classements »)
   Données fictives déterministes, par article : historique du tarif public et du coût (CMUP) sur 20 mois avec changements datés,
   volumes vendus (avec effet de prix) et prix réellement pratiqué = tarif public × mix de tarifs × remise du représentant × indice du dépôt × remise article. */
const SEUIL_MARGE = 15;                                   /* taux de marge (%) sous lequel un article est à surveiller */
const TVA = .20;
const TARIFS = {'Public':1,'Professionnel':.93,'Grossiste':.86,'Promotion':.8};                 /* coefficient par rapport au tarif public */
const MIX_TAR = {'Public':.45,'Professionnel':.3,'Grossiste':.18,'Promotion':.07};              /* part des ventes par tarif, tous clients */
const CATS = {'Détaillant':{'Public':.8,'Professionnel':.1,'Promotion':.1},'Restauration':{'Public':.2,'Professionnel':.7,'Promotion':.1},
  'Collectivité':{'Professionnel':.6,'Grossiste':.4},'Revendeur':{'Grossiste':1}};              /* mix de tarifs par catégorie de client */
const REM_REP = {'Tiana Randria':0,'Fara Rasoa':.01,'Hery Andrianina':.02,'Lanto Rabe':.035};  /* remise moyenne négociée par représentant */
const IDX_DEP = {'Magasin Analakely':1,'Dépôt Ivato':.97,'Réserve centrale':.94};               /* indice de prix par dépôt */
const GRAN = ['Mois','Cumul','Semaine','Jour'];
const TR_MARGE = [['< 0 %',-1e9,0],['0 à 10 %',0,10],['10 à 20 %',10,20],['> 20 %',20,1e9]];
const mixTar = () => P.tar!=='Tous' ? {[P.tar]:1} : P.cat!=='Tous' ? CATS[P.cat] : MIX_TAR;
const coefTar = () => { const t=mixTar(); return Object.keys(t).reduce((s,k)=>s+t[k]*TARIFS[k],0); };
const remRep = () => P.rep!=='Tous' ? REM_REP[P.rep] : REPS.reduce((s,r,i)=>s+REM_REP[r]*wR[i],0)/S$(wR,v=>v);
const idxDep = () => P.dep!=='Tous' ? IDX_DEP[P.dep] : DEPS.reduce((s,d,i)=>s+IDX_DEP[d]*wD[i],0);
const facteur = (ev,i) => ev.reduce((f,e)=>e.m<=i?f*(1+e.d):f,1);
/* Articles filtrés (groupe, article) avec historique de prix public, de coût et de volume (indice de mois : 0 = janv. 2025) */
/* Changements datés d'un article (tarif public : ep · coût d'achat : ec) ; indice de mois : 0 = janv. 2025 */
const evPrix = a => { const h=[...a.r].reduce((s,ch)=>s+ch.charCodeAt(0),0);
  return {h:h,ep:[{m:2+h%6,d:.02+(h%5)*.01},{m:11+h%6,d:((h>>3)%7-3)*.015+.01}],ec:[{m:4+h%5,d:.02+((h>>2)%4)*.01},{m:13+h%5,d:.015}]}; };
/* Historique complet pour l'état personnalisé : une ligne par article et par changement de prix */
const histPrix = () => { const o=[];
  ARTS().filter(a=>a.pv>0&&a.cmup>0).forEach(a=>{ const v=evPrix(a), fp=facteur(v.ep,MCUR), fc=facteur(v.ec,MCUR);
    v.ep.forEach(e=>o.push({a:a,m:e.m,j:1+(v.h+e.m*7)%28,n:'Tarif public',p0:a.pv/fp*facteur(v.ep,e.m-1),p1:a.pv/fp*facteur(v.ep,e.m)}));
    v.ec.forEach(e=>o.push({a:a,m:e.m,j:1+(v.h+e.m*5)%28,n:'Coût d\'achat (CMUP)',p0:a.cmup/fc*facteur(v.ec,e.m-1),p1:a.cmup/fc*facteur(v.ec,e.m)})); });
  return o; };
const artP = () => { const l0=ARTS().filter(a=>a.pv>0&&a.cmup>0&&(P.fam==='Tous'||a.c===P.fam)), l1=l0.filter(a=>P.art==='Tous'||a.r===P.art);
  return (l1.length?l1:l0).map(a=>{
    const v=evPrix(a), h=v.h, ep=v.ep, ec=v.ec;
    const fp=facteur(ep,MCUR), fc=facteur(ec,MCUR), vm=Math.max(1,Math.round((a.s||1)*(3+h%9)))/12, el=.6+(h%5)*.2;      /* el : élasticité du volume au prix */
    return {r:a.r,d:a.d,c:a.c,ep:ep,ec:ec,ra:(h>>1)%7*.008,pub:i=>a.pv/fp*facteur(ep,i),cout:i=>a.cmup/fc*facteur(ec,i),
      vol:i=>vm*(1+.15*Math.sin(i/12*6.283+h))*ep.reduce((f,e)=>e.m<=i?f*Math.max(.3,1-el*e.d):f,1)}; }); };
const pm = (L,i,f) => { const d=S$(L,x=>x.vol(i)); return d?S$(L,x=>f(x,i)*x.vol(i))/d:0; };                      /* moyenne pondérée par les volumes */
const cumPm = (L,i,f) => { let n=0,d=0; for(let j=an(i);j<=i;j++){ n+=S$(L,x=>f(x,j)*x.vol(j)); d+=S$(L,x=>x.vol(j)); } return d?n/d:0; };
/* Série de l'évolution du prix moyen selon la période choisie (semaine et jour : variations simulées autour du prix mensuel) */
const seriePrix = (L,prix,cout) => {
  const m=P.mois, br=k=>(((k*2654435761)>>>0)%1000/1000-.5)*.012;
  if(P.per==='Cumul'){ const t=[]; for(let i=an(m);i<=m;i++) t.push(i); return {l:t.map(i=>MOIS[i%12]),p:t.map(i=>cumPm(L,i,prix)),c:t.map(i=>cumPm(L,i,cout))}; }
  if(P.per==='Semaine'){ const w=[0,1,2,3,4,5,6,7], mi=k=>k<4?m-1:m; return {l:w.map(k=>MOIS[mi(k)%12]+' S'+(k%4+1)),p:w.map(k=>pm(L,mi(k),prix)*(1+br(k+m*10))),c:w.map(k=>pm(L,mi(k),cout))}; }
  if(P.per==='Jour'){ const j=[]; for(let d=17;d<=30;d++) j.push(d); return {l:j.map(String),p:j.map(d=>pm(L,m,prix)*(1+br(d+m*100))),c:j.map(()=>pm(L,m,cout))}; }
  const t=tendance(); return {l:t.map(i=>MOIS[i%12]),p:t.map(i=>pm(L,i,prix)),c:t.map(i=>pm(L,i,cout))};
};
/* Courbes : cats = étiquettes, ser = [{n, v:[…]}] ; l'axe suit l'amplitude des séries pour lire les variations de prix. */
function lignes(cats,ser){
  if(!cats.length) return '<div class="mini">Aucune donnée pour ces segments.</div>';
  const W=560,H=150,pad=46,all=ser.flatMap(s=>s.v),mn=Math.min(...all),mx=Math.max(...all),ec=(mx-mn||1)*.15,lo=mn-ec,hi=mx+ec,n=cats.length,gw=(W-pad-6)/Math.max(1,n-1),pas=n>12?2:1; let g='';
  const X=i=>pad+i*gw, Y=v=>H-(v-lo)/(hi-lo)*H;
  for(let i=0;i<=3;i++) g+='<line x1="'+pad+'" y1="'+(H*i/3)+'" x2="'+W+'" y2="'+(H*i/3)+'" stroke="var(--line)"/><text x="0" y="'+(H*i/3+3).toFixed(1)+'" font-size="9" fill="var(--ink-3)">'+F(Math.round(hi-(hi-lo)*i/3))+'</text>';
  ser.forEach((s,si)=>{ g+='<polyline fill="none" stroke="'+COL[si%COL.length]+'" stroke-width="2" points="'+s.v.map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' ')+'"/>';
    s.v.forEach((v,i)=>{ g+='<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(v).toFixed(1)+'" r="2.6" fill="'+COL[si%COL.length]+'"><title>'+esc(s.n)+' · '+esc(cats[i])+' : '+F(Math.round(v))+' Ar</title></circle>'; }); });
  cats.forEach((c,i)=>{ if(i%pas===0) g+='<text x="'+X(i).toFixed(1)+'" y="'+(H+16)+'" text-anchor="middle" font-size="10" fill="var(--ink-3)">'+esc(c)+'</text>'; });
  return (ser.length>1?legende(ser.map(s=>s.n)):'')+'<svg viewBox="0 0 '+W+' '+(H+22)+'" style="width:100%;height:auto;overflow:visible">'+g+'</svg>';
}
/* Icônes de l'historique des prix : toujours dans une colonne de largeur fixe (.pf-ic), donc alignées sur une même verticale.
   bon = true si une hausse est favorable (tarif public), false si elle est défavorable (coût d'achat). */
const PICO = {up:'<path d="M4 17l6-6 4 4 6-7"/><path d="M15 8h5v5"/>',down:'<path d="M4 7l6 6 4-4 6 7"/><path d="M15 16h5v-5"/>',flat:'<path d="M4 12h16"/><path d="m16 8 4 4-4 4"/>'};
const icoP = (n,c,t) => '<span class="pf-ic" style="color:'+c+'" title="'+t+'"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+PICO[n]+'</svg></span>';
const dirP = (v,bon) => Math.abs(v)<.05 ? icoP('flat','var(--ink-3)','Stable') : icoP(v>0?'up':'down',(v>0)===bon?'var(--ok)':'#BE123C',v>0?'Hausse':'Baisse');
(function(){ if(document.getElementById('pf-css')) return; const st=document.createElement('style'); st.id='pf-css';
  st.textContent='.pf-bar{border:1px solid var(--line);border-radius:10px;background:var(--surface);padding:12px 14px;margin-bottom:14px}'
   +'.pf-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px 14px}'
   +'.pf-f{display:flex;flex-direction:column;gap:4px;min-width:0}.pf-f label{font-size:11px;font-weight:600;letter-spacing:.03em;text-transform:uppercase;color:var(--ink-3)}'
   +'.pf-f select{width:100%!important;min-width:0;height:34px;font-size:13px;text-overflow:ellipsis}'
   +'.pf-ft{display:flex;align-items:center;gap:10px;margin-top:10px;padding-top:10px;border-top:1px solid var(--line)}'
   +'.pf-ic{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;flex:0 0 24px;vertical-align:middle}.pf-ic svg{display:block}'
   +'@media(max-width:1100px){.pf-g{grid-template-columns:repeat(2,minmax(0,1fr))}}';
  document.head.appendChild(st); })();
const etatPrix = t => t<0 ? ['Marge négative','d'] : t<SEUIL_MARGE ? ['Marge faible','w'] : ['Conforme','o'];
/* Segments propres aux prix : article, tarif, catégorie de client, période */
const segPrix = () => { const arts=ARTS().filter(a=>a.pv>0&&a.cmup>0&&(P.fam==='Tous'||a.c===P.fam));
  return segments({etiq:1,extra:[['Article','art',[['Tous','Tous les articles']].concat(arts.map(a=>[a.r,a.d])),'210px'],['Tarif','tar',[['Tous','Tous les tarifs']].concat(Object.keys(TARIFS)),'160px'],
    ['Catégorie de client','cat',[['Tous','Toutes les catégories de client']].concat(Object.keys(CATS)),'250px'],['Découpage de la période','per',GRAN,'160px']]}); };
xscr('/pilotage/statistiques-prix','Statistiques de prix',['Pilotage','Statistiques de prix'],'RAPPORTS_CONSULTATION',()=>{
  const L=artP(); if(!L.length) return segPrix()+vide();
  const m=P.mois, K=coefTar()*(1-remRep())*idxDep(), prix=(x,i)=>x.pub(i)*K*(1-x.ra), cout=(x,i)=>x.cout(i), pub=(x,i)=>x.pub(i);
  const mu=x=>prix(x,m)-x.cout(m), tx=x=>pct(mu(x),prix(x,m)), art=x=>esc(x.d)+' <span class="mini">'+esc(x.r)+'</span>';
  const p0=pm(L,m,prix), c0=pm(L,m,cout), pub0=pm(L,m,pub), pN1=pm(L,m-12,prix), pM1=pm(L,m-1,prix);
  const tt=L.map(tx), mt=S$(tt,v=>v)/tt.length, sd=Math.sqrt(S$(tt,v=>(v-mt)*(v-mt))/tt.length), neg=L.filter(x=>mu(x)<0);
  const G=FAMS.map(f=>{ const g=L.filter(x=>x.c===f); if(!g.length) return null; const p=pm(g,m,prix), c=pm(g,m,cout);
    return {l:f,n:g.length,min:Math.min(...g.map(x=>prix(x,m))),max:Math.max(...g.map(x=>prix(x,m))),p:p,c:c,t:pct(p-c,p)}; }).filter(Boolean);
  const sr=seriePrix(L,prix,cout), surv=L.filter(x=>tx(x)<SEUIL_MARGE).sort((x,y)=>tx(x)-tx(y)).slice(0,10);
  /* écarts de prix : prix pratiqué vs tarif public ; variations du tarif public vs il y a 12 mois */
  const ec=x=>(prix(x,m)/pub(x,m)-1)*100, ord=L.slice().sort((x,y)=>ec(y)-ec(x)), va=x=>evo(pub(x,m),pub(x,m-12));
  const tEc=a=>xtable(['Article','>Tarif public','>Prix pratiqué','>Écart'],a.map(x=>[art(x),F(pub(x,m)),F(prix(x,m)),sg(ec(x))]));
  const tVa=a=>a.length?xtable(['Article','>Il y a 12 mois','>Actuel','>Variation'],a.map(x=>[art(x),F(pub(x,m-12)),F(pub(x,m)),sg(va(x))])):'<div class="mini">Aucun article sur la période.</div>';
  /* impact des changements de tarif des 12 derniers mois : moyennes mensuelles sur 3 mois avant / après la date de changement */
  const win=(a,b)=>{ const t=[]; for(let i=Math.max(0,a);i<=b;i++) t.push(i); return t; }, moy=(t,f)=>S$(t,f)/t.length;
  const I=[]; L.forEach(x=>x.ep.forEach(e=>{ if(e.m>m-12&&e.m<=m) I.push({x:x,e:e}); }));
  const IM=I.map(o=>{ const x=o.x, av=win(o.e.m-3,o.e.m-1), ap=win(o.e.m,Math.min(o.e.m+2,m));
    return {x:x,m:o.e.m,p0:prix(x,o.e.m-1),p1:prix(x,o.e.m),v0:moy(av,i=>x.vol(i)),v1:moy(ap,i=>x.vol(i)),ca0:moy(av,i=>prix(x,i)*x.vol(i)),ca1:moy(ap,i=>prix(x,i)*x.vol(i))}; })
    .sort((x,y)=>Math.abs(y.ca1-y.ca0)-Math.abs(x.ca1-x.ca0)).slice(0,8);
  /* comparaison multi-tarifs et prix par dépôt */
  const TT=Object.keys(TARIFS).map(t=>[t,pm(L,m,(x,i)=>x.pub(i)*TARIFS[t])]).concat([['Prix réellement pratiqué',p0]]);
  const refD=DEPS.reduce((s,d,i)=>s+IDX_DEP[d]*wD[i],0);
  const DD=DEPS.map(d=>{ const p=pm(L,m,(x,i)=>x.pub(i)*coefTar()*(1-remRep())*IDX_DEP[d]*(1-x.ra));
    return {d:d,i:IDX_DEP[d],e:(IDX_DEP[d]/refD-1)*100,p:p,t:pct(p-c0,p),ca:S$(ROWS.filter(r=>r.i===m&&r.dep===d&&(P.rep==='Tous'||r.rep===P.rep)&&(P.fam==='Tous'||r.fam===P.fam)),'ca')}; });
  /* historique des prix : évolution mensuelle depuis janv. 2025 et changements datés (tarif public et coût d'achat) */
  const H0=[]; for(let i=0;i<=m;i++) H0.push(i);
  const HM=[]; for(let i=m;i>=Math.max(0,m-11);i--) HM.push(i);
  const HP=[]; L.forEach(x=>{ x.ep.forEach(e=>{ if(e.m<=m) HP.push({x:x,m:e.m,n:'Tarif public',bon:true,p0:x.pub(e.m-1),p1:x.pub(e.m)}); });
    x.ec.forEach(e=>{ if(e.m<=m) HP.push({x:x,m:e.m,n:'Coût d\'achat (CMUP)',bon:false,p0:x.cout(e.m-1),p1:x.cout(e.m)}); }); });
  HP.sort((x,y)=>y.m-x.m||x.x.d.localeCompare(y.x.d));
  return segPrix()+xgrid(xkpi('Prix de vente moyen HT',F(p0),'Ar','TTC : '+F(p0*(1+TVA))+' Ar · TVA '+FQ(TVA*100)+' %')
    +xkpi('Prix de revient moyen (CMUP)',F(c0),'Ar','base de calcul de la marge')
    +xkpi('Marge unitaire moyenne',F(p0-c0),'Ar','prix de vente − CMUP')
    +xkpi('Taux de marge moyen',FQ(pct(p0-c0,p0)),'%','seuil de surveillance '+SEUIL_MARGE+' %')
    +xkpi('Écart min / max du taux de marge',FQ(Math.min(...tt))+' / '+FQ(Math.max(...tt)),'%','dispersion (écart-type) : '+FQ(sd)+' pt')
    +xkpi('Articles à marge négative',neg.length,'',neg.length?esc(neg.slice(0,2).map(x=>x.d).join(', ')):'aucun article vendu sous le coût')
    +xkpi('Évolution du prix moyen',sg(evo(p0,pN1)),'','vs N-1 · '+sg(evo(p0,pM1))+' vs mois précédent')
    +xkpi('Remise moyenne vs tarif public',FQ((1-p0/pub0)*100),'%','mix de tarifs, remises représentants, dépôt')
    +xcard('Évolution du prix moyen pondéré · '+P.per.toLowerCase(),cols(sr.l,[{n:'Prix de vente moyen',v:sr.p},{n:'Prix de revient moyen',v:sr.c}])
      +(P.per==='Semaine'||P.per==='Jour'?'<div class="mini">Détail '+P.per.toLowerCase()+' : variations simulées autour du prix mensuel.</div>':''),'c8')
    +xcard('Articles par tranche de marge',cols(TR_MARGE.map(t=>t[0]),[{n:'Articles',v:TR_MARGE.map(t=>L.filter(x=>tx(x)>=t[1]&&tx(x)<t[2]).length)}]),'c4')
    +xcard('Historique des prix · '+lbMois(0)+' à '+lbMois(m),lignes(H0.map(i=>MOIS[i%12]+(i%12===0?' '+String(2025+Math.floor(i/12)).slice(2):'')),[{n:'Tarif public',v:H0.map(i=>pm(L,i,pub))},{n:'Prix pratiqué',v:H0.map(i=>pm(L,i,prix))},{n:'Prix de revient (CMUP)',v:H0.map(i=>pm(L,i,cout))}])
      +'<div class="mini">'+(P.art==='Tous'?'Moyenne pondérée par les volumes sur les articles filtrés.':'Article : '+esc(L[0].d)+'.')+'</div>','c12')
    +xcard('Historique mensuel des prix',xtable(['','Mois','>Tarif public','>Prix pratiqué','>Prix de revient','>Marge unitaire','>Taux de marge','>Variation du prix pratiqué'],
      HM.map(i=>{ const pp=pm(L,i,prix), cc=pm(L,i,cout), v=i>0?evo(pp,pm(L,i-1,prix)):0; return [dirP(v,true),lbMois(i),F(pm(L,i,pub)),F(pp),F(cc),F(pp-cc),FQ(pct(pp-cc,pp))+' %',i>0?sg(v):'—']; }),
      '<span>12 derniers mois jusqu\'à '+lbMois(m)+' · variation par rapport au mois précédent</span>'),'c12')
    +xcard('Historique des changements de prix',HP.length?xtable(['','Date','Article','Nature','>Ancien prix','>Nouveau prix','>Variation'],
      HP.slice(0,12).map(h=>{ const v=evo(h.p1,h.p0); return [dirP(v,h.bon),lbMois(h.m),art(h.x),esc(h.n),F(h.p0),F(h.p1),sg(v)]; }),
      '<span>'+Math.min(12,HP.length)+' changement(s) les plus récents sur '+HP.length+' · tarif public : hausse favorable · coût d\'achat : hausse défavorable</span>')
      :'<div class="mini">Aucun changement de prix sur la période.</div>','c12')
    +xcard('Prix de vente vs prix de revient par groupe',cols(G.map(g=>g.l),[{n:'Prix de vente moyen',v:G.map(g=>g.p)},{n:'Prix de revient moyen',v:G.map(g=>g.c)}]),'c8')
    +xcard('Taux de marge par groupe (%)',hbars(G.map(g=>({l:g.l,a:g.t})).sort((x,y)=>y.a-x.a)),'c4')
    +xcard('Top · articles vendus le plus cher',tEc(ord.slice(0,5)),'c6')+xcard('Flop · articles vendus le moins cher',tEc(ord.slice(-5).reverse()),'c6')
    +xcard('Plus fortes hausses de prix (vs N-1)',tVa(L.filter(x=>va(x)>.05).sort((x,y)=>va(y)-va(x)).slice(0,5)),'c6')
    +xcard('Plus fortes baisses de prix (vs N-1)',tVa(L.filter(x=>va(x)<-.05).sort((x,y)=>va(x)-va(y)).slice(0,5)),'c6')
    +xcard('Impact des changements de tarif (3 mois avant / après)',IM.length?xtable(['Article','Date','>Prix avant','>Prix après','>Volume/mois avant','>Volume/mois après','>CA/mois avant','>CA/mois après','Impact'],
      IM.map(x=>{ const d=evo(x.ca1,x.ca0); return [art(x.x),lbMois(x.m),F(x.p0),F(x.p1),F(Math.round(x.v0)),F(Math.round(x.v1))+' <span class="mini">'+sg(evo(x.v1,x.v0))+'</span>',F(x.ca0),F(x.ca1)+' <span class="mini">'+sg(d)+'</span>',
        d>1?xb('CA en hausse','o'):d<-1?xb('CA en baisse','d'):xb('Stable','n')]; }),'<span>Changements de tarif public des 12 derniers mois, classés par variation de CA</span>')
      :'<div class="mini">Aucun changement de tarif sur la période.</div>','c12')
    +xcard('Comparaison multi-tarifs',xtable(['Tarif','>Prix moyen','>Prix de revient moyen','>Marge unitaire','>Taux de marge','>Écart vs public'],
      TT.map((t,i)=>{ const b=i===TT.length-1; return [b?'<b>'+esc(t[0])+'</b>':esc(t[0]),F(t[1]),F(c0),F(t[1]-c0),FQ(pct(t[1]-c0,t[1]))+' %',sg(evo(t[1],pub0))]; }),
      '<span>Tarif public, professionnel, grossiste et promotion, face au prix réellement pratiqué</span>'),'c6')
    +xcard('Prix par site / dépôt',xtable(['Dépôt','>Indice de prix','>Écart vs moyenne','>Prix moyen pratiqué','>Taux de marge','>CA du mois','Politique tarifaire'],
      DD.map(d=>[esc(d.d)+' <span class="mini">'+DEPC[d.d]+'</span>',FQ(d.i*100),sg(d.e),F(d.p),FQ(d.t)+' %',F(d.ca),Math.abs(d.e)<=2?xb('Alignée','o'):xb('À vérifier','w')]),
      '<span>Tous les dépôts, quel que soit le filtre dépôt · alignée si l\'écart à la moyenne ne dépasse pas 2 %</span>'),'c6')
    +xcard('Fourchette de prix par groupe',xtable(['Groupe','>Articles','>Prix min','>Prix moyen','>Prix max','>Taux de marge'],G.map(g=>[esc(g.l),g.n,F(g.min),F(g.p),F(g.max),FQ(g.t)+' %']),
      '<span>Prix réellement pratiqués au mois sélectionné</span>'),'c6')
    +xcard('Articles à surveiller',surv.length?xtable(['Article','>Prix de revient','>Prix pratiqué','>Marge','>Taux','État'],surv.map(x=>{ const e=etatPrix(tx(x)); return [art(x),F(x.cout(m)),F(prix(x,m)),F(mu(x)),FQ(tx(x))+' %',xb(e[0],e[1])]; }),
      '<span>Seuil de marge : <b>'+SEUIL_MARGE+' %</b></span>'):'<div class="mini">Aucun article sous le seuil de marge de '+SEUIL_MARGE+' %.</div>','c6'));
},SUBS);

/* ── Simulateur : les saisies se propagent aux stocks et aux tableaux de bord ── */
const rd = k => { const e=mb().querySelector('[data-k="'+k+'"]'); return e?e.value:''; };
const optsA = () => ARTS().filter(a=>a.q!=null).map(a=>'<option value="'+esc(a.r)+'">'+esc(a.d)+' — stock '+a.q+'</option>').join('');
const optsL = l => l.map(x=>'<option>'+esc(x)+'</option>').join('');
xmodal('tb-sim',()=>({s:'m',t:'Simulateur d\'activité',b:xnote('Chaque saisie met à jour le stock de l\'article et le chiffre d\'affaires, l\'encaissement ou les retours du mois en cours : ouvrez ensuite les tableaux de bord pour voir l\'effet.','i')
  +'<div class="frow fr2"><div class="f"><label>Opération</label><select data-k="op"><option value="v">Vente</option><option value="e">Encaissement client</option><option value="r">Retour client</option></select></div>'
  +'<div class="f"><label>Article</label><select data-k="art">'+optsA()+'</select></div></div>'
  +'<div class="frow fr3"><div class="f"><label>Quantité</label><input class="num" data-k="q" value="5"></div><div class="f"><label>Dépôt</label><select data-k="dep">'+optsL(DEPS)+'</select></div><div class="f"><label>Représentant</label><select data-k="rep">'+optsL(REPS)+'</select></div></div>'
  +'<div class="f"><label>Part encaissée (vente)</label><select data-k="pe"><option value="1">100 % (comptant)</option><option value=".5">50 %</option><option value="0">0 % (à crédit)</option></select></div>',
  f:xpied(1,'tbSimuler()','Enregistrer')}));
window.tbSimuler = function(){
  const op=rd('op'), art=artDe(rd('art')), q=Math.max(1,Math.round(xnum(rd('q'))||1)), dep=rd('dep'), rep=rd('rep'), pe=+rd('pe')||0, ca=Math.round(art.pv*q), pr=Math.round(art.cmup*q);
  const fam=FAMS.includes(art.c)?art.c:'Services', ligne=ROWS.find(r=>r.i===MCUR&&r.dep===dep&&r.rep===rep&&r.fam===fam);
  if(!ligne){ toast('Combinaison introuvable','Dépôt, représentant ou groupe inconnu','err'); return; }
  const sd=DB.stkDep&&DB.stkDep[art.r]&&DB.stkDep[art.r][DEPC[dep]];
  const fiche=DB.articles.find(x=>x.r===art.r)||X.artPlus.find(x=>x.r===art.r);
  if(op==='v'){
    ligne.ca+=ca; ligne.pr+=pr; ligne.enc+=Math.round(ca*pe); ligne.dl[pe===1?0:1]+=ca;
    if(fiche&&fiche.q!=null) fiche.q=Math.max(0,fiche.q-q); if(sd) sd.re=Math.max(0,sd.re-q);
    X.tbVentesArt[art.r]=(X.tbVentesArt[art.r]||0)+q;
    xfin(['Vente enregistrée',F(ca)+' Ar · stock de « '+art.d+' » réduit de '+q]);
  } else if(op==='e'){
    const m=Math.min(ligne.ca-ligne.enc,ca); ligne.enc+=m;
    xfin(['Encaissement enregistré',F(m)+' Ar ajoutés à l\'encaissement du mois']);
  } else {
    ligne.ret+=ca; if(fiche&&fiche.q!=null) fiche.q+=q; if(sd) sd.re+=q;
    X.tbRet.push({d:aujourdhui,a:art.d,q:q,m:ca,dep:dep});
    xfin(['Retour enregistré',F(ca)+' Ar · stock de « '+art.d+' » remis en rayon (+'+q+')']);
  }
};
window.tbData = {rows:ROWS, P:P};
})();

/* ══════════════════════════════════════════════════════
   MENU PILOTAGE — groupes et barre de navigation interne
   Aligné sur le bundle softshop-bundle.html
   ══════════════════════════════════════════════════════ */
(function(){
  /* Alias d'écrans : routes legacy -> routes TB */
  SCR['/pilotage/ventes'] = SCR['/pilotage/tb/ventes'];
  SCR['/pilotage/stocks'] = SCR['/pilotage/tb/stocks'];
  SCR['/pilotage/sites']  = SCR['/pilotage/tb/groupes'];
  SCR['/pilotage/classements'] = SCR['/pilotage/statistiques-prix'];

  /* Groupes du menu Pilotage */
  var GR=[
    ["Vue d’ensemble",          [["Synthèse d’activité",'/pilotage'],['Tableaux par thème','/pilotage/tableaux']]],
    ['Ventes et commercial',         [['Ventes et rentabilité','/pilotage/tb/ventes',['/pilotage/ventes']],
                                      ['Évolution du CA','/pilotage/tb/evolution'],
                                      ['Ventes par groupe et dépôt','/pilotage/tb/groupes',['/pilotage/sites']],
                                      ['Représentants et retours','/pilotage/tb/representants',['/pilotage/tb/retours']],
                                      ['Statistiques de prix','/pilotage/statistiques-prix',['/pilotage/classements']]]],
    ['Stocks et logistique',         [['Stocks et rotation','/pilotage/tb/stocks',['/pilotage/stocks']],
                                      ['Logistique et livraisons','/pilotage/tb/logistique']]],
    ['Trésorerie et recouvrement',[['Encaissements et créances','/pilotage/tb/encaissement',['/pilotage/creances','/pilotage/canaux']]]],
    ['Équipe, outils et rapports',[['Tâches de l’équipe','/pilotage/taches-equipe'],
                                        ['Affectation par listing','/pilotage/affectations'],
                                        ['Récupération OCR','/pilotage/ocr'],
                                        ['Bibliothèque de rapports','/pilotage/rapports']]]
  ];

  /* Index route -> [groupeIdx, pageIdx] */
  var gDe={};
  GR.forEach(function(g,i){
    g[1].forEach(function(p,j){
      gDe[p[1]]=[i,j];
      (p[2]||[]).forEach(function(x){ gDe[x]=[i,j]; });
    });
  });

  /* Barre d'onglets horizontale en haut de l'écran */
  var barrePil = function(){
    var c=gDe[key()];
    if(!c||GR[c[0]][1].length<2) return '';
    return '<div style="border:1px solid var(--line);border-radius:10px;margin-bottom:14px;background:var(--surface)">'
      +'<div style="display:flex;gap:6px;flex-wrap:wrap;padding:8px 10px">'
      +GR[c[0]][1].map(function(p,j){
        return '<a href="javascript:void 0" onclick="go(\''+p[1]+'\')" style="text-decoration:none;padding:4px 11px;border-radius:14px;font-size:12.5px;'
          +(j===c[1]?'background:var(--accent);color:var(--accent-ink,#fff)':'background:var(--surface-3);color:var(--ink)')
          +'">'+esc(p[0])+'</a>';
      }).join('')+'</div></div>';
  };

  /* Injecter la barre dans chaque écran Pilotage */
  Object.keys(gDe).forEach(function(r){
    if(SCR[r]) SCR[r].bc=['Pilotage',GR[gDe[r][0]][0]];
  });
  new Set(Object.keys(gDe).map(function(r){ return SCR[r]; }).filter(Boolean))
    .forEach(function(sc){
      var o=sc.r;
      sc.r=function(){ return barrePil()+o.apply(this,arguments); };
      sc._barrePil=1;   /* barre d'onglets déjà ajoutée : ext-flotte.js ne la rajoute pas (doublon) */
      sc._r0=o;         /* rendu sans barre, réutilisé par les écrans fusionnés (ext-flotte.js) */
    });

  /* Reconstruire le sous-menu NAV avec les 5 groupes */
  var n=NAV.find(function(x){ return x.id==='pilotage'; });
  if(n){
    n.sub=GR.map(function(g){
      return [g[0], g[1][0][1], g[1].reduce(function(a,p){ return a.concat(p[1],p[2]||[]); },[])];
    });
    n.r='/pilotage';
  }
})();
