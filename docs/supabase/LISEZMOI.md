# Relier la maquette SoftShop à Supabase

Sans cette configuration, la maquette fonctionne comme avant : tout reste dans le navigateur.

## Avant de commencer

- **Données fictives uniquement.** La règle d'accès est ouverte : toute personne qui possède l'adresse et la clé publique du projet peut lire, modifier et supprimer les données envoyées.
- Créez un projet Supabase réservé à la maquette. N'y mettez aucune donnée réelle.
- Ne publiez jamais l'adresse ni la clé dans GitHub. Elles se saisissent dans l'écran de la maquette et restent dans votre navigateur.
- N'utilisez jamais la clé secrète (`service_role` ou `sb_secret_…`). La maquette la refuse.

## Mise en place

1. Créez un compte sur [supabase.com](https://supabase.com), puis un projet (**New project**). Choisissez un mot de passe de base de données et gardez-le : la maquette n'en a pas besoin.
2. Dans le projet, ouvrez **SQL Editor**, collez tout le contenu de [`schema.sql`](schema.sql), puis cliquez sur **Run**.
3. Ouvrez les réglages du projet (**Settings**), partie **API** ou **API Keys**, et copiez :
   - l'adresse du projet (**Project URL**), de la forme `https://votre-projet.supabase.co` ;
   - la clé publique : **anon public** ou **publishable** (`sb_publishable_…`), selon l'affichage.
4. Dans la maquette, ouvrez **Paramétrage › Système et données › Base de données**, collez l'adresse et la clé, puis cliquez sur **Tester la connexion**.
5. Créez les tables des référentiels : dans **SQL Editor**, exécutez [`referentiels.sql`](referentiels.sql), puis rechargez la page de la maquette.
6. Choisissez le sens de départ :
   - premier poste : **Envoyer les données locales vers Supabase** ;
   - postes suivants : **Recharger depuis Supabase**.

Ensuite, chaque modification d'un réglage est enregistrée dans le navigateur et dans Supabase. À l'ouverture, la maquette reprend la version de Supabase si elle a changé.

## Ce qui est enregistré

**Réglages** (table `softshop_store`, une ligne par groupe) : profils et permissions, sites autorisés, numérotation, validité des dates, dépôts imposés, champs affichés, états personnalisés, relances clients, photos des articles et publication sur le portail.

**Référentiels** (une table par sujet, reliées entre elles) :

| Table | Contenu | Liée à |
|---|---|---|
| `sites` | Sites | |
| `depots` | Dépôts | `sites` |
| `devises`, `cours_devises` | Devises et cours par date | |
| `unites`, `unites_conditionnements` | Unités et conditionnements | |
| `grilles_tarifaires`, `grilles_prix` | Grilles et prix par article | `articles` |
| `articles` | Articles et prix de la fiche | `unites` |
| `tiers`, `tiers_contacts` | Clients (C), fournisseurs (F) et contacts | `grilles_tarifaires` |

Les tables sont lues à l'ouverture de la page. Une création, une modification ou une suppression faite dans un écran est envoyée en quelques secondes. Une modification faite dans Supabase (**Table Editor**) apparaît au prochain chargement de la page.

Les champs sans colonne dédiée (comptes, fournisseurs de l'article, banque du tiers…) sont dans la colonne `fiche`.

Ne sont **pas** enregistrés :

- les documents de vente, d'achat et de stock : ils restent en mémoire et reviennent à la démonstration au rechargement ;
- le stock, le CMUP et l'encours, qui se calculent à partir des documents ;
- les emplacements et l'option « Géré par le WMS » des dépôts, les catégories, gammes, promotions, remises et tarifs par client ;
- les échanges avec le portail client.

Enregistrer les documents demandera d'autres tables (documents, lignes, mouvements de stock) et une connexion par utilisateur.

### Charger ou remettre la démonstration

Le bouton **Envoyer les données locales vers Supabase** remplit les tables vides. Autre possibilité : exécuter [`referentiels-demo.sql`](referentiels-demo.sql) dans **SQL Editor**. Ce script ajoute les lignes de démonstration absentes et ne modifie pas les autres.

## En cas de problème

| Message | À faire |
|---|---|
| Supabase injoignable | Vérifiez l'adresse et la connexion Internet. Un projet gratuit inutilisé peut être mis en pause : réactivez-le dans Supabase. |
| Table softshop_store absente | Exécutez `schema.sql` (étape 2). |
| Table sites (ou autre) absente ou incomplète | Exécutez `referentiels.sql`, puis rechargez la page. |
| Tables vides | Cliquez sur **Envoyer les données locales vers Supabase**. |
| Accès refusé par la table | Exécutez de nouveau le script indiqué dans le message. |
| Clé refusée par Supabase | Copiez de nouveau la clé publique (étape 3). |

Quand Supabase ne répond pas, la maquette continue avec la copie locale. Les modifications partent au retour de la connexion. Si deux postes modifient le même réglage ou la même fiche, le dernier enregistrement est conservé.

Pour arrêter : bouton **Déconnecter** dans l'écran Base de données. Les réglages locaux et les données de Supabase sont conservés ; les référentiels de la maquette reviennent à la démonstration au prochain chargement.
