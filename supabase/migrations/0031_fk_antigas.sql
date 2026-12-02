-- =====================================================================
-- 0031_fk_antigas.sql
-- A 0030 criou chaves estrangeiras (coluna, tenant_id). As antigas, só pela
-- coluna, ficaram redundantes e deixam o Supabase com duas ligações entre as
-- mesmas tabelas: a consulta do Patrimônio que junta wealth_snapshot com
-- wealth_place passou a dar erro ("more than one relationship was found").
-- Aqui as antigas são removidas. Seguro pra rodar mais de uma vez.
-- =====================================================================

do $$
declare
  r record;
  c record;
begin
  for r in
    select * from (values
      ('wealth_snapshot',    'place_id',        'wealth_place'),
      ('annual_category',    'group_id',        'annual_group'),
      ('annual_item',        'group_id',        'annual_group'),
      ('annual_item',        'category_id',     'annual_category'),
      ('annual_value',       'item_id',         'annual_item'),
      ('recorrencia',        'item_id',         'annual_item'),
      ('recorrencia',        'budget_id',       'budget_bucket'),
      ('recorrencia_pausa',  'recorrencia_id',  'recorrencia'),
      ('recorrencia_valor',  'recorrencia_id',  'recorrencia'),
      ('transaction',        'item_id',         'annual_item'),
      ('transaction',        'recorrencia_id',  'recorrencia'),
      ('transaction',        'budget_id',       'budget_bucket'),
      ('consorcio_reajuste', 'consorcio_id',    'consorcio'),
      ('fixed_income_mes',   'fixed_income_id', 'fixed_income')
    ) as t(filho, coluna, pai)
  loop
    -- Só remove a antiga se a nova existir.
    if not exists (
      select 1 from pg_constraint where conname = r.filho || '_' || r.coluna || '_tenant_fkey'
    ) then
      raise exception 'Falta a chave nova de %.% (rode a 0030 antes)', r.filho, r.coluna;
    end if;

    for c in
      select con.conname
      from pg_constraint con
      where con.contype = 'f'
        and con.conrelid = format('public.%I', r.filho)::regclass
        and con.confrelid = format('public.%I', r.pai)::regclass
        and array_length(con.conkey, 1) = 1
        and con.conkey[1] = (
          select attnum from pg_attribute
          where attrelid = con.conrelid and attname = r.coluna
        )
    loop
      execute format('alter table public.%I drop constraint %I', r.filho, c.conname);
    end loop;
  end loop;
end $$;

-- Recarrega o cache de relações da API do Supabase.
notify pgrst, 'reload schema';
