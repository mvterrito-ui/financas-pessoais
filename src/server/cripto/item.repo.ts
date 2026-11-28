import type { SupabaseClient } from '@supabase/supabase-js'
import { makeRepo, ok } from '@/server/fluxo/crud'

const base = makeRepo('crypto_item')

export const itemRepo = {
  ...base,
  // Itens do detalhamento de UMA corretora, em ordem.
  async listByExchange(supabase: SupabaseClient, tenantId: string, exchange: string) {
    return ok(
      await supabase
        .from('crypto_item')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('ativo', true)
        .eq('exchange', exchange)
        .order('ordem', { ascending: true }),
    )
  },
}
