/* ══════════════════════════════════════════════════════════════════
   EXTENSIONS — PRODUCTION, STOCKS, ACHATS (§1.1, 3.x, 4.1, 6)
   ══════════════════════════════════════════════════════════════════ */

/* ═══ 1.1 Nomenclature et fabrication ═══ */
X.nom = [
  {id:'NOM-001', pf:'Saucisson sec 500 g', u:'U', frais:[{l:'Main-d\'œuvre',pu:900},{l:'Emballage sous vide',pu:350}], comp:[
    {r:'MP-0010',d:'Viande de porc (kg)',q:0.45,cu:14500,stk:120},{r:'MP-0021',d:'Boyau naturel (U)',q:1,cu:600,stk:300},
    {r:'MP-0030',d:'Mélange d\'épices (kg)',q:0.02,cu:38000,stk:6},{r:'MP-0031',d:'Sel nitrité (kg)',q:0.012,cu:2500,stk:20}]},
  {id:'NOM-002', pf:'Confiture de fraise 250 g', u:'U', frais:[{l:'Main-d\'œuvre',pu:400},{l:'Pot et étiquette',pu:700}], comp:[
    {r:'MP-0101',d:'Fraises (kg)',q:0.18,cu:9000,stk:35},{r:'MP-0102',d:'Sucre (kg)',q:0.12,cu:4300,stk:80},{r:'MP-0103',d:'Pectine (kg)',q:0.004,cu:52000,stk:2}]}
];
X.of = [
  {n:'OF-2026-0007', nom:0, q:200, d:'10/08/2026', st:'Planifié'},
  {n:'OF-2026-0006', nom:1, q:150, d:'08/08/2026', st:'En cours'},
  {n:'OF-2026-0005', nom:0, q:300, d:'03/08/2026', st:'Terminé', bf:'BF-2026-0004'}
];
X.bf = [{n:'BF-2026-0004', of:'OF-2026-0005', nom:0, q:300, cc:4328, frais:375000, d:'05/08/2026', u:'L. Andry'}];
const ofConso = (n,q) => X.nom[n].comp.map(c=>({c:c, q:c.q*q, ok:c.stk>=c.q*q}));
const ofCoutMat = (n,q) => ofConso(n,q).reduce((a,x)=>a+x.q*x.c.cu,0);
const fraisDef = (n,q) => X.nom[n].frais.reduce((a,f)=>a+f.pu*q,0);

xscr('/production/nomenclatures','Nomenclatures de fabrication',['Production','Nomenclatures'],'STOCK_GESTION',()=>{
  const n=X.nomSel||0, N=X.nom[n];
  return xgrid(
   '<div class="c4" style="min-width:0"><div class="lst">'+X.nom.map((x,i)=>'<button class="lsti'+(i===n?' on':'')+'" onclick="X.nomSel='+i+';render()">'+esc(x.pf)+'<small>'+x.id+' · '+x.comp.length+' composants</small></button>').join('')+'</div></div>'
   +'<div class="c8" style="min-width:0">'
   +xcard('Composants de « '+esc(N.pf)+' » (pour 1 '+N.u+')',xtable(['Référence','Composant','>Qté','>Coût unitaire','>Coût','>Stock'],
     N.comp.map(c=>['<span class="mini">'+c.r+'</span>',esc(c.d),FQ(c.q),F(c.cu),F(c.q*c.cu),FQ(c.stk)]),
     '<span>Matières <b>'+F(ofCoutMat(n,1))+' Ar</b></span><span>Frais <b>'+F(fraisDef(n,1))+' Ar</b></span><span>Coût de revient unitaire estimé <b>'+F(ofCoutMat(n,1)+fraisDef(n,1))+' Ar</b></span>'),
     'c12','<button class="more" onclick="modal(\'nom-comp\','+n+')">+ Ajouter un composant</button>')
   +'<div style="height:16px"></div>'
   +xcard('Articles de frais engagés',xtable(['Frais','>Coût par '+N.u],N.frais.map(f=>[esc(f.l),F(f.pu)])),'c12')
   +'</div>');
},{sub:'Composants et frais de chaque produit fini · base du calcul automatique des matières à consommer',
   acts:()=>xbtn('Nouvel ordre de fabrication',"modal('of-new')",'p')});

xmodal('nom-comp',n=>({s:'s',t:'Ajouter un composant',b:'<div class="frow">'
  +fld('Composant','',{req:1,ph:'Désignation du composant',k:'nc-d'})
  +'<div class="frow fr2">'+fld('Quantité par unité','',{num:1,req:1,k:'nc-q'})+fld('Coût unitaire (Ar)','',{num:1,k:'nc-c'})+'</div></div>',
  f:xpied(1,'ajouterComposant('+n+')','Ajouter')}));
function ajouterComposant(n){
  const d=document.querySelector('[data-k=nc-d]').value.trim(), q=xnum(document.querySelector('[data-k=nc-q]').value), c=xnum(document.querySelector('[data-k=nc-c]').value);
  if(!d||q<=0){ toast('Composant incomplet','Désignation et quantité positive obligatoires','err'); return; }
  X.nom[n].comp.push({r:'MP-'+(9000+X.nom[n].comp.length),d:d,q:q,cu:c,stk:0});
  xfin(['Composant ajouté','La nomenclature est recalculée']);
}

xscr('/production/ordres','Ordres de fabrication',['Production','Ordres de fabrication'],'STOCK_GESTION',()=>{
  const cls={'Planifié':'i','En cours':'w','Terminé':'o'};
  return xnote('<b>Principe.</b> L\'ordre de fabrication fixe les quantités à produire ; le système calcule les matières à consommer. À la fin, la <b>transformation en bon de fabrication</b> sort les composants, enregistre les frais engagés et entre le produit fini en stock avec son coût de revient.','i')
   +xtable(['N° OF','Produit fini','>Qté','Date','Statut','>Matières (Ar)','Composants',''],
    X.of.map((o,i)=>{const cs=ofConso(o.nom,o.q), ko=cs.filter(x=>!x.ok).length;
      return ['<span class="mono">'+o.n+'</span>','<b>'+esc(X.nom[o.nom].pf)+'</b>',FQ(o.q),o.d,xb(o.st,cls[o.st]),F(ofCoutMat(o.nom,o.q)),
        ko?xb(ko+' en manque','d'):xb('Disponibles','o'),
        o.st==='Terminé'?'<span class="mini">'+o.bf+'</span>':
        '<button class="b b-s b-sm" onclick="modal(\'of-detail\','+i+')">Détail</button> '
        +(o.st==='Planifié'?'<button class="b b-s b-sm" onclick="lancerOF('+i+')">Lancer</button> ':'')
        +'<button class="b b-p b-sm" onclick="modal(\'of-bf\','+i+')">Transformer en bon</button>'];}),
    '<span>'+X.of.length+' ordres</span>');
},{sub:'Lancement de la production et calcul des matières à consommer',acts:()=>xbtn('Nouvel ordre',"modal('of-new')",'p')});
function lancerOF(i){ X.of[i].st='En cours'; render(); toast('Ordre lancé',X.of[i].n+' · matières réservées'); }

function consoTable(n,q){
  return xtable(['Composant','>Besoin','>Stock','>Coût (Ar)','État'],ofConso(n,q).map(x=>[esc(x.c.d),FQ(x.q),FQ(x.c.stk),F(x.q*x.c.cu),
    x.ok?xb('OK','o'):xb('Manque '+FQ(x.q-x.c.stk),'d')]));
}
xmodal('of-new',()=>{ const o=X.ofn||(X.ofn={nom:0,q:100}); return {s:'l',t:'Nouvel ordre de fabrication',b:
  '<div class="frow fr2"><div class="f"><label>Produit fini <span class="req">*</span></label>'+xsel(X.nom.map((x,i)=>[i,x.pf]),o.nom,'X.ofn.nom=+this.value;renderOverlay()')+'</div>'
  +fld('Quantité à produire',F(o.q),{num:1,req:1,on:'X.ofn.q=xnum(this.value);majOF()',k:'ofq'})+'</div>'
  +'<div class="ch" style="margin-top:12px"><h3>Matières à consommer (calcul automatique)</h3></div><div id="of-conso">'+consoTable(o.nom,o.q)+'</div>',
  f:xpied(1,'creerOF()','Créer l\'ordre')}; });
