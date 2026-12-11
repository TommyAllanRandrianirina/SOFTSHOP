/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — DONNÉES DE DÉMONSTRATION
   Chaque objet reproduit les colonnes réelles des tables cibles.
   ══════════════════════════════════════════════════════════════════ */

const F = n => new Intl.NumberFormat('fr-FR').format(Math.round(n));
const FQ = n => new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2}).format(n);
/* Montant écrit comme les libellés figés de la maquette : espace ordinaire
   entre les milliers et vrai signe moins (U+2212). Sert aux totaux qui
   remplacent un texte figé, pour un rendu identique par défaut. */
const FS = n => (Math.round(n)<0?'−':'')+F(Math.abs(n)).replace(/[  ]/g,' ');
/* Lecture d'un montant saisi : « 1 000 000 », « −2 500 », « 12,5 ». */
const NUM = v => { const s=String(v==null?'':v).replace(/[\s  ]/g,'').replace('−','-').replace(',','.');
  return s===''||s==='-'?NaN:Number(s); };

const PERMS = {
  CAISSIER:['CAISSE_OUVERTURE','CAISSE_FERMETURE_TEMP','CAISSE_MOUVEMENT','VENTE_CREATION','STOCK_CONSULTATION','CATALOGUE_CONSULTATION','TIERS_CONSULTATION'],
  RESP_CAISSE:['CAISSE_OUVERTURE','CAISSE_FERMETURE_TEMP','CAISSE_FERMETURE_DEF','CAISSE_MOUVEMENT','CAISSE_CONTROLE','VENTE_CREATION','VENTE_ANNULATION','VENTE_RETOUR','VENTE_REMISE_EXCEPTION','STOCK_CONSULTATION','REGLEMENT_GESTION','CATALOGUE_CONSULTATION','TIERS_CONSULTATION','RAPPORTS_CONSULTATION'],
  VENDEUR:['VENTE_CREATION','VENTE_RETOUR','STOCK_CONSULTATION','DOCUMENTS_VENTE_GESTION','REGLEMENT_GESTION','CATALOGUE_CONSULTATION','TIERS_CONSULTATION','TIERS_GESTION'],
  ACHETEUR:['STOCK_CONSULTATION','STOCK_GESTION','DOCUMENTS_ACHAT_GESTION','REGLEMENT_GESTION','CATALOGUE_CONSULTATION','TIERS_CONSULTATION','TIERS_GESTION'],
  GEST_STOCK:['STOCK_CONSULTATION','STOCK_GESTION','STOCK_INVENTAIRE_VALIDATION','CATALOGUE_CONSULTATION','CATALOGUE_GESTION','TIERS_CONSULTATION'],
  COMPTABLE:['COMPTA_CONSULTATION','COMPTA_SAISIE','COMPTA_CLOTURE','RAPPORTS_CONSULTATION','TIERS_CONSULTATION','CATALOGUE_CONSULTATION','STOCK_CONSULTATION','REGLEMENT_GESTION'],
  GERANT:['CAISSE_OUVERTURE','CAISSE_FERMETURE_TEMP','CAISSE_FERMETURE_DEF','CAISSE_MOUVEMENT','CAISSE_CONTROLE','VENTE_CREATION','VENTE_ANNULATION','VENTE_RETOUR','VENTE_REMISE_EXCEPTION','STOCK_CONSULTATION','STOCK_GESTION','STOCK_INVENTAIRE_VALIDATION','DOCUMENTS_ACHAT_GESTION','DOCUMENTS_VENTE_GESTION','DOCUMENTS_ANNULATION','REGLEMENT_GESTION','CREDIT_DEROGATION','CATALOGUE_CONSULTATION','CATALOGUE_GESTION','TARIF_GESTION','TIERS_CONSULTATION','TIERS_GESTION','REFERENTIEL_GESTION','RAPPORTS_CONSULTATION','IMPORT_DONNEES','ADMIN_AUDIT','COMPTA_CONSULTATION'],
  ADMIN:'*'
};
const ROLES = {
  CAISSIER:{n:'Caissier',u:'Hery Rakoto',i:'HR',home:'/point-de-vente'},
  RESP_CAISSE:{n:'Responsable de caisse',u:'Fara Rasoa',i:'FR',home:'/tresorerie/sessions'},
  VENDEUR:{n:'Vendeur',u:'Tiana Randria',i:'TR',home:'/accueil'},
  ACHETEUR:{n:'Acheteur',u:'Naina Rabe',i:'NR',home:'/accueil'},
  GEST_STOCK:{n:'Gestionnaire de stock',u:'Lova Andry',i:'LA',home:'/stocks/reste-en-stock'},
  COMPTABLE:{n:'Comptable',u:'Mamy Rasolo',i:'MR',home:'/comptabilite/journaux'},
  GERANT:{n:'Gérant',u:'R. Andria',i:'RA',home:'/pilotage'},
  ADMIN:{n:'Administrateur',u:'Admin SOFTWELL',i:'AS',home:'/accueil'}
};

