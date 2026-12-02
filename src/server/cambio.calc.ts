// Cotação de dólar e euro em real: a do dia e a de fechamento de cada mês.
import type { Rates } from './fluxo/fluxo.calc'

/** Cotações por mês ('AAAA-MM'): a do último dia útil do mês. */
export type RatesPorMes = Record<string, Rates>

/**
 * Série diária com base em USD ({ 'AAAA-MM-DD': { BRL, EUR } }) -> fechamento
 * de cada mês em real. EUR em real = BRL por USD ÷ EUR por USD.
 */
export function fechamentoMensal(diario: Record<string, { BRL?: number; EUR?: number }>): RatesPorMes {
  const meses: RatesPorMes = {}
  for (const dia of Object.keys(diario).sort()) {
    const { BRL, EUR } = diario[dia]
    if (!(Number(BRL) > 0) || !(Number(EUR) > 0)) continue
    meses[dia.slice(0, 7)] = { USD: Number(BRL), EUR: Number(BRL) / Number(EUR) }
  }
  return meses
}

/**
 * Cotação para converter um mês: meses fechados usam o fechamento daquele
 * mês; o mês atual (ou sem histórico) usa a cotação do dia.
 */
export function ratesDoMes(mes: string, mesAtual: string, hoje: Rates, meses: RatesPorMes): Rates {
  const ym = mes.slice(0, 7)
  if (ym >= mesAtual.slice(0, 7)) return hoje
  return meses[ym] ?? hoje
}
