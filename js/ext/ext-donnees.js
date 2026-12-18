/* ══════════════════════════════════════════════════════════════════
   EXTENSIONS — DONNÉES DE DÉMONSTRATION ENRICHIES ET COUVERTURE DU CAHIER
   Chargé en dernier. N'ajoute que des enregistrements aux données des modules
   d'extension (X.*) : les écrans d'origine de la référence ne changent pas.
   Ajoute aussi l'écran « Couverture du cahier » qui compare chaque exigence du
   document « Softshop – Fonctionnalités complémentaires » à la maquette.
   ══════════════════════════════════════════════════════════════════ */
(function(){
  const dm = s => { const p=s.split('/').map(Number); return new Date(p[2],p[1]-1,p[0]); };
  const trier = L => L.sort((a,b)=>dm(a[0])-dm(b[0]));

  /* ── Articles supplémentaires (charcuterie, épicerie fine, boissons) ── */
  X.artPlus.push(
    {r:'ART-03001',d:'Saucisson sec 500 g',c:'Charcuterie',u:'U',pv:28500,cmup:21200,q:150,s:60,tva:20},
    {r:'ART-03002',d:'Jambon cuit (au kg)',c:'Charcuterie',u:'KG',pv:42000,cmup:31500,q:38.5,s:15,tva:20},
    {r:'ART-03003',d:'Confiture de fraise 250 g',c:'Épicerie',u:'U',pv:9800,cmup:6900,q:320,s:100,tva:20},
    {r:'ART-03004',d:'Terrine maison 300 g',c:'Charcuterie',u:'U',pv:15500,cmup:10800,q:45,s:20,tva:20},
    {r:'ART-03005',d:'Jus de litchi 1 L',c:'Boissons',u:'U',pv:6200,cmup:4300,q:410,s:120,tva:20},
    {r:'ART-03006',d:'Pâtes spaghetti 500 g',c:'Épicerie',u:'U',pv:3100,cmup:2200,q:780,s:200,tva:20},
    {r:'ART-03007',d:'Lessive poudre 1 kg',c:'Hygiène',u:'U',pv:8700,cmup:6500,q:140,s:60,tva:20},
    {r:'ART-03008',d:'Rhum arrangé vanille 70 cl',c:'Boissons',u:'U',pv:38000,cmup:27000,q:60,s:24,tva:20});
  Object.assign(DB.stkDep,{
    'ART-03001':{'DEP-VENTE':{re:60,en:0,so:5,rs:0},'DEP-RESERVE':{re:90,en:200,so:0,rs:20}},
    'ART-03002':{'DEP-VENTE':{re:14.5,en:0,so:2,rs:0},'DEP-RESERVE':{re:24,en:0,so:0,rs:12}},
    'ART-03003':{'DEP-VENTE':{re:120,en:0,so:0,rs:0},'DEP-RESERVE':{re:200,en:0,so:0,rs:90}},
    'ART-03004':{'DEP-VENTE':{re:15,en:0,so:0,rs:0},'DEP-RESERVE':{re:30,en:60,so:0,rs:25}},
    'ART-03005':{'DEP-VENTE':{re:150,en:0,so:10,rs:0},'DEP-RESERVE':{re:260,en:0,so:0,rs:80}},
    'ART-03006':{'DEP-VENTE':{re:280,en:0,so:20,rs:0},'DEP-RESERVE':{re:500,en:0,so:0,rs:150}},
    'ART-03007':{'DEP-VENTE':{re:40,en:0,so:0,rs:0},'DEP-RESERVE':{re:80,en:0,so:0,rs:0},'DEP-IVATO':{re:20,en:0,so:0,rs:0}},
    'ART-03008':{'DEP-VENTE':{re:18,en:0,so:0,rs:0},'DEP-RESERVE':{re:42,en:24,so:0,rs:6}}});
  X.rea.push(
    {r:'ART-03001',min:60,max:180,delai:4},{r:'ART-03002',min:15,max:45,delai:2},{r:'ART-03003',min:100,max:300,delai:6},
    {r:'ART-03004',min:20,max:60,delai:2},{r:'ART-03005',min:120,max:360,delai:3},{r:'ART-03006',min:200,max:600,delai:3},
    {r:'ART-03007',min:60,max:180,delai:5},{r:'ART-03008',min:24,max:72,delai:7});

  /* ── Clients supplémentaires, positions GPS, langues, fidélité ── */
  X.clPlus.push(
    {c:'CLI-000402',n:'MELLIS SUPERMARCHE',t:'C',tel:'034 11 402 02',enc:1450000,pl:6000000,r30:1450000,r60:0,r90:0,rp:0},
    {c:'CLI-000417',n:'VIDZAR DISTRIBUTION',t:'C',tel:'032 11 417 17',enc:960000,pl:4000000,r30:960000,r60:0,r90:0,rp:0},
    {c:'CLI-000433',n:'SORAJ ALIMENTAIRE',t:'C',tel:'033 11 433 33',enc:735000,pl:3500000,r30:0,r60:735000,r90:0,rp:0},
    {c:'CLI-000450',n:'HOTEL LE LOKARO',t:'C',tel:'034 11 450 50',enc:0,pl:2500000,r30:0,r60:0,r90:0,rp:0},
    {c:'CLI-000468',n:'CHARCUTERIE LEWIS',t:'C',tel:'032 11 468 68',enc:640000,pl:2000000,r30:640000,r60:0,r90:0,rp:0});
  Object.assign(X.gps,{
    'MELLIS SUPERMARCHE':{lat:-18.9230,lon:47.5160,zone:'Isotry'},
    'VIDZAR DISTRIBUTION':{lat:-18.9060,lon:47.5110,zone:'67 Ha'},
    'SORAJ ALIMENTAIRE':{lat:-18.9020,lon:47.5230,zone:'Behoririka'},
    'HOTEL LE LOKARO':{lat:-18.8800,lon:47.5280,zone:'Ankorondrano'},
    'CHARCUTERIE LEWIS':{lat:-18.9500,lon:47.4700,zone:'Itaosy'}});
  Object.assign(X.langCl,{'CLI-000402':'FR','CLI-000417':'MG','CLI-000433':'MG','CLI-000450':'EN','CLI-000468':'FR'});
  Object.assign(X.pts,{
    'CLI-000402':{solde:380,h:[['13/08/2026','Gain · FV-2026-000144',145],['02/08/2026','Gain · FV-2026-000129',235]]},
    'CLI-000417':{solde:96,h:[['11/08/2026','Gain · FV-2026-000143',96]]},
    'CLI-000433':{solde:540,h:[['10/08/2026','Gain · FV-2026-000136',110],['20/07/2026','Gain · FV-2026-000112',430]]},
    'CLI-000450':{solde:1240,h:[['09/08/2026','Gain · FV-2026-000137',380],['05/07/2026','Utilisation · remise 5 000 Ar',-100]]},
    'CLI-000468':{solde:72,h:[['12/08/2026','Gain · FV-2026-000141',72]]}});
  Object.assign(X.cumulAn,{'CLI-000402':5900000,'CLI-000417':3100000,'CLI-000433':6200000,'CLI-000450':10600000,'CLI-000468':1850000});

  /* ── Tarifs, remises, grilles ── */
  X.tarCl.push({cl:'MELLIS SUPERMARCHE',r:'ART-01455',prix:1620},{cl:'VIDZAR DISTRIBUTION',r:'ART-00412',prix:110500},{cl:'HOTEL LE LOKARO',r:'ART-03002',prix:39500});
  X.tarGr.push({who:'cat:Charcuterie',p:[{q:10,coef:0.96},{q:30,coef:0.92}]});
  X.remCl.push({cl:'SORAJ ALIMENTAIRE',pct:2.5},{cl:'HOTEL LE LOKARO',pct:5});
  X.remGr.push({who:'cl:MELLIS SUPERMARCHE',p:[{q:20,pct:2},{q:100,pct:5}]});

  /* ── Commissions : davantage de ventes par collaborateur ── */
  X.col.push({code:'CON-0016',n:'Mialy Rasoanaivo',u:'mrasoanaivo',f:['Commercial']},{code:'CON-0017',n:'Rija Andriamihaja',u:'randriamihaja',f:['Livreur','Chauffeur']},{code:'CON-0018',n:'Faly Rakoto',u:'frakoto',f:['Recouvreur']});
  X.com.ventes.push(
    {c:'Tiana Randria',p:'Commercial',doc:'FV-2026-000144',em:2100000,enc:1050000},
    {c:'Tiana Randria',p:'Commercial',doc:'FV-2026-000138',em:840000,enc:840000},
    {c:'Fara Rasoa',p:'Commercial',doc:'FV-2026-000143',em:1340000,enc:1340000},
    {c:'Mialy Rasoanaivo',p:'Commercial',doc:'FV-2026-000145',em:4750000,enc:3200000},
    {c:'Mialy Rasoanaivo',p:'Commercial',doc:'FV-2026-000137',em:3980000,enc:3980000},
    {c:'Mialy Rasoanaivo',p:'Commercial',doc:'AV-2026-000013',em:-450000,enc:-450000},
    {c:'Jean Rakoto',p:'Livreur',doc:'BLV-2026-000315',em:640000,enc:640000},
    {c:'Solo Rabary',p:'Livreur',doc:'BLV-2026-000310',em:1250000,enc:1250000},
    {c:'Rija Andriamihaja',p:'Livreur',doc:'BLV-2026-000311',em:880000,enc:530000});

  /* ── Devises : cours plus fréquents ── */
  X.dev.EUR.push(['05/08/2026',4905],['10/08/2026',4938],['13/08/2026',4955],['12/12/2026',4956],['14/12/2026',5100]); trier(X.dev.EUR);
  X.dev.USD.push(['05/08/2026',4520],['11/08/2026',4541],['13/08/2026',4544]); trier(X.dev.USD);

  /* ── Production : deux nomenclatures de plus, davantage d'ordres et de bons ── */
  X.nom.push(
    {id:'NOM-003',pf:'Jambon cuit (au kg)',u:'KG',frais:[{l:'Main-d\'œuvre',pu:1800},{l:'Cuisson et emballage',pu:900}],comp:[
      {r:'MP-0010',d:'Viande de porc (kg)',q:1.15,cu:14500,stk:120},{r:'MP-0040',d:'Saumure (L)',q:0.15,cu:3200,stk:60},{r:'MP-0041',d:'Épices jambon (kg)',q:0.01,cu:38000,stk:6}]},
    {id:'NOM-004',pf:'Terrine maison 300 g',u:'U',frais:[{l:'Main-d\'œuvre',pu:700},{l:'Étiquette',pu:250}],comp:[
      {r:'MP-0010',d:'Viande de porc (kg)',q:0.12,cu:14500,stk:120},{r:'MP-0050',d:'Foie de volaille (kg)',q:0.08,cu:7500,stk:25},
      {r:'MP-0030',d:'Mélange d\'épices (kg)',q:0.003,cu:38000,stk:6},{r:'MP-0060',d:'Bocal en verre (U)',q:1,cu:1200,stk:400}]});
  X.of.unshift(
    {n:'OF-2026-0009',nom:3,q:120,d:'13/08/2026',st:'Planifié'},
    {n:'OF-2026-0008',nom:2,q:80,d:'12/08/2026',st:'En cours'});
  X.of.push({n:'OF-2026-0004',nom:1,q:100,d:'28/07/2026',st:'Terminé',bf:'BF-2026-0003'},{n:'OF-2026-0003',nom:0,q:250,d:'20/07/2026',st:'Terminé',bf:'BF-2026-0002'});
  X.bf.push({n:'BF-2026-0003',of:'OF-2026-0004',nom:1,q:100,cc:3444,frais:110000,d:'30/07/2026',u:'L. Andry'},
            {n:'BF-2026-0002',of:'OF-2026-0003',nom:0,q:250,cc:9165,frais:312500,d:'24/07/2026',u:'L. Andry'});

  /* ── Réservations, emplacements, entrées / sorties, mouvements ── */
  X.rsv.push(
    {id:'RSV-0035',r:'ART-03001',q:20,dep:'DEP-RESERVE',doc:'Commande HOTEL LE LOKARO',cre:'13/08/2026 10:20',exp:'20/08/2026 12:00',liv:0,mode:'livre'},
    {id:'RSV-0036',r:'ART-03003',q:90,dep:'DEP-RESERVE',doc:'Commande SORAJ ALIMENTAIRE',cre:'12/08/2026 14:05',exp:'19/08/2026 12:00',liv:30,mode:'livre'},
    {id:'RSV-0037',r:'ART-03006',q:150,dep:'DEP-RESERVE',doc:'Commande MELLIS SUPERMARCHE',cre:'11/08/2026 09:45',exp:'19/08/2026 12:00',liv:0,mode:'fact'},
    {id:'RSV-0038',r:'ART-03004',q:25,dep:'DEP-RESERVE',doc:'Commande CHARCUTERIE LEWIS',cre:'14/08/2026 07:50',exp:'20/08/2026 12:00',liv:0,mode:'livre'});
  X.emp.push(
    ['DEP-RESERVE','B-02-1','Allée B · travée 2 · niveau 1','ART-03001',90],['DEP-RESERVE','B-02-2','Allée B · travée 2 · niveau 2','ART-03003',200],
    ['DEP-RESERVE','B-03-1','Allée B · travée 3 · niveau 1','ART-03006',500],['DEP-VENTE','C-01-1','Rayon C · travée 1 · niveau 1','ART-03002',14.5],
    ['DEP-VENTE','C-01-2','Rayon C · travée 1 · niveau 2','ART-03004',15],['DEP-QUAR','Q-01-1','Quarantaine · casier 1','ART-00920',12]);
  X.es.entrees.unshift(
    ['EN-2026-0034','14/08/2026','DEP-RESERVE','ART-03001',100,'Retour de production','PROD-OF-0007','L. Andry'],
    ['EN-2026-0033','13/08/2026','DEP-RESERVE','ART-03004',60,'Retour de production','PROD-OF-0009','L. Andry'],
    ['EN-2026-0032','12/08/2026','DEP-VENTE','ART-03005',24,'Régularisation inventaire','INV-2026-004','L. Andry']);
  X.es.sorties.unshift(
    ['SOR-2026-0047','14/08/2026','DEP-VENTE','ART-03002',1.5,'Casse','Constat casse #14','L. Andry'],
    ['SOR-2026-0046','13/08/2026','DEP-RESERVE','ART-03008',6,'Échantillon','Dégustation salon','L. Andry'],
    ['SOR-2026-0045','13/08/2026','DEP-VENTE','ART-03006',12,'Consommation interne','BON-INT-91','L. Andry']);
  X.mvt.push(
    ['05/08 16:20','Vente','FV-2026-000134','DEP-VENTE','ART-00412',-4,'T. Randria'],
    ['04/08 11:05','Réception','BRC-2026-000108','DEP-RESERVE','ART-00412',100,'N. Rabe'],
    ['03/08 15:40','Vente','FV-2026-000131','DEP-VENTE','ART-00412',-8,'F. Rasoa'],
    ['02/08 09:30','Transfert','TR-2026-0018','DEP-VENTE','ART-00412',30,'L. Andry'],
    ['01/08 08:50','Vente','FV-2026-000127','DEP-VENTE','ART-00412',-3,'T. Randria']);

  /* ── Transferts : tous les statuts, dont une réception avec écart ── */
  X.tr.unshift({n:'TR-2026-0023',de:'DEP-RESERVE',vers:'DEP-IVATO',st:1,h:[['Brouillon','14/08 11:20','L. Andry'],['Validé','14/08 11:45','L. Andry']],
    l:[{r:'ART-03007',q:20,rc:null},{r:'ART-01230',q:40,rc:null}]});
  X.tr.push(
    {n:'TR-2026-0020',de:'DEP-RESERVE',vers:'DEP-VENTE',st:3,h:[['Brouillon','10/08 08:10','L. Andry'],['Validé','10/08 08:20','L. Andry'],['En cours de transfert','10/08 08:40','L. Andry'],['Réceptionné','10/08 10:05','H. Rakoto']],
      l:[{r:'ART-03005',q:60,rc:60},{r:'ART-03006',q:100,rc:100}]},
    {n:'TR-2026-0019',de:'DEP-RESERVE',vers:'DEP-IVATO',st:3,h:[['Brouillon','07/08 09:00','L. Andry'],['Validé','07/08 09:10','L. Andry'],['En cours de transfert','07/08 09:30','L. Andry'],['Réceptionné','07/08 14:12','Hery Rakoto']],
      l:[{r:'ART-00412',q:25,rc:23},{r:'ART-01455',q:240,rc:240}]});

  /* ── Reliquats ── */
  X.rel.push(
    {bc:'CC-2026-000063',cl:'MELLIS SUPERMARCHE',cmd:300,liv:180,st:'Partiellement livré'},
    {bc:'CC-2026-000064',cl:'VIDZAR DISTRIBUTION',cmd:150,liv:0,st:'Confirmée'},
    {bc:'CC-2026-000052',cl:'SORAJ ALIMENTAIRE',cmd:90,liv:90,st:'Soldé'});

  /* ── Logistique : circuits, véhicule, livraisons, tournées, encaissements, recouvrement ── */
  X.veh.push({im:'5108 TAC',type:'Fourgon réfrigéré 2 t',kg:2000,m3:11,ch:'Rija Andriamihaja',st:'Disponible'});
  X.liv.push(
    {n:'BLV-2026-000325',cl:'MELLIS SUPERMARCHE',date:'19/08',kg:780,m3:3.4,st:1,due:1240000,l:[['ART-01455',120],['ART-03006',150]]},
    {n:'BLV-2026-000326',cl:'VIDZAR DISTRIBUTION',date:'19/08',kg:640,m3:2.9,st:1,due:960000,l:[['ART-00412',6],['ART-03005',80]]},
    {n:'BLV-2026-000327',cl:'SORAJ ALIMENTAIRE',date:'19/08',kg:410,m3:1.7,st:1,due:735000,l:[['ART-03003',90],['ART-01230',60]]},
    {n:'BLV-2026-000328',cl:'HOTEL LE LOKARO',date:'20/08',kg:220,m3:0.9,st:1,due:585000,l:[['ART-03002',12],['ART-03001',20]]},
    {n:'BLV-2026-000329',cl:'CHARCUTERIE LEWIS',date:'20/08',kg:130,m3:0.5,st:1,due:640000,l:[['ART-00087',8],['ART-03004',25]]},
    {n:'BLV-2026-000330',cl:'MELLIS SUPERMARCHE',date:'20/08',kg:2300,m3:9.5,st:1,due:2150000,l:[['ART-01455',300],['ART-00412',12]]},
    {n:'BLV-2026-000333',cl:'HOTEL LE LOKARO',date:'18/08',kg:180,m3:0.8,st:1,due:420000,l:[['ART-03008',6],['ART-03005',30]]},
    {n:'BLV-2026-000331',cl:'VIDZAR DISTRIBUTION',date:'21/08',kg:390,m3:1.6,st:0,due:390000,l:[['ART-03006',120],['ART-01230',40]]},
    {n:'BLV-2026-000332',cl:'SORAJ ALIMENTAIRE',date:'21/08',kg:520,m3:2.2,st:0,due:520000,l:[['ART-03003',100],['ART-03007',20]]},
    {n:'BLV-2026-000334',cl:'SORAJ ALIMENTAIRE',date:'15/08',kg:350,m3:1.5,st:1,tour:'TRN-2026-0042',due:480000,l:[['ART-03003',60],['ART-01230',50]]},
    {n:'BLV-2026-000335',cl:'MELLIS SUPERMARCHE',date:'15/08',kg:540,m3:2.3,st:1,tour:'TRN-2026-0042',due:810000,l:[['ART-03006',140],['ART-01455',60]]},
    {n:'BLV-2026-000336',cl:'HOTEL LE LOKARO',date:'16/08',kg:160,m3:0.7,st:1,tour:'TRN-2026-0043',due:365000,l:[['ART-03002',8],['ART-03004',10]]},
    {n:'BLV-2026-000310',cl:'CHARCUTERIE LEWIS',date:'12/08',kg:210,m3:0.9,st:3,tour:'TRN-2026-0040',due:520000,l:[['ART-03001',16],['ART-03004',12]]},
    {n:'BLV-2026-000311',cl:'VIDZAR DISTRIBUTION',date:'12/08',kg:460,m3:2.0,st:3,tour:'TRN-2026-0040',due:880000,l:[['ART-00412',4],['ART-03005',60]]});
  X.tour.push(
    {id:'TRN-2026-0043',date:'16/08',zone:'Ankorondrano',veh:'5108 TAC',st:0,ld:[],sc:[]},
    {id:'TRN-2026-0042',date:'15/08',zone:'Behoririka – Isotry',veh:'3380 TAB',st:1,ld:['BLV-2026-000334','BLV-2026-000335'],sc:['BLV-2026-000334']},
    {id:'TRN-2026-0040',date:'12/08',zone:'Isotry – 67 Ha',veh:'4521 TBA',st:2,ld:['BLV-2026-000310','BLV-2026-000311'],sc:['BLV-2026-000310','BLV-2026-000311']});
  X.secuLog.push(['12/08 07:35','TRN-2026-0040','Hery Randriam','Sortie validée','Chargement conforme'],['11/08 16:50','TRN-2026-0039','Hery Randriam','Sortie bloquée','Document BLV-2026-000308 manquant']);
  X.enc.push(
    {id:'ENC-0112',liv:'BLV-2026-000311',cl:'VIDZAR DISTRIBUTION',lv:'Rija Andriamihaja',du:880000,enc:530000,st:'Saisi',h:'12/08 15:20'},
    {id:'ENC-0111',liv:'BLV-2026-000310',cl:'CHARCUTERIE LEWIS',lv:'Solo Rabary',du:520000,enc:520000,st:'Validé',h:'12/08 13:05'},
    {id:'ENC-0110',liv:'BLV-2026-000309',cl:'HOTEL LE LOKARO',lv:'Jean Rakoto',du:640000,enc:640000,st:'Lettré',h:'11/08 17:40'},
    {id:'ENC-0109',liv:'BLV-2026-000308',cl:'SORAJ ALIMENTAIRE',lv:'Solo Rabary',du:470000,enc:450000,st:'Validé',h:'11/08 12:10'});
  X.rec.push(
    {fa:'FV-2026-000125',cl:'MELLIS SUPERMARCHE',ech:'30/06/2026',reste:1450000,jr:45,rv:'Faly Rakoto',res:'Litige : 2 cartons endommagés'},
    {fa:'FV-2026-000118',cl:'SORAJ ALIMENTAIRE',ech:'15/06/2026',reste:735000,jr:60,rv:'Faly Rakoto',res:null},
    {fa:'FV-2026-000140',cl:'SUPERETTE IVANDRY',ech:'09/08/2026',reste:200000,jr:5,rv:'Fara Rasoa',res:'Paiement promis le 20/08/2026'});

  /* ── Paramétrage et outils ── */
  X.dr['Fara Rasoa']={'DEP-VENTE':['Consultation','Entrée'],'DEP-RESERVE':[],'DEP-QUAR':[],'DEP-IVATO':[]};
  X.dr['Mialy Rasoanaivo']={'DEP-VENTE':['Consultation','Sortie'],'DEP-RESERVE':['Consultation'],'DEP-QUAR':[],'DEP-IVATO':[]};
  X.dr['Rija Andriamihaja']={'DEP-VENTE':[],'DEP-RESERVE':['Consultation','Sortie'],'DEP-QUAR':[],'DEP-IVATO':['Consultation','Entrée']};
  X.lbl.push(
    {r:'ART-03001',fr:'Saucisson sec 500 g',mg:'Saosisy maina 500 g',en:'Dry sausage 500 g'},
    {r:'ART-03003',fr:'Confiture de fraise 250 g',mg:'Confiture frezy 250 g',en:'Strawberry jam 250 g'},
    {r:'ART-03005',fr:'Jus de litchi 1 L',mg:'',en:'Lychee juice 1 L'});
  X.cb.art.push({code:'00103',d:'Jambon de Paris (au kg)',pu:46000,type:'poids'},{code:'00202',d:'Pâté de campagne (prix imprimé)',pu:0,type:'prix'});
  (X.mm=X.mm||[]).push(   /* X.mm est créé par ext-reglements.js, chargé après : entrées reprises */
    {d:'14/08/2026',mode:'MVola',op:'Telma',tel:'034 11 450 50',tx:'MV240814F7A1',m:420000,fa:'BLV-2026-000333',lie:'Lié'},
    {d:'14/08/2026',mode:'Orange Money',op:'Orange',tel:'032 11 417 17',tx:'OM240814G8B2',m:530000,fa:'',lie:'À rapprocher'},
    {d:'12/08/2026',mode:'MVola',op:'Telma',tel:'034 11 468 68',tx:'MV240812H9C3',m:520000,fa:'BLV-2026-000310',lie:'Lié'},
    {d:'11/08/2026',mode:'Airtel Money',op:'Airtel',tel:'033 11 433 33',tx:'AM240811J1D4',m:450000,fa:'',lie:'À rapprocher'});
  X.web.cmds.push(['WEB-2026-0080','16/08/2026','Confirmée',74500],['WEB-2026-0079','15/08/2026','Préparée',128000],['WEB-2026-0065','08/08/2026','Livrée',212000],['WEB-2026-0061','05/08/2026','Retournée',58000]);
  X.web.recl.push(['REC-015','Produit non conforme à la commande','Ouverte'],['REC-013','Retard de livraison','Résolue']);
  X.mob.queue.push(
    {n:'CM-MOB-0012',cl:'HOTEL LE LOKARO',tot:312000,gps:'-18.8802, 47.5277',h:'14/08 09:05',vendeur:'Mialy Rasoanaivo'},
    {n:'CM-MOB-0013',cl:'CHARCUTERIE LEWIS',tot:145500,gps:'-18.9498, 47.4703',h:'14/08 09:48',vendeur:'Mialy Rasoanaivo'});
})();

