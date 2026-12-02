'use client'

import { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { invalidarSincronizacao } from '@/lib/sincronizar'

/**
 * Chamada às rotas /api usada pelas telas: sem sessão vai pro /login, e erro
 * nunca vira dado (um 500 com { error } lança, em vez de ir pro estado).
 * `investimento`: gravar algo muda o Patrimônio, que sincroniza na próxima visita.
 */
export function useApi({ investimento = false }: { investimento?: boolean } = {}) {
  const router = useRouter()
  return useCallback(
    async (url: string, init?: RequestInit) => {
      if (investimento && init?.method && init.method !== 'GET') invalidarSincronizacao()
      const res = await fetch(url, init)
      if (res.status === 401) {
        router.push('/login')
        throw new Error('Sessão expirada')
      }
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new Error(body?.error ?? 'Erro na requisição')
      return body
    },
    [router, investimento],
  )
}
