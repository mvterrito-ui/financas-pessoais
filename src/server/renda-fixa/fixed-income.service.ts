import { exigirTenant, type AuthContext } from '@/server/auth/context'
import { ok } from '@/server/fluxo/crud'
import { acumulado, type Movimento } from '@/server/investimentos/mensal.calc'
import { fixedIncomeRepo } from './fixed-income.repo'
import {
  fixedIncomeCreateSchema,
  fixedIncomeMesSchema,
  fixedIncomeUpdateSchema,
} from './fixed-income.schema'

export const fixedIncomeService = {
  // Filtro por tenant explícito: pelo RLS um gerente veria as outras contas.
  list: async (ctx: AuthContext) =>
    ok(
      await ctx.supabase
        .from('fixed_income')
        .select('*')
        .eq('tenant_id', exigirTenant(ctx))
        .eq('ativo', true)
        .order('nome', { ascending: true }),
    ),

  create: (ctx: AuthContext, input: unknown) => {
    const values = fixedIncomeCreateSchema.parse(input)
    return fixedIncomeRepo.create(ctx.supabase, { ...values, tenant_id: exigirTenant(ctx) })
  },

  update: (ctx: AuthContext, id: string, input: unknown) => {
    const values = fixedIncomeUpdateSchema.parse(input)
    return fixedIncomeRepo.update(ctx.supabase, id, values)
  },

  softDelete: (ctx: AuthContext, id: string) => fixedIncomeRepo.softDelete(ctx.supabase, id),

  // ---- mês a mês ----
  meses: async (ctx: AuthContext) =>
    ok(
      await ctx.supabase
        .from('fixed_income_mes')
        .select('*')
        .eq('tenant_id', exigirTenant(ctx))
        .order('mes', { ascending: true }),
    ),

  gravarMes: async (ctx: AuthContext, input: unknown) => {
    const values = fixedIncomeMesSchema.parse(input)
    const tenant = exigirTenant(ctx)
    const linha = ok(
      await ctx.supabase
        .from('fixed_income_mes')
        .upsert({ ...values, tenant_id: tenant }, { onConflict: 'fixed_income_id,mes' })
        .select()
        .single(),
    )
    // Atualiza o total do título (usado no Patrimônio e na Visão geral).
    const meses = ok(
      await ctx.supabase
        .from('fixed_income_mes')
        .select('mes, aporte, resultado')
        .eq('tenant_id', tenant)
        .eq('fixed_income_id', values.fixed_income_id),
    ) as Movimento[]
    const t = acumulado(meses)
    await fixedIncomeRepo.update(ctx.supabase, values.fixed_income_id, {
      valor_aplicado: t.aplicado,
      valor_atual: t.atual,
    })
    return linha
  },
}
