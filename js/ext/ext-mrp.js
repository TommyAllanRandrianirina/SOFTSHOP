/* ══════════════════════════════════════════════════════════════════
   PRODUCTION — CALCUL DES BESOINS NETS
   Propositions de production (produits finis) et d'achat (matières premières, articles négoce)
   à partir du stock, du stock minimal, des commandes d'achat confirmées et des commandes
   de produits finis validées.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const dn  = d => { const m=/^(\d\d)\/(\d\d)/.exec(d||''); return m?Math.round(Date.UTC(2026,+m[2]-1,+m[1])/864e5):0; };
const fdn = n => { const x=new Date(n*864e5); return String(x.getUTCDate()).padStart(2,'0')+'/'+String(x.getUTCMonth()+1).padStart(2,'0'); };
const fdl = n => fdn(n)+'/2026';
const q1  = s => String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'");

/* ── Données : stock et paramètres par produit, commandes, commandes d'achat ── */
const MR = X.mrp = {
  today:DATE_SYS.jjmm,
  par:{h:30, min:true, of:true, arr:true},
  ov:{}, off:{},
  /* produits finis : stock, stock minimal, lot de fabrication, délai de fabrication (jours) */
  pf:[{nom:0,stk:40,min:100,lot:50,delai:2},{nom:1,stk:120,min:80,lot:100,delai:2}],
  /* matières premières : stock minimal, conditionnement d'achat, fournisseur et délai */
  mp:{'MP-0010':{min:30,cond:10,four:'BOUCHERIE ANTSIRABE',delai:3},'MP-0021':{min:50,cond:100,four:'BOYAUX DU SUD',delai:7},
      'MP-0030':{min:2,cond:1,four:'EPICES DE MADAGASCAR',delai:5},'MP-0031':{min:5,cond:5,four:'EPICES DE MADAGASCAR',delai:5},
      'MP-0101':{min:20,cond:5,four:'FERME DU VAKINANKARATRA',delai:2},'MP-0102':{min:30,cond:25,four:'GRANDS MOULINS DAKAR',delai:5},
      'MP-0103':{min:1,cond:1,four:'EPICES DE MADAGASCAR',delai:5}},
  /* articles négoce : conditionnement d'achat et fournisseur habituel */
  ng:{'ART-00087':{cond:6,four:'SOCIETE HUILERIE SOA',delai:4},'ART-00551':{cond:10,four:'GRANDS MOULINS DAKAR',delai:5},
      'ART-00733':{cond:24,four:'DISTRIBUTEUR GENERAL',delai:5},'ART-00300':{cond:6,four:'DISTRIBUTEUR GENERAL',delai:5}},
  /* commandes de produits finis (clients) */
  cpf:[
    {n:'CPF-2026-000031',cl:'BOUTIQUE TANA CENTRE',nom:0,qte:150,date:'18/08',st:'Validée'},
    {n:'CPF-2026-000032',cl:'EPICERIE MAHAMASINA',nom:1,qte:120,date:'20/08',st:'Validée'},
    {n:'CPF-2026-000033',cl:'SUPERETTE IVANDRY',nom:0,qte:80,date:'24/08',st:'Validée'},
    {n:'CPF-2026-000035',cl:'BOUTIQUE TANA CENTRE',nom:1,qte:90,date:'22/08',st:'Validée'},
    {n:'CPF-2026-000034',cl:'RESTAURANT LE JARDIN',nom:1,qte:60,date:'27/08',st:'Brouillon'}],
  /* commandes d'achat : quantité restant à recevoir */
  bc:[
    {n:'BC-2026-000089',four:'GRANDS MOULINS DAKAR',ref:'ART-00551',qte:50,date:'18/08',st:'Confirmée'},
    {n:'BC-2026-000090',four:'FERME DU VAKINANKARATRA',ref:'MP-0101',qte:10,date:'19/08',st:'Confirmée'}]
};
const FOUR_DEF = 'DISTRIBUTEUR GENERAL';
const nbc = () => 'BC-2026-'+String(Math.max(91,...MR.bc.map(b=>+b.n.slice(-6)+1))).padStart(6,'0');
const nomMp = r => { for(const N of X.nom){ const c=N.comp.find(x=>x.r===r); if(c) return c; } return null; };
const libRef = r => { const c=nomMp(r); if(c) return c.d; const a=ARTS().find(x=>x.r===r); return a?a.d:r; };

