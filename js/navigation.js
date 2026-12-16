/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — NAVIGATION
   Icônes des onze domaines et arborescence du menu latéral.
   ══════════════════════════════════════════════════════════════════ */

const IC = {
  accueil:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  pilotage:'<path d="M3 3v18h18"/><path d="m7 14 3.5-4 3 3L20 7"/>',
  pos:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M7 20h10"/><path d="M7 8h6"/>',
  achats:'<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12h11L21 7H6"/>',
  ventes:'<path d="m3 12 9-9 9 9-9 9z"/><circle cx="12" cy="12" r="2.5"/>',
  stocks:'<path d="M3 8 12 3l9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5"/><path d="M12 13v8"/>',
  treso:'<rect x="2" y="6" width="20" height="13" rx="2"/><path d="M2 10h20"/><circle cx="17" cy="15" r="1.5"/>',
  tiers:'<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-3.5 3-6 7-6s7 2.5 7 6"/><path d="M17 8.5a3 3 0 1 0 0-5"/>',
  cata:'<path d="M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2z"/><path d="M9 3v18"/>',
  compta:'<path d="M12 3v18"/><path d="M5 7h14"/><path d="m5 7-3 7h6z"/><path d="m19 7-3 7h6z"/>',
  param:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'
};
const NAV = [
  {id:'accueil',lb:'Accueil',ic:'accueil',dc:'--d-accueil',r:'/accueil',perm:null,sub:[
    ['Poste de travail','/accueil'],['À traiter','/accueil/a-traiter']]},
  {id:'pilotage',lb:'Pilotage',ic:'pilotage',dc:'--d-pilotage',r:'/pilotage',perm:'RAPPORTS_CONSULTATION',sub:[
    ["Synthèse d'activité",'/pilotage'],['Ventes et marges','/pilotage/ventes'],['Achats','/pilotage/achats'],
    ['Stocks et valorisation','/pilotage/stocks'],['Créances et encaissements','/pilotage/creances'],
    ['Comparaison des sites','/pilotage/sites'],['Bibliothèque de rapports','/pilotage/rapports']]},
  {id:'pos',lb:'Point de vente',ic:'pos',dc:'--d-pos',r:'/point-de-vente',perm:'VENTE_CREATION',sub:[
    ['Vente comptoir','/point-de-vente'],['Tickets du jour','/point-de-vente/tickets'],
    ['Ventes en attente','/point-de-vente/attente'],['Retour et remboursement','/point-de-vente/retour']]},
  {id:'achats',lb:'Achats',ic:'achats',dc:'--d-achats',r:'/achats/documents',perm:'DOCUMENTS_ACHAT_GESTION',sub:[
    ["Demandes d'achat",'/achats/demandes-achat'],['Bons de commande','/achats/commandes'],
    ['Réceptions','/achats/receptions'],['Bons de retour','/achats/retours'],["Factures d'achat",'/achats/factures'],
    ['Tous les documents','/achats/documents'],['Règlements fournisseurs','/achats/reglements']]},
  {id:'ventes',lb:'Ventes',ic:'ventes',dc:'--d-ventes',r:'/ventes/documents',perm:'DOCUMENTS_VENTE_GESTION',sub:[
    ['Devis','/ventes/devis'],['Commandes clients','/ventes/commandes'],['Bons de livraison','/ventes/bons-livraison'],
    ['Factures','/ventes/factures'],['Factures de retour','/ventes/retours'],["Factures d'avoir",'/ventes/avoirs'],
    ['Règlements clients','/ventes/reglements'],['Tous les documents','/ventes/documents']]},
  {id:'stocks',lb:'Stocks',ic:'stocks',dc:'--d-stocks',r:'/stocks/reste-en-stock',perm:'STOCK_CONSULTATION',sub:[
    ['Reste en stock','/stocks/reste-en-stock'],['Entrées','/stocks/entrees'],['Sorties','/stocks/sorties'],
    ['Transferts','/stocks/transferts'],['Réévaluation','/stocks/reevaluation'],
    ["Campagnes d'inventaire",'/stocks/inventaires'],['Seuils et réappro.','/stocks/seuils']]},
  {id:'treso',lb:'Trésorerie',ic:'treso',dc:'--d-treso',r:'/tresorerie/sessions',perm:'CAISSE_OUVERTURE',sub:[
    ['Sessions de caisse','/tresorerie/sessions'],['État de caisse','/tresorerie/etat-de-caisse'],
    ["Mouvements d'espèces",'/tresorerie/mouvements'],['Contrôle de caisse','/tresorerie/controle'],
    ['Fermeture de caisse','/tresorerie/fermeture'],['Clôture de caisse','/tresorerie/cloture'],
    ['Journal de caisse','/tresorerie/journal'],['Comptes de trésorerie','/tresorerie/comptes'],
    ['Remises en banque','/tresorerie/remises']]},
  {id:'tiers',lb:'Tiers',ic:'tiers',dc:'--d-tiers',r:'/tiers/clients',perm:'TIERS_CONSULTATION',sub:[
    ['Clients','/tiers/clients'],['Fournisseurs','/tiers/fournisseurs'],
    ['Encours et impayés','/tiers/encours'],['Relances','/tiers/relances']]},
  {id:'cata',lb:'Catalogue',ic:'cata',dc:'--d-cata',r:'/catalogue/articles',perm:'CATALOGUE_CONSULTATION',sub:[
    ['Articles','/catalogue/articles'],['Tarifs','/catalogue/tarifs'],["Historique des prix d'achat","/catalogue/historique-achats"],['Gammes','/catalogue/gammes'],
    ['Catégories','/catalogue/categories'],['Unités','/catalogue/unites'],['Promotions','/catalogue/promotions'],['Étiquettes','/catalogue/etiquettes']]},
  {id:'compta',lb:'Comptabilité',ic:'compta',dc:'--d-compta',r:'/comptabilite/journaux',perm:'COMPTA_CONSULTATION',sub:[
    ['Journaux','/comptabilite/journaux'],['Plan comptable','/comptabilite/plan-comptable'],['Catégories comptables','/comptabilite/categories-comptables'],
      ['Codes Taxe','/comptabilite/codes-taxe'],['Devises','/comptabilite/devises']
    ]},
  {id:'param',lb:'Paramétrage',ic:'param',dc:'--d-param',r:'/parametrage/utilisateurs',perm:'REFERENTIEL_GESTION',sub:[
    ['Société','/parametrage/societe'],['Projets','/parametrage/projets'],['Site','/parametrage/sites'],['Dépôts','/parametrage/depots'],
    ['Caisses','/parametrage/caisses'],['Utilisateurs','/parametrage/utilisateurs'],
    ['Profils et habilitations','/parametrage/profils'],['Modes de paiement','/parametrage/modes-paiement'],
    ['Numérotation','/parametrage/numerotation'],['Validité','/parametrage/validite'],['Imports Excel','/parametrage/imports'],
    ["Journal d'audit",'/parametrage/audit'],['Licence','/parametrage/licence'],['Modules','/parametrage/modules'],
    ['Base de données','/parametrage/base-donnees']]}
];
