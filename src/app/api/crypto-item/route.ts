import { withAuth } from '@/server/http'
import { itemService } from '@/server/cripto/item.service'

// GET /api/crypto-item?exchange=...  -> itens daquela corretora
export function GET(request: Request) {
  const exchange = new URL(request.url).searchParams.get('exchange') ?? ''
  return withAuth((ctx) => itemService.list(ctx, exchange))
}

export function POST(request: Request) {
  return withAuth(async (ctx) => itemService.create(ctx, await request.json()), 201)
}
