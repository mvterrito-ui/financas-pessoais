-- =====================================================================
-- 0026_cripto_renda_fixa_mensal.sql — Cripto e Renda Fixa mês a mês
-- Cada mês guarda o APORTE e o RESULTADO daquele mês. O total aplicado e
-- o valor atual são a soma dos meses.
-- As tabelas antigas (crypto_summary) ficam como estavam, sem apagar nada.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Cripto: um registro por (corretora, mês), valores em US$.
-- ---------------------------------------------------------------------
create table public.crypto_mes (
  id         uuid primary key default gen_random_uuid(),
  tenant_id  uuid not null references public.tenant (id) on delete cascade,
  exchange   text not null,
  mes        date not null check (extract(day from mes) = 1),
  aporte     numeric(14,2) not null default 0, -- negativo = resgate
  resultado  numeric(14,2) not null default 0, -- lucro (+) ou prejuízo (-) no mês
  created_at timestamptz not null default now(),
  unique (tenant_id, exchange, mes)
);
create index crypto_mes_tenant_id_idx on public.crypto_mes (tenant_id);

alter table public.crypto_mes enable row level security;

create policy "crypto_mes_select" on public.crypto_mes for select to authenticated
  using ( tenant_id = public.current_tenant_id() or public.is_manager() );
create policy "crypto_mes_insert" on public.crypto_mes for insert to authenticated
  with check ( tenant_id = public.current_tenant_id() or public.is_manager() );
create policy "crypto_mes_update" on public.crypto_mes for update to authenticated
  using ( tenant_id = public.current_tenant_id() or public.is_manager() )
  with check ( tenant_id = public.current_tenant_id() or public.is_manager() );
create policy "crypto_mes_delete" on public.crypto_mes for delete to authenticated
  using ( tenant_id = public.current_tenant_id() or public.is_manager() );

grant select, insert, update, delete on table public.crypto_mes to authenticated;

-- Converte o resumo anual (acumulado) em meses: cada ano vira a diferença
-- para o ano anterior, lançada em dezembro; o ano atual vai no mês atual.
-- A soma dos meses fica igual à posição de hoje de cada corretora.
insert into public.crypto_mes (tenant_id, exchange, mes, aporte, resultado)
select
  tenant_id,
  exchange,
  case
    when ano >= extract(year from now() at time zone 'America/Sao_Paulo')::int
      then date_trunc('month', now() at time zone 'America/Sao_Paulo')::date
    else make_date(ano, 12, 1)
  end,
  aplicado - coalesce(lag(aplicado) over w, 0),
  resultado - coalesce(lag(resultado) over w, 0)
from public.crypto_summary
window w as (partition by tenant_id, exchange order by ano)
on conflict (tenant_id, exchange, mes) do nothing;

-- Detalhamento passa a ser da corretora (não mais de corretora + ano).
-- Ficam ligados os itens do ano mais recente de cada corretora.
alter table public.crypto_item add column exchange text;
alter table public.crypto_item alter column summary_id drop not null;
update public.crypto_item i
  set exchange = s.exchange
  from public.crypto_summary s
  where i.summary_id = s.id
    and s.ano = (
      select max(s2.ano) from public.crypto_summary s2
      where s2.tenant_id = s.tenant_id and s2.exchange = s.exchange
    );

-- ---------------------------------------------------------------------
-- Renda Fixa: um registro por (título, mês), valores em R$.
-- fixed_income.valor_aplicado / valor_atual continuam existindo como total
-- (soma dos meses), recalculado pelo app a cada alteração.
-- ---------------------------------------------------------------------
create table public.fixed_income_mes (
  id              uuid primary key default gen_random_uuid(),
  tenant_id       uuid not null references public.tenant (id) on delete cascade,
  fixed_income_id uuid not null references public.fixed_income (id) on delete cascade,
  mes             date not null check (extract(day from mes) = 1),
  aporte          numeric(14,2) not null default 0, -- negativo = resgate
  resultado       numeric(14,2) not null default 0, -- rendimento do mês
  created_at      timestamptz not null default now(),
  unique (fixed_income_id, mes)
);
create index fixed_income_mes_tenant_id_idx on public.fixed_income_mes (tenant_id);

alter table public.fixed_income_mes enable row level security;

create policy "fixed_income_mes_select" on public.fixed_income_mes for select to authenticated
  using ( tenant_id = public.current_tenant_id() or public.is_manager() );
create policy "fixed_income_mes_insert" on public.fixed_income_mes for insert to authenticated
  with check ( tenant_id = public.current_tenant_id() or public.is_manager() );
create policy "fixed_income_mes_update" on public.fixed_income_mes for update to authenticated
  using ( tenant_id = public.current_tenant_id() or public.is_manager() )
  with check ( tenant_id = public.current_tenant_id() or public.is_manager() );
create policy "fixed_income_mes_delete" on public.fixed_income_mes for delete to authenticated
  using ( tenant_id = public.current_tenant_id() or public.is_manager() );

grant select, insert, update, delete on table public.fixed_income_mes to authenticated;

-- Valores que já existem: o aplicado entra no mês em que o título foi
-- cadastrado e o rendimento até hoje entra no mês atual.
insert into public.fixed_income_mes (tenant_id, fixed_income_id, mes, aporte, resultado)
select tenant_id, id, mes, sum(aporte), sum(resultado)
from (
  select tenant_id, id,
    date_trunc('month', created_at at time zone 'America/Sao_Paulo')::date as mes,
    valor_aplicado as aporte, 0::numeric as resultado
  from public.fixed_income
  union all
  select tenant_id, id,
    date_trunc('month', now() at time zone 'America/Sao_Paulo')::date,
    0, valor_atual - valor_aplicado
  from public.fixed_income
) v
where aporte <> 0 or resultado <> 0
group by tenant_id, id, mes;
