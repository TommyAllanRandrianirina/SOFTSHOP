-- SoftShop (maquette) : chargement initial des référentiels depuis la démonstration (données fictives)
-- À exécuter après referentiels.sql : SQL Editor > New query > coller > Run.
-- Peut être relancé : une ligne déjà présente n'est pas modifiée ; une ligne de démonstration supprimée est recréée.
-- Produit à partir des données de la maquette (js/data.js et modules js/ext) ; pas de stock, de CMUP ni d'encours.

begin;

-- Sites
insert into public.sites (code, nom, ville, adresse, projet, actif, par_defaut) values
  ('FNR', 'SITE FIANARANTSOA', 'FIANARANTSOA', null, 'COMPTA_ENTREPRISE', true, false),
  ('TNR', 'SITE ANTANANARIVO', 'ANTANANARIVO', null, 'COMPTA_ENTREPRISE', true, false),
  ('ANA', 'SITE ANALAKELY', 'ANALAKELY', null, 'COMPTA_ENTREPRISE', true, true),
  ('IVA', 'SITE IVATO', 'IVATO', null, 'COMPTA_ENTREPRISE', true, false)
on conflict do nothing;

-- Dépôts
insert into public.depots (code, libelle, type, site, site_code, defaut_du_site, categorie_stock, actif) values
  ('DEP-VENTE', 'Magasin de vente', 'Rayon', 'Analakely', 'ANA', true, 'ST-MARCH', true),
  ('DEP-RESERVE', 'Réserve centrale', 'Réserve', 'Analakely', 'ANA', false, 'ST-MARCH', true),
  ('DEP-QUAR', 'Quarantaine', 'Quarantaine', 'Analakely', 'ANA', false, 'ST-QUAR', true),
  ('DEP-IVATO', 'Dépôt Ivato', 'Réserve', 'Ivato', 'IVA', true, 'ST-MARCH', true)
on conflict do nothing;

-- Devises
insert into public.devises (code, code_numerique, libelle, signe, decimales, principale, actif) values
  ('MGA', '969', 'Ariary malgache', 'Ar', 0, true, true),
  ('EUR', '978', 'Euro', '€', 2, false, true),
  ('USD', '840', 'Dollar des États-Unis', '$', 2, false, true)
on conflict do nothing;

-- Cours des devises
insert into public.cours_devises (devise_code, date_cours, cours) values
  ('EUR', '2026-08-01', 4890),
  ('EUR', '2026-08-05', 4905),
  ('EUR', '2026-08-08', 4925),
  ('EUR', '2026-08-10', 4938),
  ('EUR', '2026-08-12', 4950),
  ('EUR', '2026-08-13', 4955),
  ('EUR', '2026-08-14', 4962),
  ('EUR', '2026-12-12', 4956),
  ('EUR', '2026-12-14', 5100),
  ('USD', '2026-08-01', 4510),
  ('USD', '2026-08-05', 4520),
  ('USD', '2026-08-08', 4535),
  ('USD', '2026-08-11', 4541),
  ('USD', '2026-08-13', 4544),
  ('USD', '2026-08-14', 4548)
on conflict do nothing;

-- Unités
insert into public.unites (id, libelle, abreviation, type) values
  ('U-KG', 'Kilogramme', 'kg', 'Poids'),
  ('U-L', 'Litre', 'L', 'Volume'),
  ('U-PC', 'Pièce', 'pce', 'Unité'),
  ('U-BT', 'Bouteille', 'bt', 'Conditionnement'),
  ('U-SAC', 'Sac', 'sac', 'Conditionnement'),
  ('U-BX', 'Boîte', 'bte', 'Conditionnement'),
  ('U-CAR', 'Carton', 'ctn', 'Conditionnement'),
  ('U-M', 'Mètre', 'm', 'Longueur')
on conflict do nothing;

-- Conditionnements
insert into public.unites_conditionnements (id, unite_id, libelle, quantite) values
  ('U-BT-6', 'U-BT', 'Bouteille de 6', 6),
  ('U-BT-12', 'U-BT', 'Bouteille de 12', 12),
  ('U-BT-24', 'U-BT', 'Bouteille de 24', 24),
  ('U-SAC-5', 'U-SAC', 'Sac 5 kg', 5),
  ('U-SAC-25', 'U-SAC', 'Sac 25 kg', 25),
  ('U-BX-6', 'U-BX', 'Boîte de 6', 6),
  ('U-BX-12', 'U-BX', 'Boîte de 12', 12),
  ('U-BX-24', 'U-BX', 'Boîte de 24', 24),
  ('U-BX-48', 'U-BX', 'Boîte de 48', 48),
  ('U-CAR-6', 'U-CAR', 'Carton de 6', 6),
  ('U-CAR-12', 'U-CAR', 'Carton de 12', 12),
  ('U-CAR-24', 'U-CAR', 'Carton de 24', 24)
