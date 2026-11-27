-- =====================================================================
-- 0025_acao_exterior.sql — Ações internacionais (bolsas dos EUA)
-- acao_exterior = uma posição: ticker + quantidade + preço médio em US$.
-- O preço ATUAL vem ao vivo (Yahoo Finance, ticker sem sufixo) no app.
-- No Patrimônio vira o bem automático 'exterior', em dólar.
-- =====================================================================

create table public.acao_exterior (
  id          uuid primary key default gen_random_uuid(),
  tenant_id   uuid not null references public.tenant (id) on delete cascade,
  ticker      text not null,
  quantidade  numeric(16,6) not null default 0,  -- aceita ação fracionada
  preco_medio numeric(14,4) not null default 0,  -- em US$
  ativo       boolean not null default true,
  created_at  timestamptz not null default now()
);
create index acao_exterior_tenant_id_idx on public.acao_exterior (tenant_id);

alter table public.acao_exterior enable row level security;

create policy "acao_exterior_select" on public.acao_exterior for select to authenticated
  using ( tenant_id = public.current_tenant_id() or public.is_manager() );
create policy "acao_exterior_insert" on public.acao_exterior for insert to authenticated
  with check ( tenant_id = public.current_tenant_id() or public.is_manager() );
create policy "acao_exterior_update" on public.acao_exterior for update to authenticated
  using ( tenant_id = public.current_tenant_id() or public.is_manager() )
  with check ( tenant_id = public.current_tenant_id() or public.is_manager() );
create policy "acao_exterior_delete" on public.acao_exterior for delete to authenticated
  using ( tenant_id = public.current_tenant_id() or public.is_manager() );

grant select, insert, update, delete on table public.acao_exterior to authenticated;

-- Novo bem automático do Patrimônio.
alter table public.wealth_place drop constraint if exists wealth_place_origem_check;
alter table public.wealth_place
  add constraint wealth_place_origem_check
  check (origem in ('acao', 'fii', 'renda_fixa', 'cripto', 'consorcio', 'exterior'));
