/* ══════════════════════════════════════════════════════════════════
   ACHATS › FRAIS D'APPROCHE — ACHATS LOCAUX ET IMPORTATIONS
   Remplace l'écran « Achats import » (ext-evol2.js, route /achats/import).
   Dossier d'approche : rattachement de réceptions / factures fournisseurs, saisie des frais
   (réels et prévisionnels, multidevise), répartition par nature de frais (montant, quantité,
   poids, volume, égale, manuelle), contrôle et validation → mise à jour du coût de revient
   (CMUP), écritures comptables générées puis contrôlées avant comptabilisation, clôture, historique.
   Choix de conception retenus : périmètre local + import · valorisation au CMUP ·
   comptabilisation automatique avec contrôle avant validation.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;

/* ── Référentiels ── */
const NAT = {
  Import:[['Transport international','Fret maritime, aérien','poids'],['Assurance','Assurance marchandises','montant'],['Douane','Droits et taxes douanières','montant'],
    ['Transit','Honoraires transitaire','montant'],['Portuaire','Manutention, débarquement','poids'],['Transport local','Port vers entrepôt','poids'],
    ['Administratif','Frais bancaires, dossiers','montant'],['Autres','Magasinage, commissions','montant']],
  Local:[['Transport et livraison','Acheminement fournisseur → dépôt','poids'],['Manutention et chargement','Chargement, déchargement','quantite'],['Assurance transport','Assurance de la marchandise','montant'],
    ['Frais de transit local','Transitaire, formalités','montant'],['Frais de magasinage','Stockage temporaire','volume'],['Autres frais complémentaires','Divers','montant']]};
