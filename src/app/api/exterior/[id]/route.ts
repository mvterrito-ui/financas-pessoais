import { withAuth } from '@/server/http'
import { exteriorService } from '@/server/exterior/exterior.service'

type Params = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params
  return withAuth(async (ctx) => exteriorService.update(ctx, id, await request.json()))
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params
  return withAuth(async (ctx) => {
    await exteriorService.softDelete(ctx, id)
    return { ok: true }
  })
}
