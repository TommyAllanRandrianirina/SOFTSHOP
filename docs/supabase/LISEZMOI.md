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
5. Choisissez le sens de départ :
   - premier poste : **Envoyer les données locales vers Supabase** ;
   - postes suivants : **Recharger depuis Supabase**.

Ensuite, chaque modification d'un réglage est enregistrée dans le navigateur et dans Supabase. À l'ouverture, la maquette reprend la version de Supabase si elle a changé.

## Ce qui est enregistré

Profils et permissions, sites autorisés, numérotation, validité des dates, dépôts imposés, champs affichés, états personnalisés, relances clients, photos des articles et publication sur le portail.

C'est une première étape. Ne sont **pas** enregistrés :

- les documents de vente, d'achat et de stock, les tiers et les articles : ils restent en mémoire et reviennent à la démonstration au rechargement ;
- la date de travail (simulée ou réelle), propre à chaque navigateur ;
- les échanges avec le portail client.

Enregistrer les documents demandera de vraies tables (clients, articles, documents, lignes) et une connexion par utilisateur.

## En cas de problème

| Message | À faire |
|---|---|
| Supabase injoignable | Vérifiez l'adresse et la connexion Internet. Un projet gratuit inutilisé peut être mis en pause : réactivez-le dans Supabase. |
| Table softshop_store absente | Exécutez `schema.sql` (étape 2). |
| Accès refusé par la table | Exécutez de nouveau `schema.sql`. |
| Clé refusée par Supabase | Copiez de nouveau la clé publique (étape 3). |

Quand Supabase ne répond pas, la maquette continue avec la copie locale. Les modifications partent au retour de la connexion. Si deux postes modifient le même réglage, le dernier enregistrement est conservé.

Pour arrêter : bouton **Déconnecter** dans l'écran Base de données. Les données locales et celles de Supabase sont conservées.
