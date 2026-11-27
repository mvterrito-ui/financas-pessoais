import { withAuth } from '@/server/http'
import { exteriorService } from '@/server/exterior/exterior.service'

export function GET() {
  return withAuth((ctx) => exteriorService.list(ctx))
}

export function POST(request: Request) {
  return withAuth(async (ctx) => exteriorService.create(ctx, await request.json()), 201)
}