/* Accès par écran (Paramétrage › Profils et habilitations) : ACCES[profil][route] = true|false prime sur la permission.
   ecranAutorise() est l'unique règle : menu latéral, accès direct à une route et écran des profils l'appellent. */
const ACCES = {};
const ecranAutorise = (role, route, perm) => { const o=(ACCES[role]||{})[route];
  return o!=null ? o : (!perm || PERMS[role]==='*' || PERMS[role].includes(perm)); };

const DB = {
  societe:'SOFTMARKET SARL', site:'Analakely', depot:'DEP-VENTE',
  session:{num:'SES-2026-000412',etat:1,ouverte:'3 h 12',fond:200000,caisse:'Caisse 1'},
  articles:[
    {r:'ART-00412',d:'Riz Makalioka 25 kg',c:'Épicerie',u:'SAC',pv:118000,cmup:96500,q:42,s:20,tva:20},
    {r:'ART-00087',d:'Huile Soavita 5 L',c:'Épicerie',u:'U',pv:34500,cmup:28200,q:8,s:25,tva:20},
    {r:'ART-01230',d:'Savon Sunlight 250 g',c:'Hygiène',u:'U',pv:2400,cmup:1750,q:340,s:100,tva:20},
    {r:'ART-00551',d:'Sucre roux 1 kg',c:'Épicerie',u:'U',pv:5600,cmup:4300,q:0,s:60,tva:20},
    {r:'ART-00920',d:'Café Dzama 500 g',c:'Boissons',u:'U',pv:18900,cmup:14100,q:76,s:30,tva:20},
    {r:'ART-01455',d:'Eau Cristalline 1,5 L',c:'Boissons',u:'U',pv:1800,cmup:1150,q:512,s:200,tva:20},
    {r:'ART-00733',d:'Lait concentré 397 g',c:'Épicerie',u:'U',pv:7200,cmup:5600,q:-4,s:40,tva:20},
    {r:'ART-02001',d:'Cahier 200 pages',c:'Papeterie',u:'U',pv:3400,cmup:2300,q:180,s:50,tva:20},
    {r:'ART-02110',d:'Stylo bille bleu',c:'Papeterie',u:'U',pv:900,cmup:520,q:1240,s:300,tva:20},
    {r:'ART-00300',d:'Bougie ménage x6',c:'Hygiène',u:'PAQ',pv:4100,cmup:2900,q:64,s:40,tva:20},
    {r:'SRV-00010',d:'Livraison à domicile',c:'Services',u:'U',pv:15000,cmup:0,q:null,s:null,tva:20},
    {r:'ART-01780',d:'Farine de blé 1 kg',c:'Épicerie',u:'U',pv:4800,cmup:3600,q:96,s:50,tva:20}
  ],
  tiers:[
    {c:'CLI-000142',n:'BOUTIQUE TANA CENTRE',t:'C',tel:'034 12 345 67',enc:2340000,pl:5000000,r30:0,r60:840000,r90:0,rp:1500000},
    {c:'CLI-000087',n:'EPICERIE MAHAMASINA',t:'C',tel:'032 45 678 90',enc:4820000,pl:4000000,r30:1200000,r60:0,r90:2100000,rp:1520000},
    {c:'CLI-000311',n:'SUPERETTE IVANDRY',t:'C',tel:'033 22 111 44',enc:640000,pl:3000000,r30:640000,r60:0,r90:0,rp:0},
    {c:'CLI-000205',n:'RESTAURANT LE JARDIN',t:'C',tel:'034 88 999 12',enc:0,pl:2000000,r30:0,r60:0,r90:0,rp:0},
    {c:'FRN-000021',n:'GRANDS MOULINS DAKAR',t:'F',tel:'020 22 333 44',enc:8400000,pl:null,r30:0,r60:0,r90:0,rp:0},
    {c:'FRN-000045',n:'SOCIETE HUILERIE SOA',t:'F',tel:'020 22 777 88',enc:1250000,pl:null,r30:0,r60:0,r90:0,rp:0}
  ],
  docs:[
    {n:'FV-2026-000142',ty:'FV',tyl:'Facture',d:'12/08/2026',ec:'11/09/2026',t:'BOUTIQUE TANA CENTRE',tc:'CLI-000142',dep:'DEP-VENTE',ht:1377500,ttc:1653000,rr:1653000,e:2,el:'Validé',rel:0,cr:'T. Randria'},
    {n:'FV-2026-000141',ty:'FV',tyl:'Facture',d:'11/08/2026',ec:'26/08/2026',t:'EPICERIE MAHAMASINA',tc:'CLI-000087',dep:'DEP-VENTE',ht:2650000,ttc:3180000,rr:1520000,e:2,el:'Validé',rel:0,cr:'T. Randria'},
    {n:'FV-2026-000140',ty:'FV',tyl:'Facture',d:'09/08/2026',ec:'09/08/2026',t:'SUPERETTE IVANDRY',tc:'CLI-000311',dep:'DEP-VENTE',ht:533333,ttc:640000,rr:0,e:6,el:'Réglé',rel:0,cr:'T. Randria'},
    {n:'FV-2026-000139',ty:'FV',tyl:'Facture',d:'08/08/2026',ec:'07/09/2026',t:'RESTAURANT LE JARDIN',tc:'CLI-000205',dep:'DEP-VENTE',ht:920000,ttc:1104000,rr:0,e:6,el:'Réglé',rel:0,cr:'R. Andria'},
    {n:'BLV-2026-000318',ty:'BLV',tyl:'Bon de livraison',d:'12/08/2026',ec:null,t:'BOUTIQUE TANA CENTRE',tc:'CLI-000142',dep:'DEP-VENTE',ht:410000,ttc:492000,rr:0,e:3,el:'Partiel',rel:1,cr:'T. Randria'},
    {n:'DV-2026-000205',ty:'DV',tyl:'Devis',d:'10/08/2026',ec:null,t:'EPICERIE MAHAMASINA',tc:'CLI-000087',dep:'DEP-VENTE',ht:1840000,ttc:2208000,rr:0,e:2,el:'Validé',se:'Accepté',rel:0,cr:'T. Randria'},
    {n:'DV-2026-000204',ty:'DV',tyl:'Devis',d:'05/08/2026',ec:null,t:'SUPERETTE IVANDRY',tc:'CLI-000311',dep:'DEP-VENTE',ht:760000,ttc:912000,rr:0,e:2,el:'Validé',se:'En attente',rel:0,cr:'R. Andria'},
    {n:'FV-2026-000138',ty:'FV',tyl:'Facture',d:'02/08/2026',ec:'02/08/2026',t:'BOUTIQUE TANA CENTRE',tc:'CLI-000142',dep:'DEP-VENTE',ht:700000,ttc:840000,rr:840000,e:2,el:'Validé',rel:0,cr:'T. Randria'},
    {n:'FV-2026-000131',ty:'FV',tyl:'Facture',d:'18/05/2026',ec:'17/06/2026',t:'EPICERIE MAHAMASINA',tc:'CLI-000087',dep:'DEP-VENTE',ht:1750000,ttc:2100000,rr:2100000,e:2,el:'Validé',rel:0,cr:'T. Randria'}
  ],
  achats:[
    {n:'BC-2026-000089',ty:'BC',tyl:'Bon de commande',d:'06/08/2026',ec:null,t:'GRANDS MOULINS DAKAR',tc:'FRN-000021',dep:'DEP-RESERVE',ht:7000000,ttc:8400000,rr:0,e:3,el:'Partiel',rel:1,cr:'N. Rabe'},
    {n:'BRC-2026-000112',ty:'BRC',tyl:'Réception',d:'11/08/2026',ec:null,t:'GRANDS MOULINS DAKAR',tc:'FRN-000021',dep:'DEP-RESERVE',ht:4200000,ttc:5040000,rr:0,e:2,el:'Validé',rel:0,cr:'N. Rabe'},
    {n:'FA-2026-000076',ty:'FA',tyl:"Facture d'achat",d:'11/08/2026',ec:'10/09/2026',t:'SOCIETE HUILERIE SOA',tc:'FRN-000045',dep:null,ht:1041666,ttc:1250000,rr:1250000,e:2,el:'Validé',rel:0,cr:'N. Rabe'},
    {n:'DA-2026-000034',ty:'DA',tyl:"Demande d'achat",d:'12/08/2026',ec:null,t:null,tc:null,dep:'DEP-VENTE',ht:340000,ttc:408000,rr:0,e:1,el:'Brouillon',rel:0,cr:'L. Andry'}
  ],
  sessions:[
    {n:'SES-2026-000412',c:'Caisse 1',u:'Hery Rakoto',o:'14/08 06:48',f:null,fond:200000,enc:1284500,ec:null,e:1,el:'Ouverte'},
    {n:'SES-2026-000411',c:'Caisse 2',u:'Fara Rasoa',o:'13/08 07:02',f:'13/08 19:14',fond:150000,enc:2140000,ec:-2500,e:3,el:'Fermée'},
    {n:'SES-2026-000410',c:'Caisse 1',u:'Hery Rakoto',o:'13/08 06:55',f:'13/08 19:02',fond:200000,enc:1876000,ec:0,e:5,el:'Clôturée'},
    {n:'SES-2026-000409',c:'Caisse 2',u:'Fara Rasoa',o:'12/08 07:10',f:'12/08 18:58',fond:150000,enc:1654000,ec:-18000,e:4,el:'Contrôlée'}
  ],
  pieces:[
    {n:'VE-2026-08-0214',j:'VE',d:'12/08/2026',l:'BOUTIQUE TANA CENTRE - Facture FV-2026-000142',db:1653000,cr:1653000,s:2,sl:'Validée',o:'Vente'},
    {n:'CA-2026-08-0388',j:'CA',d:'13/08/2026',l:'Clôture session SES-2026-000410',db:2076000,cr:2076000,s:3,sl:'Clôturée',o:'Caisse'},
    {n:'AC-2026-08-0091',j:'AC',d:'11/08/2026',l:'SOCIETE HUILERIE SOA - Facture FA-2026-000076',db:1250000,cr:1250000,s:2,sl:'Validée',o:'Achat'},
    {n:'OD-2026-08-0012',j:'OD',d:'12/08/2026',l:'Régularisation écart de caisse',db:2500,cr:2500,s:1,sl:'Brouillon',o:'Manuel'}
  ],
  alertes:[
    {l:3,t:'Rupture de stock',m:'Sucre roux 1 kg — 0 en stock au dépôt Vente',a:'il y a 12 min',r:'/stocks/reste-en-stock',u:1},
    {l:3,t:'Facture échue non réglée',m:'FV-2026-000131 · EPICERIE MAHAMASINA · 2 100 000 Ar · 58 jours',a:'il y a 2 h',r:'/tiers/encours',u:1},
    {l:2,t:'Session fermée non contrôlée',m:'SES-2026-000411 · Caisse 2 · écart −2 500 Ar',a:'hier 19:14',r:'/tresorerie/controle',u:1},
    {l:2,t:'Articles sous seuil',m:'2 articles sont passés sous leur seuil minimal',a:'il y a 4 h',r:'/stocks/reste-en-stock',u:0},
    {l:2,t:'Dépassement de plafond',m:'EPICERIE MAHAMASINA · encours 4 820 000 / 4 000 000 Ar',a:'il y a 1 j',r:'/tiers/encours',u:0},
    {l:1,t:'Commande non réceptionnée',m:'BC-2026-000089 · réception attendue le 10/08',a:'il y a 2 j',r:'/achats/commandes',u:0}
  ],
  audit:[
    {d:'14/08/2026 09:12:04',u:'Fara Rasoa',p:'POS-02',ip:'192.168.1.42',mo:'TRESORERIE',a:'CORRECTION_ECART',e:'ECART_CAISSE',ref:'SES-2026-000411',c:3},
    {d:'14/08/2026 08:47:31',u:'Tiana Randria',p:'PC-VENTE-01',ip:'192.168.1.15',mo:'VENTES',a:'VALIDATION',e:'DOCUMENT',ref:'FV-2026-000142',c:2},
    {d:'14/08/2026 08:12:55',u:'R. Andria',p:'PC-DIR',ip:'192.168.1.2',mo:'CATALOGUE',a:'MODIFICATION_PRIX',e:'TARIF',ref:'ART-00412',c:2},
    {d:'13/08/2026 19:02:18',u:'Hery Rakoto',p:'POS-01',ip:'192.168.1.41',mo:'TRESORERIE',a:'CLOTURE',e:'SESSION_CAISSE',ref:'SES-2026-000410',c:3},
    {d:'13/08/2026 16:33:07',u:'Hery Rakoto',p:'POS-01',ip:'192.168.1.41',mo:'POINT_DE_VENTE',a:'ANNULATION',e:'TICKET',ref:'TK-2026-004821',c:3},
    {d:'13/08/2026 09:00:02',u:'Admin SOFTWELL',p:'SRV-APP',ip:'192.168.1.10',mo:'ADMINISTRATION',a:'MODIFICATION',e:'PROFIL',ref:'VENDEUR',c:3}
  ],
  ca:[8.2,7.4,9.1,10.3,9.8,11.2,12.4,10.9,11.8,13.1,12.2,14.6],
  caPrec:[7.1,6.8,7.9,8.4,8.9,9.2,10.1,9.4,9.9,10.8,10.2,11.4]
};
/* Mouvements d'espèces de la session ouverte (caisse.MouvementsEspeces) :
   le prélèvement de 11:24 affiché sur l'état de caisse. e = 1 pour une entrée. */
