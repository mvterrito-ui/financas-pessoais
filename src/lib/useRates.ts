'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Rates } from '@/server/fluxo/fluxo.calc'
import { ratesDoMes, type RatesPorMes } from '@/server/cambio.calc'
import { mesAtualBR } from '@/server/patrimonio/patrimonio.calc'
import { formatData, rotuloMes } from '@/lib/utils'

// Última reserva, se não houver nem a cotação de hoje nem fechamento de mês.
const FALLBACK: Rates = { USD: 5.4, EUR: 5.9 }

type Resposta = { hoje: (Rates & { data: string }) | null; meses: RatesPorMes }

// Uma busca por carregamento de página, dividida entre as telas que usam.
let pendente: Promise<Resposta | null> | null = null
function buscar() {
  pendente ??= fetch('/api/cotacao')
    .then((r) => (r.ok ? (r.json() as Promise<Resposta>) : null))
    .catch(() => null)
    .then((d) => {
      if (!d) pendente = null // tenta de novo na próxima tela
      return d
    })
  return pendente
}

export type Cotacao = {
  /** Cotação de hoje; sem ela, o último fechamento mensal; sem os dois, a reserva fixa. */
  rates: Rates
  /** true quando é a cotação de hoje. */
  aoVivo: boolean
  /** 'AAAA-MM-DD' da cotação de hoje. */
  data: string | null
  /** Cotação para converter um mês: fechamento dos meses passados, a de hoje no mês atual. */
  doMes: (mes: string) => Rates
  /** De onde vem a cotação usada no mês: "fechamento de out/2026", "cotação de 01/12/2026"... */
  rotulo: (mes: string) => string
}

// Dólar e euro em real, buscados no servidor (Banco Central Europeu, com reservas).
export function useCotacao(): Cotacao {
  const [estado, setEstado] = useState<{ rates: Rates; aoVivo: boolean; data: string | null; meses: RatesPorMes }>({
    rates: FALLBACK,
    aoVivo: false,
    data: null,
    meses: {},
  })
  useEffect(() => {
    let vivo = true
    buscar().then((d) => {
      if (!vivo || !d) return
      const meses = d.meses ?? {}
      const ultimo = Object.keys(meses).sort().at(-1)
      setEstado({
        rates: d.hoje
          ? { USD: d.hoje.USD, EUR: d.hoje.EUR }
          : ultimo
            ? meses[ultimo]
            : FALLBACK,
        aoVivo: !!d.hoje,
        data: d.hoje?.data ?? null,
        meses,
      })
    })
    return () => {
      vivo = false
    }
  }, [])
  const { rates, meses } = estado
  const doMes = useCallback((mes: string) => ratesDoMes(mes, mesAtualBR(), rates, meses), [rates, meses])
  const { aoVivo, data } = estado
  const rotulo = useCallback(
    (mes: string) => {
      const ym = mes.slice(0, 7)
      if (ym < mesAtualBR().slice(0, 7) && meses[ym]) return `fechamento de ${rotuloMes(ym)}`
      if (aoVivo && data) return `cotação de ${formatData(data)}`
      const ultimo = Object.keys(meses).sort().at(-1)
      return ultimo
        ? `sem cotação de hoje, usando o fechamento de ${rotuloMes(ultimo)}`
        : 'cotação estimada, sem conexão'
    },
    [meses, aoVivo, data],
  )
  return { rates, aoVivo, data, doMes, rotulo }
}

export function useRates(): Rates {
  return useCotacao().rates
}
