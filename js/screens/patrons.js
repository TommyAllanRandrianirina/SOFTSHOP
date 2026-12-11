/* ══════════════════════════════════════════════════════════════════
   SOFTSHOP 2.0 — ÉCRANS — PATRONS
   Écrans dont le rendu suit un patron du chapitre 4 de la maquette fonctionnelle.
   ══════════════════════════════════════════════════════════════════ */

/* ─── Écrans encore à spécifier (patron connu) ───────────────────── */
function stub(t,bc,patron,tables,perm){
  return {t:t,perm:perm,bc:bc,sub:()=>'Patron « '+patron+' » — spécification au chapitre 4 de la maquette',
    r(){return '<div class="tw"><div class="empty">'
      +'<svg class="ei" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>'
      +'<h4>'+esc(t)+'</h4>'
      +'<p>Cet écran suit intégralement le patron <b>'+esc(patron)+'</b> décrit au chapitre 4 de la maquette fonctionnelle : '
      +'colonnes, filtres, actions de ligne, états et messages y sont normalisés.</p>'
      +'<p style="font-family:var(--mono);font-size:12px;color:var(--ink-3)">Tables : '+esc(tables)+'</p>'
      +'<div class="ea"><button class="b b-s" onclick="go(\'/accueil\')">Retour au poste de travail</button></div>'
      +'</div></div>';}};
}
[['/pilotage/ventes','Ventes et marges',['Pilotage','Ventes et marges'],'Tableau de bord','doc.DocumentLignes · columnstore','RAPPORTS_CONSULTATION'],
 ['/pilotage/achats','Achats',['Pilotage','Achats'],'Tableau de bord','doc.Documents · tiers.Fournisseurs','RAPPORTS_CONSULTATION'],
 ['/pilotage/stocks','Stocks et valorisation',['Pilotage','Stocks'],'Tableau de bord','stock.Stocks · stock.MouvementsStock','RAPPORTS_CONSULTATION'],
 ['/pilotage/creances','Créances et encaissements',['Pilotage','Créances'],'Tableau de bord','regl.vw_BalanceAgee','RAPPORTS_CONSULTATION'],
 ['/pilotage/sites','Comparaison des sites',['Pilotage','Sites'],'Tableau de bord','doc.Documents · caisse.SessionsCaisse','RAPPORTS_CONSULTATION'],
 ['/pilotage/rapports','Bibliothèque de rapports',['Pilotage','Rapports'],'Liste','sys_.Rapports · sys_.RapportsCriteresMemorises','RAPPORTS_CONSULTATION'],
 ['/point-de-vente/tickets','Tickets du jour',['Point de vente','Tickets du jour'],'Liste','doc.Documents · regl.Reglements','VENTE_CREATION'],
 ['/point-de-vente/attente','Ventes en attente',['Point de vente','Ventes en attente'],'Liste','doc.Documents (EnAttente = 1)','VENTE_CREATION'],
 ['/point-de-vente/retour','Retour et remboursement',['Point de vente','Retour'],'Formulaire document','doc.DocumentLiens · stock.MouvementsStock','VENTE_RETOUR'],
 ['/achats/retours','Bons de retour',['Achats','Bons de retour'],'Liste','doc.Documents','DOCUMENTS_ACHAT_GESTION'],
 ['/achats/reglements','Règlements fournisseurs',['Achats','Règlements'],'Liste','regl.Reglements','REGLEMENT_GESTION'],
 ['/ventes/commandes','Commandes clients',['Ventes','Commandes clients'],'Liste','doc.Documents (type BCV — ajout MAQ-01)','DOCUMENTS_VENTE_GESTION'],
 ['/ventes/factures-retour','Factures de retour',['Ventes','Factures de retour'],'Liste','doc.Documents · regl.ImputationsAvoir','DOCUMENTS_VENTE_GESTION'],
 ['/ventes/reglements','Règlements clients',['Ventes','Règlements'],'Liste','regl.Reglements · ReglementAffectations','REGLEMENT_GESTION'],
 ['/stocks/entrees','Entrées de stock',['Stocks','Entrées'],'Liste','doc.Documents (type ENT) · stock.MouvementsStock','STOCK_GESTION'],
 ['/stocks/sorties','Sorties de stock',['Stocks','Sorties'],'Liste','doc.Documents (type SOR) · ref.Motifs','STOCK_GESTION'],
 ['/stocks/transferts','Transferts',['Stocks','Transferts'],'Liste','doc.Documents (type BT) · état en transit','STOCK_GESTION'],
 ['/stocks/inventaires',"Campagnes d'inventaire",['Stocks','Inventaires'],'Liste + Assistant','stock.Inventaires · InventaireLignes · InventaireComptages','STOCK_CONSULTATION'],
 ['/stocks/seuils','Seuils et réapprovisionnement',['Stocks','Seuils'],'Liste','stock.SeuilsStock','STOCK_CONSULTATION'],
 ['/tresorerie/mouvements',"Mouvements d'espèces",['Trésorerie','Mouvements'],'Liste','caisse.MouvementsEspeces · ref.Motifs','CAISSE_MOUVEMENT'],
 ['/tresorerie/controle','Contrôle de caisse',['Trésorerie','Contrôle'],'Liste + Formulaire','caisse.SessionComptages','CAISSE_CONTROLE'],
 ['/tresorerie/journal','Journal de caisse',['Trésorerie','Journal'],'Liste','caisse.vw_EtatCaisse','CAISSE_OUVERTURE'],
 ['/tresorerie/comptes','Comptes de trésorerie',['Trésorerie','Comptes'],'Référentiel','ref.ComptesTresorerie (ajout MAQ-07)','CAISSE_OUVERTURE'],
 ['/tresorerie/remises','Remises en banque',['Trésorerie','Remises'],'Assistant','caisse.RemisesEnBanque (ajout MAQ-07)','CAISSE_OUVERTURE'],
 ['/tiers/clients','Clients',['Tiers','Clients'],'Liste + Fiche 360°','tiers.Tiers · tiers.Clients','TIERS_CONSULTATION'],
 ['/tiers/fournisseurs','Fournisseurs',['Tiers','Fournisseurs'],'Liste + Fiche 360°','tiers.Tiers · tiers.Fournisseurs','TIERS_CONSULTATION'],
 ['/tiers/relances','Relances',['Tiers','Relances'],'Liste','regl.Relances · RelanceLignes','TIERS_CONSULTATION'],
 ['/catalogue/tarifs','Tarifs',['Catalogue','Tarifs'],'Liste','cata.Tarifs · cata.TarifLignes','TARIF_GESTION'],
 ['/catalogue/gammes','Gammes',['Catalogue','Gammes'],'Référentiel','cata.Gammes · cata.GammeValeurs','CATALOGUE_CONSULTATION'],
 ['/catalogue/categories','Catégories',['Catalogue','Catégories'],'Référentiel','cata.Categories (chemin matérialisé)','CATALOGUE_CONSULTATION'],
 ['/catalogue/unites','Unités',['Catalogue','Unités'],'Référentiel','ref.Unites','CATALOGUE_CONSULTATION'],
 ['/catalogue/promotions','Promotions',['Catalogue','Promotions'],'Liste','cata.Promotions (ajout MAQ-08)','TARIF_GESTION'],
 ['/comptabilite/grand-livre','Grand livre',['Comptabilité','Grand livre'],'Liste','compta.vw_GrandLivre','COMPTA_CONSULTATION'],
 ['/comptabilite/lettrage','Lettrage',['Comptabilité','Lettrage'],'Liste','compta.Lettrages · EcritureLignes','COMPTA_SAISIE'],
 ['/comptabilite/plan-comptable','Plan comptable',['Comptabilité','Plan comptable'],'Référentiel','compta.Comptes · PlansComptables','COMPTA_PARAMETRAGE'],
 ['/comptabilite/journaux','Journaux',['Comptabilité','Journaux'],'Référentiel','compta.Journaux','COMPTA_PARAMETRAGE'],
 ['/comptabilite/exercices','Exercices et périodes',['Comptabilité','Exercices'],'Référentiel','compta.Exercices · compta.Periodes','COMPTA_CLOTURE'],
 ['/comptabilite/taxes','Déclarations de taxes',['Comptabilité','Taxes'],'Liste','compta.DeclarationsTaxes','COMPTA_CONSULTATION'],
 ['/comptabilite/cloture','Clôture',['Comptabilité','Clôture'],'Assistant','compta.Periodes · OperationsCloture','COMPTA_CLOTURE'],
 ['/parametrage/societe','Société',['Paramétrage','Société'],'Formulaire','ref.Societes · ref.SocieteLogos','ADMIN_PARAMETRAGE'],
 ['/parametrage/sites','Site',['Paramétrage','Site'],'Référentiel','ref.Sites','REFERENTIEL_GESTION'],
 ['/parametrage/depots','Dépôts',['Paramétrage','Dépôts'],'Référentiel','ref.Depots','REFERENTIEL_GESTION'],
 ['/parametrage/caisses','Caisses',['Paramétrage','Caisses'],'Référentiel','ref.Caisses','REFERENTIEL_GESTION'],
 ['/parametrage/utilisateurs','Utilisateurs',['Paramétrage','Utilisateurs'],'Liste','secu.Utilisateurs · UtilisateurProfils · UtilisateurSites','ADMIN_UTILISATEURS'],
 ['/parametrage/modes-paiement','Modes de paiement',['Paramétrage','Modes de paiement'],'Référentiel','ref.ModesPaiement','REFERENTIEL_GESTION'],
 ['/parametrage/numerotation','Numérotation des pièces',['Paramétrage','Numérotation'],'Référentiel','ref.Numerotations · NumerotationCompteurs','REFERENTIEL_GESTION'],
 ['/parametrage/imports','Imports Excel',['Paramétrage','Imports'],'Assistant','sys_.Imports · sys_.ImportLignes','IMPORT_DONNEES'],
 ['/parametrage/licence','Licence',['Paramétrage','Licence'],'Formulaire','secu.Licences · LicenceProduits','REFERENTIEL_GESTION'],
 ['/parametrage/modules','Modules',['Paramétrage','Modules'],'Référentiel','sys_.Modules · sys_.ModulesSocietes','ADMIN_PARAMETRAGE']
].forEach(s=>{SCR[s[0]]=stub(s[1],s[2],s[3],s[4],s[5]);});