DB.mvtEsp = [{h:'11:24',e:0,mo:'Prélèvement',m:100000,u:'Hery Rakoto'}];

const PERM_LIST = [
  ['TRESORERIE',['CAISSE_OUVERTURE','CAISSE_FERMETURE_TEMP','CAISSE_FERMETURE_DEF','CAISSE_MOUVEMENT','CAISSE_CONTROLE']],
  ['POINT_DE_VENTE',['VENTE_CREATION','VENTE_ANNULATION','VENTE_RETOUR','VENTE_REMISE_EXCEPTION']],
  ['STOCKS',['STOCK_CONSULTATION','STOCK_GESTION','STOCK_INVENTAIRE_VALIDATION']],
  ['ACHATS / VENTES',['DOCUMENTS_ACHAT_GESTION','DOCUMENTS_VENTE_GESTION','DOCUMENTS_ANNULATION']],
  ['RÈGLEMENTS',['REGLEMENT_GESTION','CREDIT_DEROGATION']],
  ['CATALOGUE',['CATALOGUE_CONSULTATION','CATALOGUE_GESTION','TARIF_GESTION']],
  ['TIERS',['TIERS_CONSULTATION','TIERS_GESTION']],
  ['COMPTABILITÉ',['COMPTA_CONSULTATION','COMPTA_SAISIE','COMPTA_CLOTURE','COMPTA_PARAMETRAGE']],
  ['ADMINISTRATION',['REFERENTIEL_GESTION','RAPPORTS_CONSULTATION','IMPORT_DONNEES','ADMIN_UTILISATEURS','ADMIN_PARAMETRAGE','ADMIN_AUDIT']]
];

