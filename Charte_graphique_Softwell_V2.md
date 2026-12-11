# Charte graphique des applications Softwell

**Couleurs · Typographie · Dimensions · Position des éléments · Composants**

**Rédigé par**  
ANDRIAMANDRESIHAVONA Ny Mikajy Volamena  
Chef de Département Développement et Service, Softwell  
Madagascar

**Socle technique :** Angular 22, Tailwind CSS 4  
**Version 1.0** — 08/10/2026

Softwell – La transformation numérique, ancrée dans votre réalité

---

## Fiche du document

| Rubrique | Valeur |
|----------|--------|
| Objet | Uniformiser l'apparence et la disposition de toutes les applications web Softwell. |
| Sources des valeurs | `src/styles.css` (bloc `@theme`), `src/styles/public-tokens.css`, `src/styles/fonts.css`, composants `src/app/shared/components/*`, STEERING.md. |
| Applications concernées | Toute nouvelle application web Softwell et les applications existantes lors de leur refonte (SOFT-DEMAT, SOFTAPPLICATION…). |
| Version | 1.0 du 08/10/2026 — à valider |
| Rédaction | Département Informatique, Softwell Madagascar |

Toutes les valeurs de ce document (codes couleur, tailles, rayons, classes) font référence. En cas de doute, le fichier de jetons `src/styles.css` fait foi ; toute évolution de la charte passe d'abord par ce fichier, puis par ce document.

---

## Table des matières

