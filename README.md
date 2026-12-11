# Maquette SoftShop 2.0

Reproduction de la maquette fonctionnelle **SoftShop 2.0** (charte graphique « Kajy »), découpée en
fichiers HTML, CSS et JavaScript. Elle reprend à l'identique la maquette de référence
`D:\Projet\SoftShop\maquette\index.html` et y ajoute ce que la maquette fonctionnelle
(`D:\Projet\SoftShop\docs\MAQUETTE_FONCTIONNELLE_SoftShop_2.0.md`) prévoit sans que la référence le réalise :
filtres et recherche réels, validation des formulaires, raccourcis clavier, adaptation tablette et téléphone.

Aucun serveur, aucune installation, aucune compilation, aucune bibliothèque.

## Ouvrir

Double-cliquez sur **`index.html`**. La page fonctionne depuis le disque (`file://`) dans Edge, Chrome et
Firefox récents.

Les trois polices de la charte (Space Grotesk, Inter, IBM Plex Mono) viennent de Google Fonts, comme dans la
référence : sans connexion, la page reste utilisable avec les polices système déclarées en repli.

Les données sont en mémoire : recharger la page remet la maquette dans son état d'origine.

## Mode d'emploi

- **Bandeau « Maquette »** (tout en haut) :
  - **Profil** : change d'utilisateur. Le menu, l'écran de démarrage et les actions s'adaptent aux
    permissions (Caissier, Responsable de caisse, Vendeur, Acheteur, Gestionnaire de stock, Comptable,
    Gérant, Administrateur).
  - **État** : affiche l'écran courant en chargement, sans donnée ou en erreur.
  - **Thème** : bascule clair ou sombre.
  - **Replier le menu** : réduit la barre latérale à ses icônes.
  - **Dossier base de données** : ouvre `conception-bdd.html`, le dossier de conception livré avec la référence.
- **Ctrl+K** : recherche globale. ↑ ↓ pour choisir, Entrée pour ouvrir, Échap pour fermer.
- **Point de vente** (menu ou profil Caissier) : écran plein cadre. F2 client, F3 recherche, F4 remise de ligne,
  F5 remise globale, F6 mise en attente, F7 reprise d'un panier, F8 encaissement, Échap pour quitter.
- **Modales** : Échap ou la croix ferme, Ctrl+Entrée valide, la touche Tab reste dans la modale.
- **Pièce comptable** : Ctrl+S enregistre le brouillon.

## Organisation

```
Maquette_SoftShop\
├── index.html              point d'entrée : bandeau, en-tête, barre latérale, zones de rendu
├── conception-bdd.html     dossier base de données de la référence, repris tel quel (page autonome)
├── css\                    chargées dans cet ordre, chacune complète les précédentes
│   ├── theme.css           réinitialisation, jetons de couleur clair / sombre, typographie
│   ├── shell.css           bandeau de maquette, en-tête, barre latérale, fil d'Ariane, barre de suivi
│   ├── components.css      boutons, pastilles, cartes, tableaux, filtres, champs, états, modales, alertes, palette
│   ├── pos.css             point de vente
│   ├── complements.css     composants des interactions ajoutées (menu des filtres, erreurs hors champ…)
│   └── responsive.css      tablette et téléphone (§12)
├── js\                     scripts classiques, chargés dans l'ordre de leurs dépendances
│   ├── data.js             données de démonstration, profils et permissions, formats de montant
│   ├── navigation.js       icônes et arborescence des onze domaines
│   ├── core.js             état de l'application, permissions, navigation, notifications
│   ├── fragments.js        pastilles, états d'écran, pagination, graphiques, champs de formulaire
│   ├── filters.js          recherche et pastilles de filtre des listes
│   ├── validation.js       validation des formulaires et règles de chaque modale
│   ├── screens\            un fichier par domaine : accueil, pilotage, documents, stocks, trésorerie,
│   │                       tiers, catalogue, comptabilité, paramétrage, patrons (écrans d'attente)
│   ├── modals.js           les 28 modales
│   ├── overlay.js          panneau d'alertes, tiroir de filtres, modale courante, recherche globale
│   ├── pos.js              point de vente
│   ├── responsive.js       tiroir de navigation, barre inférieure, tableaux en cartes
│   └── app.js              rendu de l'écran courant, raccourcis clavier, démarrage
├── assets\
│   ├── images\softshop.png logo SoftShop (fourni avec la référence)
│   └── icons\              icône d'onglet et icône d'écran d'accueil, tirées du logo
└── verification\           outils facultatifs de contrôle (voir « Vérification »)
```

