-- Règles d'accès des budgets (1.18), sur une base Postgres jetable : schémas V1.0.0 à V1.3.0 appliqués, auth simulé (auth.uid() lit app.moi). Tout est annulé à la fin.
\set ON_ERROR_STOP 1
begin;
create function pg_temp.moi(e text) returns void language sql as $$ select set_config('app.moi', (select id::text from auth.users where email = e), true) $$;
create function pg_temp.refus(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when others then return true; end $$;
create function pg_temp.v(ok boolean, t text) returns void language plpgsql as $$ begin if ok is not true then raise exception 'ÉCHEC %', t; end if; raise notice 'OK %', t; end $$;
grant select on auth.users to authenticated;
insert into auth.users(email) values ('nouvelle@x.ca'), ('conjoint@x.ca'), ('autre@x.ca');
set local role authenticated;
do $$
declare c text; p text; p2 text; n int;
begin
  perform pg_temp.moi('nouvelle@x.ca');
  perform pg_temp.v((select count(*) = 0 from public.mes_budgets()), 'nouveau compte : aucun budget imposé');
  c := public.creer_budget('Couple');
  insert into public.operations(budget_id, id, date, type, donnees) values (c, 'o1', '2026-12-01', 'dep', '{"montant":100}');
  perform pg_temp.v((select count(*) = 1 and bool_and(mien and not perso) from public.mes_budgets()), 'un seul budget partagé, sans personnel');
  perform pg_temp.moi('conjoint@x.ca'); perform public.budget_perso(); perform public.rejoindre_budget(c);
  perform pg_temp.v((select count(*) = 2 from public.mes_budgets()) and (select count(*) = 1 from public.operations), 'le membre voit le budget rejoint');
  perform pg_temp.v((select count(*) = 0 from public.membres_de_mes_budgets()), 'le membre ne voit pas la liste des accès');
  perform pg_temp.v(pg_temp.refus(format('select public.supprimer_budget(%L)', c)), 'le membre ne peut pas supprimer');
  perform pg_temp.moi('autre@x.ca');
  perform pg_temp.v((select count(*) = 0 from public.operations) and pg_temp.refus(format('select public.supprimer_budget(%L)', c)), 'un étranger ne voit rien et ne supprime rien');
  perform pg_temp.moi('nouvelle@x.ca');
  perform pg_temp.v((select string_agg(courriel, ',' order by courriel) = 'conjoint@x.ca,nouvelle@x.ca' from public.membres_de_mes_budgets()), 'le créateur voit les courriels');
  perform public.supprimer_budget(c);
  perform pg_temp.v((select count(*) = 0 from public.operations) and (select supprime_le is not null from public.mes_budgets()), 'supprimé : caché, encore dans la liste du créateur');
  perform pg_temp.v(pg_temp.refus(format('insert into public.operations(budget_id,id,date,type,donnees) values (%L,''o2'',''2026-12-01'',''dep'',''{}'')', c)), 'supprimé : aucune écriture');
  perform pg_temp.moi('conjoint@x.ca');
  perform pg_temp.v((select count(*) = 1 from public.mes_budgets()) and pg_temp.refus(format('select public.restaurer_budget(%L)', c)) and pg_temp.refus(format('select public.rejoindre_budget(%L)', c)), 'supprimé : disparu chez le membre, code refusé');
  perform pg_temp.moi('nouvelle@x.ca'); perform public.restaurer_budget(c);
  perform pg_temp.v((select count(*) = 1 from public.operations), 'restauré : opérations intactes');
  perform pg_temp.moi('conjoint@x.ca');
  perform pg_temp.v((select count(*) = 1 from public.operations), 'restauré : revient chez le membre');
  perform pg_temp.moi('nouvelle@x.ca'); perform public.quitter_budget(c);
  perform pg_temp.v((select count(*) = 0 from public.mes_budgets()), 'le créateur peut partir');
  perform pg_temp.moi('conjoint@x.ca');
  perform pg_temp.v((select mien from public.mes_budgets() where id = c), 'le membre restant devient responsable');
  perform pg_temp.v(pg_temp.refus(format('select public.quitter_budget(%L)', c)), 'seul dans le budget : supprimer, pas quitter');
  select id into p from public.mes_budgets() where perso;
  perform public.supprimer_budget(p); p2 := public.budget_perso(); perform public.restaurer_budget(p);
  perform pg_temp.v(p <> p2 and (select count(*) = 1 from public.mes_budgets() where perso), 'personnel remplacé puis restauré : aucun conflit');
  perform public.supprimer_budget(c); perform public.supprimer_mon_compte();
end $$;
reset role;
select pg_temp.v((select count(*) = 0 from public.budgets), 'compte supprimé : ses budgets partent avec lui');
rollback;