/* ── Fiche article : compléments du cahier (poids, volume, langues, publication, péremption) ── */
X.artFiche = {'ART-00412':{kg:25,m3:0.04,mg:'Vary Makalioka 25 kg',en:'Makalioka rice 25 kg'},'ART-03001':{kg:0.5,m3:0.001,mg:'Saosisy maina 500 g',en:'Dry sausage 500 g'}};
(function(){
  const base=MODALS['article']; if(!base) return;
  MODALS['article']=function(r){ const m=base(r), ex=X.artFiche[r]||{};
    m.b+='<div class="ch" style="margin-top:8px"><h3>Compléments du cahier des fonctionnalités</h3></div>'
      +'<div class="frow fr3">'+fld('Poids unitaire (kg)',ex.kg||'',{num:1,hint:'Contrôle de capacité du véhicule (5.2)'})+fld('Volume unitaire (m³)',ex.m3||'',{num:1})
      +fld('Format code-barres',null,{sel:['Standard','Poids encodé (EAN-13)','Prix encodé (EAN-13)']})+'</div>'
      +'<div class="frow fr2">'+fld('Libellé malgache (MG)',ex.mg||'',{hint:'Langue par défaut affichée si vide (1.2)'})+fld('Libellé anglais (EN)',ex.en||'')+'</div>'
      +'<div style="display:grid;grid-template-columns:repeat(2,1fr)"><label class="perm"><input type="checkbox"> <span>Publié en ligne (portail et vente en ligne)</span></label>'
      +'<label class="perm"><input type="checkbox"> <span>Alerte avant la date de péremption</span></label></div>';
    return m; };
})();

