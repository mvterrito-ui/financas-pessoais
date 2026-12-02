import { exigirTenant, type AuthContext } from '@/server/auth/context'
import { buscarTudo, ok } from '@/server/fluxo/crud'
import { ErroHttp } from '@/server/erro'
import { posicao, type Posicao } from '@/server/investimentos/mensal.calc'
import { mesAtualBR } from '@/server/patrimonio/patrimonio.calc'
import { fixedIncomeRepo } from './fixed-income.repo'
import {
  fixedIncomeCreateSchema,
  fixedIncomeMesSchema,
  fixedIncomeUpdateSchema,
} from './fixed-income.schema'

export const fixedIncomeService = {
  // Filtro por tenant explícito: pelo RLS um gerente veria as outras contas.
  // `todos`: inclui os removidos (a tela de Renda Fixa mostra nos meses passados).
  list: async (ctx: AuthContext, todos = false) => {
    let q = ctx.supabase.from('fixed_income').select('*').eq('tenant_id', exigirTenant(ctx))
    if (!todos) q = q.eq('ativo', true)
    return ok(await q.order('nome', { ascending: true }))
  },

  create: (ctx: AuthContext, input: unknown) => {
    const values = fixedIncomeCreateSchema.parse(input)
    return fixedIncomeRepo.create(ctx.supabase, { ...values, tenant_id: exigirTenant(ctx) })
  },

  update: (ctx: AuthContext, id: string, input: unknown) => {
    const values = fixedIncomeUpdateSchema.parse(input)
    return fixedIncomeRepo.update(ctx.supabase, id, values)
  },

  // Remove a partir do mês atual: grava o mês de encerramento (valor zero) e
  // apaga só os meses futuros. Os meses anteriores continuam no histórico.
  remover: async (ctx: AuthContext, id: string) => {
    const tenant = exigirTenant(ctx)
    const titulo = ok(
      await ctx.supabase.from('fixed_income').select('id').eq('tenant_id', tenant).eq('id', id),
    )
    if (titulo.length === 0) throw new ErroHttp(404, 'Aplicação não encontrada')
    const mes = mesAtualBR()
    ok(
      await ctx.supabase
        .from('fixed_income_mes')
        .delete()
        .eq('tenant_id', tenant)
        .eq('fixed_income_id', id)
        .gt('mes', mes),
    )
    ok(
      await ctx.supabase.from('fixed_income_mes').upsert(
        { tenant_id: tenant, fixed_income_id: id, mes, aplicado: 0, atual: 0, encerrado: true },
        { onConflict: 'fixed_income_id,mes' },
      ),
    )
    await fixedIncomeRepo.softDelete(ctx.supabase, id)
  },

  // ---- mês a mês ----
  meses: (ctx: AuthContext) => {
    const tenant = exigirTenant(ctx)
    return buscarTudo((de, ate) =>
      ctx.supabase
        .from('fixed_income_mes')
        .select('*')
        .eq('tenant_id', tenant)
        .order('mes', { ascending: true })
        .order('id', { ascending: true })
        .range(de, ate),
    )
  },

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
        .select('mes, aplicado, atual')
        .eq('tenant_id', tenant)
        .eq('fixed_income_id', values.fixed_income_id),
    ) as Posicao[]
    const t = posicao(meses, mesAtualBR().slice(0, 7))
    await fixedIncomeRepo.update(ctx.supabase, values.fixed_income_id, {
      valor_aplicado: t.aplicado,
      valor_atual: t.atual,
    })
    return linha
  },
}
