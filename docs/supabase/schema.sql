-- SoftShop (maquette) : table d'enregistrement des réglages dans Supabase
-- À exécuter une fois dans Supabase : SQL Editor > New query > coller > Run. Peut être relancé sans perte de données.
-- ATTENTION : la règle d'accès ci-dessous est ouverte à toute personne qui possède la clé publique du projet.
--             Utiliser un projet réservé à la maquette, avec des données fictives uniquement.

create table if not exists public.softshop_store (
  cle    text primary key check (cle like 'softshop.%'),
  valeur jsonb not null,
  maj    timestamptz not null default now()
);

comment on table public.softshop_store is 'Maquette SoftShop : un enregistrement par groupe de réglages (données fictives)';

-- Sécurité au niveau des lignes : sans règle d'accès, la table est fermée
alter table public.softshop_store enable row level security;

grant select, insert, update, delete on public.softshop_store to anon;

drop policy if exists softshop_store_anon on public.softshop_store;
create policy softshop_store_anon on public.softshop_store
  for all to anon
  using (cle like 'softshop.%')
  with check (cle like 'softshop.%');

-- Pour fermer l'accès plus tard :
--   drop policy softshop_store_anon on public.softshop_store;
