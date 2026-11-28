// Cálculos PUROS do cripto — rodam igual no back e no front.
import { acumulado, type Movimento } from '../investimentos/mensal.calc'

/** Um mês de uma corretora (US$): aporte e resultado daquele mês. */
export type CryptoMes = Movimento & {
  id: string
  exchange: string
}

// Corretoras presentes, em ordem alfabética.
export const corretoras = (movs: Pick<CryptoMes, 'exchange'>[]) =>
  [...new Set(movs.map((m) => m.exchange))].sort((a, b) => a.localeCompare(b))

// Posição de hoje (US$): soma de todos os meses até o mês informado ('AAAA-MM').
export const valorAtual = (movs: Movimento[], ateMes?: string) => acumulado(movs, ateMes).atual

// ---- Detalhamento de uma corretora ----------------------------------
export type CryptoItem = {
  id: string
  exchange: string
  label: string
  valor: number | string
  ordem: number
}

export function somaItens(itens: Pick<CryptoItem, 'valor'>[]): number {
  return itens.reduce((s, i) => s + Number(i.valor), 0)
}