function majOF(){ const c=document.getElementById('of-conso'); if(c) c.innerHTML=consoTable(X.ofn.nom,X.ofn.q); }
function creerOF(){
  const o=X.ofn; if(!(o.q>0)){ toast('Quantité invalide','La quantité doit être positive','err'); return; }
  const n='OF-2026-'+String(8+X.of.length-3).padStart(4,'0');
  X.of.unshift({n:n,nom:o.nom,q:o.q,d:aujourdhui,st:'Planifié'}); X.ofn=null;
  xfin(['Ordre créé',n+' · '+X.nom[o.nom].pf+' × '+FQ(o.q)]);
}
xmodal('of-detail',i=>{ const o=X.of[i]; return {s:'m',t:o.n+' · '+X.nom[o.nom].pf,b:consoTable(o.nom,o.q),f:'<div class="sp"><button class="b b-s" onclick="closeModal()">Fermer</button></div>'}; });
xmodal('of-bf',i=>{ const o=X.of[i], N=X.nom[o.nom]; X.bfn=X.bfn&&X.bfn.i===i?X.bfn:{i:i,frais:N.frais.map(f=>f.pu*o.q)};
  return {s:'l',t:'Bon de fabrication · '+o.n,b:xnote('La validation <b>sort les composants</b> du stock, enregistre les <b>frais engagés</b> et <b>entre '+FQ(o.q)+' '+esc(N.pf)+'</b> avec le coût de revient calculé.','i')
   +consoTable(o.nom,o.q)+'<div class="ch" style="margin-top:14px"><h3>Articles de frais engagés</h3></div><div class="frow fr2">'
   +N.frais.map((f,k)=>fld(esc(f.l)+' (Ar)',F(X.bfn.frais[k]),{num:1,on:'X.bfn.frais['+k+']=xnum(this.value);majBF('+i+')',k:'fr'+k})).join('')+'</div>'
   +'<div class="tot" style="border:1px solid var(--line);border-radius:var(--r-lg);margin-top:10px" id="bf-tot">'+bfTotaux(i)+'</div>',
   f:xpied(1,'validerBF('+i+')','Valider le bon et entrer en stock')}; });
function bfTotaux(i){ const o=X.of[i], m=ofCoutMat(o.nom,o.q), f=X.bfn.frais.reduce((a,b)=>a+b,0);
  return '<div class="tr"><span>Matières consommées</span><b>'+F(m)+'</b></div><div class="tr"><span>Frais engagés</span><b>'+F(f)+'</b></div>'
   +'<div class="tr big"><span>Coût de revient unitaire</span><b>'+F((m+f)/o.q)+' Ar</b></div>'; }
function majBF(i){ const t=document.getElementById('bf-tot'); if(t) t.innerHTML=bfTotaux(i); }
function validerBF(i){
  const o=X.of[i], ko=ofConso(o.nom,o.q).filter(x=>!x.ok);
  if(ko.length){ toast('Stock de composants insuffisant',ko.map(x=>x.c.d).join(', '),'err'); return; }
  const m=ofCoutMat(o.nom,o.q), f=X.bfn.frais.reduce((a,b)=>a+b,0), n='BF-2026-'+String(5+X.bf.length-1).padStart(4,'0');
  ofConso(o.nom,o.q).forEach(x=>x.c.stk-=x.q);
  X.bf.unshift({n:n,of:o.n,nom:o.nom,q:o.q,cc:(m+f)/o.q,frais:f,d:aujourdhui,u:ROLES[S.role].u}); o.st='Terminé'; o.bf=n; X.bfn=null;
  xfin(['Bon de fabrication '+n,'Composants sortis · '+FQ(o.q)+' '+X.nom[o.nom].pf+' entrés en stock à '+F((m+f)/o.q)+' Ar']);
}
xscr('/production/bons','Bons de fabrication',['Production','Bons de fabrication'],'STOCK_GESTION',()=>
  xtable(['N° bon','Ordre','Produit fini','>Qté entrée','>Frais engagés','>Coût de revient unitaire','Date','Utilisateur'],
   X.bf.map(b=>['<span class="mono">'+b.n+'</span>',b.of,'<b>'+esc(X.nom[b.nom].pf)+'</b>',FQ(b.q),F(b.frais),F(b.cc),b.d,esc(b.u)]),
   '<span>'+X.bf.length+' bons</span>'),{sub:'Sorties de composants, frais engagés et entrées de produits finis'});

/* ═══ 3.4 Stock disponible : réel, théorique, réservé ═══ */
X.dispo={mode:'reel',depot:'*',art:''};
const stkLigne = (r,dep) => { const t={re:0,en:0,so:0,rs:0}, m=DB.stkDep[r]||{};
  Object.keys(m).filter(d=>dep==='*'||(dep.indexOf('SITE:')===0?(DB.depots.find(x=>x.c===d)||{}).site===dep.slice(5):d===dep)).forEach(d=>{for(const k in t)t[k]+=m[d][k];}); return t; };
function notionsStock(){ return '<div class="tw" style="padding:12px 16px;margin-bottom:14px"><table style="width:auto"><tbody>'
  +[['Stock réel','Stock physique constaté (inventaire et mouvements validés)'],['Stock théorique','Réel + entrées attendues (commandes fournisseurs, transferts en cours) − sorties prévues'],
    ['Stock réservé','Quantités bloquées par des commandes clients, des préparations ou une simple réservation'],['Disponible','Réel − réservé, ou théorique − réservé selon le paramétrage']]
   .map(r=>'<tr><td style="font-weight:600;white-space:nowrap">'+r[0]+'</td><td style="color:var(--ink-2)">'+r[1]+'</td></tr>').join('')+'</tbody></table></div>'; }
/* Redessine l'écran en conservant le focus de la zone de recherche. */
function renderGardeFocus(el){ const p=el.selectionStart; render(); const n=document.querySelector('#pg .fsearch'); if(n){ n.focus(); try{n.setSelectionRange(p,p);}catch(e){} } }
xscr('/stocks/disponible','Stock disponible',['Stocks','Stock disponible'],'STOCK_CONSULTATION',()=>{
  const D=X.dispo, q=sansAccent(D.art);
  const rows=ARTS().filter(a=>a.q!==null && (!q||sansAccent(a.r+' '+a.d).includes(q))).map(a=>{const t=stkLigne(a.r,D.depot), th=t.re+t.en-t.so, base=D.mode==='reel'?t.re:th;
    return {a:a,t:t,th:th,dispo:base-t.rs}; });
  const tot=rows.reduce((s,x)=>s+x.t.re*x.a.cmup,0);
  return notionsStock()+'<div class="filters">'+xsel([['*','Tous les sites et dépôts'],['SITE:Analakely','Site Analakely'],['SITE:Ivato','Site Ivato']].concat(DB.depots.map(d=>[d.c,d.c+' · '+d.n])),D.depot,'X.dispo.depot=this.value;render()','260px')
   +xsel([['reel','Disponible = Réel − Réservé'],['theo','Disponible = Théorique − Réservé']],D.mode,'X.dispo.mode=this.value;render()','260px')
   +'<input class="fsearch" placeholder="Référence, désignation…" value="'+esc(D.art)+'" oninput="X.dispo.art=this.value;renderGardeFocus(this)"></div>'
   +xtable(['Référence','Désignation','>Réel','>Entrées attendues','>Sorties prévues','>Théorique','>Réservé','>Disponible','>Valeur réelle'],
     rows.map(x=>['<span class="mini">'+x.a.r+'</span>','<b>'+esc(x.a.d)+'</b>',FQ(x.t.re),FQ(x.t.en),FQ(x.t.so),FQ(x.th),FQ(x.t.rs),
       '<b style="'+(x.dispo<=0?'color:var(--danger)':'')+'">'+FQ(x.dispo)+'</b>',F(x.t.re*x.a.cmup)]),
     '<span>'+rows.length+' articles</span><span>Valorisation réelle <b>'+F(tot)+' Ar</b></span>');
},{sub:'Visible par article, dépôt et site',acts:()=>xbtn('Exporter',"modal('export')")});

