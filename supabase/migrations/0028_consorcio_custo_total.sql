-- =====================================================================
-- 0028_consorcio_custo_total.sql: custo total da cota (opcional)
-- Valor que a administradora mostra como custo total (carta + taxa de
-- administração + fundo de reserva + seguro). Com ele, o saldo devedor é
-- custo total menos o já pago, em vez de estimado pela parcela atual.
-- =====================================================================
alter table public.consorcio
  add column custo_total numeric(14,2) check (custo_total is null or custo_total >= 0);
