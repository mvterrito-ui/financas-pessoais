// Cálculos PUROS do cripto, iguais no back e no front.
import { somaPosicoes, type Posicao, type Resumo } from '../investimentos/mensal.calc'

/** Um mês de uma corretora (US$): total aplicado e valor atual naquele mês. */
export type CryptoMes = Posicao & {
  id: string
  exchange: string
}

// Corretoras presentes, em ordem alfabética.
export const corretoras = (regs: Pick<CryptoMes, 'exchange'>[]) =>
  [...new Set(regs.map((m) => m.exchange))].sort((a, b) => a.localeCompare(b))

/** Soma das corretoras no mês 'AAAA-MM' (cada uma repete o último mês preenchido). */
export function totalCripto(regs: CryptoMes[], ateMes?: string): Resumo {
  return somaPosicoes(
    corretoras(regs).map((n) => regs.filter((r) => r.exchange === n)),
    ateMes,
  )
}

export const valorAtual = (regs: CryptoMes[], ateMes?: string) => totalCripto(regs, ateMes).atual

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
