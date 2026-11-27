import { z } from 'zod'
import { exigirTenant, type AuthContext } from '@/server/auth/context'
import { makeRepo, ok } from '@/server/fluxo/crud'
import { normalizarTickerExterior } from '@/server/cotacao'
import { parcial } from '@/server/zod-util'

// Ação/ETF dos EUA: mesmo formato de posição das ações da B3, preço em US$.
const exteriorCreateSchema = z.object({
  ticker: z
    .string()
    .trim()
    .min(1, 'Informe o ticker')
    .max(10)
    .transform(normalizarTickerExterior)
    .refine((t) => /^[A-Z][A-Z0-9-]{0,9}$/.test(t), 'Ticker inválido'),
  quantidade: z.number().min(0),
  preco_medio: z.number().min(0),
})
const exteriorUpdateSchema = parcial(exteriorCreateSchema)

const repo = makeRepo('acao_exterior')

export const exteriorService = {
  // Filtro por tenant explícito: pelo RLS um gerente veria outras contas.
  list: async (ctx: AuthContext) =>
    ok(
      await ctx.supabase
        .from('acao_exterior')
        .select('*')
        .eq('tenant_id', exigirTenant(ctx))
        .eq('ativo', true)
        .order('ticker', { ascending: true }),
    ),

  create: (ctx: AuthContext, input: unknown) =>
    repo.create(ctx.supabase, { ...exteriorCreateSchema.parse(input), tenant_id: exigirTenant(ctx) }),

  update: (ctx: AuthContext, id: string, input: unknown) =>
    repo.update(ctx.supabase, id, exteriorUpdateSchema.parse(input)),

  softDelete: (ctx: AuthContext, id: string) => repo.softDelete(ctx.supabase, id),
}