/* ═══ 3.5 Réservations ═══ */
X.rsv = [
  {id:'RSV-0031',r:'ART-00412',q:20,dep:'DEP-RESERVE',doc:'Commande BOUTIQUE TANA CENTRE',cre:'13/08/2026 09:12',exp:'20/08/2026 18:00',liv:0,mode:'livre'},
  {id:'RSV-0032',r:'ART-00412',q:10,dep:'DEP-VENTE',doc:'Préparation rayon promo',cre:'14/08/2026 07:30',exp:'14/08/2026 18:00',liv:0,mode:'livre'},
  {id:'RSV-0033',r:'ART-01455',q:200,dep:'DEP-RESERVE',doc:'Commande EPICERIE MAHAMASINA',cre:'12/08/2026 15:44',exp:'18/08/2026 12:00',liv:120,mode:'fact'},
  {id:'RSV-0034',r:'ART-00551',q:40,dep:'DEP-RESERVE',doc:'Réservation simple · RESTAURANT LE JARDIN',cre:'14/08/2026 08:05',exp:'16/08/2026 08:05',liv:0,mode:'livre'}
];
xscr('/stocks/reservations','Réservations de stock',['Stocks','Réservations'],'STOCK_CONSULTATION',()=>
  xnote('<b>Deux modes de calcul.</b> « Réservé − livré » : la quantité réservée diminue au fil des livraisons. « Réservé jusqu\'à facturation » : elle reste bloquée tant que la facture n\'est pas émise. Libération automatique à l\'expiration ou manuelle.','i')
  +xtable(['N°','Article','>Réservé','>Livré','>Restant bloqué','Dépôt','Origine','Créée le','Expire le','Mode de calcul','Statut',''],
   X.rsv.map((r,i)=>{const a=artDe(r.r), rest=r.mode==='livre'?r.q-r.liv:r.q;
    return ['<span class="mono">'+r.id+'</span>','<b>'+esc(a.d)+'</b>',FQ(r.q),FQ(r.liv),'<b>'+FQ(rest)+'</b>',r.dep,esc(r.doc),r.cre,r.exp,
      xsel([['livre','Réservé − livré'],['fact','Jusqu\'à facturation']],r.mode,'X.rsv['+i+'].mode=this.value;render()','150px'),
      r.lib?xb('Libérée','n'):xb(rest>0?'Active':'Soldée',rest>0?'o':'n'),
      r.lib?'':'<button class="b b-s b-sm" onclick="libererRsv('+i+')">Libérer</button>'];}),
   '<span>'+X.rsv.filter(r=>!r.lib).length+' réservations actives</span>'),
  {sub:'Date, heure, durée et mode de calcul de chaque réservation',acts:()=>xbtn('Nouvelle réservation',"modal('rsv-new')",'p')});
function libererRsv(i){ X.rsv[i].lib=1; render(); toast('Réservation libérée',X.rsv[i].id+' · quantité de nouveau disponible'); }
xmodal('rsv-new',()=>({s:'m',t:'Nouvelle réservation',b:'<div class="frow fr2"><div class="f"><label>Article <span class="req">*</span></label>'+xsel(ARTS().filter(a=>a.q!==null).map(a=>[a.r,a.r+' · '+a.d]),'ART-00412','')+'</div>'
  +fld('Quantité','',{num:1,req:1,k:'rq'})+'</div><div class="frow fr2">'+fld('Dépôt','DEP-VENTE',{sel:DB.depots.map(d=>d.c),val:'DEP-VENTE'})+fld('Expire le','21/08/2026 18:00',{k:'rexp'})+'</div>'
  +'<div class="f"><label>Origine</label><input placeholder="Commande client, préparation, simple réservation…" data-k="ro"></div>',
  f:xpied(1,'creerRsv()','Réserver')}));
function creerRsv(){
  const m=document.querySelector('#overlay .mod'), a=m.querySelectorAll('select')[0].value, q=xnum(m.querySelector('[data-k=rq]').value);
  const dep=m.querySelectorAll('select')[1].value, tot=stkLigne(a,dep), dispo=tot.re-tot.rs;
  if(q<=0){ toast('Quantité invalide','Saisissez une quantité positive','err'); return; }
  if(q>dispo){ toast('Stock disponible insuffisant','Disponible sur '+dep+' : '+FQ(dispo),'err'); return; }
  X.rsv.unshift({id:'RSV-00'+(35+X.rsv.length-4),r:a,q:q,dep:dep,doc:(m.querySelector('[data-k=ro]').value||'Réservation simple'),cre:aujourdhui+' '+new Date().toTimeString().slice(0,5),exp:m.querySelector('[data-k=rexp]').value,liv:0,mode:'livre'});
  if(!DB.stkDep[a][dep]) DB.stkDep[a][dep]={re:0,en:0,so:0,rs:0};
  DB.stkDep[a][dep].rs+=q; xfin(['Réservation créée','Quantité bloquée immédiatement']);
}

/* ═══ 3.1 / 3.2 Dépôts par site et emplacements ═══ */
X.emp = [
  ['DEP-VENTE','A-01-1','Allée A · travée 1 · niveau 1','ART-00412',20],['DEP-VENTE','A-01-2','Allée A · travée 1 · niveau 2','ART-00087',8],
  ['DEP-VENTE','B-02-1','Allée B · travée 2 · niveau 1','ART-01230',200],['DEP-VENTE','B-02-2','Allée B · travée 2 · niveau 2','ART-01455',512],
  ['DEP-RESERVE','R-01-1','Rack 1 · niveau 1','ART-00412',180],['DEP-RESERVE','R-01-2','Rack 1 · niveau 2','ART-00551',150],
  ['DEP-RESERVE','R-02-1','Rack 2 · niveau 1','ART-01455',1500],['DEP-QUAR','Q-01','Casier quarantaine','ART-00920',12]
];
xscr('/stocks/emplacements','Dépôts et emplacements',['Stocks','Dépôts et emplacements'],'STOCK_CONSULTATION',()=>{
  const t=0, arts=ARTS().filter(a=>a.q!==null);
  return (
  t===0? xtable(['Site','Dépôt','Type','>Références','>Stock réel','>Valeur (Ar)'],DB.depots.map(d=>{
      const ls=Object.keys(DB.stkDep).filter(r=>DB.stkDep[r][d.c]); const re=ls.reduce((a,r)=>a+DB.stkDep[r][d.c].re,0), v=ls.reduce((a,r)=>a+DB.stkDep[r][d.c].re*artDe(r).cmup,0);
      return [d.site,'<b>'+d.c+'</b> · '+esc(d.n),xb(d.type,d.type==='Quarantaine'?'w':'i'),ls.length,FQ(re),F(v)];}),
      '<span>Vue consolidée : <b>'+F(arts.reduce((a,x)=>a+stkLigne(x.r,'*').re*x.cmup,0))+' Ar</b> sur tous les sites</span>')
  :'');
},{sub:'Plusieurs dépôts par site (réserve, rayon, quarantaine) découpés en emplacements',acts:()=>xbtn('Nouveau dépôt',"toast('Création d\\'un dépôt','Ouvre la fiche dépôt du paramétrage')")});

