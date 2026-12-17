-- SoftShop (maquette) : tables des référentiels dans Supabase
--   sites, dépôts, devises et cours, unités, grilles tarifaires, articles, tiers (clients et fournisseurs)
-- À exécuter après schema.sql : SQL Editor > New query > coller > Run. Peut être relancé sans perte de données.
-- Adapté du dossier de conception (conception-bdd.html) à PostgreSQL et à ce que la maquette saisit.
-- ATTENTION : accès ouvert à toute personne qui possède la clé publique. Données fictives uniquement.

-- ── Organisation ────────────────────────────────────────────────
create table if not exists public.sites (
  code text primary key,
  nom text not null,
  ville text,
  adresse text,
  projet text,
  actif boolean not null default true,
  par_defaut boolean not null default false,
  maj timestamptz not null default now()
);

create table if not exists public.depots (
  code text primary key,
  libelle text not null,
  type text,
  site text,
  site_code text references public.sites (code) on update cascade on delete set null,
  defaut_du_site boolean not null default false,
  categorie_stock text,
  actif boolean not null default true,
  maj timestamptz not null default now()
);

-- ── Devises ─────────────────────────────────────────────────────
create table if not exists public.devises (
  code text primary key,
  code_numerique text,
  libelle text not null,
  signe text,
  decimales smallint not null default 2 check (decimales between 0 and 4),
  principale boolean not null default false,
  actif boolean not null default true,
  maj timestamptz not null default now()
);

-- 1 unité de la devise = cours unités de la devise principale, à partir de date_cours
create table if not exists public.cours_devises (
  devise_code text not null references public.devises (code) on update cascade on delete cascade,
  date_cours date not null,
  cours numeric not null check (cours > 0),
  maj timestamptz not null default now(),
  primary key (devise_code, date_cours)
);

-- ── Unités ──────────────────────────────────────────────────────
create table if not exists public.unites (
  id text primary key,
  libelle text not null,
  abreviation text not null,
  type text,
  maj timestamptz not null default now()
);

create table if not exists public.unites_conditionnements (
  id text primary key,
  unite_id text not null references public.unites (id) on update cascade on delete cascade,
  libelle text not null,
  quantite numeric not null check (quantite > 0),
  maj timestamptz not null default now()
);

-- ── Articles et tarifs ──────────────────────────────────────────
create table if not exists public.grilles_tarifaires (
  code text primary key,
  libelle text not null,
  ordre integer not null default 0,
  par_defaut boolean not null default false,
  etat text not null default 'ACTIF',
  description text,
  coefficient numeric not null default 1,
  mode_defaut text not null default 'HT' check (mode_defaut in ('HT', 'TTC')),
  maj timestamptz not null default now()
);

create table if not exists public.articles (
  reference text primary key,
  designation text not null,
  categorie text,
  unite text,
  unite_id text references public.unites (id) on update cascade on delete set null,
  nature text,
  code_barres text,
  prix_vente numeric,
  type_prix_vente text not null default 'HT' check (type_prix_vente in ('HT', 'TTC')),
  prix_achat numeric,
  type_prix_achat text not null default 'HT' check (type_prix_achat in ('HT', 'TTC')),
  prix_achat_ttc numeric,
  taux_tva numeric,
  gere_en_stock boolean not null default true,
  seuil_alerte numeric,
  actif boolean not null default true,
  fiche jsonb not null default '{}'::jsonb,
  maj timestamptz not null default now()
);

create table if not exists public.grilles_prix (
  grille_code text not null references public.grilles_tarifaires (code) on update cascade on delete cascade,
  article_ref text not null references public.articles (reference) on update cascade on delete cascade,
  mode text not null default 'HT' check (mode in ('HT', 'TTC')),
  prix numeric not null,
  maj timestamptz not null default now(),
  primary key (grille_code, article_ref)
);