on conflict do nothing;

-- Grilles tarifaires
insert into public.grilles_tarifaires (code, libelle, ordre, par_defaut, etat, description, coefficient, mode_defaut) values
  ('STANDARD', 'Tarif de base', 1, true, 'ACTIF', 'Prix catalogue public', 1, 'HT'),
  ('DETAIL', 'Détail', 2, false, 'ACTIF', 'Clients particuliers et boutiques', 1, 'TTC'),
  ('DEMI-GROS', 'Demi-gros', 3, false, 'ACTIF', 'Revendeurs — volume moyen', 0.9, 'HT'),
  ('GROS', 'Gros / B2B', 4, false, 'ACTIF', 'Grossistes et grands comptes', 0.8, 'HT')
on conflict do nothing;

-- Articles
insert into public.articles (reference, designation, categorie, unite, unite_id, nature, code_barres, prix_vente, type_prix_vente, prix_achat, type_prix_achat, prix_achat_ttc, taux_tva, gere_en_stock, seuil_alerte, actif, fiche) values
  ('ART-00412', 'Riz Makalioka 25 kg', 'Épicerie', 'SAC', 'U-SAC', 'simple', '3700123456789', 118000, 'HT', 96500, 'HT', 120430, 20, true, 20, true, '{"compteAchat":"60100","compteVente":"70100","conds":[{"cb":"3700123456796","enumId":"U-BX-12","qteVente":12},{"cb":"3700123456802","enumId":"U-CAR-24","qteVente":24}],"fournisseurs":[{"delai":7,"id":"FRN-000021","lib":"GRANDS MOULINS DAKAR","principal":true,"prix":3800,"qteAchat":25,"qteVente":1,"refArt":"GMD-RIZ-MAK","uniteAchatAbr":"kg","uniteAchatId":"U-KG"}],"gamme":"GAM-001","lot":false,"seuil":20}'),
  ('ART-00087', 'Huile Soavita 5 L', 'Épicerie', 'U', 'U-PC', 'simple', null, 34500, 'HT', 28200, 'HT', 34520, 20, true, 25, true, '{"compteAchat":"60100","compteVente":"70100","fournisseurs":[{"delai":5,"id":"FRN-000045","lib":"SOCIETE HUILERIE SOA","principal":true,"prix":108000,"qteAchat":1,"qteVente":4,"refArt":"HS-SOAV-5L","uniteAchatAbr":"ctn","uniteAchatId":"U-CAR"}],"gamme":"GAM-001","lot":false,"seuil":25}'),
  ('ART-01230', 'Savon Sunlight 250 g', 'Hygiène', 'U', 'U-PC', 'simple', null, 2400, 'HT', 1750, 'HT', 2180, 20, true, 100, true, '{}'),
  ('ART-00551', 'Sucre roux 1 kg', 'Épicerie', 'U', 'U-PC', 'simple', null, 5600, 'HT', 4300, 'HT', 5370, 20, true, 60, true, '{}'),
  ('ART-00920', 'Café Dzama 500 g', 'Boissons', 'U', 'U-PC', 'simple', null, 18900, 'HT', 14100, 'HT', 17260, 20, true, 30, true, '{}'),
  ('ART-01455', 'Eau Cristalline 1,5 L', 'Boissons', 'U', 'U-PC', 'simple', null, 1800, 'HT', 1150, 'HT', 1440, 20, true, 200, true, '{}'),
  ('ART-00733', 'Lait concentré 397 g', 'Épicerie', 'U', 'U-PC', 'simple', null, 7200, 'HT', 5600, 'HT', 6990, 20, true, 40, true, '{}'),
  ('ART-02001', 'Cahier 200 pages', 'Papeterie', 'U', 'U-PC', 'simple', null, 3400, 'HT', 2300, 'HT', 2820, 20, true, 50, true, '{}'),
  ('ART-02110', 'Stylo bille bleu', 'Papeterie', 'U', 'U-PC', 'simple', null, 900, 'HT', 520, 'HT', 650, 20, true, 300, true, '{}'),
  ('ART-00300', 'Bougie ménage x6', 'Hygiène', 'PAQ', null, 'simple', null, 4100, 'HT', 2900, 'HT', 3620, 20, true, 40, true, '{}'),
  ('SRV-00010', 'Livraison à domicile', 'Services', 'U', 'U-PC', 'simple', null, 15000, 'HT', null, 'HT', null, 20, false, null, true, '{}'),
  ('ART-01780', 'Farine de blé 1 kg', 'Épicerie', 'U', 'U-PC', 'simple', null, 4800, 'HT', 3600, 'HT', 4410, 20, true, 50, true, '{}'),
  ('ART-03001', 'Saucisson sec 500 g', 'Charcuterie', 'U', 'U-PC', 'simple', '3760045678901', 28500, 'HT', null, 'HT', null, 20, true, 60, true, '{"compteAchat":"60200","compteVente":"70200","gamme":"GAM-004","lot":false,"seuil":30}'),
  ('ART-03002', 'Jambon cuit (au kg)', 'Charcuterie', 'KG', 'U-KG', 'simple', null, 42000, 'HT', null, 'HT', null, 20, true, 15, true, '{"compteAchat":"60200","compteVente":"70200","gamme":"GAM-004","lot":false,"seuil":10}'),
  ('ART-03003', 'Confiture de fraise 250 g', 'Épicerie', 'U', 'U-PC', 'simple', '3760011223344', 9800, 'HT', null, 'HT', null, 20, true, 100, true, '{"compteAchat":"60100","compteVente":"70100","conds":[{"cb":"3760011223351","enumId":"U-SAC-5","qteVente":5},{"cb":"3760011223368","enumId":"U-SAC-25","qteVente":25}],"gamme":"GAM-001","lot":false,"seuil":50}'),
  ('ART-03004', 'Terrine maison 300 g', 'Charcuterie', 'U', 'U-PC', 'simple', '3760099887766', 15500, 'HT', null, 'HT', null, 20, true, 20, true, '{"compteAchat":"60200","compteVente":"70200","gamme":"GAM-004","lot":false,"seuil":15}'),
  ('ART-03005', 'Jus de litchi 1 L', 'Boissons', 'U', 'U-PC', 'simple', '3760055443322', 6200, 'HT', null, 'HT', null, 20, true, 120, true, '{"compteAchat":"60100","compteVente":"70100","conds":[{"cb":"3760055443339","enumId":"U-BT-6","qteVente":6},{"cb":"3760055443346","enumId":"U-BT-24","qteVente":24}],"gamme":"GAM-003","lot":false,"seuil":40}'),
  ('ART-03006', 'Pâtes spaghetti 500 g', 'Épicerie', 'U', 'U-PC', 'simple', '3760012398765', 3100, 'HT', null, 'HT', null, 20, true, 200, true, '{"compteAchat":"60100","compteVente":"70100","gamme":"GAM-001","lot":false,"seuil":80}'),
  ('ART-03007', 'Lessive poudre 1 kg', 'Hygiène', 'U', 'U-PC', 'simple', '3760087654321', 8700, 'HT', null, 'HT', null, 20, true, 60, true, '{"compteAchat":"60200","compteVente":"70200","gamme":"GAM-004","lot":false,"seuil":30}'),
  ('ART-03008', 'Rhum arrangé vanille 70 cl', 'Boissons', 'U', 'U-PC', 'simple', '3760013579246', 38000, 'HT', null, 'HT', null, 20, true, 24, true, '{"compteAchat":"60300","compteVente":"70300","gamme":"GAM-003","lot":false,"seuil":12}')
