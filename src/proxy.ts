import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

const LEITURA = new Set(['GET', 'HEAD', 'OPTIONS'])

// No Next 16 o "middleware" chama-se proxy.ts (export function proxy).
// Toda requisição passa por aqui antes da página -> renova a sessão.
export async function proxy(request: NextRequest) {
  // Escrita na API só a partir do próprio app: um site de fora não consegue
  // disparar POST/PATCH/DELETE com o cookie do usuário.
  const origem = request.headers.get('origin')
  if (
    request.nextUrl.pathname.startsWith('/api') &&
    !LEITURA.has(request.method) &&
    origem !== null &&
    origem !== request.nextUrl.origin
  ) {
    return NextResponse.json({ error: 'Origem não permitida' }, { status: 403 })
  }
  return await updateSession(request)
}

export const config = {
  // Roda em tudo, menos arquivos estáticos, imagens e o manifest (o celular
  // busca sem login; se passasse aqui iria pro /login e o ícone não aparecia).
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
