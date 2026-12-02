-- Remover uma corretora (Cripto) ou um título (Renda Fixa) não apaga mais o
-- histórico: grava um mês de encerramento, com valor zero, no mês da remoção.
-- Os meses anteriores continuam contando no Patrimônio.
alter table public.crypto_mes
  add column if not exists encerrado boolean not null default false;

alter table public.fixed_income_mes
  add column if not exists encerrado boolean not null default false;