/* ── Calcul ── */
function mrpCalc(){
  const P=MR.par, H=dn(MR.today)+P.h, t0=dn(MR.today), inH=d=>dn(d)<=H;
  const pri=(k,v)=>MR.ov[k]!==undefined?MR.ov[k]:v;
  const rows=[], bcOk=ref=>MR.bc.filter(b=>b.ref===ref&&b.st==='Confirmée').reduce((a,b)=>a+b.qte,0), bcBr=ref=>MR.bc.filter(b=>b.ref===ref&&b.st==='Brouillon').reduce((a,b)=>a+b.qte,0);
  const prodQ={}, prodDate={};
  /* 1 · produits finis */
  MR.pf.forEach(p=>{ const N=X.nom[p.nom], cs=MR.cpf.filter(c=>c.nom===p.nom&&c.st==='Validée'&&inH(c.date));
    const brut=cs.reduce((a,c)=>a+c.qte,0), appro=X.of.filter(o=>o.nom===p.nom&&(o.st==='Planifié'||o.st==='En cours')).reduce((a,o)=>a+o.q,0);
    const net=brut+(P.min?p.min:0)-p.stk-appro, calc=net>0?(P.arr?Math.ceil(net/p.lot)*p.lot:Math.ceil(net)):0, k='PF'+p.nom, prop=Math.max(0,pri(k,calc));
    const need=cs.length?Math.min(...cs.map(c=>dn(c.date))):t0+p.delai, lance=need-p.delai;
    prodQ[p.nom]=prop; prodDate[p.nom]=need;
    rows.push({k:k,type:'PF',nom:p.nom,ref:N.id,d:N.pf,u:N.u,brut:brut,stk:p.stk,min:P.min?p.min:0,appro:appro,couv:0,net:net,calc:calc,prop:prop,need:need,lance:lance,delai:p.delai,four:'Atelier de production',cu:ofCoutMat(p.nom,1)+fraisDef(p.nom,1),cmds:cs.map(c=>c.n),lot:p.lot}); });
  /* 2 · matières premières : besoin des fabrications proposées + des OF planifiés */
  X.nom.forEach((N,ni)=>N.comp.forEach(c=>{ const m=MR.mp[c.r]||{min:0,cond:1,four:FOUR_DEF,delai:5};
    const dePro=(prodQ[ni]||0)*c.q, deOf=P.of?X.of.filter(o=>o.nom===ni&&o.st==='Planifié').reduce((a,o)=>a+o.q*c.q,0):0, brut=dePro+deOf;
    const appro=bcOk(c.r), couv=bcBr(c.r), net=brut+(P.min?m.min:0)-c.stk-appro-couv, calc=net>1e-9?(P.arr?Math.ceil(net/m.cond-1e-9)*m.cond:Math.ceil(net)):0, k='MP'+c.r, prop=Math.max(0,pri(k,calc));
    const need=prodDate[ni]!==undefined&&dePro>0?prodDate[ni]-(MR.pf.find(p=>p.nom===ni).delai):t0+m.delai;
    rows.push({k:k,type:'MP',ref:c.r,d:c.d,u:'',brut:brut,stk:c.stk,min:P.min?m.min:0,appro:appro,couv:couv,net:net,calc:calc,prop:prop,need:need,lance:need-m.delai,delai:m.delai,four:m.four,cu:c.cu,cond:m.cond}); }));
  /* 3 · articles négoce : commandes clients validées */
  ARTS().filter(a=>a.q!=null&&a.s!=null).forEach(a=>{ const m=MR.ng[a.r]||{cond:1,four:FOUR_DEF,delai:5};
    const cs=(X.cmdCli||[]).filter(c=>inH(c.date)&&c.l.some(l=>l[0]===a.r)), brut=cs.reduce((s,c)=>s+c.l.filter(l=>l[0]===a.r).reduce((x,l)=>x+l[1],0),0);
    const appro=bcOk(a.r), couv=bcBr(a.r), net=brut+(P.min?a.s:0)-a.q-appro-couv, calc=net>0?(P.arr?Math.ceil(net/m.cond)*m.cond:Math.ceil(net)):0, k='NG'+a.r, prop=Math.max(0,pri(k,calc));
    const need=cs.length?Math.min(...cs.map(c=>dn(c.date))):t0+m.delai;
    if(!brut&&!calc&&!appro&&!couv&&a.q>=a.s) return;
    rows.push({k:k,type:'NG',ref:a.r,d:a.d,u:a.u,brut:brut,stk:a.q,min:P.min?a.s:0,appro:appro,couv:couv,net:net,calc:calc,prop:prop,need:need,lance:need-m.delai,delai:m.delai,four:m.four,cu:a.cmup,cond:m.cond,cmds:cs.map(c=>c.n)}); });
  return rows;
}
const incl = r => MR.off[r.k]!==true;
const retard = r => r.lance<dn(MR.today);
const dLance = r => '<span'+(retard(r)?' style="color:var(--danger);font-weight:600"':'')+'>'+fdn(r.lance)+'</span>'+(retard(r)?' '+xb('en retard','d'):'');
const R2 = v => Math.round(v*100)/100;