/* Libellés des permissions (matrice du chapitre 12.2). */
function PERM_LBL(p){
  const L={CAISSE_OUVERTURE:'Ouvrir une session de caisse',CAISSE_FERMETURE_TEMP:'Fermer temporairement une session',
  CAISSE_FERMETURE_DEF:'Fermer définitivement et clôturer',CAISSE_MOUVEMENT:"Saisir des mouvements d'espèces",
  CAISSE_CONTROLE:'Contrôler une caisse et corriger un écart',VENTE_CREATION:'Encaisser une vente au comptoir',
  VENTE_ANNULATION:'Annuler un ticket ou une vente',VENTE_RETOUR:'Enregistrer un retour et un remboursement',
  VENTE_REMISE_EXCEPTION:'Dépasser le plafond de remise',STOCK_CONSULTATION:'Consulter les stocks et leur valorisation',
  STOCK_GESTION:'Saisir entrées, sorties et transferts',STOCK_INVENTAIRE_VALIDATION:'Valider un inventaire',
  DOCUMENTS_ACHAT_GESTION:"Gérer les documents d'achat",DOCUMENTS_VENTE_GESTION:'Gérer les documents de vente',
  DOCUMENTS_ANNULATION:'Annuler ou supprimer un document validé',REGLEMENT_GESTION:'Enregistrer et modifier des règlements',
  CREDIT_DEROGATION:'Autoriser un dépassement de plafond client',CATALOGUE_CONSULTATION:'Consulter le catalogue et les tarifs',
  CATALOGUE_GESTION:'Créer et modifier articles et gammes',TARIF_GESTION:'Modifier les prix et les grilles tarifaires',
  TIERS_CONSULTATION:'Consulter les clients et fournisseurs',TIERS_GESTION:'Créer et modifier les tiers',
  REFERENTIEL_GESTION:'Gérer dépôts, sites, unités et modes de paiement',RAPPORTS_CONSULTATION:'Accéder au pilotage et aux rapports',
  IMPORT_DONNEES:'Réaliser un import de données',ADMIN_UTILISATEURS:'Gérer utilisateurs, profils et habilitations',
  ADMIN_PARAMETRAGE:'Modifier le paramétrage général et la société',ADMIN_AUDIT:"Consulter le journal d'audit",
  COMPTA_CONSULTATION:'Consulter journaux, grand livre et balance',COMPTA_SAISIE:'Saisir et valider des pièces comptables',
  COMPTA_CLOTURE:'Fermer une période et clôturer un exercice',COMPTA_PARAMETRAGE:'Paramétrer le plan comptable et les schémas'};
  return esc(L[p]||p);
}
