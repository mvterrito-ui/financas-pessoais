import { withAuth } from '@/server/http'
import { buscarAtivosB3, buscarAtivosExterior } from '@/server/cotacao'

// GET ?q=PETR             -> ativos da B3   [{ ticker, nome, descricao, fii, preco }]
// GET ?q=apple&mercado=exterior -> ações e ETFs dos EUA (preço em US$)
// Exige login (não é um proxy aberto pro Yahoo).
export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const q = (params.get('q') ?? '').trim().slice(0, 50)
  return withAuth(() => (params.get('mercado') === 'exterior' ? buscarAtivosExterior(q) : buscarAtivosB3(q)))
}
