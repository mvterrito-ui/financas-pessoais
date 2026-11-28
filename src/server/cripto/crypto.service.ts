import { exigirTenant, type AuthContext } from '@/server/auth/context'
import { ok } from '@/server/fluxo/crud'
import { ErroHttp } from '@/server/erro'
import { cryptoMesSchema, cryptoRenomearSchema } from './crypto.schema'

// Cripto mês a mês (tabela crypto_mes). Filtro por tenant explícito: pelo RLS
// um gerente veria as outras contas.
export const cryptoService = {
  list: async (ctx: AuthContext) =>
    ok(
      await ctx.supabase
        .from('crypto_mes')
        .select('*')
        .eq('tenant_id', exigirTenant(ctx))
        .order('exchange', { ascending: true })
        .order('mes', { ascending: true }),
    ),

  set: async (ctx: AuthContext, input: unknown) => {
    const values = cryptoMesSchema.parse(input)
    return ok(
      await ctx.supabase
        .from('crypto_mes')
        .upsert({ ...values, tenant_id: exigirTenant(ctx) }, { onConflict: 'tenant_id,exchange,mes' })
        .select()
        .single(),
    )
  },

  // Troca o nome da corretora em todos os meses e no detalhamento.
  renomear: async (ctx: AuthContext, input: unknown) => {
    const { de, para } = cryptoRenomearSchema.parse(input)
    const tenant = exigirTenant(ctx)
    if (de === para) return { ok: true }
    const existe = ok(
      await ctx.supabase.from('crypto_mes').select('id').eq('tenant_id', tenant).eq('exchange', para).limit(1),
    )
    if (existe.length) throw new ErroHttp(400, `Já existe a corretora ${para}`)
    ok(await ctx.supabase.from('crypto_mes').update({ exchange: para }).eq('tenant_id', tenant).eq('exchange', de))
    ok(await ctx.supabase.from('crypto_item').update({ exchange: para }).eq('tenant_id', tenant).eq('exchange', de))
    return { ok: true }
  },

  // Remove a corretora inteira: todos os meses e o detalhamento.
  removerCorretora: async (ctx: AuthContext, exchange: string) => {
    const tenant = exigirTenant(ctx)
    ok(await ctx.supabase.from('crypto_mes').delete().eq('tenant_id', tenant).eq('exchange', exchange))
    ok(await ctx.supabase.from('crypto_item').update({ ativo: false }).eq('tenant_id', tenant).eq('exchange', exchange))
    return { ok: true }
  },
}
