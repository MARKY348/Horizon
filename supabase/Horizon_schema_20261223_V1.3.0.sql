-- Horizon 1.18 : créer, supprimer et restaurer ses budgets ; le créateur d'un budget partagé voit qui y a accès.
-- Aucune donnée existante n'est modifiée ni effacée. À appliquer avant de publier la version 1.18.0.
begin;

-- Supprimer un budget le cache à tout le monde, sans effacer ses données : son créateur peut le restaurer.
alter table public.budgets add column supprime_le timestamptz;
drop index public.budgets_un_perso;
create unique index budgets_un_perso on public.budgets(proprio) where perso and supprime_le is null;

create or replace function public.est_membre(b text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membres m join public.budgets x on x.id = m.budget_id
                 where m.budget_id = b and m.user_id = (select auth.uid()) and x.supprime_le is null)
$$;

-- Le budget personnel n'est plus créé d'office : la personne choisit à sa première connexion.
create or replace function public.nouvel_utilisateur() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profils(id, nom) values (new.id, left(coalesce(new.raw_user_meta_data->>'nom', split_part(new.email,'@',1), ''), 60)) on conflict do nothing;
  return new;
end $$;

-- Donne le budget personnel actif, ou en crée un.
create or replace function public.budget_perso() returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); b text;
begin
  if u is null then raise exception 'Connexion requise'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text, 0));
  select id into b from public.budgets where proprio = u and perso and supprime_le is null;
  if b is null then
    if (select count(*) from public.budgets where proprio = u) >= 100 then raise exception 'Trop de budgets'; end if;
    b := public.nouveau_code();
    insert into public.budgets(id, nom, perso, proprio) values (b, 'Personnel', true, u);
    insert into public.membres(budget_id, user_id, role) values (b, u, 'proprio');
  end if;
  insert into public.profils(id) values (u) on conflict do nothing;
  return b;
end $$;

create or replace function public.creer_budget(p_nom text) returns text
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); b text := public.nouveau_code();
begin
  if u is null then raise exception 'Connexion requise'; end if;
  if (select count(*) from public.budgets where proprio = u and supprime_le is null) >= 20
    or (select count(*) from public.budgets where proprio = u) >= 100 then raise exception 'Trop de budgets'; end if;
  insert into public.budgets(id, nom, proprio) values (b, left(btrim(p_nom), 40), u);
  insert into public.membres(budget_id, user_id, role) values (b, u, 'proprio');
  return b;
end $$;

create or replace function public.rejoindre_budget(p_code text) returns table(id text, nom text)
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); c text := upper(regexp_replace(coalesce(p_code,''), '[^A-Za-z0-9]', '', 'g'));
begin
  if u is null then raise exception 'Connexion requise'; end if;
  if not exists (select 1 from public.budgets x where x.id = c and not x.perso and x.supprime_le is null) then
    perform pg_sleep(0.5);
    raise exception 'Code inconnu' using errcode = 'P0002';
  end if;
  insert into public.membres(budget_id, user_id) values (c, u) on conflict do nothing;
  return query select x.id, x.nom from public.budgets x where x.id = c;
end $$;

-- Quitter ne supprime jamais les données. Si le créateur part, le plus ancien des autres membres prend sa place.
create or replace function public.quitter_budget(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); b public.budgets; h uuid;
begin
  if u is null then raise exception 'Connexion requise'; end if;
  select * into b from public.budgets where id = p_id for update;
  if b.perso then raise exception 'Le budget personnel ne se quitte pas'; end if;
  if b.proprio = u then
    select m.user_id into h from public.membres m
      where m.budget_id = p_id and m.user_id <> u order by m.ajoute, m.user_id limit 1;
    if h is null then raise exception 'Personne d''autre dans ce budget : supprime-le plutôt'; end if;
    update public.budgets set proprio = h where id = p_id;
    update public.membres set role = 'proprio' where budget_id = p_id and user_id = h;
  end if;
  delete from public.membres where budget_id = p_id and user_id = u;
end $$;

-- Mes budgets actifs, plus ceux que j'ai créés puis supprimés.
create function public.mes_budgets() returns table(id text, nom text, perso boolean, mien boolean, membres int, supprime_le timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.id, b.nom, b.perso, b.proprio = m.user_id,
    (select count(*)::int from public.membres n where n.budget_id = b.id), b.supprime_le
  from public.membres m join public.budgets b on b.id = m.budget_id
  where m.user_id = (select auth.uid()) and (b.supprime_le is null or b.proprio = m.user_id)
  order by b.perso desc, m.ajoute, b.id
$$;

-- Personnes qui ont accès aux budgets partagés que j'ai créés. Réservé au créateur.
create function public.membres_de_mes_budgets() returns table(budget_id text, user_id uuid, nom text, courriel text, ajoute timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.budget_id, m.user_id, coalesce(p.nom, ''), coalesce(u.email, '')::text, m.ajoute
  from public.budgets b join public.membres m on m.budget_id = b.id
    join auth.users u on u.id = m.user_id left join public.profils p on p.id = m.user_id
  where b.proprio = (select auth.uid()) and not b.perso and b.supprime_le is null
  order by m.budget_id, m.ajoute, m.user_id
$$;

create function public.supprimer_budget(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.budgets set supprime_le = now() where id = p_id and proprio = auth.uid() and supprime_le is null;
  if not found then raise exception 'Seul le créateur peut supprimer ce budget'; end if;
end $$;

-- Un ancien budget personnel devient un budget ordinaire si un autre budget personnel l'a remplacé.
create function public.restaurer_budget(p_id text) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid();
begin
  if u is null then raise exception 'Connexion requise'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text, 0));
  if (select count(*) from public.budgets where proprio = u and supprime_le is null) >= 20 then raise exception 'Trop de budgets'; end if;
  update public.budgets b set supprime_le = null,
    perso = b.perso and not exists (select 1 from public.budgets a where a.proprio = u and a.perso and a.supprime_le is null)
    where b.id = p_id and b.proprio = u and b.supprime_le is not null;
  if not found then raise exception 'Budget introuvable'; end if;
end $$;

-- Un budget déjà supprimé part avec le compte de son créateur, il n'est pas transmis.
create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); b record; h uuid;
begin
  if u is null then raise exception 'Connexion requise'; end if;
  for b in select id from public.budgets where proprio = u and not perso and supprime_le is null for update loop
    select m.user_id into h from public.membres m
      where m.budget_id = b.id and m.user_id <> u order by m.ajoute, m.user_id limit 1;
    if h is not null then
      update public.budgets set proprio = h where id = b.id;
      update public.membres set role = 'proprio' where budget_id = b.id and user_id = h;
    end if;
  end loop;
  delete from auth.users where id = u;
end $$;

revoke all on function public.mes_budgets(), public.membres_de_mes_budgets(), public.supprimer_budget(text), public.restaurer_budget(text) from public, anon;
grant execute on function public.mes_budgets(), public.membres_de_mes_budgets(), public.supprimer_budget(text), public.restaurer_budget(text) to authenticated;
commit;