/* ═══ 3.6 Historique des mouvements ═══ */
X.mvt = [
  ['14/08 09:41','Vente','FV-2026-000142','DEP-VENTE','ART-00412',-6,'T. Randria'],['14/08 08:15','Transfert','TR-2026-0021','DEP-VENTE','ART-00412',20,'L. Andry'],
  ['13/08 17:20','Réception','BRC-2026-000112','DEP-RESERVE','ART-00412',100,'N. Rabe'],['13/08 11:02','Sortie','SOR-2026-0044','DEP-VENTE','ART-00412',-2,'L. Andry'],
  ['12/08 16:30','Vente','FV-2026-000141','DEP-VENTE','ART-00412',-8,'T. Randria'],['12/08 09:00','Inventaire','INV-2026-003','DEP-VENTE','ART-00412',-1,'L. Andry'],
  ['11/08 14:12','Vente','FV-2026-000138','DEP-VENTE','ART-00412',-4,'T. Randria'],['10/08 10:00','Transfert','TR-2026-0019','DEP-RESERVE','ART-00412',-30,'L. Andry'],
  ['09/08 15:48','Vente','FV-2026-000140','DEP-VENTE','ART-00412',-3,'T. Randria'],['08/08 08:30','Réception','BRC-2026-000104','DEP-RESERVE','ART-00412',150,'N. Rabe'],
  ['07/08 12:05','Vente','FV-2026-000135','DEP-VENTE','ART-00412',-5,'T. Randria'],['06/08 09:10','Sortie','SOR-2026-0041','DEP-VENTE','ART-00412',-1,'L. Andry']
];
X.hm={n:10,type:'*',dep:'*'};
xscr('/stocks/historique','Historique des mouvements',['Stocks','Historique'],'STOCK_CONSULTATION',()=>{
  const H=X.hm, rows=X.mvt.filter(m=>(H.type==='*'||m[1]===H.type)&&(H.dep==='*'||m[3]===H.dep)).slice(0,H.n);
  const soldes={}; let s=DB.articles[0].q; X.mvt.forEach(m=>{soldes[m[2]+m[0]]=s; s-=m[5];});
  return '<div class="filters"><div class="f" style="flex-direction:row;align-items:center;gap:8px"><b>'+esc(DB.articles[0].d)+'</b><span class="mini">'+DB.articles[0].r+'</span></div>'
   +'<span class="mini">N derniers :</span>'+xsel([5,10,20,50],H.n,'X.hm.n=+this.value;render()','80px')
   +xsel([['*','Tous les types']].concat([...new Set(['Vente','Réception','Entrée en stock','Transfert','Sortie','Inventaire','Réévaluation'].concat(X.mvt.map(m=>m[1])))]),H.type,'X.hm.type=this.value;render()','170px')
   +xsel([['*','Tous les dépôts']].concat(DB.depots.map(d=>d.c)),H.dep,'X.hm.dep=this.value;render()','160px')+'</div>'
   /* Réévaluation : mouvement de valeur (quantité 0) → CMUP avant / après et écart de valeur du stock */
   +xtable(['Date','Type','Document','Dépôt','>Quantité','Utilisateur','>Solde après'],rows.map(m=>{ const R=m[1]==='Réévaluation', v=m[7]||{};
     return [m[0], R ? xb(v.annul?'Réévaluation annulée':'Réévaluation','i')+'<div class="mini">'+esc(m[4])+' · CMUP '+F(v.cmup0)+' → '+F(v.cmup1)+'</div>' : xb(m[1],m[5]<0?'w':'o'),
       '<span class="mono">'+m[2]+'</span>', m[3],
       R ? '<span class="mini">valeur</span> <b style="color:'+(v.ecV<0?'var(--danger)':'var(--ok)')+'">'+(v.ecV>0?'+':'')+F(v.ecV||0)+' Ar</b>'
         : '<b style="color:'+(m[5]<0?'var(--danger)':'var(--ok)')+'">'+(m[5]>0?'+':'')+m[5]+'</b>', m[6], R ? '<span class="mini">—</span>' : FQ(soldes[m[2]+m[0]])]; }),'<span>'+rows.length+' mouvements affichés</span><span class="mini">La réévaluation modifie la valeur (CMUP) sans changer la quantité en stock</span>');
},{sub:'Interrogation depuis la fiche article · nombre de lignes paramétrable, filtres par dépôt et type',acts:()=>xbtn('Exporter',"modal('export')")});

/* ═══ 3.8 Inventaire à date ═══
   Comptage uniquement par scanner de codes-barres : chaque lecture identifie l'article et le conditionnement
   (code-barres de la fiche article ou du conditionnement) et, pour un code GS1, le lot, le n° de série, la péremption
   et la quantité lue (résolution partagée avec les campagnes d'inventaire : invResoudre, ext-inventaire.js).
   Comptage physique de l'article = somme des lectures (quantité lue × unités du conditionnement). */
X.invd={date:'2026-08-10', just:{}, scans:[], last:null, vue:''};
const INVD_EX=[['Code-barres article · riz','3700123456789'],
  ['Carton de 12 · lot · ×2','(01)03700123456796(10)L26-00412-A(17)270326(37)2'],
  ['Café · lot · 6 unités','(01)06000000009200(10)L26-00920-B(17)270814(30)6'],
  ['Cahier · n° de série','(01)06000000020010(21)SN-2026-000184']];
const invdCompte = r => { const s=X.invd.scans.filter(x=>x.r===r); return s.length ? s.reduce((t,x)=>t+x.q,0) : null; };
/* détail du comptage par lot / n° de série lus */
const invdDetail = r => { const m={}; X.invd.scans.filter(x=>x.r===r&&(x.lot||x.serie)).forEach(x=>{ const k=x.serie?'série '+x.serie:'lot '+x.lot; m[k]=(m[k]||0)+x.q; });
  return Object.keys(m).map(k=>'<div class="mini">'+esc(k)+' : '+FQ(m[k])+'</div>').join(''); };
const invdIso2fr = d => d ? d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4) : '—';
const invdRefoc = () => setTimeout(()=>{ const i=document.getElementById('invd-scan'); if(i){ i.value=''; i.focus(); } },30);
xscr('/stocks/inventaire-date','Inventaire à date',['Stocks','Inventaire à date'],'STOCK_CONSULTATION',()=>{
  const dt=X.invd.date, cle=dt.slice(5,7)+dt.slice(8,10), lim=dt.slice(8,10)+'/'+dt.slice(5,7), L=X.invd.last, vue=X.invd.vue;
  const apres=r=>X.mvt.filter(m=>m[4]===r&&(m[0].slice(3,5)+m[0].slice(0,2))>cle).reduce((a,m)=>a+m[5],0);
  const rows=ARTS().filter(a=>a.q!==null).map(a=>{const th=a.q-apres(a.r), cp=invdCompte(a.r); return {a:a,th:th,cp:cp,ec:cp==null?null:cp-th}; });
  const val=rows.reduce((s,x)=>s+x.th*x.a.cmup,0), ec=rows.filter(x=>x.ec), comptes=rows.filter(x=>x.cp!=null).length;
  const lect=X.invd.scans.map((s,i)=>[s,i]).filter(x=>!vue||x[0].r===vue);
  const champ=(l,v)=>'<div class="tr"><span>'+l+'</span><b>'+v+'</b></div>';
  return '<div class="filters"><div class="f" style="flex-direction:row;align-items:center;gap:8px"><label>Situation au</label><input type="date" value="'+dt+'" max="'+DATE_SYS.iso+'" onchange="X.invd.date=this.value||X.invd.date;render()" style="width:160px"></div></div>'
   +xgrid(xkpi('Valeur du stock au '+lim,F(val),'Ar','valorisation CMUP')+xkpi('Écarts de comptage',ec.length,'','sur '+comptes+' articles comptés')
     +xkpi('Valeur des écarts',F(ec.reduce((s,x)=>s+x.ec*x.a.cmup,0)),'Ar','')+xkpi('Lectures du scanner',X.invd.scans.length,'',X.invd.scans.filter(s=>s.lot||s.serie).length+' avec lot ou n° de série'))
   +'<div style="height:16px"></div>'
   /* ── Scanner : la douchette envoie le code suivi de Entrée ── */
   +xgrid(xcard('Comptage par scanner de codes-barres','<div class="f"><label>Code-barres scanné</label><input id="invd-scan" class="num" style="font-size:16px;letter-spacing:.08em" placeholder="Scannez un code-barres" autofocus onkeydown="if(event.key===\'Enter\')scanInvDate(this.value)"></div>'
       +'<div class="mini" style="margin-top:6px">Le scanner détermine l\'article, le conditionnement, le lot (10), le n° de série (21), la péremption (17) et la quantité lue (30 / 37). Le comptage physique ne se saisit pas à la main.</div>'
       +'<div style="margin-top:10px;display:flex;gap:6px;flex-wrap:wrap"><span class="mini" style="align-self:center">Exemples :</span>'
       +INVD_EX.map(e=>'<button class="b b-s b-sm" title="'+esc(e[1])+'" onclick="scanInvDate(\''+e[1]+'\')">'+esc(e[0])+'</button>').join('')+'</div>','c6')
     +xcard('Dernière lecture', !L ? '<div class="empty" style="padding:18px"><h4>En attente d\'un scan</h4><p>Chaque lecture s\'ajoute au comptage physique de l\'article.</p></div>'
       : L.err ? '<div class="note note-d" style="margin:0"><div><b>'+esc(L.err)+'</b><br><span class="mono">'+esc(L.code)+'</span></div></div>'
       : '<div class="tot" style="border:1px solid var(--line);border-radius:var(--r-lg)">'+champ('Article',esc(artDe(L.r).d))+champ('Conditionnement',esc(L.cond))
         +champ('Lot',L.lot?esc(L.lot)+(L.inconnu?' '+xb('Lot inconnu','w'):''):'—')+champ('N° de série',L.serie?esc(L.serie):'—')+champ('Péremption',invdIso2fr(L.dlc))
         +'<div class="tr big"><span>Quantité comptée</span><b>'+FQ(L.nb)+' × '+FQ(L.mult)+' = '+FQ(L.q)+'</b></div></div>','c6'))
   +'<div style="height:16px"></div>'
   +xtable(['Référence','Désignation','>Stock reconstitué','>CMUP','>Valeur','>Comptage physique','>Écart','Justificatif',''],rows.map(x=>['<span class="mini">'+x.a.r+'</span>','<b>'+esc(x.a.d)+'</b>',FQ(x.th),F(x.a.cmup),F(x.th*x.a.cmup),
     x.cp==null?'<span class="mini">non scanné</span>':'<b>'+FQ(x.cp)+'</b>'+invdDetail(x.a.r),
     x.ec==null?'—':'<b style="color:'+(x.ec?'var(--danger)':'var(--ok)')+'">'+(x.ec>0?'+':'')+x.ec+'</b>',
     x.ec?'<input placeholder="Motif obligatoire" style="width:170px" value="'+esc(X.invd.just[x.a.r]||'')+'" onchange="X.invd.just[\''+x.a.r+'\']=this.value">':'',
     raBtn('list','Voir les lectures de l\'article',"X.invd.vue='"+x.a.r+"';render()",x.cp==null?' disabled':'')
     +(can('STOCK_GESTION')?raBtn('undo','Régulariser',"regulariserInv('"+x.a.r+"')",x.cp==null?' disabled':''):'')])
   ,'<span>Stock reconstitué à partir de l\'historique des mouvements</span>')
   +'<div style="height:16px"></div>'
   +xcard('Lectures du scanner'+(vue?' · '+esc(artDe(vue).d)+' <button class="b b-s b-sm" onclick="X.invd.vue=\'\';render()">Toutes les lectures</button>':''),
     lect.length ? xtable(['Heure','Article','Conditionnement','Lot / N° de série','Péremption','>Qté lue','>Unités',''],lect.map(([s,i])=>['<span title="'+esc(s.u)+'">'+s.h+'</span>',
       '<b>'+esc(artDe(s.r).d)+'</b><div class="mini mono">'+esc(s.code)+'</div>',esc(s.cond),
       s.serie?'<span style="white-space:nowrap">série '+esc(s.serie)+'</span>':s.lot?'<span style="white-space:nowrap">'+esc(s.lot)+'</span>'+(s.inconnu?' '+xb('Lot inconnu','w'):''):'—',invdIso2fr(s.dlc),
       FQ(s.nb),'<b>'+FQ(s.q)+'</b>',raBtn('trash','Supprimer la lecture','annulerScanInvDate('+i+')')]),'<span>'+lect.length+' lecture(s)</span>')
     : xnote('Aucune lecture : scannez les articles à compter.','i'),'c12');
},{sub:'Inventaire valorisé au CMUP reconstitué à une date passée · comptage par scanner de codes-barres'});
function scanInvDate(code){ code=String(code||'').trim(); if(!code) return;
  const x=typeof invResoudre==='function'?invResoudre(code):null, g=(x&&x.gs1)||{};
  const refus=t=>{ X.invd.last={code:code,err:t}; render(); invdRefoc(); toast(t,code,'err'); };
  if(!x||x.a.q===null) return refus('Code inconnu');
  if(g.serie&&X.invd.scans.some(s=>s.r===x.a.r&&s.serie===g.serie)) return refus('N° de série '+g.serie+' déjà lu');
  /* quantité lue (30 / 37) en conditionnements, sinon 1 ; un n° de série vaut une unité */
  const nb=g.serie?1:(g.q||1), mult=g.serie?1:x.mult, lots=(X.shop&&X.shop.lt)||[];
  const s={h:heureNow(),code:code,r:x.a.r,cond:x.type==='cond'?x.lib+' ×'+x.mult:'Unité',lot:g.lot||'',serie:g.serie||'',dlc:g.dlc||'',nb:nb,mult:mult,q:nb*mult,
    inconnu:!!g.lot&&!lots.some(l=>l.ref===x.a.r&&l.lot===g.lot),u:ROLES[S.role].u};
  X.invd.scans.unshift(s); X.invd.last=s; render(); invdRefoc(); }