-- ── Tiers ───────────────────────────────────────────────────────
create table if not exists public.tiers (
  code text primary key,
  type text not null check (type in ('C', 'F')),
  raison_sociale text not null,
  nom_commercial text,
  forme_juridique text,
  telephone text,
  telephone_2 text,
  email text,
  site_web text,
  adresse text,
  region text,
  pays text,
  nif text,
  stat text,
  rcs text,
  categorie text,
  grille_code text references public.grilles_tarifaires (code) on update cascade on delete set null,
  categorie_comptable text,
  compte_collectif text,
  compte_auxiliaire text,
  remise_pct numeric,
  delai_reglement integer,
  mode_reglement text,
  plafond_credit numeric,
  langue text,
  actif boolean not null default true,
  fiche jsonb not null default '{}'::jsonb,
  maj timestamptz not null default now()
);

create table if not exists public.tiers_contacts (
  tiers_code text not null references public.tiers (code) on update cascade on delete cascade,
  rang smallint not null,
  nom text not null,
  fonction text,
  telephone text,
  email text,
  principal boolean not null default false,
  maj timestamptz not null default now(),
  primary key (tiers_code, rang)
);

-- ── Index des liens ─────────────────────────────────────────────
create index if not exists depots_site_idx on public.depots (site_code);
create index if not exists unites_conditionnements_unite_idx on public.unites_conditionnements (unite_id);
create index if not exists articles_unite_idx on public.articles (unite_id);
create index if not exists grilles_prix_article_idx on public.grilles_prix (article_ref);
create index if not exists tiers_grille_idx on public.tiers (grille_code);

-- ── Description (visible dans Table Editor) ─────────────────────
comment on table public.sites is 'Maquette SoftShop : sites';
comment on table public.depots is 'Maquette SoftShop : dépôts rattachés à un site';
comment on table public.devises is 'Maquette SoftShop : devises';
comment on table public.cours_devises is 'Maquette SoftShop : cours par devise et par date';
comment on table public.unites is 'Maquette SoftShop : unités de mesure';
comment on table public.unites_conditionnements is 'Maquette SoftShop : conditionnements d''une unité';
comment on table public.grilles_tarifaires is 'Maquette SoftShop : grilles tarifaires';
comment on table public.articles is 'Maquette SoftShop : articles (stock et CMUP absents : ils se calculent)';
comment on table public.grilles_prix is 'Maquette SoftShop : prix d''un article dans une grille';
comment on table public.tiers is 'Maquette SoftShop : clients (C) et fournisseurs (F) (encours absent : il se calcule)';
comment on table public.tiers_contacts is 'Maquette SoftShop : contacts d''un tiers';

-- ── Sécurité au niveau des lignes ───────────────────────────────
alter table public.sites enable row level security;
alter table public.depots enable row level security;
alter table public.devises enable row level security;
alter table public.cours_devises enable row level security;
alter table public.unites enable row level security;
alter table public.unites_conditionnements enable row level security;
alter table public.grilles_tarifaires enable row level security;
alter table public.articles enable row level security;
alter table public.grilles_prix enable row level security;
alter table public.tiers enable row level security;
alter table public.tiers_contacts enable row level security;

-- Date de mise à jour tenue par la base
create or replace function public.softshop_maj() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.maj := now();
  return new;
end $$;

-- Même règle d'accès que softshop_store, et date de mise à jour, sur chaque table
do $$
declare t text;
begin
  foreach t in array array['sites', 'depots', 'devises', 'cours_devises', 'unites', 'unites_conditionnements',
                           'grilles_tarifaires', 'articles', 'grilles_prix', 'tiers', 'tiers_contacts'] loop
    execute format('grant select, insert, update, delete on public.%I to anon', t);
    execute format('drop policy if exists %I on public.%I', t || '_anon', t);
    execute format('create policy %I on public.%I for all to anon using (true) with check (true)', t || '_anon', t);
    execute format('drop trigger if exists %I on public.%I', t || '_maj', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.softshop_maj()', t || '_maj', t);
  end loop;
end $$;

-- L'API prend en compte les nouvelles tables tout de suite
notify pgrst, 'reload schema';

-- Pour fermer l'accès à une table plus tard, par exemple :
--   drop policy articles_anon on public.articles;