on conflict do nothing;

-- Prix par grille
insert into public.grilles_prix (grille_code, article_ref, mode, prix) values
  ('DETAIL', 'ART-01455', 'TTC', 2000),
  ('DETAIL', 'ART-01230', 'TTC', 2900),
  ('DEMI-GROS', 'ART-00412', 'HT', 105000)
on conflict do nothing;

-- Clients et fournisseurs
insert into public.tiers (code, type, raison_sociale, nom_commercial, forme_juridique, telephone, telephone_2, email, site_web, adresse, region, pays, nif, stat, rcs, categorie, grille_code, categorie_comptable, compte_collectif, compte_auxiliaire, remise_pct, delai_reglement, mode_reglement, plafond_credit, langue, actif, fiche) values
  ('CLI-000142', 'C', 'BOUTIQUE TANA CENTRE', 'Boutique Tana', 'SARL', '034 12 345 67', '020 22 456 78', 'contact@boutiquetana.mg', null, 'Lot IVA 12 Analakely', 'Analamanga', 'Madagascar', '4001234567', '47111 11 2015 0 10234', null, null, 'DEMI-GROS', 'Vente grossiste', '411000', 'CLITANA', 5, 30, 'Virement bancaire', 5000000, 'FR', true, '{"cre":"T. Randria","grille":"Demi-gros","modalite":"30 jours","src":"Shop","sync":"attente"}'),
  ('CLI-000087', 'C', 'EPICERIE MAHAMASINA', 'Épicerie Mahamasina', 'Entreprise individuelle', '032 45 678 90', null, 'mahamasina@epicerie.mg', null, null, null, 'Madagascar', null, null, null, null, 'GROS', 'Vente épicerie', '411000', 'CLIMAHA', 3, 15, 'Chèque', 4000000, 'MG', true, '{"cre":"T. Randria","grille":"Gros","src":"Shop","sync":"attente"}'),
  ('CLI-000311', 'C', 'SUPERETTE IVANDRY', null, null, '033 22 111 44', null, null, null, null, null, 'Madagascar', null, null, null, null, 'DETAIL', 'Vente épicerie', '411000', null, 0, 0, 'Espèces', 3000000, 'FR', true, '{"grille":"Détail","src":"Shop","sync":"attente"}'),
  ('CLI-000205', 'C', 'RESTAURANT LE JARDIN', null, null, '034 88 999 12', null, null, null, null, null, 'Madagascar', null, null, null, null, null, null, '411000', null, null, null, null, 2000000, 'EN', true, '{"src":"Shop","sync":"attente"}'),
  ('FRN-000021', 'F', 'GRANDS MOULINS DAKAR', 'GMD', 'SA', '020 22 333 44', null, 'commandes@grandsmoulins.sn', 'www.grandsmoulins.sn', 'Zone industrielle Dakar', null, 'Sénégal', '3000456789', null, null, null, null, null, '401000', 'FRN0021', 2, 45, 'Virement bancaire', null, null, true, '{"agence":"00012","banque":"BOA Madagascar","cle":"45","codeBanque":"00005","cre":"N. Rabe","modalite":"30 jours fin de mois","numCompte":"01234567890","src":"Shop","swift":"AFRIMGMGXXX","sync":"attente"}'),
  ('FRN-000045', 'F', 'SOCIETE HUILERIE SOA', null, 'SARL', '020 22 777 88', null, 'ventes@huileriesoa.mg', null, null, null, 'Madagascar', null, null, null, null, null, null, '401000', 'FRN0045', 0, 30, 'Mobile Money', null, null, true, '{"cre":"N. Rabe","src":"Shop","sync":"attente"}'),
  ('CLI-000402', 'C', 'MELLIS SUPERMARCHE', null, null, '034 11 402 02', null, null, null, null, null, 'Madagascar', null, null, null, null, null, null, '411000', null, null, null, null, 6000000, 'FR', true, '{"src":"Shop","sync":"attente"}'),
  ('CLI-000417', 'C', 'VIDZAR DISTRIBUTION', null, null, '032 11 417 17', null, null, null, null, null, 'Madagascar', null, null, null, null, null, null, '411000', null, null, null, null, 4000000, 'MG', true, '{"src":"Shop","sync":"attente"}'),
  ('CLI-000433', 'C', 'SORAJ ALIMENTAIRE', null, null, '033 11 433 33', null, null, null, null, null, 'Madagascar', null, null, null, null, null, null, '411000', null, null, null, null, 3500000, 'MG', true, '{"src":"Shop","sync":"attente"}'),
  ('CLI-000450', 'C', 'HOTEL LE LOKARO', null, null, '034 11 450 50', null, null, null, null, null, 'Madagascar', null, null, null, null, null, null, '411000', null, null, null, null, 2500000, 'EN', true, '{"src":"Shop","sync":"attente"}'),
  ('CLI-000468', 'C', 'CHARCUTERIE LEWIS', null, null, '032 11 468 68', null, null, null, null, null, 'Madagascar', null, null, null, null, null, null, '411000', null, null, null, null, 2000000, 'FR', true, '{"src":"Shop","sync":"attente"}')
on conflict do nothing;

-- Contacts des tiers
insert into public.tiers_contacts (tiers_code, rang, nom, fonction, telephone, email, principal) values
  ('CLI-000142', 1, 'Hanta Rakoto', 'Gérante', '034 12 345 67', 'hanta@boutiquetana.mg', true),
  ('CLI-000142', 2, 'Tojo Andry', 'Comptable', '034 12 345 68', null, false),
  ('CLI-000087', 1, 'Naina Rasoa', 'Responsable achats', '032 45 678 90', null, true),
  ('FRN-000021', 1, 'Moussa Diop', 'Responsable export', '+221 77 123 45 67', 'm.diop@grandsmoulins.sn', true)
on conflict do nothing;

commit;