function annulerScanInvDate(i){ const s=X.invd.scans.splice(i,1)[0]; if(!s) return; if(X.invd.last===s) X.invd.last=null; render(); toast('Lecture supprimée',artDe(s.r).d+' · −'+FQ(s.q)); }
function regulariserInv(r){
  const cp=invdCompte(r); if(cp==null){ toast('Aucun comptage','Scannez l\'article pour le compter','warn'); return; }
  const dt=X.invd.date, cle=dt.slice(5,7)+dt.slice(8,10), a=artDe(r);
  const th=a.q-X.mvt.filter(m=>m[4]===r&&(m[0].slice(3,5)+m[0].slice(0,2))>cle).reduce((s,m)=>s+m[5],0), ec=cp-th;   // écart avec le stock reconstitué à la date
  if(ec&&!(X.invd.just[r]||'').trim()){ toast('Justificatif obligatoire','Écart sans justificatif · régularisation refusée','err'); return; }
  if(ec){ const n='INV-2026-'+('00'+(Math.max(0,...X.mvt.filter(m=>m[1]==='Inventaire').map(m=>parseInt(m[2].slice(-3),10)||0))+1)).slice(-3), s=DB.stkDep[r]&&DB.stkDep[r][DB.depot];
    a.q+=ec; if(s) s.re+=ec; X.mvt.unshift([heureNow(),'Inventaire',n,DB.depot,r,ec,ROLES[S.role].u]);
    toast('Écart régularisé',n+' · '+a.d+' · '+(ec>0?'+':'')+ec); }
  else toast('Comptage enregistré',a.d+' · conforme, aucun écart à régulariser');
  X.invd.scans=X.invd.scans.filter(s=>s.r!==r); if(X.invd.last&&X.invd.last.r===r) X.invd.last=null; if(X.invd.vue===r) X.invd.vue=''; delete X.invd.just[r]; render();
}

/* ═══ 3.9 Seuils et réapprovisionnement automatique ═══ */
X.rea = ARTS().filter(a=>a.q!==null).map(a=>({r:a.r,min:a.s,max:a.s*3,delai:a.r==='ART-00412'?5:3}));
/* Stock de sécurité (Paramétrage min / max, colonne « Stock sécurité ») : saisi avec le min / max (X.rea[].secu) ;
   tant qu'il n'est pas saisi, le seuil de l'article (a.s). Repris par Pilotage › Stocks et rotation. */
const SECU_INFO = 'Quantité supplémentaire gardée en réserve pour éviter les ruptures face aux imprévus';
window.secuArt = r => { const p=X.rea.find(x=>x.r===r); return p && p.secu!=null ? p.secu : (artDe(r).s||0); };
/* Min / max par article ET par dépôt : seuils propres au dépôt dans X.rc.ov['réf|dépôt'] (onglet « Calcul par dépôt »,
   ext-stock-fusion.js ; fiche article › Paramètres de dépôt › Seuil de stock) ; une valeur du dépôt non saisie reprend celle de l'article. */
const reaArt = r => X.rea.find(x=>x.r===r) || {r:r, min:artDe(r).s||0, max:(artDe(r).s||0)*3, delai:3};
window.reaParam = (r, dep) => { const p=reaArt(r), o=(dep && X.rc && X.rc.ov && X.rc.ov[r+'|'+dep]) || {}, v=(f,d)=>o[f]!=null ? o[f] : d;
  return {min:v('min',p.min), max:v('max',p.max), secu:v('secu',secuArt(r)), delai:v('delai',p.delai)}; };
/* cle : 'réf' (article) ou 'réf|dépôt' ; le délai ne change aucun calcul affiché (pas de render, comme avant) */
window.reaSet = (cle, f, v) => { const r=cle.split('|')[0], dep=cle.split('|')[1];
  const o = dep ? ((X.rc=X.rc||{ov:{}}).ov[cle] = X.rc.ov[cle] || {min:null, rq:0}) : (X.rea.find(x=>x.r===r) || X.rea[X.rea.push(reaArt(r))-1]);
  o[f]=xnum(v); if(f!=='delai') render(); };
