-- BreezyList : tables et règles de sécurité (étape 9a)
-- Déjà exécuté dans Supabase. Gardé ici pour pouvoir recréer la base.
-- Aucun secret dans ce fichier : le dépôt est public.

-- ---------------------------------------------------------------
-- 1. Qui a le droit d'entrer ?
-- ---------------------------------------------------------------
-- Le schéma "prive" n'est pas accessible depuis Internet.
-- Avoir un compte ne suffit pas : il faut aussi être dans prive.membres.
create schema prive;

create table prive.membres (
  utilisateur_id uuid primary key references auth.users (id) on delete cascade,
  prenom text not null
);
alter table prive.membres enable row level security;

-- Répond vrai si la personne connectée fait partie de la famille.
-- "security definer" : la fonction peut lire prive.membres, pas la personne.
create function prive.est_membre() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from prive.membres where utilisateur_id = (select auth.uid())
  );
$$;

revoke all on function prive.est_membre() from public;
grant usage on schema prive to authenticated;
grant execute on function prive.est_membre() to authenticated;

-- ---------------------------------------------------------------
-- 2. Les tables (mêmes données que dans l'appli)
-- ---------------------------------------------------------------
-- modifie_le = heure de la modification sur le téléphone (voir partie 3)

create table public.rayons (
  id text primary key,
  nom text not null,
  parent text references public.rayons (id),
  ordre integer not null,
  modifie_le timestamptz not null default now()
);

create table public.produits (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  rayon_id text not null references public.rayons (id),
  unite text not null,
  marque text not null default '',
  achat text not null default 'recette'
    check (achat in ('recette', 'regulier', 'placard')), -- 'regulier' : ancien, remplacé par favori
  favori boolean not null default false, -- pastille d'ajout rapide sur la liste
  modifie_le timestamptz not null default now()
);

create table public.recettes (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  portions numeric not null check (portions > 0),
  categories text[] not null default '{}',
  notes text not null default '',
  -- [{ "produitId": "...", "quantite": 200 }] : enregistrés d'un bloc avec la recette
  ingredients jsonb not null default '[]' check (jsonb_typeof(ingredients) = 'array'),
  modifie_le timestamptz not null default now()
);

create table public.planning (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  repas text not null check (repas in ('midi', 'soir')),
  personnes numeric not null check (personnes > 0),
  -- "on delete cascade" : supprimer le plat retire aussi ses repas et leurs restes
  recette_id uuid references public.recettes (id) on delete cascade,
  restes_de uuid references public.planning (id) on delete cascade,
  modifie_le timestamptz not null default now(),
  -- Un repas est soit une recette, soit des restes, jamais les deux
  check (num_nonnulls(recette_id, restes_de) = 1)
);

create table public.liste (
  id uuid primary key default gen_random_uuid(),
  semaine date not null,
  produit_id uuid not null references public.produits (id) on delete cascade,
  manuel boolean not null default false,
  quantite_manuelle numeric,
  marque text, -- vide (null) = marque habituelle du produit
  coche boolean not null default false,
  quantite_achetee numeric, -- null = inconnue
  sans_quantite_achetes integer not null default 0,
  modifie_le timestamptz not null default now(),
  unique (semaine, produit_id) -- un produit n'apparaît qu'une fois par semaine
);

-- Accélère les recherches entre tables
create index on public.rayons (parent);
create index on public.produits (rayon_id);
create index on public.planning (recette_id);
create index on public.planning (restes_de);
create index on public.liste (produit_id);

-- ---------------------------------------------------------------
-- 3. En cas de conflit, la dernière modification gagne
-- ---------------------------------------------------------------
-- Un téléphone resté sans réseau peut envoyer une modification ancienne :
-- elle est ignorée si quelqu'un a modifié la même ligne depuis.
create function prive.garder_la_plus_recente() returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- Un téléphone dont l'horloge avance ne doit pas bloquer les autres
  new.modifie_le := least(new.modifie_le, now());
  if tg_op = 'UPDATE' and new.modifie_le < old.modifie_le then
    return null; -- modification ignorée
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------
-- 4. Sécurité et synchronisation, identiques pour les 5 tables
-- ---------------------------------------------------------------
do $$
declare
  nom_table text;
begin
  foreach nom_table in array array['rayons', 'produits', 'recettes', 'planning', 'liste'] loop
    execute format('create trigger garder_la_plus_recente before insert or update on public.%I
      for each row execute function prive.garder_la_plus_recente()', nom_table);

    -- Sans connexion : aucun droit. Connecté : lire, ajouter, modifier, supprimer…
    execute format('revoke all on public.%I from anon, authenticated', nom_table);
    execute format('grant select, insert, update, delete on public.%I to authenticated', nom_table);

    -- …mais seulement pour les membres de la famille
    execute format('alter table public.%I enable row level security', nom_table);
    execute format('create policy "Famille seulement" on public.%I for all to authenticated
      using ((select prive.est_membre())) with check ((select prive.est_membre()))', nom_table);

    -- Prévient les autres téléphones à chaque changement
    execute format('alter publication supabase_realtime add table public.%I', nom_table);
  end loop;
end;
$$;
