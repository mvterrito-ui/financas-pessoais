import { withAuth } from '@/server/http'
import { precosExterior } from '@/server/cotacao'

// GET /api/exterior/quote?tickers=AAPL,VOO -> { precos: { AAPL: 230.1, ... } } em US$
export function GET(request: Request) {
  const tickers = (new URL(request.url).searchParams.get('tickers') ?? '').split(',')
  return withAuth(async () => ({ precos: await precosExterior(tickers) }))
}
