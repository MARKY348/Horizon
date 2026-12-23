-- Horizon 1.17 : document « emprunts » (même table, mêmes règles d'accès). Ajout seulement : aucune donnée existante n'est modifiée.
-- À appliquer avant de publier la version 1.17.0.
begin;
alter table public.documents drop constraint documents_cle_check;
alter table public.documents add constraint documents_cle_check
  check (cle in ('reglages','comptes','objectifs','recurrents','annuelles','placements','emprunts'));
commit;