/* ══════════════ Couverture du cahier : exigence → écran → données ══════════════ */
NAV.find(n=>n.id==='accueil').sub.push(['Couverture du cahier','/accueil/couverture']);
const routeOk = r => !!SCR[r.indexOf('/document/')===0?'/document':r];
const dansMenu = r => NAV.some(n=>n.r===r||(n.sub||[]).some(s=>s[1]===r||(s[2]||[]).indexOf(r)>=0));
const COUV = [
  ['1.1','Nomenclature de fabrication, ordre puis bon de fabrication','/production/ordres',()=>X.of.length+X.bf.length+X.nom.length,'ordres, bons et nomenclatures',''],
  ['1.2','Libellés multilingues FR / MG / EN','/parametrage/langues',()=>X.lbl.length,'articles traduits','Les champs de langue de la fiche article sont ajoutés à la modale article ; l\'impression par langue est montrée sur des modèles de démonstration.'],
  ['1.3','Codes-barres prix / poids (charcuterie)','/parametrage/codes-barres',()=>X.cb.art.length,'articles au format poids ou prix',''],
  ['1.4','QR codes (article, emplacement, document, transfert)','/parametrage/qr-codes',()=>5,'types de QR','Aperçu graphique : le QR est dessiné pour la maquette, il n\'est pas scannable.'],
  ['2.1','Fidélisation client par points','/ventes/fidelite',()=>Object.keys(X.pts).length,'clients avec points','Remise sur cumul annuel : besoin à préciser dans le cahier des charges.'],
  ['2.2','Barème de commissionnement','/ventes/commissions',()=>X.com.ventes.length,'lignes de vente',''],
  ['2.3','Tarification et remise (tarifs particuliers, grilles, hiérarchie)','/catalogue/tarifs',()=>X.tarCl.length+X.tarGr.length+X.remCl.length+X.remGr.length,'règles de tarif et de remise',''],
  ['2.4','Multi-échéances sur documents d\'achat (retiré des ventes à la demande, 12/11/2026)','/achats/commandes',()=>DB.achats.length,'documents d\'achat','Retiré des documents de vente : l\'échéancier n\'est plus proposé sur les pièces de vente.'],
  ['2.6','Devises, cours par date, écarts de change','/comptabilite/devises',()=>X.dev.EUR.length+X.dev.USD.length,'cours saisis',''],
  ['2.7','Fiche client : localisation GPS','/tiers/clients',()=>Object.keys(X.gps).length,'clients localisés',''],
  ['2.8','Prise de commande sur smartphone ou tablette','/ventes/commande-mobile',()=>X.mob.queue.length,'commandes en attente de synchronisation','Fonctionnement hors connexion simulé (case « Réseau disponible ») ; le cahier le donne « à confirmer ».'],
  ['3.1','Multi-dépôts par site','/stocks/emplacements',()=>DB.depots.length,'dépôts','Marqué « à optimiser » dans le cahier.'],
  ['3.2','Gestion des emplacements','/stocks/emplacements',()=>X.emp.length,'emplacements',''],
  ['3.3','Gestion d\'accès par dépôt','/parametrage/droits-depots',()=>Object.keys(X.dr).length,'utilisateurs',''],
  ['3.4','Stock réel, théorique, réservé, disponible','/stocks/disponible',()=>Object.keys(DB.stkDep).length,'articles suivis par dépôt',''],
  ['3.5','Réservations (date, heure, mode de calcul)','/stocks/reservations',()=>X.rsv.length,'réservations',''],
  ['3.6','Historique des mouvements','/stocks/historique',()=>X.mvt.length,'mouvements',''],
  ['3.7','Champ référence sur entrées et sorties','/stocks/entrees',()=>X.es.entrees.length+X.es.sorties.length,'entrées et sorties',''],
  ['3.8','Inventaire à date valorisé au CMUP','/stocks/inventaire-date',()=>DB.articles.filter(a=>a.q!==null).length,'articles',''],
  ['3.9','Réapprovisionnement automatique','/stocks/seuils',()=>X.rea.length,'articles paramétrés',''],
  ['4.1','Transfert entre dépôts (brouillon → réceptionné)','/stocks/transferts',()=>X.tr.length,'transferts',''],
  ['4.2','Livraison client (statuts et réception par QR)','/logistique/livraisons',()=>X.liv.length,'bons de livraison','Signature électronique : indiquée comme éventuelle, non maquettée.'],
  ['5.1','Collaborateurs et fonctions','/logistique/collaborateurs',()=>X.col.length,'collaborateurs',''],
  ['5.2','Fiche véhicule et contrôle poids / volume','/logistique/vehicules',()=>X.veh.length,'véhicules','Poids et volume de la fiche article ajoutés à la modale article ; les livraisons portent des valeurs de démonstration.'],
  ['5.7','Planification des itinéraires : assistant de configuration, paramètres (retour au dépôt, pause, temps de travail), carte, actions groupées, mobile chauffeur, suivi, analytiques, preuve de livraison','/logistique/dispatch',()=>X.ds.cmds.length+X.ds.pool.length,'commandes',''],
  ['5.8','WMS : tableau de bord entrepôt (occupation, tâches, alertes, productivité)','/logistique/wms',()=>X.w.t.length,'tâches',''],
  ['5.9','WMS : plan de l’entrepôt, zones, allées, racks, niveaux, blocage des emplacements','/logistique/entrepot',()=>X.w.loc.length,'emplacements',''],
  ['5.10','WMS : réception sur quai, contrôle, lots et DLC, rangement guidé','/logistique/rangement',()=>X.w.rec.length,'réceptions',''],
  ['5.11','WMS : moteur de tâches et terminal RF (scan emplacement, article, quantité)','/logistique/taches',()=>X.w.t.length,'tâches',''],
  ['5.12','WMS : vagues de préparation FEFO/FIFO, cheminement, colisage, expédition','/logistique/vagues',()=>X.w.vg.length,'vagues',''],
  ['5.13','WMS : lots, DLC, quarantaine, traçabilité et rappel de lot','/logistique/lots',()=>Object.keys(X.w.lot).length,'lots',''],
  ['5.14','WMS : inventaire tournant par classe ABC, comptage à l’aveugle, ajustement','/logistique/comptage',()=>X.w.cpt.length,'feuilles',''],
  ['5.15','WMS : réapprovisionnement min/max du picking, classification ABC, slotting','/logistique/slotting',()=>X.w.t.filter(t=>t.type==='Réappro').length,'réappros',''],
  ['5.16','WMS : retours clients et décision (remise en stock, quarantaine, rebut)','/logistique/retours',()=>X.w.rma.length,'retours',''],
  ['5.17','Parcours logistique de bout en bout : préparation WMS exigée avant chargement, sortie de stock à la validation sécurité, liens Achats et Stocks','/logistique/planning',()=>X.tour.length,'tournées',''],
  ['5.19','Centre logistique : barre d’onglets par section avec compteurs, menu condensé, recherche globale, glisser-déposer des commandes vers les itinéraires, navigation jour par jour','/logistique/dispatch',()=>X.ds.routes.length,'itinéraires',''],
  ['5.18','Intégration : bons de livraison créés et suivis côté Ventes, stock par dépôt mis à jour par le WMS, KPI logistique à l’accueil, alertes d’entrepôt','/logistique/livraisons',()=>X.liv.length,'bons de livraison',''],
  ['11.8','TB Logistique et livraisons','/pilotage/tb/logistique',()=>X.tour.length,'tournées',''],
  ['5.3a','Zones géographiques de livraison : création, rayon GPS, zone déterminée par la position','/logistique/zones',()=>X.zones.length,'zones',''],
  ['5.3','Circuits tracés sur carte dans une zone et affectation automatique des clients par GPS (onglet de l’écran Zones et circuits)','/logistique/zones',()=>X.circ.length,'circuits',''],
  ['5.4','Proposition de livraison par période : planification automatique par date, zone et capacité','/logistique/dispatch',()=>X.liv.filter(l=>l.st===1&&!l.tour).length,'livraisons à planifier',''],
  ['5.5','Picking et départ camion','/logistique/picking',()=>X.tour.length,'tournées',''],
  ['5.6','Validation sécurité à la sortie','/logistique/picking',()=>X.secuLog.length,'décisions tracées',''],
  ['5.7','Validation de la livraison client','/logistique/livraisons',()=>X.liv.filter(l=>l.st>=2).length,'livraisons en cours ou réceptionnées',''],
  ['5.8','Réception de paiement par le livreur','/logistique/encaissements',()=>X.enc.length,'encaissements',''],
  ['5.9','Recouvrement','/logistique/recouvrement',()=>X.rec.length,'factures à recouvrer',''],
  ['6','Achats : réception sur bon de commande','/achats/reception-bc',()=>X.rbc.lignes.length,'lignes de réception',''],
  ['7','Notifications et alertes','/parametrage/notifications',()=>X.notif.length,'règles d\'alerte','Canaux e-mail et application montrés ; aucun envoi réel.'],
  ['8.1','Modèles dynamiques de mise en page','/parametrage/modeles',()=>Object.keys(X.affect).length,'types de document',''],
  ['8.2','Traçabilité Mobile Money / Banking','/parametrage/mobile-money',()=>X.mm.length,'règlements','L\'API opérateur est « à étudier » dans le cahier : non maquettée.'],
  ['9','Ouverture d\'un document depuis l\'historique du cycle de vie','/document/FV-2026-000142',()=>1,'document',''],
  ['10','État des encaissements par canal','/pilotage/canaux',()=>1,'état',''],
  ['11.1','TB Ventes, marges et rentabilité (groupes, dépôts, clients)','/pilotage/tb/ventes',()=>tbData.rows.length,'lignes de ventes',''],
  ['11.2','TB Évolution du CA (3 mois, comparatif N-1, cumul)','/pilotage/tb/evolution',()=>tbData.rows.length,'lignes de ventes',''],
  ['11.3','TB Performance des représentants et retours','/pilotage/tb/representants',()=>tbData.rows.length,'lignes de ventes',''],
  ['11.4','TB Ventes par groupe de produits et par dépôt','/pilotage/tb/groupes',()=>tbData.rows.length,'lignes de ventes',''],
  ['11.5','TB Stocks, rotation, stock mort, marge sur stock','/pilotage/tb/stocks',()=>ARTS().length,'articles suivis','Ventes annuelles et dernière vente estimées pour la maquette.'],
  ['11.6','TB Encaissement, créances et délai de paiement','/pilotage/tb/encaissement',()=>tbData.rows.length,'lignes de ventes',''],
  ['11.7','TB Retours et avoirs, simulateur d\'activité','/pilotage/tb/retours',()=>tbData.rows.length,'lignes de ventes','']
];
function evalCouv(){ return COUV.map(c=>{ const ok=routeOk(c[2]), n=ok?c[3]():0, menu=dansMenu(c[2])||c[2].indexOf('/document/')===0;
  const st=!ok||!n?'Manquant':c[5]?'Couvert avec réserve':'Couvert'; return {s:c[0],t:c[1],r:c[2],n:n,u:c[4],note:c[5],menu:menu,st:st}; }); }