/* Tableau « Paramétrage min / max » : lignes [libellé (HTML), réf, dépôt ('' = article)], col : 1re colonne ; ro : lecture seule */
window.tabMinMax = (col, L, ro) => xtable([col,'>Stock minimum','>Stock maximum','>Stock sécurité','>Délai fournisseur (j)','Jours de livraison fournisseur'], L.map(([lb,r,dep])=>{
    const p=reaParam(r,dep), cle=r+(dep?'|'+dep:''), a=artDe(r);
    const inp=(f,w,t)=>'<input class="num" style="width:'+w+'px" value="'+p[f]+'"'+(t?' title="'+SECU_INFO+'"':'')+(ro?' readonly':' onchange="reaSet(\''+cle+'\',\''+f+'\',this.value)"')+'>';
    return [lb, inp('min',80), inp('max',80), inp('secu',80,1), inp('delai',60), esc((X.fourn[a.c]||{}).j||'—')]; }))
  .replace('<th class="r">Stock sécurité</th>','<th class="r" title="'+SECU_INFO+'" style="cursor:help">Stock sécurité ⓘ</th>');
X.fourn = {'Épicerie':{n:'GRANDS MOULINS DAKAR',j:'Lundi, jeudi'},'Boissons':{n:'SOCIETE HUILERIE SOA',j:'Mardi'},'Hygiène':{n:'GRANDS MOULINS DAKAR',j:'Mercredi'},'Papeterie':{n:'GRANDS MOULINS DAKAR',j:'Vendredi'}};
X.reaf = {dep:'*',emp:'*',lot:'*'};   // filtres des propositions : dépôt, emplacement, lot et série
function propositionsRea(){
  const out=[], dep='DEP-VENTE', fr=a=>X.fourn[a.c]||{};   // dépôt réapprovisionné
  X.rea.forEach(p0=>{ const a=artDe(p0.r), m=DB.stkDep[p0.r]||{}, t=stkLigne(p0.r,'*');
    const p=Object.assign({r:p0.r}, reaParam(p0.r, dep));   /* min / max du dépôt réapprovisionné, sinon de l'article */
    const vente=(m[dep]||{re:0}).re; if(vente>p.min) return;
    const besoin=p.max-vente-t.en; if(besoin<=0) return;
    const autres=Object.keys(m).filter(d=>d!==dep&&d!=='DEP-QUAR').map(d=>({d:d,dispo:m[d].re-m[d].rs})).filter(x=>x.dispo>p.min).sort((x,y)=>y.dispo-x.dispo);
    let reste=besoin;
    if(autres.length){ const q=Math.min(besoin,autres[0].dispo-p.min); out.push({r:p.r,a:a,type:'Transfert interne',src:autres[0].d,dep:dep,q:q,info:'Évite un achat : '+FQ(autres[0].dispo)+' disponibles sur '+autres[0].d}); reste-=q; }
    if(reste>0) out.push({r:p.r,a:a,type:'Bon de commande',src:fr(a).n,dep:dep,q:reste,info:'Livraison '+(fr(a).j||'—')+' · délai '+p.delai+' j'});
  });
  return out;
}
function reaFiltre(f,v){ X.reaf[f]=v; if(f==='dep') X.reaf.emp='*'; render(); }   // l'emplacement dépend du dépôt choisi
function reaFiltrer(pr){ const F_=X.reaf, lots=(X.shop&&X.shop.lt)||[];
  return pr.filter(p=>(F_.dep==='*'||p.dep===F_.dep||p.src===F_.dep)
    &&(F_.emp==='*'||X.emp.some(e=>e[1]===F_.emp&&e[3]===p.r))
    &&(F_.lot==='*'||lots.some(l=>l.lot===F_.lot&&l.ref===p.r))); }
xscr('/stocks/seuils','Seuils et réapprovisionnement',['Stocks','Seuils'],'STOCK_CONSULTATION',()=>{
  const t=xt('rea'), pr=propositionsRea().filter(p=>!(X.reaOk||{})[p.r+p.type]), F_=X.reaf, lots=(X.shop&&X.shop.lt)||[], sel=reaFiltrer(pr);
  return xtabs('rea',['Propositions automatiques ('+pr.length+')','Paramétrage min / max'])+(t===0?
   xnote('Le calcul tient compte de <b>tous les dépôts</b> (stock total, transferts possibles avant achat) et des <b>commandes en cours</b>. Chaque proposition est à valider ; une alerte est envoyée au responsable.','i')
   +'<div class="filters"><div class="f"><label>Dépôt</label>'+xsel([['*','Tous les dépôts']].concat(DB.depots.map(d=>[d.c,d.c+' · '+d.n])),F_.dep,"reaFiltre('dep',this.value)",'210px')+'</div>'
   +'<div class="f"><label>Emplacement</label>'+xsel([['*','Tous les emplacements']].concat(X.emp.filter(e=>F_.dep==='*'||e[0]===F_.dep).map(e=>[e[1],e[1]+' · '+e[2]])),F_.emp,"reaFiltre('emp',this.value)",'260px')+'</div>'
   +'<div class="f"><label>Lot et série</label>'+xsel([['*','Tous les lots et séries']].concat(lots.map(l=>[l.lot,l.lot+' · '+artDe(l.ref).d])),F_.lot,"reaFiltre('lot',this.value)",'260px')+'</div></div>'
   +(sel.length?xtable(['Article','Type','Source / Fournisseur','>Quantité','Dépôt','Précision',''],sel.map(p=>[ '<b>'+esc(p.a.d)+'</b>',xb(p.type,p.type==='Transfert interne'?'i':'w'),esc(p.src||'—'),FQ(p.q),esc(p.dep),'<span class="mini">'+esc(p.info)+'</span>',
     '<button class="b b-p b-sm" onclick="validerRea(\''+p.r+'\',\''+p.type+'\')">Valider</button>']),'<span>'+sel.length+' propositions en attente</span>')
     :xnote('Aucune proposition ne correspond aux filtres.','i'))
  : tabMinMax('Article', X.rea.map(p=>['<b>'+esc(artDe(p.r).d)+'</b>', p.r, ''])));
},{sub:'Minimum, maximum, délai et jours de livraison du fournisseur',acts:()=>xbtn('Générer les demandes d\'achat',"modal('gen-da')",'s')});
function validerRea(r,t){ (X.reaOk=X.reaOk||{})[r+t]=1; render(); toast(t==='Transfert interne'?'Transfert interne créé':'Bon de commande fournisseur créé','Document en brouillon · à valider par le responsable'); }

/* ═══ 4.1 Transferts entre dépôts ═══ */
X.tr = [
  {n:'TR-2026-0022',de:'DEP-RESERVE',vers:'DEP-VENTE',st:0,h:[['Brouillon','14/08 10:02','L. Andry']],l:[{r:'ART-00087',q:30,rc:null}]},
  {n:'TR-2026-0021',de:'DEP-RESERVE',vers:'DEP-VENTE',st:2,h:[['Brouillon','14/08 07:50','L. Andry'],['Validé','14/08 08:05','L. Andry'],['En cours de transfert','14/08 08:15','L. Andry']],l:[{r:'ART-00412',q:20,rc:null},{r:'ART-01230',q:50,rc:null}]},
  {n:'TR-2026-0019',de:'DEP-RESERVE',vers:'DEP-IVATO',st:3,h:[['Brouillon','09/08','L. Andry'],['Validé','09/08','L. Andry'],['En cours de transfert','10/08','L. Andry'],['Réceptionné','10/08 14:30','R. Rabe']],l:[{r:'ART-00412',q:30,rc:30}]}
];
const TR_ST=['Brouillon','Validé','En cours de transfert','Réceptionné'];
const heureNow = () => aujourdhui.slice(0,5)+' '+new Date().toTimeString().slice(0,5);
xscr('/stocks/transferts','Transferts entre dépôts',['Stocks','Transferts'],'STOCK_GESTION',()=>
  xnote('<b>Workflow :</b> Brouillon → Validé → En cours de transfert → Réceptionné. À la validation, le stock sort du dépôt source et passe en <b>transit</b>. À la réception, le dépôt destinataire valide les quantités ; un écart déclenche une <b>anomalie à justifier</b>.','i')
  +xtable(['N°','Source','Destination','Statut','Parcours','Lignes',''],X.tr.map((t,i)=>['<span class="mono">'+t.n+'</span>',t.de,t.vers,xb(TR_ST[t.st],['n','i','w','o'][t.st]),
    '<div class="mini">'+t.h.map(h=>h[0]+' · '+h[1]+' · '+h[2]).join('<br>')+'</div>',
    t.l.map(l=>esc(artDe(l.r).d)+' × '+l.q+(l.rc!=null&&l.rc!==l.q?' <b style="color:var(--danger)">(reçu '+l.rc+')</b>':'')).join('<br>'),
    t.st===0?'<button class="b b-p b-sm" onclick="avancerTr('+i+')">Valider</button>':t.st===1?'<button class="b b-p b-sm" onclick="avancerTr('+i+')">Départ du transfert</button>'
    :t.st===2?'<button class="b b-p b-sm" onclick="modal(\'tr-recep\','+i+')">Réceptionner</button>':(t.anom?xb('Anomalie','d'):'')]),'<span>'+X.tr.length+' transferts</span>'),
  {sub:'Brouillon → Validé → En cours de transfert → Réceptionné · utilisateur, date et heure à chaque étape',acts:()=>xbtn('Nouveau transfert',"modal('transfert')",'p')});
