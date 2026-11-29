// Investimento lançado mês a mês (Cripto e Renda Fixa): cada mês guarda o
// total aplicado e o valor atual naquele mês. Mês sem registro repete o
// último mês preenchido antes dele.

export type Posicao = {
  mes: string // 'AAAA-MM-01'
  aplicado: number | string
  atual: number | string
}

export type Resumo = {
  aplicado: number
  atual: number
  /** atual - aplicado */
  resultado: number
  /** % sobre o aplicado; null sem aplicado. */
  retorno: number | null
}

export type PosicaoNoMes = Resumo & {
  /** 'AAAA-MM' do registro usado; null quando não há nenhum até o mês. */
  base: string | null
}

const centavos = (n: number) => Math.round(n * 100) / 100

function resumo(aplicado: number, atual: number): Resumo {
  aplicado = centavos(aplicado)
  atual = centavos(atual)
  const resultado = centavos(atual - aplicado)
  return { aplicado, atual, resultado, retorno: aplicado > 0 ? (resultado / aplicado) * 100 : null }
}

/** Posição de UMA linha (corretora ou título) no mês 'AAAA-MM'. Sem mês, a mais recente. */
export function posicao(regs: Posicao[], ateMes?: string): PosicaoNoMes {
  let achado: Posicao | undefined
  for (const r of regs) {
    const m = r.mes.slice(0, 7)
    if (ateMes && m > ateMes) continue
    if (!achado || m > achado.mes.slice(0, 7)) achado = r
  }
  if (!achado) return { ...resumo(0, 0), base: null }
  return {
    ...resumo(Number(achado.aplicado) || 0, Number(achado.atual) || 0),
    base: achado.mes.slice(0, 7),
  }
}

/** Soma das posições de várias linhas no mês. */
export function somaPosicoes(linhas: Posicao[][], ateMes?: string): Resumo {
  let aplicado = 0
  let atual = 0
  for (const regs of linhas) {
    const p = posicao(regs, ateMes)
    aplicado += p.aplicado
    atual += p.atual
  }
  return resumo(aplicado, atual)
}

/** Registro exato de um mês 'AAAA-MM', se houver. */
export const doMes = <T extends Posicao>(regs: T[], mes: string) =>
  regs.find((r) => r.mes.slice(0, 7) === mes)

/** 'AAAA-MM' -> 'AAAA-MM-01'. */
export const primeiroDia = (mes: string) => `${mes.slice(0, 7)}-01`
