import { withAuth } from '@/server/http'
import { cambioHoje, cambioMensal } from '@/server/cotacao'

// GET /api/cotacao -> { hoje: { USD, EUR, data } | null, meses: { 'AAAA-MM': { USD, EUR } } }
export function GET() {
  return withAuth(async () => {
    const [hoje, meses] = await Promise.all([cambioHoje(), cambioMensal()])
    return { hoje, meses }
  })
}