function avancerTr(i){ const t=X.tr[i]; t.st++; t.h.push([TR_ST[t.st],heureNow(),ROLES[S.role].u]); render();
  toast(TR_ST[t.st],t.n+(t.st===1?' · stock sorti du dépôt source, en transit':'')); }
xmodal('tr-recep',i=>{ const t=X.tr[i]; return {s:'m',t:'Réception du transfert '+t.n,b:xnote('Saisissez les quantités effectivement reçues à '+t.vers+'. Tout écart crée une anomalie à justifier.','i')
  +xtable(['Article','>Expédié','>Reçu'],t.l.map((l,k)=>[esc(artDe(l.r).d),l.q,'<input class="num" style="width:90px" value="'+l.q+'" data-rc="'+k+'">']))
  +'<div class="f" style="margin-top:12px"><label>Justification de l\'écart</label><input data-k="trj" placeholder="Obligatoire en cas d\'écart"></div>',f:xpied(1,'receptionnerTr('+i+')','Valider la réception')}; });
function receptionnerTr(i){ const t=X.tr[i], m=document.querySelector('#overlay .mod'); let ec=0;
  const rc=t.l.map((l,k)=>xnum(m.querySelector('[data-rc="'+k+'"]').value));
  rc.forEach((v,k)=>{ if(v!==t.l[k].q) ec++; });
  if(ec && !m.querySelector('[data-k=trj]').value.trim()){ toast('Justification obligatoire','Un écart de réception doit être justifié','err'); return; }
  t.l.forEach((l,k)=>l.rc=rc[k]); t.st=3; t.anom=ec>0; t.h.push(['Réceptionné',heureNow(),ROLES[S.role].u]);
  xfin([ec?'Réceptionné avec anomalie':'Transfert réceptionné',t.n+(ec?' · '+ec+' ligne(s) en écart':' · stock entré à '+t.vers),ec?'warn':'ok']); }

/* ═══ 3.7 Entrées / sorties avec champ référence ═══ */
X.refObl=false;
X.es = {
  entrees:[['EN-2026-0031','12/08/2026','DEP-RESERVE','ART-00551',200,'Retour de production','PROD-OF-0005','L. Andry'],['EN-2026-0030','10/08/2026','DEP-VENTE','ART-00300',24,'Régularisation inventaire','INV-2026-003','L. Andry']],
  sorties:[['SOR-2026-0044','13/08/2026','DEP-VENTE','ART-00412',2,'Casse','Constat casse #12','L. Andry'],['SOR-2026-0043','11/08/2026','DEP-VENTE','ART-00733',4,'Consommation interne','BON-INT-88','L. Andry'],['SOR-2026-0041','06/08/2026','DEP-VENTE','ART-00412',1,'Échantillon','','L. Andry']]
};
['entrees','sorties'].forEach(k=>{
  xscr('/stocks/'+k,k==='entrees'?'Entrées de stock':'Sorties de stock',['Stocks',k==='entrees'?'Entrées':'Sorties'],'STOCK_GESTION',()=>
   xnote('Le champ <b>Référence</b> (texte libre ou lié à un document) est recherchable, imprimable et sert à justifier les écarts. '+xchk(X.refObl,'X.refObl=this.checked;render()','Rendre la référence obligatoire'),'i')
   +xtable(['N°','Date','Dépôt','Article','>Quantité','Motif','Référence','Utilisateur'],X.es[k].map(m=>['<span class="mono">'+m[0]+'</span>',m[1],m[2],esc(artDe(m[3]).d),FQ(m[4]),esc(m[5]),m[6]?'<b>'+esc(m[6])+'</b>':'<span style="color:var(--warn)">— non renseignée</span>',m[7]]),'<span>'+X.es[k].length+' mouvements</span>'),
   {sub:'Mouvements manuels avec référence de traçabilité',acts:()=>xbtn(k==='entrees'?'Nouvelle entrée':'Nouvelle sortie',"modal('mvt-stock',{sens:'"+(k==='entrees'?'Entrée':'Sortie')+"'})",'p')});
});

/* ═══ 6. Réception sur bon de commande ═══ */
X.rbc = {bc:'BC-2026-000089',lignes:[
  {r:'ART-00412',cmd:100,rec:100,reel:96,motif:'Casse'},{r:'ART-00551',cmd:200,rec:150,reel:150,motif:'Manquant'},{r:'ART-01780',cmd:120,rec:120,reel:120,motif:''}], fait:false};
/* Réceptions en cours, une par bon de commande : X.rbcs[n° BC] = {bc, lignes, fait}.
   X.rbc reste la réception de BC-2026-000089 (liée au WMS, ext-wms.js). */
X.rbcs = {'BC-2026-000089': X.rbc};
X.rbcSel = 'BC-2026-000089';
/* Bons de commande à réceptionner : validés ou partiellement reçus (pas les brouillons) */
function bcsARecevoir(){ return (DB.achats||[]).filter(d=>d.ty==='BC' && d.e>=2); }
/* Réception d'un BC : créée à la première sélection, à partir des lignes du BC, sinon de la réception
   attendue au WMS (X.w.rec), sinon de ses lignes de démonstration */
function recBC(n){
  if(!X.rbcs[n]){ const d=(DB.achats||[]).find(x=>x.n===n)||{n:n,ht:0}, wr=((X.w&&X.w.rec)||[]).find(r=>r.bc===n);
    const L=(d.lignes&&d.lignes.length ? d.lignes : wr&&wr.l&&wr.l.length ? wr.l : (typeof lignesDemo==='function' ? lignesDemo(d) : [])).filter(l=>l.a);
    X.rbcs[n]={bc:n, lignes:L.map(l=>({r:l.a, cmd:l.q, rec:l.q, reel:l.q, motif:''})), fait:false}; }
  return X.rbcs[n]; }
window.rbcChoisir = n => { if(!n) return; X.rbcSel=n; recBC(n); render(); };
/* Site et dépôt de la réception (uniques), emplacement par ligne si le dépôt est structuré (LIEUX, ext-doc-lieux.js) */
function lieuRbc(R, d){ if(!window.LIEUX) return; if(!R.site){ const x={ty:'BRC',site:d.site,dep:d.dep}; LIEUX.normaliser(x); R.site=x.site; R.dep=x.dep; }
  const E=LIEUX.empls(R.dep); R.lignes.forEach(l=>{ if(!R.fait && (!l.emp || !E.some(e=>e.code===l.emp))) l.emp=LIEUX.suggestion(R.dep,l.r,1); }); }
window.rbcLieu = (k,v) => { const R=recBC(X.rbcSel); if(R.fait) return; if(k==='site'){ R.site=v; const L=LIEUX.depots(v); R.dep=(L.find(x=>x.type==='Réserve')||L[0]||{}).c||''; } else R.dep=v; R.lignes.forEach(l=>l.emp=''); render(); };
window.rbcEmp = (i,v) => { recBC(X.rbcSel).lignes[i].emp=v; };
window.rbcSet = (i,k,v) => { const R=recBC(X.rbcSel); R.lignes[i][k]= k==='motif' ? v : xnum(v); if(k!=='motif') render(); };