1. [Objet et périmètre](#1-objet-et-périmètre)
2. [Principes](#2-principes)
3. [Logo](#3-logo)
4. [Couleurs](#4-couleurs)
5. [Typographie](#5-typographie)
6. [Dimensions et espacements](#6-dimensions-et-espacements)
7. [Position des éléments](#7-position-des-éléments)
8. [Composants](#8-composants)
9. [Iconographie](#9-iconographie)
10. [Accessibilité](#10-accessibilité)
11. [Rédaction et formats](#11-rédaction-et-formats)
12. [Mise en œuvre dans une application](#12-mise-en-œuvre-dans-une-application)
13. [Règles de design par composant](#13-règles-de-design-par-composant)
14. [Plan de mise en conformité par application](#14-plan-de-mise-en-conformité-par-application)
15. [Remarques ouvertes et points à valider](#15-remarques-ouvertes-et-points-à-valider)

---

## 1. Objet et périmètre

Cette charte décrit l'identité visuelle commune des applications Softwell : couleurs, polices, tailles, espacements, position des éléments à l'écran et composants d'interface.

Elle couvre les deux contextes rencontrés dans nos produits :

- **La console de gestion (back-office)** : menu latéral marine à gauche, contenu sur fond clair, tableaux, formulaires et tableaux de bord.
- **Le site public (front-office)** : en-tête marine, bandeaux, cartes et parcours d'inscription, utilisés sur ordinateur comme sur téléphone.

Elle s'adresse aux développeurs, aux chefs de projet et à toute personne qui conçoit un écran pour une application Softwell.

---

## 2. Principes

1. **Plat et éditorial.** La profondeur vient des surfaces (page, carte, marine) et des bordures, pas des ombres ni du flou. Pas de « glassmorphism » ni de « neumorphism ».
2. **Le marine structure, l'or signale.** Environ 60 % de marine (en-têtes, menus, titres), 30 % de neutres pour le contenu, 10 % d'or pour l'action principale et la date.
3. **Lisible par tous.** Conforme WCAG 2.2 niveau AA (ISO/IEC 40500:2025) : contraste de 4,5:1 pour le texte, focus clavier toujours visible, cibles tactiles de 44 px.
4. **Toujours au même endroit.** Titre en haut à gauche, actions en haut à droite, validation en bas à droite. L'utilisateur ne cherche jamais.
5. **Mobile d'abord.** Chaque écran est conçu pour le téléphone puis enrichi pour l'ordinateur ; aucun débordement horizontal.
6. **Sobre.** Pas de carte dans une carte, une seule action principale visible par zone, des animations courtes et désactivables.

---

## 3. Logo

Le logo Softwell (globe or et mot-symbole « Softwell ») est servi par le composant `<app-softwell-logo>`. Les fichiers sont dans `public/images/` : `logo-softwell.png` (480 px), déclinaisons 160 / 240 / 320 / 480 px en WebP et PNG, `favicon.ico` et `SoftApplifav.png`.

### Variantes

| Variante | Usage |
|----------|--------|
| standard | Fond clair (pages publiques, documents, page de connexion). |
| white | Fond marine : barre latérale de la console, barre mobile, en-tête du site public. |
| gold / navy / monochrome | Supports à une seule couleur, impression, filigranes. |
| icon-only | Globe seul : favicon, espaces très réduits (avatar d'application). |

### Tailles

| Taille (size) | Texte associé | Emplacement type |
|---------------|---------------|------------------|
| xs | 14 px | Barre mobile de la console (56 px de haut) |
| sm | 16 px | Haut de la barre latérale de la console |
| md (défaut) | 20 px | En-tête du site public |
| lg / xl | 24–36 px | Page de connexion, pied de page, couverture |

- Toujours à gauche dans les en-têtes et menus, aligné verticalement au centre de la barre.
- Zone de protection : au moins la moitié de la hauteur du globe tout autour. Ne jamais déformer, recolorer ni ajouter d'ombre.
- Sur fond marine, utiliser la variante white ; le globe reste or.

### 3.1 Trois marques, trois rôles

Chaque application vendue par Softwell porte trois identités : l'éditeur (Softwell), le produit (l'application) et l'organisation qui a acquis l'application (le client).

| Marque | Question à laquelle elle répond | Forme et source |
|--------|---------------------------------|-----------------|
| Softwell (éditeur) | « Qui a conçu cet outil et qui en assure le support ? » Garantie de qualité, signature. | Composant `<app-softwell-logo>` et variantes ; globe seul (icon-only) dans les espaces réduits. |
| Application (produit) | « Dans quel outil suis-je ? » Repère de navigation au quotidien. | Pictogramme d'application carré (24–48 px) suivi du nom en Outfit 600 ; à défaut de pictogramme, nom seul. |
| Client (acquéreur) | « Pour quelle organisation ces données et ces documents font-ils foi ? » Appartenance, valeur officielle. | Fichier fourni par le client et chargé dans le paramétrage (§13.15) : version pour fond clair et version pour fond foncé (voir §3.4). |

### 3.2 Règles de hiérarchie

- Deux écrans seulement portent des logos : la page d'authentification et la page principale de l'application. Partout ailleurs, aucun logo.
- Une marque dominante par écran : Softwell sur la page d'authentification, l'application sur la page principale ; le client vient en complément sur les deux.
- Trois logos au plus sur une même vue, jamais côte à côte à la même taille : la marque dominante est au moins 1,5 fois plus haute que les autres.
- Deux logos voisins sont séparés par un filet vertical neutral-200 de 1 px, avec 16 px de part et d'autre. Ordre de lecture : Softwell, application, client.
- Le logo client n'est jamais recoloré. Sans version pour fond foncé, il n'apparaît pas sur fond marine.
- Sans logo client, afficher la raison sociale en texte (Inter 600, 13 px, navy-950) ou ses initiales dans un carré arrondi 6 px neutral-100.
- Composants internes (en-têtes de page, cartes, tableaux, modales, panneaux, notifications, états vides) : aucun logo.

### 3.3 Emplacement par composante

| Composante | Logo Softwell | Application | Logo client |
|------------|---------------|-------------|-------------|
| Écran de connexion (§13.1) | Standard lg, en haut à gauche de la colonne formulaire. | Nom dans le titre « Connexion à \<Application\> » ; pictogramme 48 px en tête du panneau de marque. | À droite du logo Softwell, après un filet neutral-200 ; hauteur 36 px au plus. Affiché seulement si l'URL identifie le client. |
| Menu latéral — en-tête (§7.1 n° 1, §13.2) | Variante white, taille sm, padding 20 px. | Nom sous le logo, Outfit 600 15 px blanc ; sous-titre « Console de gestion · rôle » 12 px blanc 60 %. | Aucun (fond marine) : le client figure dans la barre supérieure. |
| Menu latéral réduit (72 px) | Globe seul (icon-only) 24 px, centré. | Nom en infobulle au survol du globe. | Aucun. |
| Barre supérieure (§13.2) | Aucun. | Nom en gras 13 px dans le sélecteur d'application et de projet. | Dans le sélecteur, à gauche : logo 24 px de haut (largeur 120 px au plus), puis nom du client 12 px. Sans logo : initiales. |
| Barre mobile 56 px et tiroir (§7.3) | Barre : white xs, après le bouton menu. Tiroir : en-tête identique au menu latéral. | Nom à droite du logo (14 px blanc) dès 360 px de large ; sinon masqué. | Dans le tiroir, sous l'en-tête : sélecteur client identique à la barre supérieure. |
| Tous les autres écrans et supports | Aucun à l'écran. Éditions PDF (§13.17) : logo Softwell standard en pied de page. | Aucun logo à l'écran. Nom en texte seulement si utile. Éditions PDF : nom de l'application en texte dans le pied. | Éditions PDF (§13.17) : logo client et raison sociale (NIF) en en-tête ; QR code en haut à droite pour un document certifié. Ailleurs : raison sociale en texte seulement si utile. |

### 3.4 Fourniture et affichage du logo client

- **Chargement** : par l'administrateur du client, dans Paramétrage › Identité de l'organisation (§13.15) ; un logo par client, conservé avec la raison sociale et le NIF.
- **Formats** : SVG de préférence, sinon PNG sur fond transparent d'au moins 512 px de large, 200 Ko au plus. Deux versions obligatoires (fond clair, fond foncé) ; une version carrée facultative pour les emplacements de 24 px.
- **Affichage** : hauteur imposée par l'emplacement, largeur libre dans la limite indiquée, proportions conservées (`object-fit: contain`). Jamais étiré, recadré, recoloré ni ombré.
- **Composant partagé** : `<app-client-logo>` (size, variant light | dark, fallback name | initials).

---

## 4. Couleurs

### 4.1 Couleurs de marque

| Nom | Code | Jeton | Usage |
|-----|------|-------|-------|
| Marine Softwell | #2E427B | navy-700 | Couleur principale : bouton principal de la console, liens, titres de modale, focus. |
| Or Softwell | #AA9E39 | gold-400 | Action principale du site public (Réserver, S'inscrire), filet des libellés de section. |
| Or clair | #E1C340 | gold-300 | Accents sur fond marine : entrée de menu active, onglet actif, compteurs, focus sur fond sombre. |
| Marine profond | #18244F | navy-900 | Fonds sombres : barre latérale, en-tête et bandeaux du site public. |
| Marine nuit | #0B1332 | navy-950 | Titres, texte sur bouton or, pied de page du site public. |

Couleurs complémentaires (réservées aux graphiques et illustrations) : or chaud #BC9C22, sauge #AEB091, ardoise #575D8F.

### 4.2 Échelles de couleurs

#### Marine

| Jeton | Code | Usage typique |
|-------|------|---------------|
| navy-50 | #F4F7FE | Fond très léger, survol de ligne |
| navy-100 | #E3EBFE | Fond d'image par défaut, fond sélectionné |
| navy-200 | #CAD9FB | Bordures teintées |
| navy-300 | #A9BDEE | Graphiques (séries secondaires) |
| navy-400 | #819AD6 | Graphiques |
| navy-500 | #5F77B9 | Icônes de métadonnées (lieu, heure) |
| navy-600 | #455D9C | Graphiques (série principale) |
| navy-700 | #2E427B | Couleur de marque, bouton principal console |
| navy-800 | #243569 | Survol du bouton principal, billet sur fond marine |
| navy-900 | #18244F | Barre latérale, en-tête public |
| navy-950 | #0B1332 | Titres, pied de page, ombres teintées |

#### Or

| Jeton | Code | Usage typique |
|-------|------|---------------|
| gold-50 | #F9F8E7 | Fond d'encadré « à noter » |
| gold-100 | #F0EDD0 | Fond de badge « mise en avant » |
| gold-200 | #E0DBAD | Bordure de badge or |
| gold-300 | #E1C340 | Accents sur marine, survol du bouton or |
| gold-400 | #AA9E39 | Bouton d'action du site public, filets |
| gold-500 | #8B7B02 | Icônes or sur fond clair |
| gold-600 | #706000 | Texte or lisible sur fond clair (mois du billet, dates) |
| gold-700 | #594B02 | Texte sur fond or clair |

#### Neutres (teintés marine)

| Jeton | Code | Usage typique |
|-------|------|---------------|
| neutral-50 | #F5F7F9 | Fond de page du site public |
| neutral-100 | #E9EBF0 | Surface en retrait, champ désactivé |
| neutral-200 | #D6D9E0 | Bordures et séparateurs |
| neutral-300 | #B9BEC8 | Bordure au survol d'une carte |
| neutral-400 | #969BA8 | Éléments décoratifs uniquement (2,8:1 : pas pour une icône porteuse de sens) |
| neutral-500 | #747A88 | Texte désactivé, éléments décoratifs (4,3:1 : insuffisant pour un texte utile) |
| neutral-600 | #5B606D | Texte secondaire |
| neutral-700 | #474C58 | Texte appuyé |
| neutral-800 | #353944 | Texte courant |
| neutral-900 | #242830 | Texte très appuyé |

### 4.3 Rôles des couleurs

| Rôle | Site public | Console (Tailwind) | Usage |
|------|-------------|---------------------|-------|
| Fond de page | `--page` #F5F7F9 | `bg-[#f8fafd]` | Derrière les cartes |
| Surface | `--surface` #FFFFFF | `bg-white` | Cartes, champs, modales, tableaux |
| Surface en retrait | `--surface-sunken` #E9EBF0 | `bg-slate-50` / `bg-slate-100` | En-tête de tableau, survol |
| Ligne | `--line` #D6D9E0 | `border-slate-100/200` | Bordures de cartes, séparateurs |
| Contour de champ | `--line-input` #878D9A | `border-line-input` | Champs, listes déroulantes (3,3:1) |
| Titre | `--text-strong` #0B1332 | `text-navy-950` | Titres de page et de section |
| Texte | `--text` #353944 | `text-slate-800` | Texte courant |
| Texte secondaire | `--text-muted` #5B606D | `text-slate-600` | Aide, métadonnées, en-têtes de colonne |
| Texte or | `--accent-text` #706000 | `text-gold-600` | Dates et mois sur fond clair |

### 4.4 Couleurs de statut

| Statut | Fond | Texte | Bordure | Exemples |
|--------|------|-------|---------|----------|
| Succès | emerald-50 #ECFDF5 | emerald-700 #047857 | emerald-200 | Publié, Validé, Présent |
| Erreur / danger | rose-50 #FFF1F2 | rose-700 #BE123C | rose-200 | Annulé, Rejeté, erreur de saisie |
| Avertissement | amber-50 #FFFBEB | amber-700 #B45309 | amber-200 | En attente, Complet bientôt |
| Neutre / info | navy-700 à 10 % | navy-700 #2E427B | navy-700 à 20 % | Brouillon, Information |
| Mise en avant | gold-400 à 15 % | gold-700 #594B02 | gold-400 à 35 % | À la une, Nouveau |
| Bouton danger | red-600 #DC2626 | blanc | — | Supprimer, confirmer une action destructrice |

Le site public emploie en plus `--success-600` #177C52 / `--success-50` #EDFBF2 et `--danger-600` #B63132 / `--danger-50` #FEF4F3 pour les messages de formulaire.

### 4.5 Contrastes vérifiés

| Texte | Fond | Ratio | Verdict |
|-------|------|-------|---------|
| Blanc | Marine #2E427B | 9,6:1 | Conforme AA |
| Marine nuit #0B1332 | Or #AA9E39 | 6,6:1 | Conforme AA — texte du bouton or |
| Or clair #E1C340 | Marine profond #18244F | 8,6:1 | Conforme AA |
| Texte #353944 | Blanc | 11,5:1 | Conforme AA |
| Texte secondaire #5B606D | Blanc | 6,3:1 | Conforme AA |
| Texte or #706000 | Blanc | 6,2:1 | Conforme AA |
| Contour de champ #878D9A | Blanc | 3,3:1 | Conforme (éléments non textuels, 3:1) |
| Blanc | Or #AA9E39 | 2,7:1 | **Interdit** — jamais de texte blanc sur or |
| Or #AA9E39 | Blanc | 2,7:1 | **Interdit** — utiliser #706000 pour un texte or |

### 4.6 Règles d'emploi

- **Console** : l'action principale est marine (`bg-navy-700`, survol `navy-800`). L'or n'y sert qu'aux accents sur fond marine (menu actif, compteurs).
- **Site public** : l'action principale (Réserver, S'inscrire) est or plein avec texte marine nuit ; les actions secondaires sont marine ou en contour.
- Un statut se lit au libellé et à l'icône, jamais à la couleur seule.
- Pas de dégradé, de couleur fluo ni de couleur hors charte. Les couleurs complémentaires sont réservées aux graphiques.

---

## 5. Typographie

### 5.1 Familles

| Famille | Graisses | Rôle | Jeton / classe |
|---------|----------|------|----------------|
| Outfit | 500 à 900 (variable) | Titres, chiffres clés, jour du billet | `--font-heading` · `font-heading` |
| Inter | 400 à 900 (variable), italique 400 | Tout le texte : corps, boutons, libellés, tableaux | `--font-sans` · `font-sans` (défaut) |

- Deux familles seulement. Poppins, Space Grotesk et IBM Plex Mono ont été retirées et ne doivent plus être utilisées.
- Les polices sont hébergées avec l'application (`public/fonts/*.woff2`, déclarées dans `src/styles/fonts.css`), pas chargées depuis Google Fonts. Licence SIL Open Font License 1.1.
- Repli : `system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`.

### 5.2 Échelle typographique

| Élément | Police | Taille | Graisse | Classes / règle | Contexte |
|---------|--------|--------|---------|-----------------|----------|
| Titre de bandeau « À la une » | Outfit | 32 → 52 px | 600 | clamp, interligne 1,06, -0,025em | Public |
| Titre de bandeau de page | Outfit | 30 → 44 px | 600 | clamp | Public |
| Titre de section | Outfit | 26 → 34 px | 600 | clamp, interligne 1,15 | Public |
| Titre de page | Outfit | 20 px / 24 px dès 640 px | 600 | `font-heading text-xl sm:text-2xl tracking-tight text-navy-950` | Console |
| Titre de carte événement | Outfit | 20 px (18 mobile) | 600 | interligne 1,25 | Public |
| Titre de modale | Outfit | 18 px | 600 | `font-heading text-lg text-navy-700` | Les deux |
| Chiffre clé, jour du billet | Outfit | 24–34 px | 600–700 | chiffres tabulaires | Les deux |
| Texte courant | Inter | 16 px | 400 | interligne 1,55 | Public |
| Texte courant, cellules | Inter | 14 px (mobile compris) | 400–500 | `text-sm` | Console |
| Bouton | Inter | 14 px (15 public) | 700 (600 public) | `text-sm font-bold` | Les deux |
| Libellé de champ | Inter | 12 px | 700 | `text-sm font-semibold text-neutral-800` (casse de phrase, 14 px / 600) | Console |
| En-tête de colonne | Inter | 12 px | 600 | `text-xs font-semibold uppercase tracking-wider text-slate-600` | Console |
| Libellé de section (eyebrow) | Inter | 12 px | 600 | majuscules, +0,08em, filet or 16 × 2 px | Les deux |
| Aide, métadonnées | Inter | 12–14 px | 400 | couleur texte secondaire | Les deux |

### 5.3 Règles

- Titres en Outfit 600, couleur marine nuit, sans majuscules forcées (« Gestion des événements »).
- Majuscules réservées aux libellés courts : en-têtes de colonne, libellés de section, mois du billet.
- Chiffres tabulaires (`tabular-nums`) pour les montants, dates, heures et compteurs.
- Taille minimale 12 px, réservée aux libellés courts et aux métadonnées ; texte courant 14 px minimum (16 px sur le site public). Sur téléphone, le texte des champs passe à 16 px pour éviter le zoom automatique d'iOS.

### 5.4 Textes et paragraphes

- **Alignement** : texte aligné à gauche ; texte justifié interdit. Le centrage est réservé aux titres de bandeau, aux états vides et aux messages de trois lignes au plus.
- **Interligne** : 1,55 pour le texte courant du site public, 1,5 dans la console ; 1,15 à 1,25 pour les titres sur plusieurs lignes.
- **Espacement entre paragraphes** : 16 px (`space-y-4`) entre deux paragraphes, 8 px entre un titre et son premier paragraphe, 24 px avant un nouveau titre.
- **Largeur de lecture** : 65 caractères maximum pour le texte courant (`max-w-prose`) ; 52 à 56 caractères pour les paragraphes de présentation.
- **Longueur des paragraphes** : une idée par paragraphe, 3 à 5 lignes.
- **Mise en valeur** : gras (600) pour un mot ou une expression clé ; italique réservé aux citations et aux termes étrangers ; soulignement réservé aux liens.
- **Couleurs du texte** : rôles « Texte » et « Texte secondaire » du §4.3.
- **Listes** : puces pour des éléments sans ordre, numéros pour des étapes ; 2 à 7 éléments.
- **Coupures** : césure automatique désactivée ; les chaînes longues passent à la ligne avec `break-words`.

### 5.5 Règles de texte par composante

| Composante · élément | Style | Règle de rédaction | Exemple |
|----------------------|-------|--------------------|---------|
| Page · titre | Outfit 600, 20 px (24 px dès 640 px), navy-950 | Nom de l'écran ou de l'objet, casse de phrase, sans point final, 40 caractères au plus. Même terme que l'entrée du menu. | Réservations |
| Page · description | Inter 400, 14 px, texte secondaire | Facultative. Une phrase de 120 caractères au plus, avec point final. | Suivez et modifiez les réservations de vos clients. |
| Page · fil d'Ariane | Inter 500, 12 px, texte secondaire ; page courante en couleur texte | Reprend exactement les titres de page, séparés par un chevron. Le dernier élément n'est pas un lien. | Réservations › REF-2026-0142 |
| Libellé de section | Inter 600, 12 px, majuscules, +0,08em, filet or | Un à trois mots, sans article ni ponctuation. | INFORMATIONS GÉNÉRALES |
| Carte · titre | Outfit 600, 16 px, navy-950 | Nom du bloc, deux à cinq mots, sans point final. | Paiements récents |
| Carte d'indicateur · libellé | Inter 500, 12–14 px, texte secondaire | Nom de la mesure, puis la période si elle n'est pas affichée ailleurs. | Chiffre d'affaires du mois |
| Carte d'indicateur · valeur | Outfit 600–700, 24–34 px, chiffres tabulaires | Valeur seule au format du §11.1 ; unité en texte secondaire plus petit. | 1 250 000,00 Ar |
| Tableau · en-tête de colonne | Inter 600, 12 px, majuscules, slate-600 | Un ou deux mots ; unité entre parenthèses dans l'en-tête. | MONTANT (AR) |
| Tableau · cellule | Inter 400–500, 14 px, texte | Valeur brute. Montants et quantités alignés à droite. Valeur absente : tiret cadratin « — ». | 12 500,00 |
| Formulaire · libellé de champ | Inter 600, 14 px, neutral-800 | Nom de la donnée, casse de phrase, sans « : » ni point final ; astérisque si obligatoire. | Date d'arrivée * |
| Formulaire · texte indicatif | Inter 400, 14 px, neutral-600 | Exemple ou format attendu, jamais une consigne indispensable. | jj/mm/aaaa |
| Formulaire · texte d'aide | Inter 400, 12 px, texte secondaire, sous le champ | Une phrase avec point final. | Utilisé pour l'envoi des reçus. |
| Formulaire · message d'erreur | Inter 400, 12 px, danger-600, précédé d'une icône | Dit quoi corriger, sans « Erreur : » ni majuscules, avec point final. | Le numéro doit comporter 10 chiffres. |
| Bouton | Inter 700, 14 px | Verbe à l'infinitif, complété de l'objet si besoin, trois mots au plus, sans point. Jamais « OK », « Oui », « Non ». | Exporter la liste |
| Lien | Inter 600, 14 px, navy-700, souligné | Décrit la destination ou l'action ; jamais « cliquez ici ». | Voir l'historique |
| Menu latéral · entrée | Inter 500, 14 px, blanc | Nom de l'objet géré, au pluriel, un ou deux mots. | Réservations |
| Menu latéral · groupe | Inter 600, 12 px, majuscules, blanc 60 % | Un mot, nom du domaine. | COMPTABILITÉ |
| Onglet | Inter 600, 14 px | Un ou deux mots ; compteur entre parenthèses facultatif. | Paiements (3) |
| Modale · titre | Outfit 600, 18 px, navy-700 | Création : « Nouveau / Nouvelle » + objet. Modification : « Modifier » + objet. | Modifier le client |
| Confirmation · titre et texte | Titre comme la modale ; texte Inter 400, 14 px | Titre sous forme de question ; texte : conséquence, puis « Cette action est irréversible. » si c'est le cas. | Supprimer la réservation REF-2026-0142 ? |
| Notification | Titre Inter 600, 14 px ; message Inter 400, 14 px | Succès : fait accompli au participe passé. Erreur : cause, puis action possible. | Réservation enregistrée. |
| Badge de statut | Inter 600, 12 px | Un ou deux mots, casse de phrase, accordé avec l'objet. | En attente |
| Infobulle | Inter 400, 12 px, blanc sur navy-950 | Fragment court sans point final ; obligatoire pour un bouton à icône seule. | Modifier |
| État vide · titre et texte | Titre Outfit 600, 16 px ; texte Inter 400, 14 px secondaire | Titre : constat neutre. Texte : une phrase qui propose l'action suivante. | Aucune réservation pour le moment |
| Pagination · compteur | Inter 400, 14 px, texte secondaire, chiffres tabulaires | Formulation fixe du §8.8. | Affichage de 1 à 10 sur 1 368 |

---

## 6. Dimensions et espacements

### 6.1 Grille d'espacement

Tous les espacements sont des multiples de 4 px (unité Tailwind 0,25 rem).

| Valeur | Classe | Usage |
|--------|--------|-------|
| 4–6 px | `gap-1` · `gap-1.5` | Icône et texte, éléments très liés |
| 8 px | `gap-2` | Entre boutons voisins, entre éléments d'une barre d'outils |
| 12 px | `gap-3` · `px-3` | Entre cartes d'une liste, padding des petits contrôles |
| 16 px | `gap-4` · `px-4` · `p-4` | Padding des champs et des cartes sur mobile, gouttière mobile |
| 20–24 px | `p-5` · `sm:p-6` · `px-6` | Padding des cartes, modales et cellules de tableau sur ordinateur |
| 32 px | `lg:px-8` · `sm:mb-8` | Marge de la zone de contenu de la console sur grand écran |
| 44–72 px | section | Espacement vertical des sections du site public (72 px, 44 px sur mobile) |

### 6.2 Hauteurs

| Élément | Hauteur | Classe |
|---------|---------|--------|
| Bouton standard | 44 px | `min-h-11` |
| Petit bouton | 36 px (44 px sur écran tactile) | `btn-sm: min-h-9` |
| Bouton pleine largeur (connexion, mobile) | 48 px | `min-h-12` |
| Champ de saisie, liste déroulante | 44 px (48 px sur les écrans de connexion) | `h-11` · `h-12` |
| En-tête du site public | 64 px (56 px sous 880 px) | `--header-h` |
| Barre mobile de la console | 56 px | `h-14` |
| Entrée de menu latéral | 44 px | `min-h-11` |
| Ligne de tableau | ≈ 56 px (padding 16 px) | `py-4 px-6` |
| Zone tactile minimale | 44 × 44 px | tous les éléments cliquables |

### 6.3 Largeurs

| Élément | Largeur | Classe |
|---------|---------|--------|
| Menu latéral de la console | 256 px (dès 1 024 px) | `lg:w-64` |
| Menu tiroir mobile | min(320 px, 86 % de l'écran) | `.bo-drawer` |
| Conteneur du site public | 1 200 px + marge 24 px (16 px sous 560 px) | `.container` |
| Zone de contenu console | pleine largeur, marges 16 / 24 / 32 px | `px-4 sm:px-6 lg:px-8` |
| Modale | 384 / 512 / 672 / 896 px | size sm / md (défaut) / lg / xl |
| Notification | 384 px maximum | `max-w-sm` |
| Champ de recherche de barre d'outils | 240–340 px | — |

### 6.4 Rayons d'angle

| Rayon | Classe Tailwind | Usage |
|-------|-----------------|-------|
| 4 px | `rounded-sm` · `--r-xs` | Étiquettes, catégorie sur photo |
| 6 px | `rounded-md` · `--r-sm` | Badges, compteurs, petits contrôles |
| 8 px | `rounded-lg` · `rounded-xl` · `--r-md` | Boutons, champs, entrées de menu |
| 12 px | `rounded-2xl` · `--r-lg` | Cartes, barre de filtres, billet, pagination |
| 16 px | `rounded-3xl` · `--r-xl` | Modales, panneaux, grands médias, tableau de la console |
| Cercle | `rounded-full` | Avatars uniquement |

Dans cette charte, `rounded-xl` est volontairement redéfini à 8 px (comme `rounded-lg`). Règle d'imbrication : rayon intérieur = rayon extérieur – marge.

### 6.5 Ombres

| Jeton | Valeur | Usage |
|-------|--------|-------|
| shadow-xs | 0 1px 2px rgb(11 19 50 / 5 %) | Cartes de statistiques, petits boutons |
| shadow-sm | 0 1px 2px + 0 1px 3px, marine 4–6 % | Cartes, tableaux |
| shadow-md | 0 6px 16px -6px, marine 14 % | Survol d'une carte cliquable, menus |
| shadow-xl / shadow-2xl | 0 20–28px 44–60px, marine 26–32 % | Notifications, modales |

Les ombres sont teintées marine (#0B1332) et courtes.

### 6.6 Points de rupture

| Largeur | Préfixe | Changement |
|---------|---------|------------|
| < 640 px | (base) | Téléphone : une colonne, boutons pleine largeur, modale en feuille du bas |
| ≥ 640 px | `sm:` | Modale centrée, actions côte à côte |
| ≥ 768 px | `md:` | Tableaux affichés (cartes en dessous) |
| ≥ 1 024 px | `lg:` | Menu latéral fixe de 256 px, en-tête de page collant |
| ≥ 1 280 px | `xl:` | Grilles élargies (tableaux de bord) |
| ≤ 880 px (public) | — | Menu du site public remplacé par le bouton menu |

### 6.7 Superposition (z-index)

| Niveau | Élément |
|--------|---------|
| 10 | Éléments en relief dans une carte |
| 30 | Barre mobile et en-tête de page collant de la console |
| 40–41 | Fond et tiroir du menu mobile de la console ; bouton « haut de page » |
| 48–50 | Menu mobile et en-tête du site public ; modales |
| 70 | Notifications (toujours au-dessus) |

### 6.8 Animations

- Durées : 120 ms (rapide), 200 ms (standard), 280 ms (entrée de panneau). La sortie est plus courte que l'entrée.
- Courbes : standard `cubic-bezier(0.2, 0, 0, 1)` ; accentuée `cubic-bezier(0.05, 0.7, 0.1, 1)`.
- Pas d'animation en boucle ni de rebond. Le réglage système « réduire les animations » coupe toutes les transitions.

---

## 7. Position des éléments

### 7.1 Console de gestion

Structure d'un écran de la console (ordinateur, ≥ 1 024 px)

| N° | Élément | Position et dimensions |
|----|---------|------------------------|
| 1 | Logo et nom de la console | Haut du menu latéral, padding 20 px ; logo white taille sm ; sous-titre « Console de gestion · rôle » 12 px blanc 60 %. |
| 2 | Menu latéral | Colonne gauche fixe de 256 px, fond navy-900, pleine hauteur. Entrées de 44 px groupées par tâche. Entrée active : fond blanc 8 %, filet or 3 px à gauche, icône or. Compteur or aligné à droite. Profil utilisateur en bas. |
| 3 | En-tête de page | Haut de la zone de contenu, collant au défilement. Libellé de section (filet or + rôle) puis titre de page 24 px. Trait `border-slate-200` dessous ; 32 px avant le contenu. |
| 4 | Actions d'en-tête | Alignées à droite du titre (déconnexion, actions globales), boutons icône 44 × 44 px. |
| 5 | Recherche et filtres | Barre d'outils sous l'en-tête, à gauche : recherche puis filtres, hauteur 44 px. |
| 6 | Actions de la page | Même ligne, à droite : secondaire (Exporter) puis principal le plus à droite (+ Nouveau). |
| 7 | Indicateurs | Rangée de cartes de statistiques, grille égale, écart 16 px ; icône à gauche, libellé puis chiffre Outfit 24 px. |
| 8 | Tableau | Carte blanche arrondie 16 px. En-têtes 12 px en majuscules sur fond gris clair. Texte à gauche, nombres et montants à droite, statut en badge. |
| 9 | Actions de ligne | Dernière colonne : boutons icône 32 px (voir, modifier, supprimer). |
| 10 | Pagination | Sous le tableau, 16 px d'écart : compteur à gauche, Précédent / Suivant (+ taille de page) à droite. |

### 7.2 Site public

| N° | Élément | Position et dimensions |
|----|---------|------------------------|
| 1 | Logo | En-tête collant de 64 px, fond navy-900, à gauche dans le conteneur de 1 200 px. |
| 2 | Navigation | Juste après le logo (écart 24 px) : liens 15 px blanc 74 %, lien actif blanc avec soulignement or 2 px. |
| 3 | Actions de compte | À droite : « Se connecter » (lien) puis « S'inscrire » (bouton or, 36 px). |
| 4 | Bandeau « À la une » | Fond navy-900, padding 48 / 56 px ; libellé de section or, titre Outfit 32–52 px, description 3 lignes maximum. |
| 5 | Billet et actions | Billet daté sous la description (520 px max), puis boutons : principal or, secondaire en contour blanc. |
| 6 | Média | Colonne droite (grille 1 / 1,05, écart 56 px), photo 4:3 arrondie 16 px. |
| 7 | En-tête de section | Libellé de section + titre à gauche, lien « Voir tout » aligné en bas à droite ; 24 px avant le contenu. |
| 8 | Barre de filtres | Carte blanche 12 px : recherche (2 parts), filtres (1 part chacun), bouton à droite. |
| 9 | Liste en billets | Une ligne par date, regroupées par mois : souche datée (96 px), photo (184 px), texte, action à droite. Écart 12 px. |

### 7.3 Téléphone et tablette

- **Console** : sous 1 024 px, le menu latéral disparaît au profit d'une barre de 56 px (bouton menu à gauche, logo, compteur à droite) ; le menu s'ouvre en tiroir depuis la gauche avec un voile marine à 50 %.
- **Site public** : sous 880 px, la navigation est remplacée par un bouton menu à droite ; le panneau descend sous l'en-tête. La photo du bandeau passe au-dessus du texte.
- Les boutons d'action passent en pleine largeur, empilés, l'action principale en haut.
- Les tableaux sont remplacés par des cartes empilées sous 768 px.
- L'espace participant affiche une barre d'onglets fixe en bas (64 px).

### 7.4 Règles de placement

| Élément | Règle |
|---------|-------|
| Titre de page | En haut à gauche, précédé du libellé de section. |
| Actions de page | En haut à droite, alignées sur le titre ou la barre d'outils ; principale à droite. |
| Boutons de formulaire et de modale | En bas à droite : Annuler puis l'action. |
| Notifications | En haut à droite sur ordinateur (16 px du bord), en haut et centrées sur téléphone. |
| Modale | Centrée sur ordinateur ; en feuille ancrée en bas sur téléphone, avec poignée. |
| Bouton « haut de page » | Bas droite, 16 px des bords, 44 × 44 px, apparaît au défilement. |
| Lien d'évitement | Premier élément au clavier, en haut à gauche (« Aller au contenu »). |

### 7.5 Structure des pages

- **Ordre des zones** : en-tête de page (libellé de section, titre, actions), barre d'outils (recherche, filtres), contenu principal, puis pagination ou actions de bas de page.
- **Un seul titre de page** : un titre unique par écran (h1), suivi de titres de section (h2) puis de sous-sections (h3).
- **Une seule action principale** : une action principale visible par écran.
- **Largeur du contenu** : les formulaires et les textes longs sont limités à 672 px.
- **Rythme vertical** : 32 px entre l'en-tête de page et le contenu, 24 px entre deux blocs, 44 à 72 px entre les sections du site public.
- **Défilement** : seul le contenu défile ; l'en-tête de page reste collant.

Gabarits par type de page :

- **Page de liste** : en-tête, barre d'outils, indicateurs facultatifs, tableau (ou cartes sous 768 px), pagination.
- **Page de détail** : fil d'Ariane ou lien « Retour », titre et statut, actions à droite, puis blocs d'informations en cartes ; colonne latérale facultative (1/3).
- **Page de formulaire** : titre, sections de champs groupées par thème, une seule colonne, boutons Annuler puis Enregistrer en bas à droite.
- **Tableau de bord** : indicateurs clés en haut, puis graphiques et listes récentes.

---

## 8. Composants

### 8.1 Boutons

| Variante | Apparence | Classes Tailwind de référence |
|----------|-----------|-------------------------------|
| Principal (console) | Fond marine, texte blanc gras 14 px, survol navy-800 | `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-navy-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-50` |
| Principal (public) | Fond or, texte marine nuit, survol or clair | `.btn .btn-gold` (fond gold-400, survol gold-300) |
| Secondaire | Fond blanc, contour gris, texte ardoise | `min-h-11 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-100` |
| Danger | Fond rouge, texte blanc | `bg-red-600 hover:bg-red-700 text-white` |
| Petit | 36 px, texte 13–14 px | `.btn-sm .min-h-9` |
| Icône seule | 44 × 44 px (32 px dans un tableau), aria-label et infobulle obligatoires | `flex size-11 items-center justify-center rounded-lg` |
| Désactivé | Opacité 50 %, curseur interdit | `disabled:opacity-50 disabled:cursor-not-allowed` |

#### Types de boutons selon l'action

| Action (libellé) | Variante · icône Lucide | Règles d'utilisation |
|------------------|-------------------------|----------------------|
| Enregistrer | Principal · save (facultative) | Enregistre la saisie d'un formulaire. Un seul par formulaire, en bas à droite. `type="submit"`. Pendant l'envoi : « Enregistrement... ». |
| Nouveau | Principal · plus | Ouvre la création d'un objet autonome. Préciser l'objet : « Nouvelle réservation ». |
| Ajouter | Secondaire · plus | Ajoute un élément à un ensemble existant sans quitter l'écran. |
| Modifier | Secondaire · pencil | Passe un élément en mode édition. Dans un tableau : icône seule 32 px. |
| Supprimer | Danger · trash-2 | Action destructrice, toujours confirmée par une modale. |
| Annuler | Secondaire · sans icône | Abandonne la saisie ou ferme la modale. Toujours juste à gauche de l'action principale. |
| Fermer | Icône seule · x | Ferme une modale, un panneau ou une notification. 44 × 44 px. |
| Exporter | Secondaire · download | Télécharge les données affichées. Indiquer le format. |
| Importer | Secondaire · upload | Ouvre la sélection d'un fichier puis un aperçu. |
| Imprimer | Secondaire · printer | Imprime ou génère le PDF. |
| Rechercher / Filtrer | Secondaire · search / filter | « Rechercher » lance la recherche. « Filtrer » ouvre le panneau. |
| Valider / Confirmer | Principal (danger si destructif) · check | Clôt une étape. Préférer le verbe métier précis. |
| Retour / Précédent | Secondaire ou lien · arrow-left | Revient à l'écran précédent. |

#### Règles d'utilisation communes

- Un seul bouton principal par zone d'action.
- Ordre : actions secondaires à gauche, puis « Annuler », puis l'action principale à droite.
- Libellé = verbe d'action à l'infinitif. Proscrire « OK », « Oui », « Non ».
- Toute action destructrice utilise la variante danger et passe par une confirmation.
- Au-delà de trois actions secondaires, regrouper dans un menu « Plus d'actions ».

### 8.2 Champs de saisie

| Propriété | Valeur |
|-----------|--------|
| Gabarit | `w-full h-11 rounded-xl border border-line-input bg-white px-4 text-sm font-medium text-slate-800` |
| Texte indicatif | `placeholder:text-neutral-600` (6,3:1) ; le texte indicatif ne remplace jamais le libellé |
| Focus | Contour marine + contour de focus de 3 px décalé de 2 px : `focus:border-navy-700 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-navy-700` |
| Erreur | Contour et message rouge (danger-600 / rose-600), message 12 px sous le champ, précédé d'une icône ; `aria-invalid="true"` |
| Libellé | `block text-sm font-semibold text-neutral-800` (casse de phrase), 6–8 px au-dessus du champ ; astérisque si obligatoire |

### 8.3 Badges de statut

Gabarit : `inline-flex items-center px-3 py-1 rounded-md text-xs font-semibold` + couleurs du statut (voir 4.4).  
Compteur : `rounded-md bg-gold-300 px-1.5 text-xs font-bold text-navy-950`.

### 8.4 Cartes

Gabarit : `bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-xs`.  
Jamais de carte dans une carte.  
Carte cliquable : bordure neutral-300 et shadow-md au survol.  
Variante mise en avant : filet or à gauche `border-l-4 border-l-gold-400`.

### 8.5 Tableaux

| Partie | Classes |
|--------|---------|
| Conteneur | `hidden md:block bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden` |
| En-tête de colonne | `text-xs font-semibold text-slate-600 uppercase tracking-wider py-4 px-6` |
| Cellule | `py-4 px-6`, texte 14 px ; nombres à droite en chiffres tabulaires |

### 8.6 Modales et confirmations

| N° | Règle |
|----|-------|
| 1 | Titre Outfit 18 px marine en haut à gauche, padding 24 px ; question claire pour une confirmation. |
| 2 | Croix de fermeture 44 × 44 px en haut à droite. |
| 3 | Corps défilant, texte 14 px secondaire ; hauteur maximale 92 % de l'écran. |
| 4 | Pied séparé par un trait : Annuler (secondaire) puis action (principale ou danger) alignés à droite. |

Gabarit : voile `bg-slate-950/50`, boîte `rounded-3xl border border-slate-100 bg-white shadow-2xl`.  
Toutes les confirmations passent par le service partagé `ConfirmService`. Élément `<dialog>` natif (ou `role="dialog" aria-modal="true"`).

### 8.7 Notifications

Gabarit : `rounded-2xl border bg-white p-3.5 shadow-xl`, 384 px maximum, icône de statut 20 px à gauche, message 14 px gras, croix à droite.  
`role="status"` pour l'information, `role="alert"` pour l'erreur.  
Durée : 5 s minimum pour une information ; une erreur reste affichée jusqu'à sa fermeture.

### 8.8 Pagination et état vide

- **Pagination** : carte `rounded-2xl` sous la liste, compteur « Affichage de 1 à 10 sur 24 » à gauche, boutons Précédent / Suivant 36 px et taille de page à droite.
- **État vide** (`<app-empty-state>`) : centré, icône dans une pastille blanche arrondie, titre Outfit marine, description 14 px (448 px max), action dessous.

### 8.9 Billet — motif signature

Le billet est le motif signature de la charte : souche datée (jour Outfit 34 px, mois en or majuscules), perforation en pointillés avec encoches rondes, puis informations avec icônes.  
Variante sur marine (`.ticket.on-dark`) : fond navy-800, mois et icônes en or clair.

---

## 9. Iconographie

- Bibliothèque unique : **Lucide** (licence ISC), au trait 2 px, intégrée par le composant `<app-icon>` (fichier généré par `npm run icons:generate`).
- Tailles : 16 px dans le texte, les boutons et les tableaux ; 20 px dans les menus et barres d'outils ; 24–32 px dans les états vides.
- Couleur : celle du texte voisin ; navy-500 pour les métadonnées (lieu, heure) ; blanc 60 % dans le menu, or clair pour l'entrée active.
- Une icône seule a toujours un `aria-label` ; une icône décorative est masquée (`aria-hidden="true"`).
- Images par défaut : `evenement-par-defaut.svg`, `formation-par-defaut.svg`.

---

## 10. Accessibilité

- Contraste AA (WCAG 2.2) : 4,5:1 pour le texte, 3:1 pour les contours de champ, les icônes porteuses de sens et l'indicateur de focus.
- Focus clavier toujours visible : contour marine de 3 px décalé de 2 px ; contour or clair sur fond marine.
- Cibles tactiles de 44 × 44 px (règle interne). Plancher absolu de 24 × 24 px avec espacement suffisant (WCAG 2.5.8).
- Chaque champ a un `<label for>` ; erreurs reliées par `aria-describedby` ; messages de statut en `role="status"`.
- Zone principale `id="main-content"`, cible du lien d'évitement.
- Tests automatiques d'accessibilité (axe) avec `npm run e2e:a11y`.
- Toute action par glisser-déposer propose une alternative au simple clic (WCAG 2.5.7).
- Une information déjà saisie n'est pas redemandée (WCAG 3.3.7).
- Connexion sans test cognitif : copier-coller et gestionnaires de mots de passe autorisés (WCAG 3.3.8).
- L'aide et le contact sont au même endroit sur toutes les pages (WCAG 3.2.6).

---

## 11. Rédaction et formats

- Libellés de l'interface en français, regroupés dans un objet `text` par page.
- Dates : 15/10/2026 ; sur les billets, jour en grand et mois abrégé en majuscules (OCT.). Heures : 09:00 – 17:30.
- Montants : 1 250 000 Ar (espace comme séparateur de milliers, unité après le montant). Pourcentages : 87 %.
- Messages d'erreur qui disent quoi corriger.

| DONNÉE | À ÉCRIRE | À ÉVITER |
|--------|----------|----------|
| Date | 15/10/2026 | 2026-10-15 · 15 oct 26 |
| Heure | 09:00 – 17:30 | 9h – 17h30 |
| Montant | 1 250 000 Ar | Ar 1250000 · 1.250.000 |
| Pourcentage | 87 % | 87% |
| Erreur | Le numéro doit comporter 10 chiffres | Saisie invalide |

### 11.1 Formats des nombres et des dates

| Donnée | Exemple | Règle |
|--------|---------|-------|
| Montant | 1 250 000,00 Ar | Deux décimales, virgule décimale, espace insécable entre milliers, unité après le montant ; en tableau, unité dans l'en-tête. |
| Taux, pourcentage calculé | 93,86 % | Deux décimales et espace insécable avant %. |
| Quantité, compteur | 1 368 | Entier, espace insécable entre milliers, chiffres tabulaires. |
| Date et heure | 15/10/2026 14:13 | 24 h ; secondes seulement dans le journal d'audit. |

---

## 12. Mise en œuvre dans une application

### 12.1 Démarrer un nouveau projet

1. Installer les polices `public/fonts/*.woff2` et `src/styles/fonts.css`.
2. Copier le bloc `@theme` et les règles de base de `src/styles.css`.
3. Pour un site public, reprendre `src/styles/public-tokens.css`.
4. Reprendre les composants partagés : `admin-layout`, `admin-sidebar`, `admin-header`, `modal`, `feedback-host`, `pagination`, `empty-state`, `icon`, `softwell-logo`.
5. Utiliser uniquement les jetons et classes de cette charte.
6. Décrire les jetons dans un fichier source unique au format Design Tokens (DTCG 2025.10, `.tokens.json`).

#### Extrait de référence — src/styles.css

```css
@theme {
  --font-sans: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --font-heading: 'Outfit', 'Inter', system-ui, sans-serif;
  --color-navy-700: #2E427B;
  --color-navy-800: #243569;
  --color-navy-900: #18244F;
  --color-navy-950: #0B1332;
  --color-gold-300: #E1C340;
  --color-gold-400: #AA9E39;
  --color-gold-600: #706000;
  --color-line-input: #878D9A;
  --radius-lg: 0.5rem;
  --radius-xl: 0.5rem;
  --radius-2xl: 0.75rem;
  --radius-3xl: 1rem;
  --shadow-sm: 0 1px 2px rgb(11 19 50 / 0.06), 0 1px 3px rgb(11 19 50 / 0.04);
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
}
```

### 12.2 Liste de contrôle avant livraison

- **Couleurs** : uniquement les jetons de la charte ; or jamais en texte sur blanc ; contraste vérifié.
- **Typographie** : Outfit pour les titres, Inter pour le reste ; 12 px minimum ; 16 px dans les champs sur mobile.
- **Dimensions** : contrôles de 44 px ; rayons 8 / 12 / 16 px selon l'élément ; espacements multiples de 4.
- **Position** : titre en haut à gauche, actions en haut à droite, validation en bas à droite.
- **Mobile** : aucun débordement horizontal à 360 px ; menu en tiroir ; boutons pleine largeur.
- **Accessibilité** : focus visible, libellés, aria-label des boutons icône, test `e2e:a11y` vert.

### 12.3 Écarts fréquents à harmoniser

| Écart constaté | Recommandation |
|----------------|----------------|
| Deux fonds de page : #F8FAFD et #F5F7F9 | Retenir une seule valeur et l'exposer en jeton (`bg-page`). |
| Survol du bouton principal codé en dur | Utiliser `hover:bg-navy-800` partout. |
| Texte de la console en gris Tailwind « slate » | Converger vers les neutres teintés (neutral-600 / neutral-800). |
| Deux styles de libellé de champ | Généraliser le libellé en casse de phrase 14 px semi-gras. |
| Anciennes classes `.softwell-btn-gold` (texte blanc sur #BC9C22) | Remplacer par `.btn-gold` (texte marine nuit). |
| `--font-mono` pointe vers Inter | Assumer : pas de police à chasse fixe ; utiliser `tabular-nums`. |

---

## 13. Règles de design par composant

Cette section reprend la « Charte de design des composants » (proposition v0.1 du 19/10/2026). Elle fixe, pour chacun des 17 types d'objet relevés dans le catalogue des applications, une seule façon de faire.

### 13.1 Écran de connexion

**Références** : §3 (logo lg/xl), §6.2 (champ et bouton de 48 px), §10 (WCAG 3.3.8).

**Règle unique**

- Gabarit unique « écran scindé » dès 1 024 px : colonne formulaire à gauche (fond blanc, padding 48/64 px), panneau de marque à droite de 440 px en navy-900.
- Sous 1 024 px, le panneau de marque disparaît ; le formulaire est centré, largeur maximale de 400 px.
- Logo Softwell standard, taille lg, en haut à gauche ; le logo du client peut figurer à sa droite.
- Champs Identifiant / Adresse e-mail et Mot de passe de 48 px.
- Bouton principal « Se connecter » marine, pleine largeur, 48 px.
- Erreur d'identifiants : alerte danger juste au-dessus du bouton, message neutre « Adresse e-mail ou mot de passe incorrect. »
- Pied : © Softwell et lien « Contacter le support ».
- `autocomplete="username"` et `"current-password"`.

### 13.2 Navigation : menu latéral, barre supérieure, fil d'Ariane

**Règle unique**

- Menu latéral : navy-900. Entrées de 44 px, icône Lucide 20 px, texte blanc 75 %. Entrée active : fond blanc 8 %, filet or 3 px, icône or.
- Barre supérieure : 64 px, fond blanc, filet bas neutral-200, collante. Sélecteur d'application et de projet à gauche ; langue, notifications, profil à droite.
- Fil d'Ariane : sous la barre supérieure, 12–13 px, texte secondaire.
- Pied d'application : bandeau de 32 px en bas de la zone de contenu.

### 13.3 Tableaux de bord et cartes d'indicateurs

- Cartes blanches, jamais de fond coloré.
- Pastille d'icône 40 px, fond navy-100 et icône navy-700.
- Graphiques : ordre des couleurs navy-600, navy-300, gold-400, sauge, ardoise, or chaud ; six séries au plus.

### 13.4 Listes, tableaux de données et pagination

- En-tête clair en petites capitales.
- Montants alignés à droite.
- Actions en icônes, Supprimer en dernier.
- Pagination : sélecteur « Lignes par page » (10 par défaut, puis 25, 50, 100), Précédent, numéros de page, Suivant.

### 13.5 Filtres et recherche

- Niveau 1 : barre d'outils avec recherche plein texte + 1 à 3 filtres principaux + bouton « Filtres avancés ».
- Niveau 2 : puces des filtres actifs + lien « Réinitialiser ».
- Niveau 3 : panneau dépliable (pas de modale), grille de 4 colonnes.

### 13.6 Formulaires, champs et assistants

- Libellé au-dessus, en casse de phrase.
- Validation à la sortie du champ puis à l'envoi.
- Assistant en étapes : indicateur horizontal dès 1 024 px, pastille 32 px.
- Dépôt de fichier : zone en pointillés, fond neutral-50.

### 13.7 Modales de création et de modification

- Modale : huit champs au plus, une seule section.
- Page : plus de huit champs, plusieurs sections.
- Largeur md 512 px par défaut.

### 13.8 Modales de consultation et panneaux latéraux

- Panneau ancré à droite, pleine hauteur : 480 px (md) ou 672 px (lg).
- Visionneuse de document : modale xl ou plein écran avec barre d'outils.

### 13.9 Confirmations et pop-ups

- Taille sm (384 px).
- Titre en question, Outfit 18 px.
- Le bouton d'action reprend le verbe du titre ; focus initial sur « Annuler » pour une action destructrice.

### 13.10 Pages de détail et historiques

- Badge de statut à droite du titre.
- Une seule action principale (celle de l'étape du workflow).
- Onglets dès qu'il y a plus de deux blocs.
- Historique : frise verticale neutral-200.

### 13.11 Messages, alertes et notifications

Quatre niveaux :
1. Notification passagère (§8.7)
2. Alerte en page
3. Message de champ
4. Modale de résultat (fin de parcours important uniquement)

### 13.12 Chargement, états vides et états d'erreur

- Rien n'est affiché sous 300 ms.
- Listes et tableaux : squelette de cinq lignes.
- États vides : pastille 56 px, titre Outfit, action proposée.
- Erreur de chargement : pastille rose-50, bouton « Réessayer ».

### 13.13 Composants élémentaires

- Icône Lucide 16 px à gauche du libellé (écart 8 px).
- Badges en casse de phrase.
- Interrupteur : 40 × 24 px, actif navy-700.
- Onglets : soulignés, hauteur 44 px.
- Avatar : cercle de 36 px, initiales sur deux lettres.

### 13.14 Calendriers et plannings

- Barre : « Aujourd'hui », boutons < et >, période, contrôle segmenté Jour / Semaine / Mois.
- Événement : fond navy-100, filet gauche 3 px navy-700.
- Quatre catégories au plus (marine, or, sauge, neutre).

### 13.15 Écrans de paramétrage

- Une seule entrée « Paramètres » par application.
- Navigation secondaire verticale à gauche (230 px).
- Barre d'enregistrement collante dès la première modification.

### 13.16 Journal d'audit et traçabilité

- Colonnes fixes : Date et heure, Utilisateur, Action, Objet, Identifiant, Statut, Détail.
- Détail : panneau latéral avec tableau Champ / Avant / Après.

### 13.17 Export et éditions imprimables

- Un seul bouton « Exporter » ouvrant un menu Excel / CSV / PDF.
- PDF A4 portrait, marges 15 mm.
- Polices : Inter pour le corps, Outfit pour les titres.
- En-tête : logo client + raison sociale ; pied : logo Softwell + pagination.

### 13.18 En-têtes et pieds de page

Règles communes pour les en-têtes globaux, les en-têtes de page métier, les pieds d'application, le site public et les documents imprimés. Voir le détail dans le document source pour les dimensions et les règles d'alignement.

---

## 14. Plan de mise en conformité par application

| Application | Écarts principaux à corriger | Fiches |
|-------------|------------------------------|--------|
| COMPTA | En-tête de tableau foncé ; boutons Enregistrer verts ; zones de critères hétérogènes ; éditions PDF à unifier. | 13.4, 13.6, 13.5, 13.17 |
| DOCS | En-tête de tableau foncé ; trois boutons d'export ; badges en majuscules. | 13.4, 13.17, 13.13 |
| EPAIEMENT | Modale de filtres ; teinte du menu latéral. | 13.5, 13.2 |
| ERH | Indicateur de chargement plein écran ; pagination sur une seule liste. | 13.12, 13.4 |
| GED | Anti-patterns (bouton danger, chargement, faux état vide) ; entrée active en or plein. | 13.13, 13.12, 13.2 |
| GEPEC | Fil d'Ariane dans la barre supérieure. | 13.2 |
| ITFLEET | Connexion turquoise ; cartes d'indicateurs pleines ; validation native en anglais ; « Loading... » ; succès en grande modale. | 13.1, 13.3, 13.6, 13.12, 13.11 |
| LIBRARY | En-tête de tableau foncé ; exports en double ; cartes pastel ; modale trop longue ; interrupteurs verts. | 13.4, 13.17, 13.3, 13.7 |
| MUR DIGITAL | Bouton de connexion or ; bouton Supprimer rose ; graphiques multicolores. | 13.1, 13.9, 13.3 |
| PROCURE | Actions de ligne en texte ; boutons pleins vert/rouge/noir ; donut orange. | 13.4, 13.10, 13.3 |
| ROOM | Libellés en majuscules ; entrée active en or plein. | 13.6, 13.2 |
| SIGN | En-tête de tableau foncé ; cartes pastel ; paramètres répartis. | 13.4, 13.3, 13.15 |
| SOFTHELP | Bandeaux d'en-tête de modale colorés ; boutons en pilule. | 13.9, 13.13 |
| SQMS | Menu anthracite ; boutons noirs ; « Oui, se déconnecter ». | 13.2, 13.13, 13.9 |
| SUPPLY | Pagination absente sur « Mes demandes » ; message d'accès refusé non explicite. | 13.4, 13.11 |
| SUPPORT | Fond crème de l'espace client à remplacer par neutral-50. | 13.1 |
| TALENT | Boutons Enregistrer verts ; onglets en pilule noire ; cartes pastel. | 13.6, 13.13, 13.3 |

---

## 15. Remarques ouvertes et points à valider

### 15.1 Remarques ouvertes et réponses

| Emplacement | Remarque | Réponse |
|-------------|----------|---------|
| §5.3 Typographie | Règle « 2 chiffres après la virgule » | §11.1 Formats des nombres et des dates |
| §7.1 Console | Logo Softwell et logo du client | §13.2 Navigation › barre supérieure |
| §7.4 Placement | Nombre de lignes par page | §13.4 Listes et tableaux › pagination |
| §8.1 Boutons | Position de la fenêtre de création | §13.7 Modales de création › modale ou page |
| §8.7 Notifications | Emplacement des notifications | §13.11 Messages › niveau 1 |
| Fin du document | Règle d'édition (police…) | §13.17 Export et éditions › règle d'édition |
| Fin du document | Disposition des icônes | §13.13 Composants élémentaires › boutons |

### 15.2 Décisions à arbitrer

1. Profil et déconnexion dans la barre supérieure plutôt qu'en bas du menu latéral (écart avec le §7.1).
2. Deux décimales pour les montants et les pourcentages calculés.
3. Déconnexion confirmée uniquement si une saisie est en cours.
4. Seuil de huit champs entre modale et page de création.
5. Fond de page unique : neutral-50 #F5F7F9, et neutres teintés marine dans la console.
6. Thème sombre hors périmètre de la v1.
7. Site public : en-tête sans logo, conformément à la règle « logos sur la page d'authentification et la page principale seulement » (§3.2), ou exception pour sa page d'accueil.

Après validation, ces règles seront intégrées aux sections concernées de la charte (v1.1), puis au fichier de jetons `src/styles.css` et aux composants partagés (§12.1).

---

*Softwell – La transformation numérique, ancrée dans votre réalité*  
*Version 1.0 — 08/10/2026*  
*Lot II H 31 Ter Ankadindramamy Ankerana, Antananarivo – Madagascar*  
*softwell.mg*