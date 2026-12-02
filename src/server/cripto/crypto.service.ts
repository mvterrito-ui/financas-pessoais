import { exigirTenant, type AuthContext } from '@/server/auth/context'
import { buscarTudo, ok } from '@/server/fluxo/crud'
import { mesAtualBR } from '@/server/patrimonio/patrimonio.calc'
import { ErroHttp } from '@/server/erro'
import { cryptoMesSchema, cryptoRenomearSchema } from './crypto.schema'

// Cripto mês a mês (tabela crypto_mes). Filtro por tenant explícito: pelo RLS
// um gerente veria as outras contas.
export const cryptoService = {
  list: (ctx: AuthContext) => {
    const tenant = exigirTenant(ctx)
    return buscarTudo((de, ate) =>
      ctx.supabase
        .from('crypto_mes')
        .select('*')
        .eq('tenant_id', tenant)
        .order('exchange', { ascending: true })
        .order('mes', { ascending: true })
        .range(de, ate),
    )
  },

  set: async (ctx: AuthContext, input: unknown) => {
    const values = cryptoMesSchema.parse(input)
    return ok(
      await ctx.supabase
        .from('crypto_mes')
        // encerrado: false reabre uma corretora removida com o mesmo nome.
        .upsert(
          { ...values, encerrado: false, tenant_id: exigirTenant(ctx) },
          { onConflict: 'tenant_id,exchange,mes' },
        )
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

  // Remove a corretora a partir do mês atual: grava o mês de encerramento
  // (valor zero) e apaga só os meses futuros. Os anteriores ficam no histórico.
  removerCorretora: async (ctx: AuthContext, exchange: string) => {
    const tenant = exigirTenant(ctx)
    const existe = ok(
      await ctx.supabase.from('crypto_mes').select('id').eq('tenant_id', tenant).eq('exchange', exchange).limit(1),
    )
    if (existe.length === 0) throw new ErroHttp(404, 'Corretora não encontrada')
    const mes = mesAtualBR()
    ok(
      await ctx.supabase
        .from('crypto_mes')
        .delete()
        .eq('tenant_id', tenant)
        .eq('exchange', exchange)
        .gt('mes', mes),
    )
    ok(
      await ctx.supabase.from('crypto_mes').upsert(
        { tenant_id: tenant, exchange, mes, aplicado: 0, atual: 0, encerrado: true },
        { onConflict: 'tenant_id,exchange,mes' },
      ),
    )
    ok(await ctx.supabase.from('crypto_item').update({ ativo: false }).eq('tenant_id', tenant).eq('exchange', exchange))
    return { ok: true }
  },
}
