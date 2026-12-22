-- Horizon : suppression de son propre compte.
-- Un budget partagé qui a d'autres membres passe au plus ancien d'entre eux ; tout le reste est effacé avec le compte.
create or replace function public.supprimer_mon_compte() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); b record; h uuid;
begin
  if u is null then raise exception 'Connexion requise'; end if;
  for b in select id from public.budgets where proprio = u and not perso for update loop
    select m.user_id into h from public.membres m
      where m.budget_id = b.id and m.user_id <> u order by m.ajoute, m.user_id limit 1;
    if h is not null then
      update public.budgets set proprio = h where id = b.id;
      update public.membres set role = 'proprio' where budget_id = b.id and user_id = h;
    end if;
  end loop;
  delete from auth.users where id = u;
end $$;
revoke all on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
