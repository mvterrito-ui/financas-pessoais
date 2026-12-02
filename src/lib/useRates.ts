'use client'

import { useCallback, useEffect, useState } from 'react'
import type { Rates } from '@/server/fluxo/fluxo.calc'
import { ratesDoMes, type RatesPorMes } from '@/server/cambio.calc'
import { mesAtualBR } from '@/server/patrimonio/patrimonio.calc'
import { formatData, rotuloMes } from '@/lib/utils'

// Reserva se nenhuma fonte responder (a tela não quebra).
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
  /** Cotação de hoje (ou a de reserva). */
  rates: Rates
  /** true quando veio de uma fonte, não da reserva. */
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
      setEstado({
        rates: d.hoje ? { USD: d.hoje.USD, EUR: d.hoje.EUR } : FALLBACK,
        aoVivo: !!d.hoje,
        data: d.hoje?.data ?? null,
        meses: d.meses ?? {},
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
      return aoVivo && data ? `cotação de ${formatData(data)}` : 'cotação estimada, sem conexão'
    },
    [meses, aoVivo, data],
  )
  return { rates, aoVivo, data, doMes, rotulo }
}

export function useRates(): Rates {
  return useCotacao().rates
}
