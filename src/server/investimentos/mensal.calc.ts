// Investimento lançado mês a mês (Cripto e Renda Fixa): cada mês tem o aporte
// e o resultado daquele mês. Total aplicado e valor atual são a soma.

export type Movimento = {
  mes: string // 'AAAA-MM-01'
  aporte: number | string // negativo = resgate
  resultado: number | string // ganho (+) ou perda (-) no mês
}

export type Acumulado = {
  aplicado: number
  resultado: number
  atual: number
  /** % sobre o aplicado; null sem aplicado. */
  retorno: number | null
}

const centavos = (n: number) => Math.round(n * 100) / 100

/** Soma dos meses até 'AAAA-MM' (inclusive). Sem limite, soma tudo. */
export function acumulado(movs: Movimento[], ateMes?: string): Acumulado {
  let aplicado = 0
  let resultado = 0
  for (const m of movs) {
    if (ateMes && m.mes.slice(0, 7) > ateMes) continue
    aplicado += Number(m.aporte) || 0
    resultado += Number(m.resultado) || 0
  }
  aplicado = centavos(aplicado)
  resultado = centavos(resultado)
  return {
    aplicado,
    resultado,
    atual: centavos(aplicado + resultado),
    retorno: aplicado > 0 ? (resultado / aplicado) * 100 : null,
  }
}

/** Lançamento de um mês 'AAAA-MM', se houver. */
export const doMes = <T extends Movimento>(movs: T[], mes: string) =>
  movs.find((m) => m.mes.slice(0, 7) === mes)

/** 'AAAA-MM' -> 'AAAA-MM-01'. */
export const primeiroDia = (mes: string) => `${mes.slice(0, 7)}-01`