Les icônes de l'interface sont des tracés SVG intégrés au code (`js/navigation.js` et les écrans), comme
dans la référence : elles prennent ainsi la couleur du thème et du domaine.

Les scripts sont classiques et non des modules ES, qui sont refusés en `file://`. Ils partagent la portée
globale ; les gestionnaires `onclick` produits par les écrans appellent ces fonctions globales.

## Fidélité à la référence

Sur ordinateur (1024 px et plus), le rendu est **identique au pixel près** à la référence : 171 scénarios
comparés automatiquement — chaque écran, les états chargement / vide / erreur, les huit profils, toutes les
modales, le point de vente, la recherche globale, le panneau d'alertes, le menu replié, le thème sombre —
à 1280, 1440 et 1920 px de large, en thème clair et sombre. Seul le point de vente diffère entre 1024 et
1100 px, volontairement (voir « Écarts assumés »).

Les ajouts n'apparaissent qu'à l'usage (un filtre choisi, un champ en erreur…) ou sous 1024 px.

## Ce qui fonctionne

**Listes** (factures, devis, bons, réceptions, stock, sessions, encours, articles, journal, balance, audit)
- Recherche libre en direct, sans tenir compte des accents ; sur les documents, elle couvre aussi le contenu
  des lignes.
- Pastilles de filtre : les pastilles « oui / non » filtrent (Avec reliquat, En rupture, Quantité négative,
  En stock, Actifs, Encours > 0, Dépassement de plafond, Comptes mouvementés seulement) ; les pastilles à
  valeurs ouvrent un menu des valeurs présentes, avec leur effectif.
- « Réinitialiser les filtres », état « Aucun résultat pour ces critères », compteurs et totaux recalculés.
- Filtres conservés par écran pendant la session.
- Encours : chaque tranche de la balance âgée filtre le tableau.
- Sélection multiple et actions de masse ; configuration des colonnes (afficher, masquer, glisser pour
  réordonner), conservée par écran et par profil.
- Export : le format CSV télécharge réellement la liste affichée (filtres, colonnes, sélection).

**Formulaires** — validation au moment de valider : message sous le champ, champ encadré, focus sur le
premier champ en erreur, résumé au-delà de trois erreurs. Les règles reprennent le catalogue des modales
(§6) : champs obligatoires, dates jj/mm/aaaa, doublon de nom ou de téléphone d'un client, format des
adresses de courriel, quantité positive et inférieure au stock ou à la quantité restante, dépôts source et
destination différents, somme des modes de paiement égale aux imputations, rétention de trois ans et saisie
« PURGER » pour la purge du journal, code de profil unique.

