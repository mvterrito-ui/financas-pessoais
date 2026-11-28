import { withAuth } from '@/server/http'
import { cryptoService } from '@/server/cripto/crypto.service'

// GET -> todos os meses de todas as corretoras (US$)
export function GET() {
  return withAuth((ctx) => cryptoService.list(ctx))
}

// POST { exchange, mes, aporte, resultado } -> grava o mês da corretora
export function POST(request: Request) {
  return withAuth(async (ctx) => cryptoService.set(ctx, await request.json()))
}

// PATCH { de, para } -> renomeia a corretora
export function PATCH(request: Request) {
  return withAuth(async (ctx) => cryptoService.renomear(ctx, await request.json()))
}

// DELETE ?exchange=X -> remove a corretora (todos os meses)
export function DELETE(request: Request) {
  const exchange = new URL(request.url).searchParams.get('exchange') ?? ''
  return withAuth((ctx) => cryptoService.removerCorretora(ctx, exchange))
}
