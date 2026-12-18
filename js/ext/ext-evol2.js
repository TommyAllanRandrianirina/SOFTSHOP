/* ══════════════════════════════════════════════════════════════════
   ÉVOLUTIONS SOFTSHOP — partie 2
   3b. Interopérabilité SoftFleet (statuts véhicules, permis, expéditions, carburant et pièces,
       bons de commande et factures, zones GPS, journal d’échanges)
   4. Liaison des tiers (ACCOUNTING, DOCS, EPAYEMENT, PROCURE) · achats grisés si PROCURE
   5. Transfert dépôt à dépôt, transbordement camion à camion, achats import (frais d’approche)
   6. Tâches de l’équipe visibles du supérieur, relances automatiques, récupération OCR
   7. SHOPIA : analyses, questions prédéfinies, assistant d’aide, messagerie
   Données fictives.
   ══════════════════════════════════════════════════════════════════ */
(function(){
const W = window;
const ok = (t,d) => toast(t,d||'','ok'), ko = (t,d) => toast(t,d||'','err'), wa = (t,d) => toast(t,d||'','warn');
const v = k => { const e=document.querySelector('#overlay [data-k='+k+']'); return e?e.value.trim():''; };
const gid = id => { const e=document.getElementById(id); return e?e.value:''; };
const at = id => NAV.findIndex(n=>n.id===id);
const hh = s => [...String(s)].reduce((a,c)=>a+c.charCodeAt(0),0);
const R = n => F(Math.round(n));
const heure = () => new Date().toTimeString().slice(0,5);

/* ══ 3b. INTEROPÉRABILITÉ SOFTFLEET ══
   FLEET reste maître du véhicule, du conducteur, du GPS et de l’atelier ; SOFTSHOP reste maître du stock,
   de la vente, de l’achat et des tiers. Les fonctions communes s’échangent comme suit. */
const fl = X.fl, FT_JOUR = DATE_SYS.iso;
const jours = d => Math.round((new Date(d)-new Date(FT_JOUR))/864e5);
const ft = X.ft = {log:[],da:[],
 veh:[['4521 TBA','Disponible',84210,'2026-10-22','2027-03-02'],['2210 TAE','En mission',112400,'2027-03-31','2026-10-13'],['3345 TBC','En mission',203150,'2027-01-10','2026-11-08'],
      ['6650 TAF','Disponible',156900,'2027-02-14','2027-01-20'],['2958 TBA','En maintenance',98770,'2027-04-02','2027-06-11'],['3380 TAB','En panne',241300,'2027-05-05','2027-02-08']].map(a=>({im:a[0],st:a[1],km:a[2],ass:a[3],ct:a[4]})),
 exp:[{ref:'EXP-2026-0931',tr:'Toamasina → Antananarivo',m:'28 t de riz',im:'6643 TAF',av:62,st:'En route',liv:''},{ref:'EXP-2026-0930',tr:'Antananarivo → Mahajanga',m:'12 groupes électrogènes',im:'3345 TBC',av:88,st:'En retard',liv:''},
      {ref:'EXP-2026-0928',tr:'Toamasina → Moramanga',m:'Pièces détachées',im:'2958 TBA',av:10,st:'Chargement',liv:''},{ref:'EXP-2026-0927',tr:'Mahajanga → Antananarivo',m:'32 palettes',im:'6650 TAF',av:100,st:'Livrée',liv:'TD-0001'}],
 sor:[{id:'SOR-0003',d:'2026-10-19',cuve:'Cuve siège 10 000 L',im:'ENG-012',p:'Gazole',q:120,dem:'Chef de chantier',st:'Demandée'},{id:'SOR-0002',d:'2026-10-18',cuve:'Cuve siège 10 000 L',im:'6650 TAF',p:'Gazole',q:250,dem:'Service Transport',st:'Servie'},{id:'SOR-0001',d:'2026-10-17',cuve:'Magasin atelier',im:'2958 TBA',p:'Huile moteur',q:7,dem:'Atelier central',st:'Servie'}],
 stk:{'Gazole':{q:6200,pu:5200},'Essence':{q:900,pu:5600},'Huile moteur':{q:140,pu:21000}},
 pc:[['FR-PLQ-HLX','Plaquettes avant Hilux (jeu)',3,4,245000],['FI-GAZ-01','Filtre à gazole',42,10,38000],['BA-12V-90','Batterie 12 V 90 Ah',2,3,690000],['PN-265-65','Pneu 265/65 R17',14,8,550000],['TR-EMB-L200','Kit d’embrayage L200',1,1,1850000]].map(a=>({r:a[0],d:a[1],q:a[2],s:a[3],pu:a[4]})),
 bc:[{n:'BC-2026-0412',o:'Location grue 25 t',f:'Mada Levage',mt:3600000,st:'Engagé'},{n:'BC-2026-0409',o:'Main-d’œuvre manutention',f:'Logistique Plus',mt:1250000,st:'Payé'},{n:'BC-2026-0415',o:'Chariot élévateur 3 t',f:'Toyota Material',mt:900000,st:'Brouillon'}],
 fac:[{n:'F-2026-2210',f:'Garage Andraharo',o:'Révision 4521 TBA',mt:1240000,st:'Payée'},{n:'F-2026-2398',f:'Galana',o:'Relevé carburant septembre',mt:18450000,st:'Comptabilisée'},{n:'F-2026-2431',f:'Mada Car Rental',o:'Location octobre 6650 TAF',mt:4200000,st:'À valider'}],
 zn:[['Siège Antananarivo','Géorepère','FLEET'],['Port de Toamasina','Géorepère','FLEET'],['Week-end','Plage horaire','FLEET']]};
const MAPST = {'Disponible':'Disponible','En mission':'En tournée','En maintenance':'En maintenance','En panne':'En maintenance','Réformé':'En maintenance'};
const flog = (sens,obj,det,s) => ft.log.unshift({h:'19/10 '+heure(),sens:sens,obj:obj,det:det,st:s||'OK'});
ft.log.push({h:'19/10 06:00',sens:'FLEET → SHOP',obj:'Statuts véhicules',det:'6 véhicule(s) lus',st:'OK'});
const conds = () => X.col.filter(c=>c.f.includes('Chauffeur')||c.f.includes('Livreur'));
const estLie = n => !!(fl.cd[n]&&fl.cd[n].ref);
const permisExp = n => { const d=(fl.cd[n]||{}).exp; if(!d) return false; const p=d.split('/'); return new Date(+p[1],+p[0],0) < new Date(FT_JOUR); };
window.permisExpV = n => permisExp(n);
const bloque = im => { const f=ft.veh.find(y=>y.im===im); if(!f) return 'Absent de FLEET'; if(f.st==='En panne'||f.st==='En maintenance'||f.st==='Réformé') return 'FLEET : '+f.st; if(jours(f.ct)<0) return 'Contrôle technique expiré'; if(jours(f.ass)<0) return 'Assurance expirée'; return ''; };
window.bloqueV = im => bloque(im);
const dueBg = d => jours(d)<0?'d':jours(d)<=30?'w':'o';
W.ftSync = () => { let n=0, al=0; X.veh.forEach(x=>{ const f=ft.veh.find(y=>y.im===x.im); if(!f) return; const ns=MAPST[f.st]; if(x.st!==ns){ x.st=ns; n++; } });
  ft.exp.filter(e=>e.st==='En retard'&&!e.alerte).forEach(e=>{ e.alerte=1; DB.alertes.unshift({l:3,t:'FLEET : expédition en retard',m:e.ref+' · '+e.tr+' · '+e.m,a:'à l’instant',r:'/logistique/fleet',u:1}); al++; });
  const bl=X.veh.filter(x=>bloque(x.im)).length;
  flog('FLEET → SHOP','Statuts véhicules et expéditions',n+' statut(s) aligné(s) · '+al+' alerte(s) · '+bl+' véhicule(s) bloqué(s)'); render(); ok('Synchronisation FLEET terminée',n+' statut(s) · '+al+' alerte(s) · '+bl+' véhicule(s) bloqué(s) au dispatch'); };
W.ftCreerV = i => { const x=X.veh[i]; ft.veh.push({im:x.im,st:'Disponible',km:0,ass:'2027-01-01',ct:'2027-01-01'}); x.fleet='FLT-V-'+String(200+i).padStart(4,'0'); flog('SHOP → FLEET','Création véhicule',x.im); render(); ok('Véhicule créé dans FLEET',x.im); };
W.ftLien = (ref,id) => { const e=ft.exp.find(x=>x.ref===ref); e.liv=id; flog('SHOP ↔ FLEET','Rattachement expédition',ref+' ↔ '+(id||'aucun')); render(); ok('Expédition rattachée',ref+(id?' ↔ transfert '+id:'')); };
W.ftDec = (id,s) => { const o=ft.sor.find(x=>x.id===id); o.st=s; flog('FLEET → SHOP','Sortie de stock '+id,s); render(); ok('Décision FLEET',id+' · '+s); };
W.ftServir = id => { const o=ft.sor.find(x=>x.id===id), s=ft.stk[o.p]; if(o.st!=='Validée') return ko('Validation FLEET requise','La sortie doit être validée dans FLEET avant d’être servie.'); if(!s||s.q<o.q) return ko('Stock insuffisant',o.p+' : '+(s?s.q:0)+' L disponible(s)');
  s.q-=o.q; o.st='Servie'; o.val=o.q*s.pu; flog('SHOP → FLEET','Sortie servie '+id,o.q+' L '+o.p+' · '+R(o.val)+' Ar (vente interne)'); render(); ok('Sortie servie',id+' · '+R(o.val)+' Ar valorisés au coût du stock'); };
W.ftReappro = r => { const p=ft.pc.find(x=>x.r===r), q=Math.max(p.s*2-p.q,1); const n='DA-FLT-'+String(ft.da.length+1).padStart(3,'0');
  ft.da.unshift({n:n,r:p.r,d:p.d,q:q,st:X.mod.procure?'Transmise à SOFTPROCURE':'Brouillon SOFTSHOP'}); flog('FLEET → SHOP','Demande d’achat '+n,p.d+' × '+q); render(); ok('Demande d’achat créée',n+' · '+q+' × '+p.d); };
W.ftBc = n => { const b=ft.bc.find(x=>x.n===n); b.st=b.st==='Brouillon'?'Validé':'Engagé'; flog('FLEET ↔ SHOP','Bon de commande '+n,b.st); render(); ok('Bon de commande',n+' · '+b.st); };
W.ftFac = n => { const f=ft.fac.find(x=>x.n===n); f.st=f.st==='À valider'?'Validée':'Comptabilisée'; flog('FLEET → ACCOUNTING','Facture '+n,f.st+(f.st==='Comptabilisée'?' · écriture au journal des achats':'')); render(); ok('Facture '+n,f.st); };
W.ftZones = () => { let n=0; (X.zones||[]).forEach(z=>{ const nm='Livraison — '+z.nom; if(!ft.zn.some(x=>x[0]===nm)){ ft.zn.push([nm,'Géorepère','SOFTSHOP']); n++; } }); flog('SHOP → FLEET','Zones de livraison',n+' zone(s) publiée(s) comme géorepères'); render(); (n?ok:wa)('Zones publiées vers FLEET',n+' nouvelle(s) zone(s)'); };
const flCreerBase = W.flCreer;
W.flCreer = () => { if(permisExp(v('fc'))) return ko('Permis expiré',v('fc')+' : permis expiré selon FLEET (validité '+fl.cd[v('fc')].exp+').');
  const b=bloque(v('fv')); if(b&&b!=='Absent de FLEET') return ko('Véhicule indisponible',v('fv')+' · '+b); return flCreerBase(); };
xscr('/logistique/fleet','Interopérabilité avec FLEET',['Logistique','FLEET'],'STOCK_CONSULTATION',()=>{
  const i=xt('fl'); let b='';
  if(i===0) b=xnote('FLEET est maître de l’état du véhicule : un véhicule <b>en panne, en maintenance</b>, ou dont l’<b>assurance / contrôle technique est expiré</b>, est bloqué au dispatch de SOFTSHOP.','i')
    +xtable(['#Immatriculation','Type','Réf. FLEET','Statut FLEET','>Km','Assurance','Contrôle technique','Disponibilité au dispatch',''],X.veh.map((x,k)=>{ const f=ft.veh.find(y=>y.im===x.im), r=bloque(x.im);
      return ['<b>'+x.im+'</b>',x.type,x.fleet?'<span class="mono">'+x.fleet+'</span>':'—',f?xb(f.st,f.st==='Disponible'?'o':f.st==='En mission'?'i':'d'):xb('Non lié','w'),f?F(f.km):'—',
       f?xb(f.ass,dueBg(f.ass)):'—',f?xb(f.ct,dueBg(f.ct)):'—',r?xb('Bloqué · '+r,'d'):xb('Disponible','o'),
       f?(x.fleet?'':xbtn('Lier à FLEET',"flLierV("+k+")",'p',1)):xbtn('Créer dans FLEET',"ftCreerV("+k+")",'p',1)]; }));
  else if(i===1) b=xnote('Le permis est suivi dans FLEET : un conducteur au <b>permis expiré</b> ne peut pas recevoir de demande ni de tournée dans SOFTSHOP.','i')
    +xtable(['Conducteur','Fonctions','Permis','Validité','Réf. FLEET','Liaison','Aptitude',''],conds().map(c=>{ const d=fl.cd[c.n]||{}, e=permisExp(c.n);
      return ['<b>'+esc(c.n)+'</b>',c.f.join(', '),d.permis||'—',d.exp||'—',d.ref?'<span class="mono">'+d.ref+'</span>':'—',d.ref?xb('Synchronisé','o'):xb('Non lié','w'),e?xb('Permis expiré','d'):xb('Apte','o'),d.ref?'':xbtn('Lier à FLEET',"flLierC('"+c.n+"')",'p',1)]; }));
  else if(i===2) b=xnote('<b>Workflow</b> : la demande se fait dans SOFTSHOP, la validation dans FLEET, puis SOFTSHOP génère la vente. Les boutons « FLEET » reproduisent l’écran de validation de FLEET.','i')
    +xtable(['#N°','Véhicule','Conducteur','Article','>Qté','Motif','Statut','SOFTSHOP','Décision côté FLEET'],fl.dem.map(d=>['<b>'+d.id+'</b>',d.veh,esc(d.cond),esc(artDe(d.art).d),d.q,esc(d.mot),xb(d.st,/Valid|Vente/.test(d.st)?'o':/Refus/.test(d.st)?'d':'w'),
      d.st==='Validée par FLEET'?xbtn('Générer la vente',"flVente('"+d.id+"')",'p',1):(d.fv?'<span class="mono">'+d.fv+'</span>':'—'),
      d.st==='En attente de validation FLEET'?xbtn('FLEET : valider',"flDec('"+d.id+"','Validée par FLEET')",'s',1)+' '+xbtn('FLEET : refuser',"flDec('"+d.id+"','Refusée par FLEET')",'s',1):'—']));
  else if(i===3) b=xnote('Les rotations et expéditions suivies en GPS dans FLEET sont rattachées aux <b>transferts et livraisons</b> de SOFTSHOP. Une expédition <b>en retard</b> déclenche une alerte dans SOFTSHOP.','i')
    +xtable(['#Expédition','Trajet','Marchandise','Véhicule','Avancement','Statut FLEET','Transfert SOFTSHOP lié'],ft.exp.map(e=>['<b>'+e.ref+'</b>',e.tr,esc(e.m),e.im,'<div style="min-width:90px"><span class="mini">'+e.av+' %</span><div class="tbar"><i style="width:'+e.av+'%"></i></div></div>',xb(e.st,e.st==='Livrée'?'o':e.st==='En retard'?'d':'i'),
      '<select onchange="ftLien(\''+e.ref+'\',this.value)"><option value="">— aucun —</option>'+X.tf.dep.map(t=>'<option'+(e.liv===t.id?' selected':'')+'>'+t.id+'</option>').join('')+'</select>']));
  else if(i===4) b=xgrid(xcard('Sorties de carburant et lubrifiant (cuves FLEET)',xtable(['#N°','Date','Cuve','Véhicule','Produit','>Qté (L)','Demandeur','Statut',''],ft.sor.map(o=>['<b>'+o.id+'</b>',o.d,o.cuve,o.im,o.p,o.q,esc(o.dem),xb(o.st,o.st==='Servie'?'o':o.st==='Validée'?'i':'w')+(o.val?'<div class="mini">'+R(o.val)+' Ar</div>':''),
       o.st==='Demandée'?xbtn('FLEET : valider',"ftDec('"+o.id+"','Validée')",'s',1):o.st==='Validée'?xbtn('Servir (stock SOFTSHOP)',"ftServir('"+o.id+"')",'p',1):''])),'c8')
     +xcard('Stock des cuves',xtable(['Produit','>Litres','>Coût unitaire'],Object.keys(ft.stk).map(k=>[k,F(ft.stk[k].q),F(ft.stk[k].pu)])),'c4')
     +xcard('Pièces détachées',xtable(['Référence','Désignation','>Stock','>Seuil','État',''],ft.pc.map(p=>['<span class="mono">'+p.r+'</span>',esc(p.d),p.q,p.s,p.q<=p.s?xb('Sous le seuil','d'):xb('Disponible','o'),p.q<=p.s?xbtn('Demande d’achat',"ftReappro('"+p.r+"')",'p',1):''])),'c8')
     +xcard('Demandes d’achat générées',xtable(['N°','Pièce','>Qté','Statut'],ft.da.map(d=>[d.n,esc(d.d),d.q,xb(d.st,'i')])),'c4'));
  else if(i===5) b=xnote(X.mod.procure?'<b>SOFTPROCURE actif</b> : les bons de commande sont gérés dans SOFTPROCURE ; SOFTSHOP ne fait qu’afficher leur état.':'Les bons de commande et factures de FLEET passent par les circuits d’achat de SOFTSHOP, puis sont comptabilisés dans ACCOUNTING.','i')
    +xgrid(xcard('Bons de commande',xtable(['N°','Objet','Fournisseur','>Montant','Statut',''],ft.bc.map(c=>['<b>'+c.n+'</b>',esc(c.o),esc(c.f),F(c.mt),xb(c.st,c.st==='Payé'?'o':c.st==='Brouillon'?'n':'i'),!X.mod.procure&&(c.st==='Brouillon'||c.st==='Validé')?xbtn(c.st==='Brouillon'?'Valider':'Engager',"ftBc('"+c.n+"')",'p',1):''])),'c6')
      +xcard('Factures',xtable(['N°','Fournisseur','Objet','>Montant','Statut',''],ft.fac.map(f=>['<b>'+f.n+'</b>',esc(f.f),esc(f.o),F(f.mt),xb(f.st,f.st==='À valider'?'w':f.st==='Validée'?'i':'o'),f.st==='À valider'||f.st==='Validée'?xbtn(f.st==='À valider'?'Valider':'Comptabiliser',"ftFac('"+f.n+"')",'p',1):''])),'c6'));
  else if(i===6) b=xnote('Les zones de livraison de SOFTSHOP sont publiées dans FLEET comme <b>géorepères</b> : FLEET alerte quand un véhicule en tournée sort de sa zone.','i')+'<div style="margin:8px 0">'+xbtn('Publier les zones SOFTSHOP vers FLEET',"ftZones()",'p')+'</div>'
    +xtable(['Zone','Type','Origine'],ft.zn.map(z=>[esc(z[0]),z[1],xb(z[2],z[2]==='FLEET'?'i':'o')]));
  else b=xtable(['Sens','Objet','Mode','Fréquence'],[['FLEET → SHOP','Statut véhicule, assurance, contrôle technique, kilométrage','API','Toutes les heures'],['FLEET → SHOP','Permis et aptitude du conducteur','API','Quotidienne'],['FLEET → SHOP','Expéditions, avancement GPS, retards','API','Temps réel'],['FLEET → SHOP','Demandes de sortie de carburant, pièces, bons de commande, factures','API','À la demande'],
      ['SHOP → FLEET','Création de véhicule, rattachement des transferts','API','À la demande'],['SHOP → FLEET','Sorties servies et ventes internes (valorisées au coût)','API','À la validation'],['SHOP → FLEET','Zones de livraison (géorepères)','API','À la publication'],['SHOP → ACCOUNTING','Écritures des factures FLEET comptabilisées','Journal des achats','Chaque soir']])
    +'<div style="height:12px"></div>'+xcard('Journal des échanges',xtable(['Date','Sens','Objet','Détail','Statut'],ft.log.map(l=>[l.h,l.sens,esc(l.obj),esc(l.det),xb(l.st,l.st==='OK'?'o':'d')])),'c12');
  return xtabs('fl',['Véhicules','Conducteurs','Demandes de vente','Expéditions','Carburant et pièces','Achats et factures','Zones GPS','Échanges'])+b;
},{sub:'Véhicules, conducteurs, expéditions, carburant, pièces, achats, zones GPS : échanges avec SoftFleet',acts:()=>xbtn('Synchroniser maintenant',"ftSync()",'p')+' '+xbtn('Nouvelle demande',"modal('fl-new')",'s')});

/* ══ 4. LIAISON DES TIERS ══ */
X.lia = {};
const tiersTous = () => DB.tiers.concat(X.clPlus||[]);
tiersTous().forEach(t=>{ const h=hh(t.c); X.lia[t.c]={docs:h%5,epay:t.t==='C'&&h%3!==0,procure:t.t==='F'&&h%4!==0?'PRC-F-'+String(1000+h%900):''}; });
/* tiers créé après l'ouverture : aucune liaison au départ */
const liaDe = t => X.lia[t.c] || (X.lia[t.c]={docs:0,epay:false,procure:''});
W.liaDoc = c => { X.lia[c].docs++; render(); ok('Document rattaché (DOCS)',c+' · '+X.lia[c].docs+' pièce(s)'); };
W.liaEpay = c => { X.lia[c].epay=true; render(); ok('Compte de paiement lié (EPAYEMENT)',c); };
W.liaProc = c => { X.lia[c].procure='PRC-F-'+String(1000+hh(c)%900); render(); ok('Fournisseur créé dans SOFTPROCURE',X.lia[c].procure); };
W.liaTout = () => { let n=0; tiersTous().forEach(t=>{ const l=liaDe(t); if(X.mod.epay&&t.t==='C'&&!l.epay){ l.epay=true; n++; } if(X.mod.procure&&t.t==='F'&&!l.procure){ l.procure='PRC-F-'+String(1000+hh(t.c)%900); n++; } }); render(); ok('Synchronisation des tiers',n+' liaison(s) créée(s)'); };
const off = () => '<span class="mini">Module inactif</span>';
xscr('/tiers/liaisons','Liaisons des tiers avec les modules',['Tiers','Liaisons'],'TIERS_CONSULTATION',()=>
  xnote('Un tiers est unique dans l’écosystème : <b>ACCOUNTING</b> (compte collectif), <b>DOCS</b> (pièces jointes), <b>EPAYEMENT</b> (compte de paiement du client) et <b>SOFTPROCURE</b> (fiche fournisseur). Les modules inactifs sont signalés.','i')
  +'<div style="margin-bottom:10px">'+xbtn('Synchroniser tous les tiers',"liaTout()",'p')+'</div>'
  +xtable(['Code','Tiers','Type','ACCOUNTING','DOCS','EPAYEMENT','SOFTPROCURE'],tiersTous().map(t=>{ const l=liaDe(t), x=(X.tx||{})[t.c];
    return ['<span class="mono">'+t.c+'</span>',esc(t.n),t.t==='C'?'Client':'Fournisseur',
     X.mod.acc?(x&&x.coll?'<span class="mono">'+x.coll+'</span> '+xb('Lié','o'):xb('Non transmis','w')):off(),
     X.mod.docs?l.docs+' pièce(s) '+xbtn('Ajouter',"liaDoc('"+t.c+"')",'s',1):off(),
     t.t!=='C'?'—':X.mod.epay?(l.epay?xb('Lié','o'):xbtn('Lier',"liaEpay('"+t.c+"')",'p',1)):off(),
     t.t!=='F'?'—':X.mod.procure?(l.procure?'<span class="mono">'+l.procure+'</span> '+xb('Lié','o'):xbtn('Créer',"liaProc('"+t.c+"')",'p',1)):off()]; })),
  {sub:'Un seul tiers pour ACCOUNTING, DOCS, EPAYEMENT et SOFTPROCURE'});

/* ══ 5a. TRANSFERT DE DÉPÔT À DÉPÔT ET TRANSBORDEMENT ══ */
const tf = X.tf = {seq:3,tbs:2,
 dep:[{id:'TD-0001',de:'DEP-RESERVE',vers:'DEP-VENTE',veh:'4521 TBA',a:'ART-01455',q:100,st:'En transit',rec:null,j:''},
      {id:'TD-0002',de:'DEP-RESERVE',vers:'DEP-IVATO',veh:'3380 TAB',a:'ART-01230',q:80,st:'Préparé',rec:null,j:''}],
 tb:[{id:'TB-0001',src:'1204 TBC',dst:'3380 TAB',a:'ART-01455',q:60,kg:90,lieu:'Ivato, parking relais',motif:'Panne',seal:true,h:'13/08 15:20'}]};
const dn = c => (DB.depots.find(d=>d.c===c)||{n:c}).n;
const sd = (r,d) => { DB.stkDep[r]=DB.stkDep[r]||{}; DB.stkDep[r][d]=DB.stkDep[r][d]||{re:0,en:0,so:0,rs:0}; return DB.stkDep[r][d]; };
const ETAPES = ['Préparé','Chargé','En transit','Reçu'];
/* Transfert préparé ou chargé (= brouillon) : stock RÉSERVÉ au dépôt source et ENTRÉE ATTENDUE au dépôt destination,
   sans mouvement. Au départ : la réservation est levée et la sortie réelle passée ; à la réception : l'entrée réelle. */
const tfRes = (t, sens) => { sd(t.a,t.de).rs=Math.max(0,sd(t.a,t.de).rs+sens*t.q);
  X.rsv=(X.rsv||[]).filter(x=>x.cle!=='TF:'+t.id);
  if(sens>0) (X.rsv=X.rsv||[]).unshift({id:'RSV-'+t.id,r:t.a,q:t.q,dep:t.de,doc:'Transfert '+t.id+' vers '+t.vers+' (préparé)',cre:aujourdhui,exp:'Au départ',liv:0,mode:'livre',cle:'TF:'+t.id}); };
const tfAtt = (t, sens) => { sd(t.a,t.vers).en=Math.max(0,sd(t.a,t.vers).en+sens*t.q); };
tf.dep.forEach(t=>{ if(t.st==='Préparé'||t.st==='Chargé') tfRes(t,1); if(!/^Reçu/.test(t.st)) tfAtt(t,1); });
xmodal('tf-new',()=>({s:'m',t:'Nouveau transfert de dépôt à dépôt',b:'<div class="frow fr2">'+fld('Dépôt source','',{sel:DB.depots.map(d=>d.n),k:'tfd'})+fld('Dépôt destination','',{sel:DB.depots.map(d=>d.n).reverse(),k:'tfv'})+'</div><div class="frow fr3">'+fld('Article','',{sel:ARTS().slice(0,10).map(a=>a.d),k:'tfa'})+fld('Quantité','1',{num:1,k:'tfq'})+fld('Véhicule','',{sel:X.veh.filter(x=>!bloque(x.im)).map(x=>x.im),k:'tfh'})+'</div>'+xnote('Seuls les véhicules disponibles selon FLEET sont proposés.','i'),f:xpied(1,'tfCreer()','Créer le transfert')}));
W.tfCreer = () => { const de=DB.depots.find(d=>d.n===v('tfd')).c, vers=DB.depots.find(d=>d.n===v('tfv')).c, a=ARTS().find(x=>x.d===v('tfa')), q=xnum(v('tfq'));
  if(de===vers) return ko('Dépôts identiques','Choisissez deux dépôts différents.'); if(q<=0) return ko('Quantité invalide'); if(!v('tfh')) return ko('Aucun véhicule disponible','Tous les véhicules sont bloqués selon FLEET.');
  const dsp=sd(a.r,de).re-sd(a.r,de).rs; if(dsp<q) return ko('Stock insuffisant',dn(de)+' : '+dsp+' disponible(s) (réel − réservé)');
  const t={id:'TD-'+String(tf.seq++).padStart(4,'0'),de:de,vers:vers,veh:v('tfh'),a:a.r,q:q,st:'Préparé',rec:null,j:''}; tf.dep.unshift(t); tfRes(t,1); tfAtt(t,1);
  xfin(['Transfert créé',dn(de)+' → '+dn(vers)+' · '+q+' réservé(s) au départ, en entrée attendue à l’arrivée']); };
W.tfAvance = id => { const t=tf.dep.find(x=>x.id===id), k=ETAPES.indexOf(t.st);
  if(t.st==='Chargé'){ const b=bloque(t.veh); if(b&&b!=='Absent de FLEET') return ko('Départ refusé',t.veh+' · '+b); if(sd(t.a,t.de).re<t.q) return ko('Stock insuffisant au départ'); tfRes(t,-1); sd(t.a,t.de).re-=t.q; }
  t.st=ETAPES[k+1]; render(); ok('Transfert '+t.id,t.st+(t.st==='En transit'?' · stock sorti du dépôt source':'')); };
xmodal('tf-rec',id=>{ const t=tf.dep.find(x=>x.id===id); return {s:'m',t:'Réception du transfert '+id,b:xnote('Attendu : '+t.q+' × '+esc(artDe(t.a).d)+'. Toute différence doit être justifiée.','i')+'<div class="frow fr2">'+fld('Quantité reçue',t.q,{num:1,k:'trq'})+fld('Justification de l’écart','',{k:'trj'})+'</div>',f:xpied(1,"tfRecevoir('"+id+"')",'Valider la réception')}; });
W.tfRecevoir = id => { const t=tf.dep.find(x=>x.id===id), q=xnum(v('trq')), e=q-t.q;
  if(t.st!=='En transit') return ko('Transfert non expédié','Seul un transfert en transit peut être réceptionné.');
  if(q<0||q>t.q) return ko('Quantité invalide','La quantité reçue ne peut pas dépasser la quantité expédiée.'); if(e!==0&&!v('trj')) return ko('Justification obligatoire','Écart de '+e+' à justifier.');
  tfAtt(t,-1); sd(t.a,t.vers).re+=q; t.rec=q; t.j=v('trj'); t.st=e===0?'Reçu':'Reçu avec écart'; xfin(['Transfert réceptionné',id+' · '+q+' reçu(s)'+(e?' · écart '+e:''), e?'warn':'ok']); };
xmodal('tb-new',()=>({s:'m',t:'Transbordement camion à camion',b:xnote('La marchandise passe d’un camion à un autre en cours de route (panne, surcharge, optimisation). Le poids est contrôlé par rapport à la capacité du camion de destination.','i')
  +'<div class="frow fr2">'+fld('Camion source','',{sel:X.veh.map(x=>x.im),k:'tbs'})+fld('Camion destination','',{sel:X.veh.map(x=>x.im).reverse(),k:'tbd'})+'</div><div class="frow fr3">'+fld('Article','',{sel:ARTS().slice(0,10).map(a=>a.d),k:'tba'})+fld('Quantité','1',{num:1,k:'tbq'})+fld('Poids transbordé (kg)','',{num:1,req:1,k:'tbk'})+'</div>'
  +'<div class="frow fr3">'+fld('Lieu du transbordement','',{req:1,k:'tbl'})+fld('Motif','',{sel:['Panne','Surcharge','Optimisation de tournée','Accident'],k:'tbm'})+fld('Scellé posé sur le camion destination','',{sel:['Oui','Non'],k:'tbc'})+'</div>',f:xpied(1,'tbCreer()','Enregistrer')}));
W.tbCreer = () => { const s=v('tbs'), d=v('tbd'), kg=xnum(v('tbk')), q=xnum(v('tbq')), dv=X.veh.find(x=>x.im===d);
  if(s===d) return ko('Camions identiques','Choisissez deux camions différents.'); if(q<=0||kg<=0) return ko('Quantité et poids obligatoires'); if(!v('tbl')) return ko('Lieu obligatoire');
  const b=bloque(d); if(b&&b!=='Absent de FLEET') return ko('Camion destination indisponible',d+' · '+b);
  if(kg>dv.kg) return ko('Capacité dépassée',d+' : '+F(dv.kg)+' kg maximum');
  const a=ARTS().find(x=>x.d===v('tba')); tf.tb.unshift({id:'TB-'+String(tf.tbs++).padStart(4,'0'),src:s,dst:d,a:a.r,q:q,kg:kg,lieu:v('tbl'),motif:v('tbm'),seal:v('tbc')==='Oui',h:aujourdhui.slice(0,5)+' '+heure()});
  xfin(['Transbordement enregistré',s+' → '+d+(v('tbc')==='Oui'?'':' · scellé non posé : contrôle sécurité requis'),v('tbc')==='Oui'?'ok':'warn']); };
xscr('/logistique/transbordement','Transferts de dépôt et transbordement',['Logistique','Transbordement'],'STOCK_CONSULTATION',()=>{
  const i=xt('tf');
  const b=i===0?xtable(['#N°','Source','Destination','Véhicule','Article','>Qté','Statut',''],tf.dep.map(t=>['<b>'+t.id+'</b>',dn(t.de),dn(t.vers),t.veh,esc(artDe(t.a).d),t.q,xb(t.st,t.st==='Reçu'?'o':t.st==='Reçu avec écart'?'d':t.st==='En transit'?'w':'i')+(t.j?'<div class="mini">'+esc(t.j)+'</div>':''),
      t.st==='En transit'?xbtn('Réceptionner',"modal('tf-rec','"+t.id+"')",'p',1):/^Reçu/.test(t.st)?'':xbtn(t.st==='Préparé'?'Charger':'Départ',"tfAvance('"+t.id+"')",'p',1)]))
   :xtable(['#N°','Date','Camion source','Camion destination','Article','>Qté','>Poids (kg)','Lieu','Motif','Sécurité'],tf.tb.map(t=>['<b>'+t.id+'</b>',t.h,t.src,t.dst,esc(artDe(t.a).d),t.q,F(t.kg),esc(t.lieu),t.motif,t.seal?xb('Scellé posé','o'):xb('À contrôler','w')]));
  return xnote('Le transfert suit des <b>étapes</b> (préparé → chargé → en transit → reçu) : le stock sort du dépôt source au départ et entre au dépôt destination à la réception, avec justification des écarts. Le véhicule doit être disponible selon FLEET.','i')+xtabs('tf',['Dépôt à dépôt','Transbordement camion à camion'])+b;
},{sub:'Étapes du transfert, réception avec écart, transbordement avec contrôle de capacité',acts:()=>xbtn('Nouveau transfert',"modal('tf-new')",'p')+' '+xbtn('Nouveau transbordement',"modal('tb-new')",'s')});

/* ══ 5b. ACHATS IMPORT : FRAIS D’APPROCHE ══ */
const imp = X.imp = {four:'FOURNISSEUR IMPORT SARL',dev:'EUR',taux:4900,mode:'valeur',val:false,
 lig:[{a:'ART-00920',q:200,pu:3.2,kg:100},{a:'ART-00087',q:150,pu:5.5,kg:750},{a:'ART-02001',q:500,pu:0.9,kg:250}],
 f:{fret:4200000,assur:310000,douane:20,transit:650000,manut:420000,autres:0}};
W.impSet = (k,x) => { if(k in imp.f) imp.f[k]=xnum(x); else imp[k]=(k==='taux')?xnum(x):x; imp.val=false; render(); };
function impCalc(){ const fob=imp.lig.map(l=>l.q*l.pu*imp.taux), fobT=fob.reduce((a,b)=>a+b,0), cif=fobT+imp.f.fret+imp.f.assur, dou=cif*imp.f.douane/100;
  const frais=imp.f.fret+imp.f.assur+dou+imp.f.transit+imp.f.manut+imp.f.autres;
  const base=imp.lig.map((l,i)=>imp.mode==='poids'?l.kg:imp.mode==='quantité'?l.q:fob[i]), bT=base.reduce((a,b)=>a+b,0)||1;
  return {fobT:fobT,dou:dou,frais:frais,lig:imp.lig.map((l,i)=>{ const fr=frais*base[i]/bT, rev=fob[i]+fr; return {a:l.a,q:l.q,fob:fob[i],fr:fr,rev:rev,u:rev/l.q,cmup:artDe(l.a).cmup}; })}; }
W.impValider = () => { const c=impCalc(); c.lig.forEach(l=>{ const a=artDe(l.a), s=Math.max(0,a.q||0); a.cmup=Math.round((a.cmup*s+l.rev)/(s+l.q)); }); imp.val=true; render(); ok('Prix de revient validé','Coût moyen pondéré mis à jour pour '+c.lig.length+' article(s)'); };
const ni = (k,val) => '<input class="num" style="width:130px" value="'+val+'" onchange="impSet(\''+k+'\',this.value)">';
xscr('/achats/import','Achats import et frais d’approche',['Achats','Achats import'],'DOCUMENTS_ACHAT_GESTION',()=>{
  const c=impCalc(); const fr=[['Fret international','fret'],['Assurance','assur'],['Droits de douane (% de la valeur CIF)','douane'],['Transit et déclaration','transit'],['Manutention et transport local','manut'],['Autres frais','autres']];
  return xnote('Les <b>frais d’approche</b> (fret, assurance, douane, transit, manutention) sont répartis sur les articles pour obtenir le <b>prix de revient</b> réel de chaque article.','i')
   +xgrid(xkpi('Valeur marchandise',R(c.fobT),'Ar',imp.dev+' au taux '+F(imp.taux))+xkpi('Droits de douane',R(c.dou),'Ar','Sur CIF')+xkpi('Total des frais d’approche',R(c.frais),'Ar',(c.frais/c.fobT*100).toFixed(1)+' % de la valeur')+xkpi('Prix de revient total',R(c.fobT+c.frais),'Ar',imp.val?'Validé':'À valider'))
   +xgrid(xcard('Frais saisis',xtable(['Frais','>Montant'],fr.map(f=>[f[0],ni(f[1],imp.f[f[1]])])).replace('</tbody>','<tr><td>Taux de change ('+imp.dev+')</td><td class="r">'+ni('taux',imp.taux)+'</td></tr><tr><td>Répartition des frais selon</td><td class="r"><select onchange="impSet(\'mode\',this.value)">'+['valeur','poids','quantité'].map(m=>'<option'+(imp.mode===m?' selected':'')+'>'+m+'</option>').join('')+'</select></td></tr></tbody>'),'c4')
    +xcard('Prix de revient par article',xtable(['Article','>Qté','>Valeur','>Frais répartis','>Revient total','>Revient unitaire','>Ancien CMUP','>Écart'],c.lig.map(l=>[esc(artDe(l.a).d),l.q,R(l.fob),R(l.fr),R(l.rev),'<b>'+R(l.u)+'</b>',F(l.cmup),'<span style="color:'+(l.u>l.cmup?'var(--warn)':'var(--ok)')+'">'+((l.u/l.cmup-1)*100).toFixed(1)+' %</span>']),'<span>'+imp.four+'</span>')
     +'<div style="margin-top:10px">'+(imp.val?xb('Prix de revient validé','o'):xbtn('Valider le prix de revient',"impValider()",'p'))+'</div>','c8'));
},{sub:'Fret, douane, transit, manutention répartis sur les articles pour le prix de revient'});

/* ══ 6a. TÂCHES DE L’ÉQUIPE VISIBLES DU SUPÉRIEUR ══ */
X.orga = {'Jean Rakoto':'Lova Andry','Solo Rabary':'Lova Andry','Hery Randriam':'Lova Andry','Tiana Randria':'Fara Rasoa','Naina Rabe':'Fara Rasoa','Lova Andry':'Fara Rasoa'};
X.tch = [
 {id:1,col:'Jean Rakoto',t:'Livrer le BL 000314 chez RESTAURANT LE JARDIN',ty:'Livraison',ech:'14/08',st:'En cours'},{id:2,col:'Solo Rabary',t:'Tournée Ankorondrano',ty:'Livraison',ech:'13/08',st:'En retard'},
 {id:3,col:'Tiana Randria',t:'Relancer le devis DV-2026-0044',ty:'Commercial',ech:'15/08',st:'À faire'},{id:4,col:'Tiana Randria',t:'Visite client BOUTIQUE TANA CENTRE',ty:'Commercial',ech:'12/08',st:'Fait'},
 {id:5,col:'Naina Rabe',t:'Valider 2 demandes d’achat',ty:'Achat',ech:'13/08',st:'En retard'},{id:6,col:'Lova Andry',t:'Inventaire tournant dépôt Ivato',ty:'Dépôt',ech:'16/08',st:'À faire'},
 {id:7,col:'Hery Randriam',t:'Contrôle de sortie camion 3380 TAB',ty:'Sécurité',ech:'14/08',st:'Fait'},{id:8,col:'Fara Rasoa',t:'Relancer EPICERIE MAHAMASINA (58 j)',ty:'Recouvrement',ech:'14/08',st:'En cours'},
 {id:9,col:'Jean Rakoto',t:'Retour de tournée et rapprochement',ty:'Livraison',ech:'14/08',st:'À faire'}];
X.tchSup = 'Fara Rasoa'; let tId = 10;
const equipe = s => { const d=Object.keys(X.orga).filter(n=>X.orga[n]===s); return d.concat(...d.map(equipe)); };
W.tchSupSet = s => { X.tchSup=s; render(); };
W.tchSt = (id,s) => { X.tch.find(t=>t.id===id).st=s; render(); ok('Tâche mise à jour',s); };
W.tchRappel = id => { const t=X.tch.find(x=>x.id===id); ok('Rappel envoyé',t.col+' · '+t.t); };
/* Type de tâche : choix en cartes (xchoix, ext-core.js) */
const TCH_TYPES = [
  {v:'Livraison', d:'Tournée, livraison ou enlèvement', ic:'<path d="M1 4h14v12H1zM15 9h4l3 3v4h-7"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18.5" cy="18.5" r="2"/>'},
  {v:'Commercial', d:'Visite, relance ou prospection client', ic:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>'},
  {v:'Recouvrement', d:'Encaissement d\'une facture échue', ic:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>'},
  {v:'Achat', d:'Demande, commande ou suivi fournisseur', ic:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/>'},
  {v:'Dépôt', d:'Rangement, inventaire ou transfert', ic:'<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>'}].map(t=>Object.assign({l:t.v}, t));
xmodal('tch-new',()=>({s:'m',t:'Nouvelle tâche pour l’équipe',b:'<div class="f"><label>Type de tâche <span class="req">*</span></label>'+xchoix('tch-ty', TCH_TYPES, 'Livraison')+'</div>'
  +'<div class="frow fr3" style="margin-top:12px">'+fld('Collaborateur','',{sel:equipe(X.tchSup),k:'tcc'})+fld('Tâche','',{req:1,k:'tcl'})+fld('Échéance','',{k:'tce',ph:'jj/mm'})+'</div>',f:xpied(1,'tchCreer()','Créer')}));
W.tchCreer = () => { if(!v('tcl')) return ko('Intitulé obligatoire'); X.tch.push({id:tId++,col:v('tcc'),t:v('tcl'),ty:xchoixVal('tch-ty'),ech:v('tce')||'—',st:'À faire'}); xfin(['Tâche créée',v('tcc')]); };
xscr('/pilotage/taches-equipe','Tâches de l’équipe',['Pilotage','Tâches de l’équipe'],'RAPPORTS_CONSULTATION',()=>{
  const eq=equipe(X.tchSup), L=X.tch.filter(t=>eq.indexOf(t.col)>=0), cnt=s=>L.filter(t=>t.st===s).length;
  return xnote('Chaque supérieur voit les tâches de <b>tous ses collaborateurs</b> (équipe directe et indirecte), avec les retards à relancer.','i')
   +'<div style="display:flex;gap:8px;align-items:flex-end;margin-bottom:10px"><div class="f" style="width:260px"><label>Supérieur hiérarchique</label>'+xsel([...new Set(Object.values(X.orga))],X.tchSup,'tchSupSet(this.value)')+'</div><span class="mini">Équipe : '+eq.map(esc).join(', ')+'</span></div>'
   +xgrid(xkpi('Tâches de l’équipe',String(L.length),'','')+xkpi('À faire / en cours',String(cnt('À faire')+cnt('En cours')),'','')+xkpi('En retard',String(cnt('En retard')),'','À relancer')+xkpi('Terminées',String(cnt('Fait')),'',''))
   +xtable(['Collaborateur','Tâche','Type','Échéance','Statut',''],L.map(t=>['<b>'+esc(t.col)+'</b>',esc(t.t),t.ty,t.ech,xsel(['À faire','En cours','En retard','Fait'],t.st,"tchSt("+t.id+",this.value)",'120px'),t.st==='En retard'?xbtn('Rappeler',"tchRappel("+t.id+")",'s',1):'']));
},{sub:'Tâches par collaborateur, visibles du supérieur hiérarchique',acts:()=>xbtn('Nouvelle tâche',"modal('tch-new')",'p')});

/* ══ 6b. RELANCES AUTOMATIQUES ══ */
const rl = X.rl = {jr:[],sc:[
 {b:'r30',lb:'Échu de 1 à 30 jours',canal:'Courriel',on:true,obj:'Rappel de facture {facture}',txt:'Bonjour {client}, sauf erreur de notre part, la facture {facture} de {montant} Ar reste à régler. Merci de votre règlement.'},
 {b:'r60',lb:'Échu de 31 à 60 jours',canal:'Courriel + SMS',on:true,obj:'Deuxième rappel : facture {facture}',txt:'Bonjour {client}, la facture {facture} ({montant} Ar) est échue depuis plus de 30 jours. Merci de régulariser rapidement.'},
 {b:'r90',lb:'Échu de 61 à 90 jours',canal:'Courriel + appel du recouvreur',on:true,obj:'Dernier rappel avant mise en demeure',txt:'Bonjour {client}, malgré nos rappels, {montant} Ar restent dus. Sans règlement, une mise en demeure vous sera adressée.'}]};
const rempl = (s,c,m) => s.replace('{client}',c).replace('{facture}','FV-2026-'+String(100+hh(c)%90).padStart(6,'0')).replace('{montant}',F(m));
W.rlOn = (i,x) => { rl.sc[i].on=x; render(); };
xmodal('rl-edit',i=>{ const s=rl.sc[i]; return {s:'m',t:'Modèle de relance · '+s.lb,b:'<div class="frow fr2">'+fld('Objet',s.obj,{k:'rlo'})+fld('Canal','',{sel:['Courriel','Courriel + SMS','Courriel + appel du recouvreur'],val:s.canal,k:'rlc'})+'</div>'+fld('Texte du message',s.txt,{ta:1,k:'rlt'})+'<div class="mini">Variables : {client} {facture} {montant}</div>'
   +'<div class="note note-i" style="margin-top:8px"><div><b>Aperçu :</b> '+esc(rempl(s.txt,'BOUTIQUE TANA CENTRE',840000))+'</div></div>',f:xpied(1,'rlSave('+i+')','Enregistrer')}; });
W.rlSave = i => { const s=rl.sc[i], t=document.querySelector('#overlay textarea'); s.obj=v('rlo')||s.obj; s.canal=v('rlc')||s.canal; if(t&&t.value.trim()) s.txt=t.value.trim(); xfin(['Modèle enregistré',s.lb]); };
W.rlRun = () => { let n=0, dup=0; DB.tiers.filter(t=>t.t==='C').forEach(c=>{ const s=rl.sc.slice().reverse().find(x=>x.on&&c[x.b]>0); if(!s) return;
    if(rl.jr.some(j=>j.c===c.c&&j.b===s.b&&j.d===aujourdhui)){ dup++; return; }
    rl.jr.unshift({c:c.c,cl:c.n,b:s.b,lb:s.lb,canal:s.canal,mt:c[s.b],msg:rempl(s.txt,c.n,c[s.b]),d:aujourdhui,h:heure()}); n++; });
  render(); (n?ok:wa)('Campagne de relance',n+' relance(s) envoyée(s)'+(dup?' · '+dup+' déjà envoyée(s) aujourd’hui':'')); };
xscr('/tiers/relances-auto','Relances automatiques',['Tiers','Relances automatiques'],'TIERS_CONSULTATION',()=>
  xnote('Selon l’<b>ancienneté de l’échéance</b>, le système choisit le modèle, le canal (courriel, SMS, appel) et envoie la relance sans ressaisie. Une même relance n’est jamais envoyée deux fois le même jour.','i')
  +'<div style="margin-bottom:10px">'+xbtn('Exécuter la campagne maintenant',"rlRun()",'p')+'</div>'
  +xgrid(xcard('Scénarios',xtable(['Retard','Canal','Objet','Actif',''],rl.sc.map((s,i)=>[s.lb,s.canal,esc(s.obj),xchk(s.on,"rlOn("+i+",this.checked)",''),xbtn('Modifier le modèle',"modal('rl-edit',"+i+")",'s',1)])),'c12')
   +xcard('Journal des envois',xtable(['Date','Client','Scénario','Canal','>Montant','Message'],rl.jr.map(j=>[j.d+' '+j.h,esc(j.cl),j.lb,j.canal,F(j.mt),'<span class="mini">'+esc(j.msg)+'</span>'])),'c12')),
  {sub:'Modèles par ancienneté, canaux, journal des envois'});

/* ══ 6c. RÉCUPÉRATION OCR ══ */
const OCRS = {'facture_jirama_nov.pdf':['Facture fournisseur',[['Fournisseur','JIRAMA',98],['N° facture','FA-884210',96],['Date','02/11/2026',94],['Montant HT','1 250 000',81],['TVA','250 000',79],['Montant TTC','1 500 000',92]]],
 'bl_fournisseur_0412.jpg':['Bon de livraison',[['Fournisseur','GRAND DISTRIBUTEUR',95],['N° BL','BL-0412',91],['Date','30/10/2026',97],['Article 1','Eau Cristalline 1,5 L × 240',88],['Article 2','Café Dzama 500 g × 60',74]]],
 'ticket_carburant.jpg':['Justificatif de dépense',[['Enseigne','STATION GALANA IVATO',90],['Date','04/11/2026',93],['Montant','186 000',68],['Véhicule','4521 TBA',85]]]};
const ocr = X.ocr = {f:Object.keys(OCRS)[0],res:null,chk:{},hist:[{d:'03/11/2026',f:'facture_total_oct.pdf',ty:'Facture fournisseur',dest:'Brouillon facture d’achat',par:'Naina Rabe'}]};
W.ocrFile = f => { ocr.f=f; ocr.res=null; ocr.chk={}; render(); };
W.ocrRun = () => { ocr.res=OCRS[ocr.f][1].map(x=>x.slice()); ocr.chk={}; render(); wa('Reconnaissance terminée',ocr.res.filter(x=>x[2]<85).length+' champ(s) à vérifier (confiance < 85 %)'); };
W.ocrSet = (i,x) => { ocr.res[i][1]=x; ocr.res[i][2]=Math.max(ocr.res[i][2],86); render(); };
W.ocrChk = (i,x) => { ocr.chk[i]=x; };
W.ocrOk = () => { const bas=ocr.res.map((x,i)=>x[2]<85&&!ocr.chk[i]?x[0]:null).filter(Boolean); if(bas.length) return ko('Champs à vérifier',bas.join(', ')+' : cochez « Vérifié » ou corrigez.');
  const ty=OCRS[ocr.f][0], dest=ty==='Facture fournisseur'?(X.mod.procure?'Transmis à SOFTPROCURE':'Brouillon facture d’achat'):ty==='Bon de livraison'?'Brouillon de réception':'Pièce de dépense de caisse';
  ocr.hist.unshift({d:aujourdhui,f:ocr.f,ty:ty,dest:dest,par:ROLES[S.role].u}); ocr.res=null; render(); ok('Document intégré',dest); };
xscr('/pilotage/ocr','Récupération de documents par OCR',['Pilotage','Récupération OCR'],'RAPPORTS_CONSULTATION',()=>
  xnote('Un document numérisé (facture, bon de livraison, justificatif) est lu par <b>OCR</b> : le système propose les champs, l’utilisateur ne vérifie que ceux dont la confiance est faible, puis le brouillon est créé.','i')
  +'<div style="display:flex;gap:8px;align-items:flex-end;margin:10px 0"><div class="f" style="width:300px"><label>Document à traiter</label>'+xsel(Object.keys(OCRS),ocr.f,'ocrFile(this.value)')+'</div>'+xbtn('Lancer la reconnaissance',"ocrRun()",'p')+'<span class="mini">'+OCRS[ocr.f][0]+'</span></div>'
  +(ocr.res?xcard('Champs reconnus',xtable(['Champ','Valeur lue','Confiance','Vérifié'],ocr.res.map((x,i)=>[x[0],'<input value="'+esc(x[1])+'" style="width:260px" onchange="ocrSet('+i+',this.value)">',
      '<div style="min-width:110px"><span class="mini" style="'+(x[2]<85?'color:var(--warn)':'')+'">'+x[2]+' %</span><div class="tbar"><i style="width:'+x[2]+'%;background:'+(x[2]<85?'var(--warn)':'var(--accent)')+'"></i></div></div>',
      x[2]<85?'<input type="checkbox" '+(ocr.chk[i]?'checked':'')+' onchange="ocrChk('+i+',this.checked)">':xb('Auto','o')]))+'<div style="margin-top:10px">'+xbtn('Valider et créer le brouillon',"ocrOk()",'p')+'</div>','c12'):'')
  +xcard('Historique',xtable(['Date','Fichier','Type','Destination','Par'],ocr.hist.map(h=>[h.d,esc(h.f),h.ty,h.dest,esc(h.par)])),'c12'),
  {sub:'Lecture OCR, contrôle des champs peu fiables, création du brouillon'});

/* ══ 7. SHOPIA ══ */
IC.shopia = '<path d="M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z"/><path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8z"/>';
document.documentElement.style.setProperty('--d-shopia','#575D8F');
const risque = () => DB.tiers.filter(t=>t.t==='C').map(t=>{ const re=(t.r30||0)+(t.r60||0)+(t.r90||0), a=t.pl?Math.min(1,(t.enc||0)/t.pl):0, b=t.enc?Math.min(1,re/t.enc):0, sc=Math.round(a*50+b*50);
  return {n:t.n,enc:t.enc||0,pl:t.pl||0,re:re,sc:sc,niv:sc>=70?'Élevé':sc>=40?'Moyen':'Faible'}; }).sort((x,y)=>y.sc-x.sc);
const nivBg = n => n==='Élevé'?'d':n==='Moyen'?'w':'o';
const barres = L => L.map(x=>'<div style="display:grid;grid-template-columns:150px 1fr 60px;gap:8px;align-items:center;margin:6px 0"><span>'+esc(x[0])+'</span><div class="tbar"><i style="width:'+x[1]+'%"></i></div><b>'+x[1]+' %</b></div>').join('');
const sh = X.sh = {q:-1,ch:0,
 msgs:[{me:false,t:'Bonjour, je suis SHOPIA. Posez-moi une question sur l’utilisation de SOFTSHOP.',h:'08:00'}],
 chans:[{n:'Équipe commerciale',m:[['Tiana Randria','Le client BOUTIQUE TANA CENTRE a un nouveau lieu de livraison.','08:42'],['Fara Rasoa','Merci, je mets à jour la tournée de demain.','08:50']]},
        {n:'Logistique',m:[['Lova Andry','Le camion 3380 TAB part à 7 h demain.','16:10']]},{n:'Direction',m:[['Fara Rasoa','Point hebdomadaire jeudi 10 h.','09:00']]}]};
const QS = [
 ['Pourquoi les clients changent-ils de mode de paiement ?',()=>'<p>Sur les 30 derniers jours, la part du <b>Mobile Money</b> est passée de 19 % à 28 %, au détriment des espèces (55 % → 46 %). Motifs principaux relevés : manque de monnaie en caisse, rapidité de paiement, paiement à distance par QR.</p>'+barres([['Espèces',46],['Mobile Money',28],['Carte',17],['Crédit',9]])],
 ['Quelle est la performance commerciale du mois ?',()=>xtable(['Commercial','>Chiffre d’affaires','>Objectif','>Atteinte'],[['Tiana Randria','21,4 M','24 M','89 %'],['Fara Rasoa','18,9 M','18 M','105 %'],['Boutiques (comptoir)','7,9 M','9 M','88 %']])+'<p class="mini">Fara Rasoa dépasse son objectif ; les boutiques sont 12 points sous la cible.</p>'],
 ['Quels clients risquent l’impayé ?',()=>xtable(['Client','>Encours','>Plafond','>Score','Niveau'],risque().slice(0,5).map(r=>[esc(r.n),F(r.enc),F(r.pl),r.sc,xb(r.niv,nivBg(r.niv))]))],
 ['Quels articles risquent la rupture ?',()=>xtable(['Article','>Stock','>Seuil'],DB.articles.filter(a=>a.q<a.s).slice(0,6).map(a=>[esc(a.d),a.q,a.s]))],
 ['Quelles tournées sont en retard ?',()=>xtable(['Expédition / tournée','Véhicule','Statut FLEET'],ft.exp.filter(e=>e.st==='En retard'||e.st==='En route').map(e=>[esc(e.tr),e.im,xb(e.st,e.st==='En retard'?'d':'i')]))]];
W.shQ = i => { sh.q=i; render(); };
const KB = [
 [/lieu|gps|position/i,'Ouvrez Tiers › Clients puis « Lieux et GPS » : vous pouvez saisir la latitude/longitude à la main et ajouter plusieurs lieux de livraison par client.','/tiers/clients'],
 [/qr|commande.*t[ée]l[ée]phone|mobile/i,'La commande se prend sur téléphone et génère un code QR ; le client le présente à la caisse. Voir Point de vente › Commande par QR.','/point-de-vente/commande-qr'],
 [/cl[ôo]ture|clotur|caisse mobile/i,'La clôture de caisse n’est plus dans Commande par QR : elle relève de la caisse.','/point-de-vente/commande-qr'],
 [/hors ligne|apk|coupure|r[ée]seau/i,'En mode hors ligne (APK), les opérations restent sur l’appareil puis se synchronisent au retour du réseau.','/point-de-vente/commande-qr'],
 [/transf|transbord|camion/i,'Utilisez Logistique › Transferts et transbordement : étapes préparé, chargé, en transit, reçu ; le véhicule doit être disponible selon FLEET.','/logistique/transbordement'],
 [/import|douane|fret|approche|revient/i,'Achats › Frais d’approche répartit fret, assurance, douane, transit et manutention pour calculer le prix de revient.','/achats/import'],
 [/relance|impay/i,'Tiers › Relances automatiques envoie les relances selon l’ancienneté de l’échéance.','/tiers/relances-auto'],
 [/ocr|scan|num[ée]ris/i,'Pilotage › Récupération OCR lit un document numérisé et prépare le brouillon.','/pilotage/ocr'],
 [/journal|plan comptable|compta/i,'Comptabilité › Journaux et Plan comptable ; ils reprennent SoftCompta quand le Shop est lié.','/comptabilite/journaux'],
 [/fleet|v[ée]hicule|chauffeur|conducteur|permis|carburant|gazole|pi[èe]ce/i,'Logistique › FLEET : statuts véhicules, permis, expéditions, sorties de carburant, pièces, achats, zones GPS et journal des échanges.','/logistique/fleet'],
 [/t[âa]che|[ée]quipe/i,'Pilotage › Tâches de l’équipe : le supérieur voit les tâches de ses collaborateurs.','/pilotage/taches-equipe'],
 [/affect/i,'Pilotage › Affectation par listing : cochez des clients puis affectez un collaborateur par activité.','/pilotage/affectations']];
W.shSend = () => { const e=document.getElementById('shIn'), t=(e&&e.value||'').trim(); if(!t) return; sh.msgs.push({me:true,t:t,h:heure()});
  const k=KB.find(x=>x[0].test(t)); sh.msgs.push(k?{me:false,t:k[1],go:k[2],h:heure()}:{me:false,t:'Je n’ai pas trouvé de réponse précise. Essayez : lieux de livraison, commande QR, clôture de caisse, transbordement, frais d’approche, relances, OCR, FLEET.',h:heure()});
  render(); setTimeout(()=>{ const c=document.querySelector('.chat'); if(c) c.scrollTop=c.scrollHeight; const n=document.getElementById('shIn'); if(n) n.focus(); },30); };
W.shCh = i => { sh.ch=i; render(); };
W.shMsg = () => { const e=document.getElementById('shMi'), t=(e&&e.value||'').trim(); if(!t) return; sh.chans[sh.ch].m.push([ROLES[S.role].u,t,heure()]); render(); setTimeout(()=>{ const n=document.getElementById('shMi'); if(n) n.focus(); },30); };
const bulles = L => '<div class="chat">'+L.map(m=>'<div class="bub '+(m.me?'me':'ot')+'">'+(m.who?'<b>'+esc(m.who)+'</b><br>':'')+esc(m.t)+(m.go?'<br><a style="color:var(--accent);cursor:pointer" onclick="go(\''+m.go+'\')">Ouvrir l’écran ›</a>':'')+'<small>'+m.h+'</small></div>').join('')+'</div>';
const entree = (id,fn,ph) => '<div style="display:flex;gap:8px;margin-top:10px"><input id="'+id+'" style="flex:1" placeholder="'+ph+'" onkeydown="if(event.key===\'Enter\')'+fn+'()">'+xbtn('Envoyer',fn+'()','p')+'</div>';
xscr('/shopia','SHOPIA · analyses',['SHOPIA','Analyses'],null,()=>{
  const i=xt('sh'), r=risque(); let b;
  if(i===0) b=xtable(['Client','>Encours','>Plafond','>Échu','>Score','Niveau'],r.map(x=>[esc(x.n),F(x.enc),F(x.pl),F(x.re),'<b>'+x.sc+'</b>',xb(x.niv,nivBg(x.niv))]),'<span>Score = 50 % usage du plafond + 50 % part échue de l’encours</span>');
  else b=xgrid(xcard('Ventes par mode de paiement',barres([['Espèces',46],['Mobile Money',28],['Carte',17],['Crédit',9]]),'c6')
     +xcard('Ventes par catégorie',barres([['Épicerie',38],['Boissons',31],['Hygiène',17],['Papeterie',14]]),'c6')
     +xcard('Clients par encours',xtable(['Client','>Encours'],r.slice(0,5).map(x=>[esc(x.n),F(x.enc)])),'c12'));
  return xnote('<b>SHOPIA — version basique</b> : analyse de risque et états statistiques calculés à partir des données de SOFTSHOP.','i')+xtabs('sh',['Analyse de risque','États statistiques'])+b;
},{sub:'Analyse de risque et états statistiques'});
xscr('/shopia/questions','SHOPIA · questions prédéfinies',['SHOPIA','Questions prédéfinies'],null,()=>
  xnote('Choisissez une question : SHOPIA répond à partir des données du système.','i')+'<div style="margin:8px 0">'+QS.map((q,i)=>'<span class="chp" onclick="shQ('+i+')">'+esc(q[0])+'</span>').join('')+'</div>'
  +(sh.q>=0?xcard(esc(QS[sh.q][0]),QS[sh.q][1](),'c12'):''),{sub:'Changement de mode de paiement, performance commerciale, risques'});
xscr('/shopia/assistant','SHOPIA · assistant d’aide',['SHOPIA','Assistant d’aide'],null,()=>
  xcard('Chatbox d’aide',bulles(sh.msgs.map(m=>({me:m.me,t:m.t,go:m.go,h:m.h})))+entree('shIn','shSend','Ex. : comment clôturer la caisse mobile ?'),'c12'),{sub:'Assistant conversationnel d’aide à l’utilisation'});
xscr('/shopia/messagerie','SHOPIA · messagerie',['SHOPIA','Messagerie'],null,()=>
  '<div style="margin-bottom:8px">'+sh.chans.map((c,i)=>'<span class="chp" style="'+(sh.ch===i?'border-color:var(--accent);color:var(--accent)':'')+'" onclick="shCh('+i+')">'+esc(c.n)+' ('+c.m.length+')</span>').join('')+'</div>'
  +xcard('Canal : '+esc(sh.chans[sh.ch].n),bulles(sh.chans[sh.ch].m.map(m=>({me:m[0]===ROLES[S.role].u,who:m[0],t:m[1],h:m[2]})))+entree('shMi','shMsg','Écrire un message à l’équipe'),'c12'),{sub:'Communication interne par canal'});

/* ══ PROCURE : achats grisés ══ */
Object.keys(SCR).filter(r=>r.indexOf('/achats/')===0).forEach(r=>{ const s=SCR[r], o=s.r, a=s.acts;
  s.r=function(){ const h=o.apply(this,arguments); return X.mod.procure?xnote('<b>SOFTPROCURE est actif</b> : cet écran est grisé, les achats se gèrent dans SOFTPROCURE.','w')+'<div class="evoff">'+h+'</div>':h; };
  if(a) s.acts=function(){ return X.mod.procure?xb('Géré par SOFTPROCURE','w'):a.apply(this,arguments); }; });

/* ══ Menus ══ */
(function(){
  const g=id=>NAV[at(id)];
  g('achats').sub.push(['Achats import','/achats/import']);
  g('logi').sub.push(['Transferts et transbordement','/logistique/transbordement']);
  g('tiers').sub.push(['Liaisons modules','/tiers/liaisons'],['Relances automatiques','/tiers/relances-auto']);
  g('pilotage').sub.push(['Tâches de l’équipe','/pilotage/taches-equipe'],['Récupération OCR','/pilotage/ocr']);
  NAV.splice(at('param'),0,{id:'shopia',lb:'SHOPIA',ic:'shopia',dc:'--d-shopia',r:'/shopia',perm:null,sub:[['Analyses','/shopia'],['Questions prédéfinies','/shopia/questions'],['Assistant d’aide','/shopia/assistant'],['Messagerie','/shopia/messagerie']]});
})();
})();
