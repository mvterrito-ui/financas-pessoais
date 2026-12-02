-- =====================================================================
-- 0030_isolamento_tenant.sql
-- 1) Tira o papel "manager" das políticas: cada conta vê só os próprios
--    dados, sem exceção. O papel nunca foi usado pelo app.
-- 2) Chaves estrangeiras com tenant: um registro só pode apontar pra outro
--    da MESMA conta (antes o banco aceitava o id de outra conta).
-- Seguro pra rodar mais de uma vez.
-- =====================================================================

-- ---------- 1) políticas sem is_manager()
do $$
declare
  p record;
  usando text;
  checando text;
begin
  for p in
    select tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (qual ilike '%is_manager%' or with_check ilike '%is_manager%')
  loop
    usando := regexp_replace(p.qual, '\s+OR\s+(public\.)?is_manager\(\)', '', 'gi');
    checando := regexp_replace(p.with_check, '\s+OR\s+(public\.)?is_manager\(\)', '', 'gi');
    if usando is not null then
      execute format('alter policy %I on public.%I using (%s)', p.policyname, p.tablename, usando);
    end if;
    if checando is not null then
      execute format('alter policy %I on public.%I with check (%s)', p.policyname, p.tablename, checando);
    end if;
  end loop;

  if exists (
    select 1 from pg_policies
    where schemaname = 'public' and (qual ilike '%is_manager%' or with_check ilike '%is_manager%')
  ) then
    raise exception 'Ainda há política usando is_manager()';
  end if;
end $$;

drop function if exists public.is_manager();

-- ---------- 2) chaves estrangeiras com tenant
-- O pai ganha unique (id, tenant_id); o filho aponta pro par (id, tenant_id).
do $$
declare
  pai text;
  r record;
  nome text;
begin
  foreach pai in array array[
    'wealth_place', 'annual_group', 'annual_category', 'annual_item',
    'recorrencia', 'budget_bucket', 'consorcio', 'fixed_income'
  ] loop
    nome := pai || '_id_tenant_key';
    if not exists (select 1 from pg_constraint where conname = nome) then
      execute format('alter table public.%I add constraint %I unique (id, tenant_id)', pai, nome);
    end if;
  end loop;

  for r in
    select * from (values
      ('wealth_snapshot',    'place_id',        'wealth_place',    'cascade'),
      ('annual_category',    'group_id',        'annual_group',    'cascade'),
      ('annual_item',        'group_id',        'annual_group',    'cascade'),
      ('annual_item',        'category_id',     'annual_category', 'set null'),
      ('annual_value',       'item_id',         'annual_item',     'cascade'),
      ('recorrencia',        'item_id',         'annual_item',     'set null'),
      ('recorrencia',        'budget_id',       'budget_bucket',   'set null'),
      ('recorrencia_pausa',  'recorrencia_id',  'recorrencia',     'cascade'),
      ('recorrencia_valor',  'recorrencia_id',  'recorrencia',     'cascade'),
      ('transaction',        'item_id',         'annual_item',     'set null'),
      ('transaction',        'recorrencia_id',  'recorrencia',     'set null'),
      ('transaction',        'budget_id',       'budget_bucket',   'set null'),
      ('consorcio_reajuste', 'consorcio_id',    'consorcio',       'cascade'),
      ('fixed_income_mes',   'fixed_income_id', 'fixed_income',    'cascade')
    ) as t(filho, coluna, pai, acao)
  loop
    nome := r.filho || '_' || r.coluna || '_tenant_fkey';
    if exists (select 1 from pg_constraint where conname = nome) then
      continue;
    end if;
    -- "set null" zera só a coluna do vínculo (o tenant_id continua).
    execute format(
      'alter table public.%I add constraint %I foreign key (%I, tenant_id) references public.%I (id, tenant_id) on delete %s',
      r.filho, nome, r.coluna, r.pai,
      case when r.acao = 'cascade' then 'cascade' else format('set null (%I)', r.coluna) end
    );
  end loop;
end $$;
