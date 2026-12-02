// Cálculos PUROS da renda fixa, iguais no back e no front.
import { somaPosicoes, type Posicao, type Resumo } from '../investimentos/mensal.calc'

export type FixedIncome = {
  id: string
  nome: string
  instituicao: string | null
  tipo: string | null
  vencimento: string | null
  /** false = removido (aparece só nos meses anteriores à remoção). */
  ativo?: boolean
}

/** Um mês de um título: total aplicado e valor atual naquele mês. */
export type FixedIncomeMes = Posicao & { fixed_income_id: string }

/**
 * Posição somada dos títulos ativos no mês 'AAAA-MM', a partir dos lançamentos
 * mensais (única fonte do valor: cada título repete o último mês preenchido).
 */
export function totalRendaFixa(
  titulos: Pick<FixedIncome, 'id' | 'ativo'>[],
  meses: FixedIncomeMes[],
  ateMes?: string,
): Resumo {
  return somaPosicoes(
    titulos
      .filter((t) => t.ativo !== false)
      .map((t) => meses.filter((m) => m.fixed_income_id === t.id)),
    ateMes,
  )
}