/* ── Actions ── */
window.mrpPar = (k,v) => { MR.par[k]=v; MR.ov={}; render(); };
window.mrpQte = (k,v) => { MR.ov[k]=Math.max(0,xnum(v)); render(); };
window.mrpChk = (k,on_) => { if(on_) delete MR.off[k]; else MR.off[k]=true; render(); };
window.mrpRaz = () => { MR.ov={}; MR.off={}; render(); toast('Calcul réinitialisé','Quantités proposées recalculées'); };
window.mrpOF = function(){
  const R=mrpCalc().filter(r=>r.type==='PF'&&r.prop>0&&incl(r)); if(!R.length){ toast('Rien à produire','Aucune proposition de production sélectionnée','warn'); return; }
  let n=Math.max(...X.of.map(o=>+o.n.slice(-4)))+1; const cr=[];
  R.forEach(r=>{ const no='OF-2026-'+String(n++).padStart(4,'0'); X.of.unshift({n:no,nom:r.nom,q:r.prop,d:fdl(Math.max(r.lance,dn(MR.today))),st:'Planifié'}); cr.push(no); });
  MR.ov={}; render(); toast('Ordres de fabrication créés',cr.join(', ')+' · statut Planifié · les besoins en matières sont recalculés'); };
window.mrpBC = function(){
  const R=mrpCalc().filter(r=>r.type!=='PF'&&r.prop>0&&incl(r)); if(!R.length){ toast('Rien à acheter','Aucune proposition d\'achat sélectionnée','warn'); return; }
  const G={}; R.forEach(r=>{ (G[r.four]=G[r.four]||[]).push(r); }); const cr=[];
  Object.keys(G).forEach(f=>{ const no=nbc(); G[f].forEach(r=>MR.bc.push({n:no,four:f,ref:r.ref,qte:r.prop,date:fdn(Math.max(r.need,dn(MR.today)+r.delai)),st:'Brouillon'})); cr.push(no+' ('+f+')'); });
  MR.ov={}; render(); toast('Commandes d\'achat créées en brouillon',cr.join(' · ')+' · à confirmer pour être prises en compte comme approvisionnement'); };
window.mrpConf = n => { MR.bc.forEach(b=>{ if(b.n===n&&b.st==='Brouillon') b.st='Confirmée'; }); render(); toast('Commande d\'achat confirmée',n+' · quantités prises en compte dans le calcul des besoins'); };
window.mrpSupp = n => { MR.bc=MR.bc.filter(b=>!(b.n===n&&b.st==='Brouillon')); render(); toast('Brouillon supprimé',n); };

