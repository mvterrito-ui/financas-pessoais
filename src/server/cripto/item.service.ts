import { exigirTenant, type AuthContext } from '@/server/auth/context'
import { itemRepo } from './item.repo'
import { itemCreateSchema, itemUpdateSchema } from './item.schema'

export const itemService = {
  list: (ctx: AuthContext, exchange: string) =>
    itemRepo.listByExchange(ctx.supabase, exigirTenant(ctx), exchange),

  create: (ctx: AuthContext, input: unknown) => {
    const values = itemCreateSchema.parse(input)
    return itemRepo.create(ctx.supabase, { ...values, tenant_id: exigirTenant(ctx) })
  },

  update: (ctx: AuthContext, id: string, input: unknown) => {
    const values = itemUpdateSchema.parse(input)
    return itemRepo.update(ctx.supabase, id, values)
  },

  softDelete: (ctx: AuthContext, id: string) => itemRepo.softDelete(ctx.supabase, id),
}
