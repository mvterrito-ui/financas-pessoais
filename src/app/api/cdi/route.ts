import { withAuth } from '@/server/http'
import { cdiAnual } from '@/server/cotacao'

// GET /api/cdi -> { anual: 13.65 } em % ao ano, ou { anual: null } sem fonte
export function GET() {
  return withAuth(async () => ({ anual: await cdiAnual() }))
}