/* ── Écran ── */
const sel = r => xchk(incl(r),"mrpChk('"+q1(r.k)+"',this.checked)",'');
const qin = r => '<input class="num" style="width:84px" value="'+FQ(r.prop)+'" onchange="mrpQte(\''+q1(r.k)+'\',this.value)">';
function tabProd(R){
  const L=R.filter(r=>r.type==='PF'&&r.prop>0);
  if(!L.length) return xnote('Aucune production à proposer : le stock et les fabrications en cours couvrent les commandes validées et le stock minimal.','o');
  return xtable(['','Produit fini','>Commandes','>Stock','>Stock min.','>OF en cours','>Besoin net','>Lot','>À produire','À lancer avant'],
    L.map(r=>[sel(r),'<b>'+esc(r.d)+'</b><br><span class="mini">'+r.ref+' · '+(r.cmds.length?r.cmds.join(', '):'sans commande')+'</span>',FQ(r.brut),FQ(r.stk),FQ(r.min),FQ(r.appro),'<b>'+FQ(r.net)+'</b>',FQ(r.lot),qin(r),dLance(r)]),
    '<span>Besoin net = commandes validées + stock minimal − stock − fabrications en cours ou planifiées · arrondi au lot de fabrication</span>');
}
function tabAchat(R){
  const L=R.filter(r=>r.type!=='PF'&&r.prop>0);
  if(!L.length) return xnote('Aucun achat à proposer : stock, commandes d\'achat confirmées et brouillons couvrent les besoins.','o');
  return xtable(['','Article','>Besoin brut','>Stock','>Stock min.','>BC confirmés','>Besoin net','>À acheter','Fournisseur','À commander avant','>Montant'],
    L.map(r=>[sel(r),'<b>'+esc(r.d)+'</b><br><span class="mini">'+r.ref+'</span> '+(r.type==='MP'?xb('Matière','w'):xb('Négoce','i')),FQ(R2(r.brut)),FQ(r.stk),FQ(r.min),FQ(r.appro),'<b>'+FQ(R2(r.net))+'</b>',qin(r),esc(r.four),dLance(r),F(Math.round(r.prop*r.cu))+' Ar']),
    '<span>Besoin net = besoin brut (production proposée, OF planifiés, commandes clients) + stock minimal − stock − commandes d\'achat confirmées · arrondi au conditionnement</span>'
    +'<span>Total estimé <b>'+F(Math.round(L.filter(incl).reduce((a,r)=>a+r.prop*r.cu,0)))+' Ar</b></span>');
}
function tabDetail(R){
  return xtable(['Type','Référence','Désignation','>Besoin brut','>Stock','>Stock min.','>Appro. attendu','>Brouillon','>Besoin net','>Proposition','Statut'],
    R.map(r=>[r.type==='PF'?xb('Produit fini','o'):r.type==='MP'?xb('Matière première','w'):xb('Négoce','i'),'<span class="mini">'+r.ref+'</span>',esc(r.d),FQ(R2(r.brut)),FQ(r.stk),FQ(r.min),FQ(r.appro),FQ(r.couv),
      '<b style="color:'+(r.net>0?'var(--danger)':'var(--ok)')+'">'+FQ(R2(r.net))+'</b>',r.prop>0?'<b>'+FQ(r.prop)+'</b>':'—',r.prop>0?xb(r.type==='PF'?'À produire':'À acheter','w'):xb('Couvert','o')]),
    '<span>Tous les articles suivis : produits finis, matières premières des nomenclatures et articles de négoce sous commande ou sous stock minimal</span>');
}
function carteBC(){
  const N=[...new Set(MR.bc.map(b=>b.n))];
  if(!N.length) return xnote('Aucune commande d\'achat.','n');
  return xtable(['Commande','Fournisseur','Lignes','>Date prévue','Statut',''],N.map(n=>{ const L=MR.bc.filter(b=>b.n===n), b=L[0];
    return ['<span class="mono">'+n+'</span>',esc(b.four),'<span class="mini">'+L.map(l=>esc(libRef(l.ref))+' × '+FQ(l.qte)).join(' · ')+'</span>',b.date,xb(b.st,b.st==='Confirmée'?'o':'w'),
      b.st==='Brouillon'?'<button class="b b-p b-sm" onclick="mrpConf(\''+n+'\')">Confirmer</button> <button class="b b-s b-sm" onclick="mrpSupp(\''+n+'\')">Supprimer</button>':'']; }),
    '<span>Seules les commandes <b>confirmées</b> sont déduites du besoin ; les brouillons évitent de proposer deux fois le même achat</span>');
}
function carteCmd(){
  return xtable(['Commande','Client','Produit fini','>Quantité','>Date de livraison','Statut'],MR.cpf.map(c=>['<span class="mono">'+c.n+'</span>',esc(c.cl),esc(X.nom[c.nom].pf),FQ(c.qte),c.date,
    xb(c.st,c.st==='Validée'?'o':'n')]),'<span>Seules les commandes <b>validées</b> et livrables dans l\'horizon sont prises en compte</span>');
}
xscr('/production/besoins','Calcul des besoins nets',['Production','Calcul des besoins nets'],'STOCK_GESTION',()=>{
  const R=mrpCalc(), P=MR.par, pr=R.filter(r=>r.type==='PF'&&r.prop>0), ac=R.filter(r=>r.type!=='PF'&&r.prop>0), sous=R.filter(r=>r.stk<r.min).length;
  const nCmd=MR.cpf.filter(c=>c.st==='Validée'&&dn(c.date)<=dn(MR.today)+P.h).length;
  const tabs=xtabs('mrp',['Propositions de production ('+pr.length+')','Propositions d\'achat ('+ac.length+')','Détail du calcul']), t=xt('mrp');
  const bar='<div class="filters"><span class="mini">Horizon</span>'+xsel([['7','7 jours'],['14','14 jours'],['30','30 jours'],['60','60 jours']],String(P.h),"mrpPar('h',+this.value)",'110px')
    +xchk(P.min,"mrpPar('min',this.checked)",'Reconstituer le <b>stock minimal</b>')+xchk(P.of,"mrpPar('of',this.checked)",'Inclure les <b>OF planifiés</b> (matières à réserver)')+xchk(P.arr,"mrpPar('arr',this.checked)",'Arrondir aux <b>lots</b> / conditionnements')
    +'<span class="sp" style="margin-left:auto">'+xbtn('Réinitialiser','mrpRaz()','s',1)+'</span></div>';
  return bar+xgrid(xkpi('Productions proposées',pr.length,'',F(pr.filter(incl).reduce((a,r)=>a+r.prop,0))+' unités à fabriquer')
      +xkpi('Achats proposés',ac.length,'',F(Math.round(ac.filter(incl).reduce((a,r)=>a+r.prop*r.cu,0)))+' Ar estimés')
      +xkpi('Articles sous stock minimal',sous,'','produits finis, matières et négoce')
      +xkpi('Commandes prises en compte',nCmd,'','commandes de produits finis validées'))
    +'<div style="margin-top:12px">'+tabs+'</div><div style="margin-top:12px">'
    +(t===0?xcard('Propositions de production',tabProd(R),'c12','<button class="b b-p" onclick="mrpOF()"'+(pr.some(incl)?'':' disabled')+'>Créer les ordres de fabrication</button>')
     :t===1?xcard('Propositions d\'achat',tabAchat(R),'c12','<button class="b b-p" onclick="mrpBC()"'+(ac.some(incl)?'':' disabled')+'>Générer les commandes d\'achat par fournisseur</button>')
     :xcard('Détail du calcul des besoins nets',tabDetail(R),'c12'))
    +'</div><div style="height:16px"></div>'+xcard('Commandes de produits finis',carteCmd(),'c12')+'<div style="height:16px"></div>'+xcard('Commandes d\'achat',carteBC(),'c12');
},{sub:'Propose les fabrications et les achats nécessaires : stock, stock minimal, commandes d\'achat confirmées et commandes de produits finis validées'});

(function(){ const p=NAV.find(n=>n.id==='prod'); if(p) p.sub.unshift(['Calcul des besoins nets','/production/besoins']); })();
})();