xscr('/accueil/couverture','Couverture du cahier',['Accueil','Couverture du cahier'],null,()=>{
  const L=evalCouv(), f=X.couvF||'Tous', vis=L.filter(x=>f==='Tous'||x.st===f), n=st=>L.filter(x=>x.st===st).length;
  const cl={'Couvert':'o','Couvert avec réserve':'w','Manquant':'d'};
  return xgrid(xkpi('Exigences du cahier',L.length,'','sections 1 à 10')
     +xkpi('Couvertes','<span style="color:var(--ok)">'+n('Couvert')+'</span>','','écran et données de démonstration')
     +xkpi('Couvertes avec réserve',n('Couvert avec réserve'),'','simulation ou point à confirmer')
     +xkpi('Manquantes','<span style="color:'+(n('Manquant')?'var(--danger)':'var(--ok)')+'">'+n('Manquant')+'</span>','','écran absent ou sans donnée'))
   +xnote('Chaque ligne est <b>contrôlée en direct</b> : l\'écran existe-t-il, est-il dans le menu, contient-il des données de démonstration ? Les <b>réserves</b> signalent ce que la maquette simule ou ce que le cahier donne comme « à confirmer » ou « à étudier ».','i')
   +'<div style="display:flex;gap:10px;align-items:center;margin:14px 0"><span class="mini">Afficher</span>'+xsel(['Tous','Couvert','Couvert avec réserve','Manquant'],f,"X.couvF=this.value;render()",'210px')+'</div>'
   +xtable(['§','Exigence du cahier et réserve','>Données','Menu','Statut',''],vis.map(x=>[
      '<b>'+x.s+'</b>','<b>'+esc(x.t)+'</b><div class="mini" style="margin-top:2px">'+esc(x.r)+'</div>'
        +(x.note?'<div style="margin-top:4px;font-size:12px;color:var(--ink-2)">'+esc(x.note)+'</div>':''),
      F(x.n)+'<div class="mini">'+esc(x.u)+'</div>',x.menu?'✔':'—',xb(x.st,cl[x.st]),
      x.st!=='Manquant'?'<button class="b b-s b-sm" onclick="go(\''+x.r+'\')">Ouvrir</button>':'']),
     '<span>'+vis.length+' exigence(s) affichée(s)</span>');
},{sub:'Comparaison des exigences du document « Softshop – Fonctionnalités complémentaires » avec les écrans de la maquette'});
