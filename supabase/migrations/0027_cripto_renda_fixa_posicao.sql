-- =====================================================================
-- 0027_cripto_renda_fixa_posicao.sql: Cripto e Renda Fixa por posição
-- Cada mês passa a guardar o TOTAL APLICADO e o VALOR ATUAL naquele mês
-- (digitados à mão). Mês sem registro repete o último mês preenchido.
-- As colunas aporte/resultado ficam como estavam, sem apagar nada.
-- =====================================================================

alter table public.crypto_mes
  add column aplicado numeric(14,2) not null default 0,
  add column atual    numeric(14,2) not null default 0;

alter table public.fixed_income_mes
  add column aplicado numeric(14,2) not null default 0,
  add column atual    numeric(14,2) not null default 0;

-- Converte o que já existe: posição = soma dos meses até ali.
update public.crypto_mes c
  set aplicado = p.aplicado, atual = p.atual
  from (
    select id,
      sum(aporte) over w as aplicado,
      sum(aporte + resultado) over w as atual
    from public.crypto_mes
    window w as (partition by tenant_id, exchange order by mes)
  ) p
  where p.id = c.id;

update public.fixed_income_mes f
  set aplicado = p.aplicado, atual = p.atual
  from (
    select id,
      sum(aporte) over w as aplicado,
      sum(aporte + resultado) over w as atual
    from public.fixed_income_mes
    window w as (partition by fixed_income_id order by mes)
  ) p
  where p.id = f.id;
