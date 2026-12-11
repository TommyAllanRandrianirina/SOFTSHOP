# Maquette SoftShop 2.0 — Évolution du module Production (GPAO)

Référence : *CSTF SoftShop 2.0 — Module Production, version 2.0 (proposition améliorée)*.
Date de la maquette simulée : **14/08/2026**. Les données sont en mémoire : recharger la page restaure le jeu de démonstration.

---

## 1. Audit de l'existant (avant évolution)

| Élément | État initial |
|---|---|
| Écrans | Tableau de bord (4 KPI figés), Nomenclatures (composants + frais), Ordres de fabrication (3 statuts), Bons de fabrication, Calcul des besoins nets (1 niveau) |
| Fichiers | `js/ext/ext-prod-stock.js`, `js/ext/ext-mrp.js`, tableau de bord dans `js/ext/ext-evol.js`, données complémentaires dans `js/ext/ext-donnees.js` |
| Données | `X.nom` (nomenclatures), `X.of` (OF), `X.bf` (bons), `X.mrp` (commandes produits finis, commandes d'achat) |
| Limites | Stock des composants dupliqué par nomenclature, pas de lot, pas de gamme, pas de qualité, coût = matières + frais, un seul bon par OF |

**Conservé** : routes existantes (`/production/nomenclatures`, `/production/ordres`, `/production/bons`, `/production/tableau`, `/production/besoins`), structures `X.nom`, `X.of`, `X.bf`, `X.mrp`, fonctions historiques (`lancerOF`, `validerBF`, `mrpConf`…), bons de fabrication historiques, charte graphique et composants SoftShop (`xtable`, `xcard`, `xkpi`, modales, pastilles).

---

## 2. Fichiers ajoutés

| Fichier | Rôle |
|---|---|
| `js/ext/ext-prod-data.js` | Socle de données et moteur : articles de production, lots, postes, machines, opérateurs, gammes, nomenclatures versionnées multi-niveaux, workflow des OF, déclarations, coûts, qualité, MRP multi-niveaux, charge (CRP), alertes, journal d'audit |
| `js/ext/ext-prod-ui-base.js` | Composants d'interface : styles (Kanban, Gantt, timeline, workflow, traçabilité), graphiques SVG (barres, courbes, anneau, barres horizontales) avec infobulles, fenêtres de motif et de confirmation |
| `js/ext/ext-prod-pilotage.js` | Tableau de bord, planning, charge des ateliers, MRP, plan de production, propositions de fabrication et d'achat |
| `js/ext/ext-prod-ref.js` | Nomenclatures, gammes, postes de travail, machines et ressources, paramètres de production |
| `js/ext/ext-prod-exec.js` | OF (liste, fiche à 12 onglets, création, modification, fractionnement), suivi, opérations (Kanban), déclarations, consommations, retours matières |
| `js/ext/ext-prod-qualite.js` | Contrôles qualité, non-conformités, quarantaine, libération, bons, rendement, rebuts, coûts, traçabilité, rapports, réorganisation du menu |

**Fichier modifié** : `index.html` (6 balises `<script>` ajoutées avant `ext-menus.js`). Aucun autre module SoftShop n'a été modifié.

---

## 3. Menu Production (6 sous-menus, 29 écrans)

| Sous-menu | Écrans |
|---|---|
| **Pilotage** | Tableau de bord · Planning de production · Charge des ateliers |
| **Préparation** | Calcul des besoins (MRP) · Plan de production · Propositions de fabrication · Propositions d'achat |
| **Référentiels** | Nomenclatures · Gammes de fabrication · Postes de travail · Machines et ressources · Paramètres de production |
| **Exécution** | Ordres de fabrication (+ fiche OF) · Suivi des OF · Opérations de fabrication · Déclarations de production · Consommations · Retours matières |
| **Qualité** | Contrôles qualité · Non-conformités · Lots en quarantaine · Libération des produits |
| **Analyse** | Bons / déclarations de fabrication · Rendement · Rebuts · Coûts de production · Traçabilité · Rapports |

---

## 4. Fonctionnalités par écran

### Écrans améliorés
- **Tableau de bord** (F01) : 12 KPI calculés (OF planifiés, en cours, en retard, terminés, quantités à produire / produite / conforme / rebutée, rendement matière, conformité, coût prévu, coût réel et écart), tous cliquables vers la liste filtrée. Filtres période, atelier, produit, famille, dépôt, statut. Graphiques : prévu vs réalisé (jour / semaine / mois), production par produit et par atelier, taux de rebut hebdomadaire, consommation matière, évolution du coût unitaire, charge des postes. Liste d'alertes cliquables.
- **Nomenclatures** (F03) : liste filtrable (code, produit, version, composants, coûts matière et total, validité, statut). Fiche à 7 onglets : informations et coût standard détaillé, composants (perte, unité convertie, dépôt, étape, coût, substitut), frais, structure multi-niveaux (produit fini → semi-fini → matières), versions (historique, comparaison de deux versions avec impact coût), simulation (explosion nette, manques, coût, rendement, charge, création d'OF), documents. Révision en brouillon puis validation et activation avec date d'effet et motif ; archivage ; duplication ; nouvelle nomenclature ; détection des cycles.
- **Ordres de fabrication** (F05) : liste avec raccourcis (planifiés, en cours, en retard, terminés, ouverts), filtres, avancement, action principale par ligne. Fiche OF à 12 onglets : Général, Nomenclature (instantané figé), Matières, Gamme, Opérations, Réservations (FEFO, dé-réservation, picking), Déclarations (timeline), Consommations, Qualité, Lots, Coûts, Historique et journal d'audit. Fiche de lancement imprimable avec code-barres.
- **Calcul des besoins (MRP)** (F02) : paramètres (horizon, dépôts, stock minimal, sécurité, OF planifiés et en cours, achats, réservations, arrondi aux lots, prévisions, transferts), lancement, simulation, recalcul, historique des calculs. Explosion récursive multi-niveaux (low-level code), propositions de fabrication, d'achat et de transfert, quantité modifiable avec justification, exclusion, génération des OF et des commandes d'achat par fournisseur, couverture (stock projeté par date), graphe d'explosion.
- **Bons de fabrication** : documents de déclaration (plusieurs par OF) et bons historiques conservés.

### Écrans créés
- **Planning de production** : Gantt (vue semaine ou 5 semaines ; par OF, atelier ou poste) et vue calendrier. Glisser-déposer pour changer les dates, l'atelier ou le poste d'une opération. Fenêtre de réplanification (dates, atelier, priorité, postes). Conflits : retard, surcharge, machine indisponible, matières manquantes.
- **Charge des ateliers** (CRP) : charge et capacité par poste et par jour, contributions des OF, lissage automatique proposé.
- **Plan de production** : 5 semaines par produit (prévisions modifiables, commandes, OF, stock projeté) et création d'OF depuis le plan.
- **Propositions de fabrication / d'achat** : traitement des propositions du dernier calcul, achats regroupés par fournisseur, transferts inter-dépôts, confirmation des commandes.
- **Gammes de fabrication** (F04) : flux visuel des opérations, ajout, modification, suppression, réordonnancement, contrôles qualité attachés, temps et coûts (main-d'œuvre, machine).
- **Postes de travail** : capacité (heures × équipes), effectif, taux horaire, charge de la semaine, calendrier et jours fériés.
- **Machines et ressources** : disponibilité (maintenance, panne, arrêt) avec motif et date de retour, OF impactés, matrice de compétences des opérateurs.
- **Paramètres de production** (F12) : réception partielle, mode de consommation, validation des déclarations, FEFO, tolérance de surproduction, libération obligatoire, seuils d'alerte, traitement des rebuts, frais indirects, unités, permissions `PROD_*` par profil, workflow des OF.
- **Suivi des OF** : avancement opération par opération, retards, dernière déclaration, alertes.
- **Opérations de fabrication** : Kanban (À faire, Prêt, En cours, Suspendu, Terminé), opérateur, temps prévu et réalisé, démarrer, suspendre, reprendre, terminer, déclarer.
- **Déclarations de production** (F06/F07) : formulaire complet (OF, opération, date, opérateur, poste, machine, quantités conforme / rebutée / retouchée, temps de préparation, de fabrication, de machine et d'arrêt avec motifs, commentaire). Consommations par lot avec FEFO, découpage sur plusieurs lots, écarts et justification obligatoire au-delà du seuil. Enregistrement en brouillon ou validation transactionnelle, validation par un responsable, contrepassation, timeline cumulée.
- **Consommations** et **Retours matières** : théorique et réel par matière et par lot, écarts, retours réintégrés dans le lot d'origine.
- **Contrôles qualité** (F08) : contrôles de réception, en cours et produit fini, saisie de la mesure avec résultat automatique, ouverture d'une NC en cas de non-conformité.
- **Non-conformités** : enregistrement, décision (quarantaine, retouche, rejet, libération sur dérogation), fin de retouche, clôture avec action corrective.
- **Lots en quarantaine** et **Libération des produits** : vérifications (contrôles, déclaration, DLC), libération ou dérogation motivée, rejet, retouche, historique.
- **Rendement** et **Rebuts** : par produit, OF, opérateur, poste et cause (Pareto), valorisés au coût standard.
- **Coûts de production** (F10) : matières, main-d'œuvre, machine, frais directs et indirects, prévu vs réel, écarts par composante et par OF, évolution, détail du calcul.
- **Traçabilité** (F09) : ascendante (lot fini → déclarations → OF → consommations → lots matières, y compris semi-finis) et descendante (lot matière → produits → clients livrés), rappel produit avec blocage des lots, impression.
- **Rapports** (F11) : catalogue avec export Excel / PDF simulé, état de l'en-cours (WIP), journal d'audit (avant / après, motif), filtres sauvegardés.

---

## 5. Cohérence des données entre écrans

- **Stock unique** : stock des matières et semi-finis = somme des lots disponibles ; stock des produits finis = stock du catalogue SoftShop (hors quarantaine). Les anciennes propriétés `comp.stk` / `comp.cu` lisent ce stock unique.
- **Lancement d'un OF** : statut « Lancé », matières réservées (stock disponible = stock − réservations), apparition dans le suivi, le Kanban, le planning et le tableau de bord.
- **Validation d'une déclaration** : contrôle du stock du lot au moment de la transaction (RG-PR-02), sortie des lots consommés, diminution des réservations, création du lot produit (en quarantaine si la libération est obligatoire), entrée dans le stock du catalogue et document d'entrée dans *Stocks › Entrées*, contrôle qualité créé, coût calculé, quantités, avancement et statut de l'OF mis à jour, historique et journal.
- **Clôture d'un OF** : coût final figé, réservations libérées. **Annulation** : motif obligatoire, réservations libérées, refusée si de la production a été déclarée.
- **OF figé** : chaque OF conserve l'instantané de la nomenclature et de la gamme utilisées (RG-PR-03).

---

## 6. Scénarios de démonstration

1. **Scénario 1 000 pièces** — *Exécution › Ordres de fabrication* → **OF-2026-0010** (Confiture, 1 000 U, déjà 250 + 350 conformes). **Déclarer la production** : 300 conformes, 100 rebutés (motif « Pot fêlé »), **Valider**. L'OF passe à 1 000 produits, 900 conformes, 100 rebuts, 100 %, statut **Terminé** ; le lot CONF-0814 est en quarantaine. Voir l'onglet Déclarations (timeline cumulée) et l'onglet Coûts.
2. **Qualité et libération** — *Qualité › Libération des produits* → saisir le contrôle « Poids net » (ex. 252 g) → **Libérer** → le lot passe en stock vendable. Revenir sur l'OF → **Clôturer**.
3. **Workflow complet** — **Nouvel ordre** (Brouillon) → Planifier → Modifier la quantité → Valider → Lancer et réserver → *Opérations de fabrication* : démarrer, suspendre, reprendre, terminer → déclarer → contrepasser (motif).
4. **Matières manquantes** — **OF-2026-0014** (Attente matières) : onglet Matières → *Calcul des besoins* → **Lancer le calcul** → **Générer les propositions d'achat** → *Propositions d'achat* → **Confirmer** la commande.
5. **MRP multi-niveaux** — onglet « Explosion des nomenclatures » : Saucisson → Farce (semi-fini) → Mélange d'épices (semi-fini) → poivre, ail, muscade. Ajuster une quantité (justification), exclure une proposition, **Générer les OF**.
6. **Planning et capacité** — *Planning*, vue par poste : surcharge de l'étuvage les 19 et 20/08 (OF-0007 + OF-0012). Glisser un bloc, ou *Charge des ateliers* → **Proposer un lissage**.
7. **Ordre suspendu** — **OF-2026-0013** (Terrine) bloqué par le lot de foie FV-2608-14 en contrôle de réception : *Contrôles qualité* → saisir 3 °C → *Lots en quarantaine* → **Libérer** → reprendre l'OF.
8. **Non-conformité** — *Non-conformités* → **NC-2026-0012** (Jambon, température à cœur) → clôturer avec l'action corrective, ou créer une NC sur un lot → décision **Retouche** → **Fin de retouche**.
9. **Traçabilité et rappel** — *Traçabilité* : lot **CONF-0813** (ascendante) ou **FR-2608-10** (descendante) → **Simuler un rappel produit** (blocage des lots encore en stock, clients livrés listés).
10. **Nomenclature versionnée** — *Nomenclatures* → NOM-001 → **Créer une révision** → modifier une quantité, une unité (kg ↔ g) ou un substitut → onglet Versions (comparaison, impact coût) → **Valider et activer**.
11. **Profils** — bandeau Maquette › Profil *Gestionnaire de stock* : les déclarations sont enregistrées sans validation (PROD_VALIDATION réservé au Gérant et à l'Administrateur) ; matrice des droits dans *Paramètres de production*.

---

## 7. Fonctionnalités encore simulées

- Exports Excel / PDF et impressions (message de confirmation ou impression du navigateur).
- Jeu de données de démonstration ; historique de production antérieur au 11/08/2026 généré pour les graphiques.
- Permissions `PROD_*` : matrice modifiable, mais l'accès aux écrans reste piloté par `STOCK_GESTION` comme dans la maquette d'origine ; seule la validation des déclarations applique `PROD_VALIDATION`.
- Commandes d'achat générées : brouillons dans le module Production, non transmises au module Achats.
- Transferts inter-dépôts proposés par le MRP : document interne au module Production.
- Livraisons clients par lot : données de démonstration pour la traçabilité descendante.
- Co-produits / sous-produits : structure affichée, sans répartition de coût (D11).
- Aucune persistance : les données sont réinitialisées au rechargement.

---

## 8. Points à développer dans la version réelle

- API REST du CSTF §8 (`/api/production/...`) et schéma SQL Server `prod` (§7) : transactions, verrouillage, idempotence des validations, numérotation maîtrisée.
- Calculs MRP, CRP et coûts côté serveur, asynchrones pour les gros volumes, avec historisation (RG-PR-11).
- Mouvements de stock réels (documents Stock SoftShop, dépôts matières / WIP / produits finis), valorisation CMUP des entrées, comptabilisation (D13).
- Ordonnancement automatique, calendriers par poste avec indisponibilités, gestion fine des équipes.
- Lots, DLC et FEFO réels dans le WMS, étiquettes et codes-barres / QR scannables.
- Plans de contrôle paramétrables par article et par opération, pièces jointes qualité, workflow des NC avec signatures.
- Sous-traitance (D15), co-produits (D11), frais indirects par clés multiples (D10).
- Application tablette atelier pour la déclaration terrain et le Kanban.
- Contrôle des permissions `PROD_*` sur chaque action côté serveur.

---

## 9. Vérifications réalisées

- 29 écrans Production et tous leurs onglets (fiche OF, nomenclature, MRP, planning, traçabilité) affichés sans erreur ni valeur « undefined / NaN ».
- 155 écrans des autres modules parcourus sans erreur (non-régression) ; 8 profils testés ; aucune erreur dans la console.
- Workflows joués de bout en bout : création, planification, modification, validation, lancement, opérations, suspension et reprise, déclarations partielles (scénario 1 000 pièces), retour matière, contrepassation, fractionnement, MRP et génération des OF et achats, lissage de charge, NC et retouche, contrôle et libération, clôture, rappel produit.
- Affichage téléphone (400 px) sans défilement horizontal de la page ; le Gantt et le Kanban défilent dans leur propre cadre.