const METH = [['montant','Au prorata du montant'],['quantite','Au prorata des quantités'],['poids','Au prorata du poids'],['volume','Au prorata du volume'],['egale','Répartition égale'],['manuelle','Répartition manuelle']];
const METH_L = m => (METH.find(x=>x[0]===m)||METH[0])[1];
const ST = ['Brouillon','En cours','Validé','Clôturé'], STK = ['n','i','o','n'];
const DEV = {MGA:1, EUR:4900, USD:4500, CNY:620};
const PAYS = ['Madagascar','Chine','France','Inde','Afrique du Sud','Maurice','Émirats arabes unis','Thaïlande','Autre'];
const TVAR = ['Récupérable','Non récupérable'], REGL = ['Non réglé','Partiellement réglé','Réglé'];
const iso = d => d ? String(d).split('/').reverse().join('-') : '';
const fr = s => s ? String(s).split('-').reverse().join('/') : '';
const qs = s => "'"+String(s).replace(/'/g,"\\'")+"'";
const usr = () => (W.ROLES && W.S && ROLES[S.role]) ? ROLES[S.role].u : 'R. Andria';
const maintenant = () => (typeof aujourdhui!=='undefined'?aujourdhui:'14/08/2026')+' '+new Date().toTimeString().slice(0,5);

/* Poids (kg) et volume (m³) unitaires estimés depuis la désignation (« 25 kg », « 1,5 L »…), modifiables par ligne */
const poidsU = a => { const m=/(\d+(?:[.,]\d+)?)\s*(kg|g|l|cl|ml)\b/i.exec((a&&a.d)||''); if(!m) return 1; const v=parseFloat(m[1].replace(',','.')), u=m[2].toLowerCase();
  return u==='kg'||u==='l' ? v : u==='cl' ? v/100 : v/1000; };
const volU = a => Math.round(poidsU(a)*1.3)/1000;
/* Réceptions et factures fournisseurs validées, et leurs lignes (prix net de remise, en Ar) */
const recDispo = () => (DB.achats||[]).filter(d=>['BRC','FA'].includes(d.ty) && d.e>=2);
const lignesDoc = d => ((d.lignes&&d.lignes.length) ? d.lignes : (typeof lignesDemo==='function' ? lignesDemo(d) : [])).filter(l=>l.a)
  .map(l=>{ const a=artDe(l.a); return {src:d.n, a:l.a, q:+l.q||0, pu:Math.round((+l.pu||0)*(1-(+l.rem||0)/100)), kg:poidsU(a), m3:volU(a)}; });

/* ── Données de démonstration ── */
if(!(DB.achats||[]).some(d=>d.n==='BRC-2026-000120')){
  const L=[{a:'ART-00920',q:2000,pu:15680},{a:'ART-00087',q:1500,pu:26950},{a:'ART-02001',q:5000,pu:4410}];
  (DB.achats=DB.achats||[]).push({n:'BRC-2026-000120', ty:'BRC', tyl:'Réception', sens:1, d:'10/08/2026', ec:'', t:'FOURNISSEUR IMPORT SARL', tc:'FRN-IMP-01', dep:'DEP-RESERVE', site:'Analakely',
    ht:L.reduce((s,l)=>s+l.q*l.pu,0), tva:0, ttc:L.reduce((s,l)=>s+l.q*l.pu,0), rr:0, e:2, el:'Validé', rel:0, cr:'N. Rabe', lignes:L.map(l=>Object.assign({nb:l.q, rem:0}, l))});
}
const nouvLignes = ns => ns.reduce((acc,n)=>{ const d=(DB.achats||[]).find(x=>x.n===n); return d ? acc.concat(lignesDoc(d)) : acc; }, []);
const hist = (D, a) => D.hist.unshift({h:maintenant(), u:usr(), a:a});
X.fap = X.fap || [
  {n:'DFA-2026-0001', type:'Import', st:1, four:'FOURNISSEUR IMPORT SARL', pays:'Chine', dev:'EUR', taux:4900, dCmd:'02/07/2026', dExp:'12/07/2026', dArr:'09/08/2026',
   refFac:'INV-CN-55871', refDou:'DAU-2026-04412', dep:'DEP-RESERVE', cree:'03/07/2026', obs:'Conteneur 20 pieds · Shanghai → Toamasina',
   recs:['BRC-2026-000120'], lignes:nouvLignes(['BRC-2026-000120']), meth:{},
   frais:[
    {cat:'Transport international', lib:'Fret maritime Shanghai → Toamasina', prev:true, prest:'Budget', fac:'', dfac:'', dev:'EUR', mt:950, taux:4900, tva:'Non récupérable', reg:'Non réglé', aff:'*'},
    {cat:'Transport international', lib:'Fret maritime', prev:false, prest:'MAERSK LINE', fac:'MSK-88123', dfac:'05/08/2026', dev:'USD', mt:900, taux:4500, tva:'Non récupérable', reg:'Réglé', aff:'*'},
    {cat:'Assurance', lib:'Assurance ad valorem', prev:false, prest:'ARO Assurances', fac:'ARO-2026-3321', dfac:'06/07/2026', dev:'MGA', mt:310000, taux:1, tva:'Non récupérable', reg:'Réglé', aff:'*'},
    {cat:'Douane', lib:'Droits et taxes à l\'importation', prev:false, prest:'Douanes Toamasina', fac:'DAU-2026-04412', dfac:'09/08/2026', dev:'MGA', mt:2800000, taux:1, tva:'Non récupérable', reg:'Réglé', aff:'*'},
    {cat:'Transit', lib:'Honoraires de dédouanement', prev:false, prest:'SDV Transit', fac:'SDV-77810', dfac:'10/08/2026', dev:'MGA', mt:650000, taux:1, tva:'Récupérable', reg:'Non réglé', aff:'*'},
    {cat:'Portuaire', lib:'Manutention et débarquement', prev:true, prest:'SMMC', fac:'', dfac:'', dev:'MGA', mt:380000, taux:1, tva:'Récupérable', reg:'Non réglé', aff:'*'},
    {cat:'Transport local', lib:'Camion Toamasina → Antananarivo', prev:false, prest:'Transports Rabe', fac:'TR-1288', dfac:'11/08/2026', dev:'MGA', mt:420000, taux:1, tva:'Récupérable', reg:'Non réglé', aff:[0,1]},
    {cat:'Administratif', lib:'Frais bancaires (crédit documentaire)', prev:false, prest:'BNI Madagascar', fac:'BNI-CD-0412', dfac:'03/07/2026', dev:'MGA', mt:85000, taux:1, tva:'Non récupérable', reg:'Réglé', aff:[]}],
   hist:[{h:'11/08/2026 16:20', u:'N. Rabe', a:'Frais de transport local saisis (TR-1288)'},{h:'10/08/2026 09:05', u:'N. Rabe', a:'Réception BRC-2026-000120 rattachée'},{h:'03/07/2026 10:12', u:'N. Rabe', a:'Dossier d\'importation créé'}], ecr:null, compta:false},
  {n:'DFA-2026-0002', type:'Local', st:0, four:'GRANDS MOULINS DAKAR', pays:'Madagascar', dev:'MGA', taux:1, dCmd:'05/08/2026', dExp:'', dArr:'11/08/2026', refFac:'', refDou:'', dep:'DEP-RESERVE', cree:'11/08/2026', obs:'',
   recs:['BRC-2026-000112'], lignes:nouvLignes(['BRC-2026-000112']), meth:{},
   frais:[{cat:'Transport et livraison', lib:'Livraison Ivato → Analakely', prev:false, prest:'Transports Rabe', fac:'TR-1291', dfac:'11/08/2026', dev:'MGA', mt:180000, taux:1, tva:'Récupérable', reg:'Non réglé', aff:'*'},
     {cat:'Manutention et chargement', lib:'Déchargement', prev:false, prest:'Dockers Analakely', fac:'DA-118', dfac:'11/08/2026', dev:'MGA', mt:45000, taux:1, tva:'Non récupérable', reg:'Réglé', aff:'*'}],
   hist:[{h:'11/08/2026 15:40', u:'N. Rabe', a:'Dossier d\'achat local créé, réception BRC-2026-000112 rattachée'}], ecr:null, compta:false},
  {n:'DFA-2026-0003', type:'Import', st:3, four:'TROPICAL IMPORT', pays:'Thaïlande', dev:'USD', taux:4450, dCmd:'10/05/2026', dExp:'22/05/2026', dArr:'24/06/2026', refFac:'TH-INV-2210', refDou:'DAU-2026-03190', dep:'DEP-RESERVE', cree:'10/05/2026', obs:'',
   recs:['BRC-2026-000071'], lignes:[{src:'BRC-2026-000071', a:'ART-00412', q:300, pu:88000, kg:25, m3:.033},{src:'BRC-2026-000071', a:'ART-00551', q:400, pu:4200, kg:1, m3:.0013}], meth:{},
   frais:[{cat:'Transport international', lib:'Fret maritime', prev:false, prest:'CMA CGM', fac:'CMA-55102', dfac:'20/06/2026', dev:'USD', mt:1100, taux:4450, tva:'Non récupérable', reg:'Réglé', aff:'*'},
     {cat:'Douane', lib:'Droits et taxes', prev:false, prest:'Douanes Toamasina', fac:'DAU-2026-03190', dfac:'24/06/2026', dev:'MGA', mt:2950000, taux:1, tva:'Non récupérable', reg:'Réglé', aff:'*'},
     {cat:'Transit', lib:'Transitaire', prev:false, prest:'SDV Transit', fac:'SDV-76001', dfac:'25/06/2026', dev:'MGA', mt:520000, taux:1, tva:'Récupérable', reg:'Réglé', aff:'*'}],
   hist:[{h:'02/07/2026 11:00', u:'F. Rasoa', a:'Dossier clôturé'},{h:'01/07/2026 17:30', u:'F. Rasoa', a:'Écritures comptabilisées (journal ACH)'},{h:'30/06/2026 10:15', u:'N. Rabe', a:'Répartition validée · coût de revient mis à jour'}], ecr:null, compta:true}];
X.fapF = X.fapF || {q:'', four:'*', type:'*', st:'*', du:'', au:''};
X.fapEd = X.fapEd || null;

/* ── Calculs ── */
const natures = D => NAT[D.type] || NAT.Import;
const methDe = (D, cat) => D.meth[cat] || ((natures(D).find(x=>x[0]===cat)||[])[2]) || 'montant';
const ar = f => Math.round((+f.mt||0)*(+f.taux||1));
/* Frais retenus : les réels ; un prévisionnel n'est retenu que tant qu'aucun frais réel n'est saisi pour sa nature */
const retenus = D => { const reel=new Set(D.frais.filter(f=>!f.prev).map(f=>f.cat)); return D.frais.map((f,i)=>({f:f, i:i})).filter(x=>!x.f.prev || !reel.has(x.f.cat)); };
const baseL = (l, m) => m==='montant' ? l.q*l.pu : m==='quantite' ? l.q : m==='poids' ? l.q*l.kg : m==='volume' ? l.q*l.m3 : 1;
const idxAff = (D, f) => f.aff==='*' ? D.lignes.map((_,i)=>i) : (f.aff||[]).filter(i=>i<D.lignes.length);
function calc(D){
  const L=D.lignes, tot=L.map(()=>0), parFrais=[];
  retenus(D).forEach(({f,i})=>{ const mt=ar(f), m=methDe(D, f.cat), idx=idxAff(D, f), part=L.map(()=>0);
    if(idx.length){ if(m==='manuelle') idx.forEach(j=>part[j]=+((f.man||{})[j]||0));
      else { const b=idx.map(j=>baseL(L[j], m)), bt=b.reduce((s,x)=>s+x,0); idx.forEach((j,k)=>part[j]= bt ? mt*b[k]/bt : mt/idx.length); } }
    part.forEach((v,j)=>tot[j]+=v);
    parFrais.push({f:f, i:i, mt:mt, m:m, part:part, nonAff:!idx.length, ecart: idx.length && m==='manuelle' ? mt-part.reduce((s,x)=>s+x,0) : 0}); });
  const lig=L.map((l,j)=>{ const val=l.q*l.pu, rev=val+tot[j], a=artDe(l.a); return Object.assign({}, l, {j:j, val:val, fr:tot[j], rev:rev, u:l.q?rev/l.q:0, pa:l.pu, cmup:l.cmupAvant!=null?l.cmupAvant:a.cmup}); });
  const val=lig.reduce((s,x)=>s+x.val,0), frT=lig.reduce((s,x)=>s+x.fr,0);
  const parCat={}; natures(D).forEach(n=>parCat[n[0]]={prev:0, reel:0, ret:0});
  D.frais.forEach(f=>{ const c=parCat[f.cat]=parCat[f.cat]||{prev:0,reel:0,ret:0}; if(f.prev) c.prev+=ar(f); else c.reel+=ar(f); });
  parFrais.forEach(p=>{ parCat[p.f.cat].ret+=p.mt; });
  return {lig:lig, parFrais:parFrais, val:val, fr:frT, total:val+frT, engages:parFrais.reduce((s,p)=>s+p.mt,0),
    nonAff:parFrais.filter(p=>p.nonAff).reduce((s,p)=>s+p.mt,0), ecarts:parFrais.filter(p=>Math.abs(p.ecart)>=1), parCat:parCat,
    prevNonFact:parFrais.filter(p=>p.f.prev).reduce((s,p)=>s+p.mt,0)};
}
/* Contrôles avant validation */
function controles(D, c){ const e=[];
  if(!D.lignes.length) e.push('Aucune réception rattachée : rattachez au moins un bon de réception ou une facture fournisseur.');
  if(!c.parFrais.length) e.push('Aucun frais saisi.');
  if(c.nonAff) e.push(F(c.nonAff)+' Ar de frais ne sont affectés à aucune ligne d\'article.');
  c.ecarts.forEach(p=>e.push('Répartition manuelle de « '+(p.f.lib||p.f.cat)+' » : écart de '+F(Math.round(p.ecart))+' Ar avec le montant du frais.'));
  D.frais.forEach(f=>{ if(!(+f.mt>0)) e.push('Frais « '+(f.lib||f.cat)+' » : montant à saisir.'); if(!(+f.taux>0)) e.push('Frais « '+(f.lib||f.cat)+' » : taux de change à saisir.'); });
  return e; }
/* Écritures comptables proposées (journal des achats) */
function ecritures(D, c){ const E=[], lib=D.n+' · ';
  c.parFrais.forEach(p=>{ const f=p.f, ht=p.mt, tva=f.tva==='Récupérable'&&!f.prev ? Math.round(ht*.2) : 0;
    E.push({cpt:'6081', lib:lib+'Frais accessoires d\'achat · '+f.cat+(f.fac?' · '+f.fac:''), d:ht, c:0});
    if(tva) E.push({cpt:'4456', lib:lib+'TVA déductible · '+f.prest, d:tva, c:0});
    E.push(f.prev ? {cpt:'408', lib:lib+'Factures non parvenues · '+f.cat, d:0, c:ht}
                  : {cpt:'401', lib:lib+'Fournisseur '+(f.prest||'—')+(f.fac?' · '+f.fac:''), d:0, c:ht+tva}); });
  if(c.fr){ E.push({cpt:'37', lib:lib+'Incorporation des frais d\'approche au stock', d:Math.round(c.fr), c:0}); E.push({cpt:'6037', lib:lib+'Variation des stocks de marchandises', d:0, c:Math.round(c.fr)}); }
  return E; }

/* ── Actions ── */
const cur = () => X.fap.find(d=>d.n===X.fapEd);
const modif = D => D && D.st<2;
const majSt = D => { if(D.st<2) D.st = D.frais.length ? 1 : 0; };
W.fapF = (k,v) => { X.fapF[k]=v; render(); };
W.fapOpen = n => { X.fapEd=n; X.tab.fap=0; render(); window.scrollTo(0,0); };
W.fapClose = () => { X.fapEd=null; render(); };
W.fapNew = type => { const n='DFA-2026-'+String(Math.max(0,...X.fap.map(d=>+d.n.slice(-4)))+1).padStart(4,'0');
  const D={n:n, type:type, st:0, four:'', pays:type==='Local'?'Madagascar':'', dev:type==='Local'?'MGA':'EUR', taux:type==='Local'?1:DEV.EUR, dCmd:'', dExp:'', dArr:'', refFac:'', refDou:'', dep:'DEP-RESERVE',
    cree:(typeof aujourdhui!=='undefined'?aujourdhui:'14/08/2026'), obs:'', recs:[], lignes:[], meth:{}, frais:[], hist:[], ecr:null, compta:false};
  hist(D, 'Dossier '+(type==='Local'?'d\'achat local':'d\'importation')+' créé'); X.fap.unshift(D); X.fapEd=n; X.tab.fap=0; render(); toast('Dossier créé', n+' · '+(type==='Local'?'achat local':'importation')); };
W.fapSet = (k, v) => { const D=cur(); if(!modif(D)) return;
  if(k==='taux') v=xnum(v); if(/^d[A-Z]/.test(k) && /^\d{4}-/.test(v)) v=fr(v);
  if(k==='dev'){ D.taux=DEV[v]||D.taux; }
  if(k==='type'){ D.frais.forEach(f=>{ if(!natures({type:v}).some(n=>n[0]===f.cat)) f.cat=natures({type:v})[0][0]; }); D.meth={}; if(v==='Local'){ D.dev='MGA'; D.taux=1; } }
  D[k]=v; if(['type','dev','taux'].includes(k)) render(); };
W.fapLig = (j, k, v) => { const D=cur(); if(!modif(D)) return; D.lignes[j][k]=Math.max(0, xnum(v)); render(); };
W.fapRec = (n, on) => { const D=cur(); if(!modif(D)) return; const d=(DB.achats||[]).find(x=>x.n===n);
  if(on && d && !D.recs.includes(n)){ const L=lignesDoc(d); D.recs.push(n); D.lignes=D.lignes.concat(L); if(!D.four) D.four=d.t;
    hist(D, (d.ty==='FA'?'Facture ':'Réception ')+n+' rattachée ('+L.length+' ligne(s))'); }
  else if(!on){ const garde=D.lignes.map(l=>l.src!==n); D.recs=D.recs.filter(x=>x!==n);
    const map=[]; let k=0; garde.forEach((g,j)=>{ map[j]=g?k++:-1; });
    D.lignes=D.lignes.filter((l,j)=>garde[j]);
    D.frais.forEach(f=>{ if(Array.isArray(f.aff)) f.aff=f.aff.map(j=>map[j]).filter(j=>j>=0); if(f.man){ const m={}; Object.keys(f.man).forEach(j=>{ if(map[j]>=0) m[map[j]]=f.man[j]; }); f.man=m; } });
    hist(D, 'Réception '+n+' détachée'); }
  render(); };
W.fapFraisAdd = prev => { const D=cur(); if(!modif(D)) return; const c=natures(D)[0][0];
  D.frais.push({cat:c, lib:'', prev:!!prev, prest:prev?'Budget':'', fac:'', dfac:'', dev:D.dev||'MGA', mt:0, taux:D.taux||1, tva:'Non récupérable', reg:'Non réglé', aff:'*'});
  majSt(D); hist(D, (prev?'Frais prévisionnel':'Frais réel')+' ajouté'); render(); };
W.fapFrais = (i, k, v) => { const D=cur(); if(!modif(D)) return; const f=D.frais[i];
  if(k==='mt'||k==='taux') v=xnum(v); if(k==='prev') v=(v==='1'||v===true); if(k==='dfac') v=fr(v);
  if(k==='dev'){ f.taux = v===D.dev ? D.taux : (DEV[v]||1); }
  f[k]=v; if(['cat','prev','dev','mt','taux','tva'].includes(k)) render(); };
W.fapFraisDel = i => { const D=cur(); if(!modif(D)) return; const f=D.frais.splice(i,1)[0]; majSt(D); hist(D, 'Frais retiré : '+(f.lib||f.cat)+' · '+F(ar(f))+' Ar'); render(); };
W.fapAff = (i, j, on) => { const D=cur(); if(!modif(D)) return; const f=D.frais[i]; let s=f.aff==='*' ? D.lignes.map((_,k)=>k) : (f.aff||[]).slice();
  s = on ? [...new Set(s.concat([j]))] : s.filter(k=>k!==j); f.aff = s.length===D.lignes.length ? '*' : s.sort((a,b)=>a-b); render(); };
W.fapAffTous = (i, on) => { const D=cur(); if(!modif(D)) return; D.frais[i].aff = on ? '*' : []; render(); };
W.fapMeth = (cat, m) => { const D=cur(); if(!modif(D)) return; D.meth[cat]=m; hist(D, 'Méthode de répartition « '+cat+' » : '+METH_L(m)); render(); };
W.fapMan = (i, j, v) => { const D=cur(); if(!modif(D)) return; const f=D.frais[i]; f.man=f.man||{}; f.man[j]=Math.max(0, xnum(v)); render(); };
W.fapValider = () => { const D=cur(); if(!modif(D)) return; const c=calc(D), e=controles(D, c);
  if(e.length){ toast('Contrôle avant validation', e[0]+(e.length>1?' (+'+(e.length-1)+' autre(s))':''), 'err'); X.tab.fap=3; render(); return; }
  /* Mise à jour du coût de revient : CMUP de l'article, frais incorporés sur le stock (la marchandise est déjà entrée au prix d'achat) */
  c.lig.forEach(l=>{ const a=artDe(l.a), s=Math.max(+a.q||0, l.q); D.lignes[l.j].cmupAvant=a.cmup; a.cmup=Math.round((a.cmup*s + l.fr)/s); D.lignes[l.j].cmupApres=a.cmup; D.lignes[l.j].revU=Math.round(l.u); });
  D.ecr=ecritures(D, c); D.st=2; D.compta=false;
  hist(D, 'Répartition validée · '+F(Math.round(c.fr))+' Ar de frais incorporés · CMUP mis à jour pour '+c.lig.length+' article(s) · écritures générées (à contrôler)');
  X.tab.fap=4; render(); toast('Dossier validé', D.n+' · coût de revient mis à jour · écritures à contrôler avant comptabilisation'); };
W.fapDevalider = () => { const D=cur(); if(!D || D.st!==2 || D.compta) return;
  D.lignes.forEach(l=>{ if(l.cmupAvant!=null){ artDe(l.a).cmup=l.cmupAvant; } delete l.cmupAvant; delete l.cmupApres; delete l.revU; });
  D.ecr=null; D.st=1; hist(D, 'Validation annulée · CMUP rétabli · écritures supprimées'); render(); toast('Validation annulée', D.n+' · le dossier est de nouveau modifiable'); };
W.fapCompta = () => { const D=cur(); if(!D || D.st!==2 || D.compta) return; D.compta=true; hist(D, 'Écritures contrôlées et comptabilisées (journal ACH)'); render(); toast('Écritures comptabilisées', D.n+' · journal des achats'); };
W.fapCloturer = () => { const D=cur(); if(!D || D.st!==2) return; const c=calc(D);
  if(!D.compta) return toast('Clôture impossible', 'Comptabilisez d\'abord les écritures du dossier', 'err');
  D.st=3; hist(D, 'Dossier clôturé'+(c.prevNonFact?' · '+F(c.prevNonFact)+' Ar de frais prévisionnels restent en factures non parvenues (408) jusqu\'à réception des factures':''));
  render(); toast('Dossier clôturé', D.n+(c.prevNonFact?' · '+F(c.prevNonFact)+' Ar restent en factures non parvenues (408)':''), c.prevNonFact?'warn':'ok'); };
W.fapEtat = () => { const D=cur(); toast('État détaillé des frais', (D?D.n:'Dossiers')+' · fichier PDF généré'); };

/* ── Rendu : dossier ── */
const STEPS = ['Création du dossier','Rattachement des réceptions','Saisie des frais','Calcul et répartition','Contrôle et validation','Mise à jour du coût de revient'];
function etapes(D, c){ const fait=[true, D.lignes.length>0, D.frais.length>0, D.frais.length>0 && !c.nonAff && !c.ecarts.length, D.st>=2, D.st>=2];
  const enCours=fait.indexOf(false);
  return '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:16px">'+STEPS.map((s,i)=>{ const ok=fait[i], on=i===enCours;
    return '<div style="display:flex;align-items:center;gap:8px;padding:6px 12px 6px 6px;border-radius:8px;border:1px solid '+(on?'var(--navy-700)':'var(--line)')+';background:'+(ok?'var(--ok-soft)':'var(--surface)')+';font-size:13px;font-weight:600;color:'+(ok?'var(--ok)':on?'var(--navy-700)':'var(--ink-3)')+'">'
      +'<span style="width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:12px;background:'+(ok?'var(--ok)':on?'var(--navy-700)':'var(--neutral-100)')+';color:'+(ok||on?'#fff':'var(--ink-3)')+'">'+(ok?'✓':i+1)+'</span>'+s+'</div>'; }).join('')+'</div>'; }
const inp = (v, fn, o) => '<input'+(o&&o.type?' type="'+o.type+'"':'')+' class="'+(o&&o.num?'num':'')+'" style="width:'+((o&&o.w)||'100%')+'" value="'+esc(v==null?'':v)+'" onchange="'+fn+'"'+(o&&o.ph?' placeholder="'+esc(o.ph)+'"':'')+'>';
const champ = (l, h, req) => '<div class="f"><label>'+l+(req?' <span class="req">*</span>':'')+'</label>'+h+'</div>';

function ongInfos(D, ro){ const imp=D.type==='Import', g='display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px';
  const fours=[...new Set(recDispo().map(d=>d.t).concat(X.fap.map(d=>d.four)).filter(Boolean))];
  return xcard('Informations générales', '<fieldset'+(ro?' disabled':'')+' style="border:0;margin:0;padding:0;min-width:0"><div style="'+g+'">'
    +champ('N° de dossier','<input readonly value="'+esc(D.n)+'">')
    +champ('Type d\'approvisionnement', xsel([['Import','Importation'],['Local','Achat local']], D.type, "fapSet('type',this.value)", '100%'), 1)
    +champ(imp?'Fournisseur étranger':'Fournisseur', '<input list="fap-fours" value="'+esc(D.four)+'" onchange="fapSet(\'four\',this.value)"><datalist id="fap-fours">'+fours.map(f=>'<option value="'+esc(f)+'">').join('')+'</datalist>', 1)
    +(imp?champ('Pays d\'origine', xsel([''].concat(PAYS), D.pays, "fapSet('pays',this.value)", '100%')):'')
    +(imp?champ('Devise de facturation', xsel(Object.keys(DEV), D.dev, "fapSet('dev',this.value)", '100%')):'')
    +(imp?champ('Taux de change (Ar pour 1 '+esc(D.dev)+')', inp(D.taux, "fapSet('taux',this.value)", {num:1})):'')
    +champ('Date de commande', inp(iso(D.dCmd), "fapSet('dCmd',this.value)", {type:'date'}))
    +(imp?champ('Date d\'expédition', inp(iso(D.dExp), "fapSet('dExp',this.value)", {type:'date'})):'')
    +champ('Date d\'arrivée', inp(iso(D.dArr), "fapSet('dArr',this.value)", {type:'date'}))
    +champ('Réf. facture fournisseur', inp(D.refFac, "fapSet('refFac',this.value)"))
    +(imp?champ('Réf. déclaration douanière', inp(D.refDou, "fapSet('refDou',this.value)", {ph:'DAU-…'})):'')
    +champ('Entrepôt de destination', xsel(DB.depots.map(d=>[d.c, d.c+' · '+d.n]), D.dep, "fapSet('dep',this.value)", '100%'))
    +'</div><div style="margin-top:14px">'+champ('Observations', inp(D.obs, "fapSet('obs',this.value)"))+'</div></fieldset>'); }

function ongRecs(D, ro){ const L=recDispo(), autres=n=>X.fap.find(x=>x.n!==D.n && x.recs.includes(n));
  const lignes = xcard('Articles rattachés au dossier', xtable(['Réception','Article','>Quantité','>Prix d\'achat (Ar)','>Valeur (Ar)'].concat(D.type==='Import'?['>Valeur ('+D.dev+')']:[]).concat(['>Poids unit. (kg)','>Volume unit. (m³)']),
    D.lignes.map((l,j)=>{ const a=artDe(l.a); return ['<span class="mono">'+esc(l.src)+'</span>', '<b>'+esc(a.d)+'</b><div class="mini">'+esc(l.a)+'</div>', FQ(l.q), F(l.pu), F(l.q*l.pu)]
      .concat(D.type==='Import'?[F(Math.round(l.q*l.pu/(D.taux||1)))]:[])
      .concat([ro?String(l.kg).replace('.',','):inp(l.kg, 'fapLig('+j+',\'kg\',this.value)', {num:1, w:'90px'}), ro?String(l.m3).replace('.',','):inp(l.m3, 'fapLig('+j+',\'m3\',this.value)', {num:1, w:'90px'})]); }),
    '<span>'+D.lignes.length+' ligne(s) · valeur d\'achat <b>'+F(D.lignes.reduce((s,l)=>s+l.q*l.pu,0))+' Ar</b></span><span class="mini">Poids et volume estimés depuis la désignation, modifiables pour les répartitions au poids et au volume</span>'));
  const choix = ro ? '' : xcard('Rattacher des bons de réception ou factures fournisseurs', xnote('Sélectionnez une ou plusieurs réceptions : les articles, quantités et montants sont repris automatiquement. Une réception déjà affectée à un autre dossier est signalée.','i')
    +xtable(['','N°','Type','Date','Fournisseur','Dépôt','>Montant HT','Dossier'], L.map(d=>{ const o=autres(d.n), on=D.recs.includes(d.n);
      return ['<input type="checkbox"'+(on?' checked':'')+(o&&!on?' disabled':'')+' onchange="fapRec('+qs(d.n)+',this.checked)">', '<span class="mono">'+esc(d.n)+'</span>', d.ty==='FA'?'Facture':'Réception', esc(d.d), esc(d.t||'—'), esc(d.dep||'—'), F(d.ht||0), o?xb(o.n,'w'):on?xb('Ce dossier','o'):'—']; })));
  return lignes+'<div style="height:16px"></div>'+choix; }

function ongFrais(D, ro, c){
  const cats=natures(D).map(n=>n[0]), L=D.lignes;
  const budget = xcard('Frais par nature · prévisionnel et réel', xtable(['Nature','Exemples','Méthode de répartition','>Prévisionnel','>Réel','>Écart réel / prévu','>Retenu'],
    natures(D).map(n=>{ const p=c.parCat[n[0]]||{prev:0,reel:0,ret:0}, ec=p.reel-p.prev;
      return ['<b>'+esc(n[0])+'</b>', '<span class="mini">'+esc(n[1])+'</span>', ro?METH_L(methDe(D,n[0])):xsel(METH, methDe(D,n[0]), 'fapMeth('+qs(n[0])+',this.value)', '200px'),
        p.prev?F(p.prev):'—', p.reel?F(p.reel):'—', p.prev&&p.reel?'<span style="color:'+(ec>0?'var(--danger)':'var(--ok)')+'">'+(ec>0?'+':'')+F(ec)+'</span>':'—', '<b>'+(p.ret?F(p.ret):'—')+'</b>']; }),
    '<span>Prévisionnel <b>'+F(Object.values(c.parCat).reduce((s,x)=>s+x.prev,0))+' Ar</b></span><span>Réel <b>'+F(Object.values(c.parCat).reduce((s,x)=>s+x.reel,0))+' Ar</b></span><span>Retenu pour la répartition <b>'+F(c.engages)+' Ar</b></span>'));
  const affCell = (f,i) => { const tous=f.aff==='*', s=tous?L.map((_,j)=>j):(f.aff||[]);
    if(ro) return tous?'Toutes les lignes':s.length?s.map(j=>esc(artDe((L[j]||{}).a).d)).join(', '):'<span style="color:var(--danger)">Non affecté</span>';
    return '<div style="display:flex;flex-direction:column;gap:2px;min-width:170px"><label style="font-size:12px;font-weight:600"><input type="checkbox"'+(tous?' checked':'')+' onchange="fapAffTous('+i+',this.checked)"> Toutes les lignes</label>'
      +L.map((l,j)=>'<label style="font-size:12px"><input type="checkbox"'+(s.includes(j)?' checked':'')+' onchange="fapAff('+i+','+j+',this.checked)"> '+esc(artDe(l.a).d)+'</label>').join('')
      +(!s.length?'<span style="font-size:11.5px;color:var(--danger);font-weight:600">Non affecté</span>':'')+'</div>'; };
  const ret=new Set(retenus(D).map(x=>x.i));
  const liste = xcard('Dépenses du dossier', xtable(['Nature','Libellé','Type','Prestataire','N° facture','Date facture','Devise','>Montant','>Taux','>Montant (Ar)','TVA','Règlement','Affectation',''],
    D.frais.map((f,i)=>ro ? [esc(f.cat), esc(f.lib||'—'), f.prev?xb('Prévisionnel','w'):xb('Réel','o'), esc(f.prest||'—'), f.fac?'<span class="mono">'+esc(f.fac)+'</span>':'<span class="mini">non facturé</span>', esc(f.dfac||'—'), f.dev, F(f.mt), F(f.taux), '<b>'+F(ar(f))+'</b>', esc(f.tva), esc(f.reg), affCell(f,i), '']
      : [xsel(cats, f.cat, 'fapFrais('+i+',\'cat\',this.value)', '170px'), inp(f.lib, 'fapFrais('+i+',\'lib\',this.value)', {w:'170px', ph:'Libellé'}),
         xsel([['0','Réel'],['1','Prévisionnel']], f.prev?'1':'0', 'fapFrais('+i+',\'prev\',this.value)', '120px')+(f.prev&&!ret.has(i)?'<div class="mini">remplacé par le réel</div>':''),
         inp(f.prest, 'fapFrais('+i+',\'prest\',this.value)', {w:'150px'}), inp(f.fac, 'fapFrais('+i+',\'fac\',this.value)', {w:'120px'}), inp(iso(f.dfac), 'fapFrais('+i+',\'dfac\',this.value)', {type:'date', w:'140px'}),
         xsel(Object.keys(DEV), f.dev, 'fapFrais('+i+',\'dev\',this.value)', '80px'), inp(f.mt, 'fapFrais('+i+',\'mt\',this.value)', {num:1, w:'110px'}),
         f.dev==='MGA'?'1':inp(f.taux, 'fapFrais('+i+',\'taux\',this.value)', {num:1, w:'80px'}), '<b>'+F(ar(f))+'</b>',
         xsel(TVAR, f.tva, 'fapFrais('+i+',\'tva\',this.value)', '150px'), xsel(REGL, f.reg, 'fapFrais('+i+',\'reg\',this.value)', '150px'), affCell(f,i),
         '<button class="b b-s b-sm" onclick="fapFraisDel('+i+')">Retirer</button>']),
    '<span>'+D.frais.length+' dépense(s) · '+D.frais.filter(f=>f.prev).length+' prévisionnelle(s) · non affecté <b style="color:'+(c.nonAff?'var(--danger)':'inherit')+'">'+F(c.nonAff)+' Ar</b></span>')
    +(ro?'':'<div style="display:flex;gap:8px;margin-top:12px">'+xbtn('+ Frais réel (facture reçue)','fapFraisAdd(0)','s')+xbtn('+ Frais prévisionnel','fapFraisAdd(1)','s')+'</div>'));
  return xnote('Un frais <b>prévisionnel</b> est retenu tant qu\'aucun frais <b>réel</b> n\'est saisi pour sa nature ; il est alors remplacé (comparaison budget / réel ci-dessous). Chaque frais est affecté à toutes les lignes ou à une sélection, puis réparti selon la méthode de sa nature.','i')
    +budget+'<div style="height:16px"></div>'+liste; }

function ongRepart(D, ro, c){ const L=c.lig, P=c.parFrais;
  const e=controles(D, c);
  const tab = xtable(['Article','>Qté','>Valeur d\'achat'].concat(P.map(p=>'>'+p.f.cat+(p.f.prev?' (prév.)':''))).concat(['>Total frais','>Coût d\'acquisition','>Coût unitaire','>CMUP '+(D.st>=2?'avant':'actuel'),'>Écart']),
    L.map(l=>['<b>'+esc(artDe(l.a).d)+'</b>', FQ(l.q), F(l.val)].concat(P.map(p=>p.m==='manuelle'&&!ro&&idxAff(D,p.f).includes(l.j)
        ? inp(Math.round(p.part[l.j]), 'fapMan('+p.i+','+l.j+',this.value)', {num:1, w:'100px'}) : (p.part[l.j]?F(Math.round(p.part[l.j])):'—')))
      .concat([ '<b>'+F(Math.round(l.fr))+'</b>', F(Math.round(l.rev)), '<b>'+F(Math.round(l.u))+'</b>', F(l.cmup),
        l.cmup?'<span style="color:'+(l.u>l.cmup?'var(--warn)':'var(--ok)')+'">'+((l.u/l.cmup-1)*100).toFixed(1).replace('.',',')+' %</span>':'—'])),
    '<span>Méthodes : '+[...new Set(P.map(p=>p.f.cat))].map(cat=>esc(cat)+' → '+METH_L(methDe(D,cat)).toLowerCase()).join(' · ')+'</span>');
  const compar = xcard('Comparatif coût d\'achat initial / coût d\'acquisition final', xgrid(
      xkpi('Coût d\'achat initial', F(Math.round(c.val)), 'Ar', D.type==='Import'?F(Math.round(c.val/(D.taux||1)))+' '+D.dev:'')+xkpi('Frais d\'approche', F(Math.round(c.fr)), 'Ar', c.val?(c.fr/c.val*100).toFixed(1).replace('.',',')+' % de la valeur':'')
      +xkpi('Coût d\'acquisition final', F(Math.round(c.total)), 'Ar', 'coefficient '+(c.val?(c.total/c.val).toFixed(3).replace('.',','):'—'))+xkpi('Frais non affectés', F(c.nonAff), 'Ar', c.nonAff?'à affecter avant validation':'aucun')));
  const ctrl = D.st>=2 ? xnote('Répartition validée : coût de revient intégré au CMUP des articles'+(D.compta?' · écritures comptabilisées':' · écritures à contrôler (onglet Comptabilisation)')+'.','o')
    : e.length ? xnote('<b>Contrôle avant validation.</b> '+e.map(esc).join(' · '),'w') : xnote('<b>Contrôle avant validation :</b> toutes les lignes et tous les frais sont cohérents. La validation met à jour le CMUP des articles et génère les écritures comptables à contrôler.','o');
  const formule = '<div class="mini" style="margin-top:10px">Formule : frais de l\'article = total des frais de la nature × base de l\'article ÷ total des bases (base = valeur d\'achat, quantité, poids ou volume selon la méthode). Nouveau CMUP = (CMUP × stock + frais affectés) ÷ stock.</div>';
  return ctrl+compar+'<div style="height:16px"></div>'+xcard('Répartition des frais par article', tab+formule)
    +(ro?'':'<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px">'+xbtn('Valider la répartition et mettre à jour le coût de revient','fapValider()','p')+'</div>'); }

function ongCompta(D, c){ const E=D.ecr || ecritures(D, c), td=E.reduce((s,x)=>s+x.d,0), tc=E.reduce((s,x)=>s+x.c,0);
  const etat = !D.ecr ? xb('Aperçu · générées à la validation','n') : D.compta ? xb('Comptabilisées','o') : xb('À contrôler','w');
  return xnote('<b>Comptabilisation automatique avec contrôle.</b> Les écritures sont générées à la validation du dossier, contrôlées puis comptabilisées dans le journal des achats (ACH). Les frais prévisionnels non facturés passent en factures non parvenues (408).','i')
    +xcard('Écritures du dossier · journal ACH '+etat, xtable(['#Compte','Libellé','>Débit','>Crédit'], E.map(x=>['<b>'+x.cpt+'</b>', esc(x.lib), x.d?F(x.d):'', x.c?F(x.c):''])),
      '<span>Total débit <b>'+F(td)+' Ar</b></span><span>Total crédit <b>'+F(tc)+' Ar</b></span>'+(td===tc?'<span style="color:var(--ok);font-weight:600">Équilibré</span>':'<span style="color:var(--danger)">Déséquilibre '+F(td-tc)+' Ar</span>'))
    +'<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">'
      +(D.st===2&&!D.compta?xbtn('Annuler la validation','fapDevalider()','s')+xbtn('Comptabiliser les écritures','fapCompta()','p'):'')
      +(D.st===2&&D.compta?xbtn('Clôturer le dossier','fapCloturer()','p'):'')+'</div>'; }

const ongHist = D => xcard('Historique des modifications et des validations', xtable(['Date','Utilisateur','Action'], D.hist.map(h=>[esc(h.h), esc(h.u), esc(h.a)])));

function pageDossier(D){ const c=calc(D), ro=!modif(D), t=xt('fap');
  const barre='<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">'+xbtn('← Frais d\'approche','fapClose()','s')+xbtn('État détaillé des frais (PDF)','fapEtat()','s')
    +(D.st<2?xbtn('Valider la répartition','fapValider()','p'):'')+'</div>';
  const tete='<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px"><h2 style="margin:0;font-family:var(--display);font-size:20px">'+esc(D.n)+'</h2>'
    +xb(D.type==='Import'?'Importation':'Achat local', D.type==='Import'?'i':'n')+xb(ST[D.st], STK[D.st])+(D.compta?xb('Comptabilisé','o'):'')
    +'<span class="mini">'+esc(D.four||'Fournisseur à renseigner')+(D.type==='Import'&&D.pays?' · '+esc(D.pays):'')+' · créé le '+esc(D.cree)+'</span></div>';
  const kpis=xgrid(xkpi('Valeur marchandise', F(Math.round(c.val)), 'Ar', D.lignes.length+' ligne(s) · '+D.recs.length+' réception(s)')+xkpi('Frais retenus', F(c.engages), 'Ar', D.frais.length+' dépense(s)')
    +xkpi('Coût d\'acquisition', F(Math.round(c.total)), 'Ar', c.val?'+'+(c.fr/c.val*100).toFixed(1).replace('.',',')+' % de frais':'')+xkpi('Non affecté', F(c.nonAff), 'Ar', c.prevNonFact?F(c.prevNonFact)+' Ar prévisionnels non facturés':'tout est facturé'));
  const corps = t===0 ? ongInfos(D, ro) : t===1 ? ongRecs(D, ro) : t===2 ? ongFrais(D, ro, c) : t===3 ? ongRepart(D, ro, c) : t===4 ? ongCompta(D, c) : ongHist(D);
  return barre+tete+etapes(D, c)+kpis+'<div style="height:16px"></div>'
    +xtabs('fap',['Informations générales','Réceptions ('+D.recs.length+')','Frais ('+D.frais.length+')','Répartition','Comptabilisation','Historique ('+D.hist.length+')'])+'<div style="height:16px"></div>'+corps; }

/* ── Rendu : liste et états ── */
const dateCle = s => { const p=String(s||'').split('/'); return p.length===3 ? p[2]+p[1]+p[0] : ''; };
function liste(){ const f=X.fapF, q=sansAccent(f.q||'').toLowerCase(), C=X.fap.map(D=>({D:D, c:calc(D)}));
  const rows=C.filter(({D})=>(f.four==='*'||D.four===f.four)&&(f.type==='*'||D.type===f.type)&&(f.st==='*'||String(D.st)===f.st)
    &&(!f.du||dateCle(D.cree)>=f.du.replace(/-/g,''))&&(!f.au||dateCle(D.cree)<=f.au.replace(/-/g,''))
    &&(!q||sansAccent(D.n+' '+D.four+' '+D.refFac+' '+D.refDou+' '+D.recs.join(' ')).toLowerCase().includes(q)));
  const enCours=C.filter(x=>x.D.st<2).length, clos=C.filter(x=>x.D.st===3).length;
  const filtres='<div class="filters" style="flex-wrap:wrap;gap:8px"><div class="f"><label>Recherche</label><input placeholder="N°, fournisseur, facture, DAU, réception" value="'+esc(f.q||'')+'" style="width:260px" onkeydown="if(event.key===\'Enter\')fapF(\'q\',this.value)"></div>'
    +'<div class="f"><label>Du</label><input type="date" value="'+esc(f.du)+'" onchange="fapF(\'du\',this.value)"></div><div class="f"><label>Au</label><input type="date" value="'+esc(f.au)+'" onchange="fapF(\'au\',this.value)"></div>'
    +'<div class="f"><label>Fournisseur</label>'+xsel([['*','Tous']].concat([...new Set(X.fap.map(d=>d.four).filter(Boolean))]), f.four, "fapF('four',this.value)", '220px')+'</div>'
    +'<div class="f"><label>Type</label>'+xsel([['*','Tous'],['Import','Importation'],['Local','Achat local']], f.type, "fapF('type',this.value)", '160px')+'</div>'
    +'<div class="f"><label>Statut</label>'+xsel([['*','Tous']].concat(ST.map((s,i)=>[String(i),s])), f.st, "fapF('st',this.value)", '150px')+'</div></div>';
  const kpis=xgrid(xkpi('Dossiers en cours', enCours, '', 'brouillon ou en cours')+xkpi('Frais engagés', F(C.reduce((s,x)=>s+x.c.engages,0)), 'Ar', 'tous dossiers')
    +xkpi('Frais non affectés', F(C.reduce((s,x)=>s+x.c.nonAff,0)), 'Ar', C.filter(x=>x.c.nonAff).length+' dossier(s) concerné(s)')+xkpi('Dossiers clôturés', clos, '', C.filter(x=>x.D.st===2).length+' validé(s) à clôturer'));
  const tab = rows.length ? xtable(['N°','Type','Fournisseur','Pays','Créé le','Arrivée','Réceptions','>Valeur marchandise','>Frais','>% frais','>Non affecté','Statut',''],
      rows.map(({D,c})=>['<a href="javascript:void 0" onclick="fapOpen('+qs(D.n)+')"><b class="mono">'+D.n+'</b></a>', D.type==='Import'?'Importation':'Achat local', esc(D.four||'—'), esc(D.type==='Import'?D.pays||'—':'—'), esc(D.cree), esc(D.dArr||'—'),
        D.recs.length?D.recs.map(esc).join(', '):'—', F(Math.round(c.val)), F(c.engages), c.val?(c.fr/c.val*100).toFixed(1).replace('.',',')+' %':'—',
        c.nonAff?'<b style="color:var(--danger)">'+F(c.nonAff)+'</b>':'—', xb(ST[D.st], STK[D.st])+(D.compta&&D.st<3?' '+xb('Comptabilisé','o'):''), xbtn(D.st<2?'Modifier':'Ouvrir','fapOpen('+qs(D.n)+')','s',1)]),
      '<span>'+rows.length+' dossier(s)</span>')
    : emptyState('Aucun dossier','Modifiez les filtres ou créez un dossier de frais d\'approche.','');
  return xtabs('fapl',['Dossiers','États'])+'<div style="height:16px"></div>'+(xt('fapl')===0 ? filtres+kpis+'<div style="height:16px"></div>'+tab : etats(C)); }

function etats(C){
  const recap = xcard('Récapitulatif des frais d\'approche par dossier', xtable(['Dossier','Type','Fournisseur','>Valeur','>Prévisionnel','>Réel','>Retenu','>Coefficient','Statut'],
    C.map(({D,c})=>{ const p=Object.values(c.parCat); return ['<b class="mono">'+D.n+'</b>', D.type==='Import'?'Importation':'Achat local', esc(D.four), F(Math.round(c.val)), F(p.reduce((s,x)=>s+x.prev,0)), F(p.reduce((s,x)=>s+x.reel,0)), F(c.engages), c.val?(c.total/c.val).toFixed(3).replace('.',','):'—', xb(ST[D.st],STK[D.st])]; })));
  const arts={}; C.forEach(({D,c})=>c.lig.forEach(l=>{ const k=l.a, x=arts[k]=arts[k]||{q:0,val:0,fr:0,dos:new Set()}; x.q+=l.q; x.val+=l.val; x.fr+=l.fr; x.dos.add(D.n); }));
  const parArt = xcard('Coût d\'acquisition détaillé par article', xtable(['Article','Dossiers','>Quantité','>Coût d\'achat initial','>Frais','>Coût d\'acquisition','>Coût unitaire','>CMUP actuel'],
    Object.keys(arts).map(k=>{ const x=arts[k], a=artDe(k); return ['<b>'+esc(a.d)+'</b>', [...x.dos].join(', '), FQ(x.q), F(Math.round(x.val)), F(Math.round(x.fr)), F(Math.round(x.val+x.fr)), '<b>'+F(Math.round((x.val+x.fr)/(x.q||1)))+'</b>', F(a.cmup)]; })));
  const cats={}; C.forEach(({c})=>Object.keys(c.parCat).forEach(k=>{ const x=cats[k]=cats[k]||{prev:0,reel:0,ret:0}; x.prev+=c.parCat[k].prev; x.reel+=c.parCat[k].reel; x.ret+=c.parCat[k].ret; }));
  const totR=Object.values(cats).reduce((s,x)=>s+x.ret,0)||1;
  const parCat = xcard('Répartition des frais par catégorie · prévisionnel et réel', xtable(['Catégorie','>Prévisionnel','>Réel','>Écart','>Retenu','Part'],
    Object.keys(cats).filter(k=>cats[k].prev||cats[k].reel).map(k=>{ const x=cats[k], p=x.ret/totR*100;
      return ['<b>'+esc(k)+'</b>', F(x.prev), F(x.reel), x.prev&&x.reel?(x.reel-x.prev>0?'+':'')+F(x.reel-x.prev):'—', F(x.ret),
        '<div style="display:flex;align-items:center;gap:8px;min-width:160px"><div style="flex:1;height:8px;background:var(--neutral-100);border-radius:4px;overflow:hidden"><i style="display:block;height:100%;width:'+p.toFixed(0)+'%;background:var(--navy-700)"></i></div><span class="mini">'+p.toFixed(1).replace('.',',')+' %</span></div>']; })));
  const ouverts = C.filter(({D})=>D.type==='Import'&&D.st<3);
  const nonClos = xcard('Dossiers d\'importation non clôturés', ouverts.length ? xtable(['Dossier','Fournisseur','Arrivée','DAU','>Frais retenus','>Prévisionnels non facturés','Statut'],
    ouverts.map(({D,c})=>['<a href="javascript:void 0" onclick="fapOpen('+qs(D.n)+')"><b class="mono">'+D.n+'</b></a>', esc(D.four), esc(D.dArr||'—'), esc(D.refDou||'—'), F(c.engages), c.prevNonFact?'<b style="color:var(--warn)">'+F(c.prevNonFact)+'</b>':'—', xb(ST[D.st],STK[D.st])]))
    : '<div class="mini">Tous les dossiers d\'importation sont clôturés.</div>');
  return recap+'<div style="height:16px"></div>'+parArt+'<div style="height:16px"></div>'+parCat+'<div style="height:16px"></div>'+nonClos; }

xscr('/achats/import', 'Frais d\'approche', ['Achats','Frais d\'approche'], 'DOCUMENTS_ACHAT_GESTION', ()=>{
  if(X.fapEd && cur()) return pageDossier(cur());
  X.fapEd=null;
  return xnote('Les <b>frais d\'approche</b> (transport, assurance, douane, transit, manutention, magasinage…) sont intégrés au <b>coût de revient réel</b> des articles, pour les <b>achats locaux</b> comme pour les <b>importations</b> : rattachez les réceptions, saisissez les frais, répartissez-les par nature, contrôlez puis validez.','i')+liste();
},{sub:'Dossiers d\'achats locaux et d\'importations : réceptions, frais réels et prévisionnels, répartition, coût de revient, comptabilisation',
  acts:()=>X.fapEd ? '' : xbtn('Nouveau dossier d\'importation',"fapNew('Import')",'p')+' '+xbtn('Nouveau dossier d\'achat local',"fapNew('Local')",'s')});
})();
