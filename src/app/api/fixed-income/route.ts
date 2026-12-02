import { withAuth } from '@/server/http'
import { fixedIncomeService } from '@/server/renda-fixa/fixed-income.service'

// GET -> títulos ativos; ?todos=1 inclui os removidos
export function GET(request: Request) {
  const todos = new URL(request.url).searchParams.get('todos') === '1'
  return withAuth((ctx) => fixedIncomeService.list(ctx, todos))
}

export function POST(request: Request) {
  return withAuth(async (ctx) => fixedIncomeService.create(ctx, await request.json()), 201)
}