xscr('/achats/reception-bc','Réception sur bon de commande',['Achats','Réception sur commande'],'DOCUMENTS_ACHAT_GESTION',()=>{
  const L=bcsARecevoir();
  if(!L.some(d=>d.n===X.rbcSel) && L.length) X.rbcSel=L[0].n;
  const d=L.find(x=>x.n===X.rbcSel);
  /* Sélection du bon de commande concerné */
  const choix='<div class="card c12" style="margin-bottom:14px"><div class="ch"><h3>Bon de commande à réceptionner</h3><span class="mini">'+L.length+' bon(s) de commande validé(s) ou partiellement reçu(s)</span></div>'
    +'<div style="padding:14px;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px;align-items:end">'
      +'<div class="f"><label>N° du bon de commande <span class="req">*</span></label>'
        +'<select id="rbc-bc" onchange="rbcChoisir(this.value)">'+(L.length?'':'<option value="">Aucun bon de commande à réceptionner</option>')
        +L.map(x=>'<option value="'+esc(x.n)+'"'+(x.n===X.rbcSel?' selected':'')+'>'+esc(x.n)+' · '+esc(x.t||'—')+' · '+esc(x.d)+((X.rbcs[x.n]||{}).fait?' · reçu':'')+'</option>').join('')+'</select></div>'
      +(d ? '<div class="f"><label>Fournisseur</label><input readonly value="'+esc(d.t||'—')+'"></div>'
          +'<div class="f"><label>Date du BC</label><input readonly value="'+esc(d.d)+'"></div>'
          +(window.LIEUX ? (()=>{ const R=recBC(d.n); lieuRbc(R,d); const dis=R.fait?' disabled':'';
              return '<div class="f"><label>Site <span class="req">*</span></label><select'+dis+' onchange="rbcLieu(\'site\',this.value)">'+LIEUX.sites().map(s=>'<option'+(s===R.site?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></div>'
                +'<div class="f"><label>Dépôt de réception <span class="req">*</span></label><select'+dis+' onchange="rbcLieu(\'dep\',this.value)">'+LIEUX.optsDep(R.site,R.dep)+'</select><span class="hint">Un seul site et un seul dépôt par réception</span></div>'; })()
            : '<div class="f"><label>Dépôt de réception</label><input readonly value="'+esc(d.dep||'—')+'"></div>')
          +'<div class="f"><label>Statut du BC</label><div style="padding-top:6px">'+xb(d.el, d.e===3?'w':'n')+' <a href="#/document/'+esc(d.n)+'" class="mini">Ouvrir le BC</a></div></div>' : '')
    +'</div></div>';
  if(!d) return choix+xnote('Aucun bon de commande validé n\'attend de réception. Validez un bon de commande dans <b>Achats › Documents d\'achat › Bons de commande</b>.','i');
  const R=recBC(d.n), dis=R.fait?'disabled':''; lieuRbc(R,d); const emp=!!(window.LIEUX && R.dep && LIEUX.structure(R.dep));
  return choix
   +xtable(['Article'].concat(emp?['Emplacement']:[]).concat(['>Commandé','>Reçu (livreur)','>Réel accepté','>Écart','Motif de l\'écart','>Reliquat BC']),R.lignes.map((l,i)=>{const ec=l.reel-l.cmd;
     return ['<b>'+esc(artDe(l.r).d)+'</b>'].concat(emp?[R.fait?'<span class="mono">'+esc(l.emp||'—')+'</span>':'<select onchange="rbcEmp('+i+',this.value)" style="min-width:120px">'+LIEUX.empls(R.dep).map(e=>'<option value="'+esc(e.code)+'"'+(e.code===l.emp?' selected':'')+'>'+esc(e.code)+(LIEUX.wms(R.dep)&&LIEUX.qteArt(e.code,l.r)?' · '+FQ(LIEUX.qteArt(e.code,l.r)):'')+'</option>').join('')+'</select>']:[]).concat([FQ(l.cmd),'<input class="num" style="width:80px" value="'+l.rec+'" '+dis+' onchange="rbcSet('+i+',\'rec\',this.value)">',
      '<input class="num" style="width:80px" value="'+l.reel+'" '+dis+' onchange="rbcSet('+i+',\'reel\',this.value)">',
      '<b style="color:'+(ec?'var(--danger)':'var(--ok)')+'">'+(ec>0?'+':'')+ec+'</b>',
      !ec?'—':R.fait?esc(l.motif||'—'):xsel(['','Manquant','Casse','Non-conforme'],l.motif,'rbcSet('+i+',\'motif\',this.value)'),
      Math.max(0,l.cmd-l.reel)]);}),
    '<span>Le stock n\'entre que pour la <b>quantité réelle acceptée</b> : '+FQ(R.lignes.reduce((a,l)=>a+l.reel,0))+' unités</span>')
   +'<div style="margin-top:12px;display:flex;gap:8px;align-items:center">'+(R.fait?xb('Réception validée','o')+' <a href="#/logistique/rangement">Contrôle des lots et rangement dans le WMS</a>':xbtn('Valider la réception de '+d.n,'validerReceptionBC()','p'))+'</div>'
   +'<div style="height:16px"></div>'+xcard('Suivi qualité fournisseur',xtable(['Fournisseur','>Réceptions','>Écarts','>Taux de conformité'],[['GRANDS MOULINS DAKAR',24,3,'87,5 %'],['SOCIETE HUILERIE SOA',11,0,'100 %']]),'c12');
},{sub:'Choix du bon de commande, quantité reçue, quantité réelle après contrôle et motif d\'écart'});
function validerReceptionBC(){
  const R=recBC(X.rbcSel), bad=R.lignes.filter(l=>l.reel!==l.cmd&&!l.motif);
  if(bad.length){ toast('Motif d\'écart obligatoire','Précisez manquant, casse ou non-conforme pour '+bad.length+' ligne(s)','err'); return; }
  if(window.LIEUX){ const lx=LIEUX.controle({ty:'BRC', site:R.site, dep:R.dep, lignes:R.lignes.map(l=>({emp:l.emp}))}); if(lx) return toast('Site, dépôt ou emplacement', lx, 'err'); }
  const rel=R.lignes.reduce((a,l)=>a+Math.max(0,l.cmd-l.reel),0);
  R.fait=true; render(); toast('Réception de '+R.bc+' transmise à l\'entrepôt',(R.dep?R.site+' · '+R.dep+' · ':'')+'Quantités réelles acceptées envoyées au WMS (lots, DLC, rangement) · '+(rel?'reliquat du BC : '+FQ(rel)+' unité(s)':'BC entièrement reçu')+' · qualité fournisseur alimentée'); }

/* ═══ 2.5 Reliquats ═══ */
X.rel = [
  {bc:'CC-2026-000058',cl:'BOUTIQUE TANA CENTRE',cmd:200,liv:120,st:'Partiellement livré'},
  {bc:'CC-2026-000061',cl:'EPICERIE MAHAMASINA',cmd:80,liv:0,st:'Confirmée'},
  {bc:'CC-2026-000049',cl:'SUPERETTE IVANDRY',cmd:60,liv:60,st:'Soldé'}
];
xscr('/ventes/reliquats','Reliquats des commandes clients',['Ventes','Reliquats'],'DOCUMENTS_VENTE_GESTION',()=>
  xtable(['Commande','Client','>Commandé','>Livré','>Reliquat','Statut',''],X.rel.map((r,i)=>{const rl=r.cmd-r.liv;
   return ['<span class="mono">'+r.bc+'</span>',esc(r.cl),r.cmd,r.liv,'<b>'+rl+'</b>',xb(r.st,r.st==='Soldé'?'o':r.st==='Partiellement livré'?'w':'n'),
    rl>0?'<button class="b b-p b-sm" onclick="livrerReliquat('+i+')">Générer la livraison du reliquat</button> <button class="b b-s b-sm" onclick="modal(\'rel-cloture\','+i+')">Clôturer</button>':''];}),
   '<span>Un reliquat reste ouvert sur la commande ; la seconde livraison est pré-remplie des quantités restantes, même sans facture préalable</span>'),
  {sub:'Livraisons partielles : statut « partiellement livré » puis « soldé »'});
function livrerReliquat(i){ const r=X.rel[i], q=r.cmd-r.liv; r.liv=r.cmd; r.st='Soldé'; render(); toast('Bon de livraison créé','Quantité pré-remplie : '+q+' · commande soldée'); }
xmodal('rel-cloture',i=>({s:'s',t:'Clôturer le reliquat',b:'<div class="f"><label>Motif de clôture <span class="req">*</span></label>'+xsel(['','Client ne souhaite plus','Rupture fournisseur','Article abandonné','Autre'],'','')+'</div>',f:xpied(1,'cloturerRel('+i+')','Clôturer')}));
function cloturerRel(i){ const m=document.querySelector('#overlay .mod select'); if(!m.value){ toast('Motif obligatoire','Indiquez le motif de clôture','err'); return; }
  X.rel[i].st='Soldé'; X.rel[i].cmd=X.rel[i].liv; xfin(['Reliquat clôturé','Motif : '+m.value]); }
