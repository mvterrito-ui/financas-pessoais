import { withAuth } from '@/server/http'
import { fixedIncomeService } from '@/server/renda-fixa/fixed-income.service'

// GET -> todos os meses de todos os títulos
export function GET() {
  return withAuth((ctx) => fixedIncomeService.meses(ctx))
}

// POST { fixed_income_id, mes, aporte, resultado } -> grava o mês do título
export function POST(request: Request) {
  return withAuth(async (ctx) => fixedIncomeService.gravarMes(ctx, await request.json()))
}