**Point de vente** — recherche et lecture de code-barres (Entrée ajoute l'article trouvé), refus d'un article
en rupture, paniers mis en attente et repris, client créé et sélectionné, encaissement avec monnaie rendue
calculée et refus d'un montant insuffisant (POS-08), vente à crédit liée à un client, compteurs de la barre
d'état.

**Trésorerie et comptabilité** — fermeture de session en trois étapes avec écarts recalculés en direct et
justification exigée au-delà de 1 000 Ar (RG-18) ; mouvement d'espèces qui met à jour l'état de caisse ;
depuis une facture, règlement limité à ses propres échéances ; dans « Règlements clients », sélection du
client, consultation de l'historique et saisie d'un règlement imputé ou non imputé ; pièce comptable dont
la suppression d'une ligne rend le bouton Valider inactif tant que l'écart n'est pas nul.

**Autres actions** — mouvement de stock (entrée ou sortie pré-remplie depuis la ligne), seuil, création et
modification d'article, désactivation d'article, profils et permissions modifiables (le menu du profil
change aussitôt), création et duplication de profil, alertes lues ou mises en sommeil, notifications
« Annuler » réellement réversibles, écran de chaque document ouvert depuis une liste.

## Fonctionnalités complémentaires (document « Softshop – Fonctionnalités complémentaires »)

Cinq modules chargés dans `index.html` après `responsive.js` et avant `app.js` (dossier `js\ext\`) ajoutent
les écrans du document de fonctionnalités complémentaires, avec données de démonstration et parcours actifs.
Ils apparaissent dans le menu sous les domaines existants (nouveaux domaines **Production** et **Logistique**).

| Fichier | Contenu | Sections du document |
|---|---|---|
| `ext-core.js` | socle (état `X`, aides de rendu), menus ajoutés, dépôts et stock par dépôt, 4 alertes ajoutées | 7 |
| `ext-prod-stock.js` | nomenclatures, ordres et bons de fabrication ; stock réel / théorique / réservé ; réservations ; dépôts et emplacements ; historique des mouvements ; inventaire à date ; seuils et réapprovisionnement ; transferts entre dépôts ; entrées/sorties avec référence ; réception sur bon de commande ; reliquats | 1.1, 2.5, 3.1 à 3.9, 4.1, 6 |
| `ext-logistique.js` | planning et répartition par période, circuits et optimisation d'itinéraire, picking et départ camion, validation sécurité, suivi des livraisons, encaissements livreurs, recouvrement, véhicules, collaborateurs et fonctions | 4.2, 5.1 à 5.9 |
| `ext-ventes.js` | fidélité par points, commissions, tarifs et remises (hiérarchie), multi-échéances, devises et cours, GPS client, commande mobile hors connexion, portail client et vente en ligne, encaissements par canal | 2.1 à 2.4, 2.6 à 2.9, 10 |
| `ext-param.js` | libellés multilingues FR/MG/EN, codes-barres prix/poids, QR codes, droits par dépôt, alertes et notifications, modèles de mise en page, traçabilité Mobile Money | 1.2 à 1.4, 3.3, 7, 8, 9 |
| `ext-donnees.js` | données de démonstration enrichies (8 articles, 5 clients, 14 livraisons, 5 tournées, transferts, réservations, encaissements, Mobile Money…), compléments de la fiche article (poids, volume, langues, publication en ligne) et écran **Accueil › Couverture du cahier** : 39 exigences du document contrôlées en direct (écran, menu, données, réserves) | toutes |
| `js/ext/ext-zones.js` | Zones géographiques de livraison (centre GPS + rayon), zone déterminée par la position du client, création d'un circuit depuis une zone |
| `js/ext/ext-dispatch.js` | Planification et suivi des itinéraires de livraison (carte, répartition automatique par chauffeur, frise horaire, application mobile chauffeur, partage, suivi en temps réel, preuve de livraison, SMS d'heure d'arrivée) |
| `js/ext/ext-wms.js` | Fonctions WMS de la Logistique : tableau de bord entrepôt, plan et emplacements, réception et rangement guidé, tâches et terminal RF, vagues de préparation (FEFO/FIFO, colisage, expédition), lots/DLC/traçabilité, inventaire tournant, réappro/ABC/slotting, retours clients |
| `js/ext/ext-pilotage.js` | 7 tableaux de bord Pilotage dynamiques (ventes et rentabilité, évolution du CA, représentants, groupes par dépôt, stocks et rotation, encaissement et créances, retours) avec filtres période / dépôt / représentant / groupe et simulateur d'activité |

### Modules ajoutés ensuite (octobre à novembre 2026)

Chargés dans l'ordre de `index.html`, entre `ext-core.js` et `app.js` :

| Fichier | Contenu |
|---|---|
| `ext-mrp.js` | Production : calcul des besoins nets (propositions de production et d'achat) |
| `ext-shop.js` | Étiquettes |
| `ext-compta.js` | Comptabilité : codes journaux et saisie du plan comptable, repris de SoftCompta |
| `ext-capacite.js` | Logistique : prévision de charge et automatisation des tâches répétitives |
| `ext-chargement.js` (+ `js/lib/qrcode.js`) | Chargement par vague, scan des QR des BL par le chauffeur, contrôle sécurité ; remplace l'écran d'`ext-logistique.js` |
| `ext-selfscan.js` | Panier client par scan en rayon, récupéré et encaissé au point de vente |
| `ext-caissier.js` | Identification du caissier avant la vente au comptoir ; portail du point de vente |
| `ext-tiers.js` | Clients et fournisseurs liés à SoftCompta (ou Shop autonome, rapprochement sans doublon) |
| `ext-lieux.js` | Plusieurs lieux de livraison par client, chacun avec sa position GPS |
| `ext-evol.js` | Évolutions 1 : modules et intégrations, tableaux par thème, commande téléphone, caisse mobile, mode hors ligne, FLEET |
| `ext-evol2.js` | Évolutions 2 : interopérabilité SoftFleet, liaison des tiers, transferts et transbordement, achats import, tâches d'équipe, OCR, assistant SHOPIA |
| `ext-flotte.js` | Véhicules et conducteurs, en mode « lié à FLEET » ou « autonome » |
| `ext-inventaire.js` | Campagnes d'inventaire (Brouillon → Planifiée → En cours → Terminée → Validée), comptage scan + quantité, inventaire à date |
| `ext-stock-docs.js` | Entrées et sorties de stock en documents multi-lignes, validation, annulation, approbation au-delà du seuil |
| `ext-stock-fusion.js` | Réapprovisionnement par dépôt, réservations honorées (FEFO), lots, reste en stock, compléments de la fiche article |
| `ext-stock-valo.js` | Valorisation au CMUP par dépôt et gestion des lots |
| `ext-pdv-tickets.js` | Point de vente › Tickets du jour |
| `ext-tresorerie.js` | Trésorerie : mouvements d'espèces, contrôle, fermeture, clôture, journal de caisse |
| `ext-catalogue-plus.js` | Catalogue : gammes, unités, promotions |
| `ext-ventes-plus.js` | Ventes : commandes clients, règlements clients (voir « Limites connues ») |
| `ext-achats-plus.js` | Achats : bons de retour, règlements fournisseurs |
| `ext-achats-da.js` | Demandes d'achat : liste et fiche |
| `ext-achats-da-plus.js` | Échéances fournisseurs et historique du cycle de vie des demandes d'achat |

Les écrans ajoutés respectent les permissions, les états (chargement, vide, erreur) et la charte existante.
Le rendu des écrans d'origine n'est pas modifié ; les 4 alertes ajoutées portent la liste du centre d'alertes
de 6 à 10 éléments (`verification\tester-interactions.js` a été ajusté en conséquence).

## Tablette et téléphone

Selon le §12 de la maquette fonctionnelle :

- **768 à 1023 px (tablette)** : barre latérale en tiroir (bouton ☰), filtres regroupés dans un tiroir,
  formulaires sur une colonne, tableaux défilants avec la première colonne figée, zones tactiles d'au moins
  44 px.
- **Moins de 768 px (téléphone)** : barre inférieure à cinq entrées (Accueil, Tickets, Stock, Encours,
  Alertes), contexte société / site / dépôt sur une ligne défilante, tableaux en cartes empilées, modales
  ancrées en bas d'écran. La saisie de document, la comptabilité, le paramétrage et le point de vente
  affichent un message d'orientation vers un poste plus large.
- **Point de vente** : la tablette en est la cible principale ; la zone d'encaissement reste visible
  jusqu'à 768 px (resserrée, puis placée sous le panier).
- **Écrans complémentaires** (`js/ext`, mise en page en style en ligne) : adaptés sans modifier chaque
  écran, par la section « Améliorations responsive » de `css/responsive.css` et par `js/responsive.js` :
  - tout tableau qu'aucun conteneur ne fait défiler est habillé (`.tscroll`) et défile au lieu de déborder ;
  - grilles en ligne à 5-6 colonnes ramenées à 3 sur tablette, grilles de 3 colonnes et plus ramenées à 2
    sur téléphone ; grilles à colonnes fixes en pixels empilées (`g-pile`) ;
  - lignes flex sans retour passées à la ligne, longs libellés de bouton sur plusieurs lignes ;
  - étapes défilantes, fenêtres en ligne ancrées en bas d'écran, pied de page masqué sur téléphone.

## Écarts assumés par rapport à la référence

| Point | Référence | Reproduction |
|---|---|---|
| Point de vente entre 768 et 1100 px | zone d'encaissement masquée | conservée, pour encaisser sur tablette |
| Écran d'un document | toujours la facture FV-2026-000142 | le document demandé ; ses lignes ne sont détaillées que pour FV-2026-000142 |
| Fil d'Ariane | un niveau intermédiaire (« Factures ») ramène à l'accueil | il mène à l'écran du menu qui porte ce nom |
| Case « tout sélectionner » | coche tous les documents du domaine | coche les lignes affichées |
| Profil Administrateur choisi | non surligné dans la liste | surligné |
| Compteur d'alertes | affiche 0 | masqué quand tout est lu |
| Actions annoncées par une notification | pas d'effet | l'effet a lieu (voir « Ce qui fonctionne ») |

Les messages de validation, d'orientation et d'état des documents ont été rédigés pour la reproduction, dans
le vocabulaire de la référence.

## Limites connues

- **22 écrans « patron »** restent des pages d'attente (sur 49 au départ ; contrôle du 12/11/2026) ; leurs
  colonnes et champs sont décrits au chapitre 13 de la spécification :
  - Pilotage : Achats, Bibliothèque de rapports
  - Point de vente : Ventes en attente, Retour et remboursement
  - Ventes : Factures de retour
  - Stocks : Dépréciations
  - Trésorerie : Comptes de trésorerie, Remises en banque
  - Tiers : Relances
  - Comptabilité : Grand livre, Lettrage, Exercices et périodes, Déclarations de taxes, Clôture
  - Paramétrage : Société, Site, Dépôts, Caisses, Utilisateurs, Numérotation des pièces,
    Imports Excel, Licence
- **Commandes clients** (`ext-ventes-plus.js`) ne s'affichent pas : l'écran emploie des signatures de
  composants et des classes CSS qui ne correspondent pas au socle de la maquette. L'écran précédent reste affiché.
- `js/screens/catalogue_fixed.js` et `js/ext/ext-catalogue-plus.js.bak` sont des copies de travail, non
  chargées par la page.
- Les pastilles actives à l'ouverture (Ce mois, Août 2026, DEP-VENTE, Sous seuil, Exercice 2026,
  7 derniers jours, Critique) décrivent la requête de démonstration : les retirer ne fait pas apparaître
  d'autres données.
- Famille, Catégorie de client et Journal (balance) ne sont pas renseignés dans les données : ces filtres ne
  retiennent aucune ligne.
- Les indicateurs du pilotage sont figés : un filtre de site, de dépôt ou de vendeur est seulement confirmé.
- Les exports Tableur et PDF sont simulés ; seul le CSV produit un fichier.
- Entre 1024 et 1439 px, la barre latérale reste déployée comme dans la référence (le §12 la prévoit
  repliée en icônes ; le bouton « Replier le menu » le permet).

## Vérification

Le dossier `verification\` contient les trois outils utilisés pour contrôler la maquette. Ils ne sont pas
chargés par la page et demandent Node.js et Playwright, avec Edge ou Chrome installé :

```
cd verification
node comparer-reference.js            comparaison pixel avec la référence (171 scénarios)
node comparer-reference.js --vp=1280x900 --dark
node tester-interactions.js           76 contrôles d'interaction
node captures.js 390x844              captures téléphone (820x1180 pour une tablette)
```

Variables utiles : `PLAYWRIGHT` (module Playwright, par exemple celui de
`SOFTAPPLICATION\src\ui\SoftAppli.Front\node_modules\playwright`), `PNGJS`, `REFERENCE` (chemin de la
maquette de référence) et `NAVIGATEUR` (`msedge` ou `chrome`). Les images produites vont dans le dossier
temporaire du système (`softshop-verification`).
