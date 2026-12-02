// Investimento lançado mês a mês (Cripto e Renda Fixa): cada mês guarda o
// total aplicado e o valor atual naquele mês. Mês sem registro repete o
// último mês preenchido antes dele. Ao remover, grava-se um mês "encerrado"
// (valor zero): dali em diante a linha some, e os meses anteriores ficam.

export type Posicao = {
  mes: string // 'AAAA-MM-01'
  aplicado: number | string
  atual: number | string
  /** Mês de encerramento: a linha foi removida a partir dele. */
  encerrado?: boolean | null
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
  /** O registro usado é o de encerramento (a linha já tinha sido removida). */
  encerrado: boolean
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
  if (!achado) return { ...resumo(0, 0), base: null, encerrado: false }
  const base = achado.mes.slice(0, 7)
  if (achado.encerrado) return { ...resumo(0, 0), base, encerrado: true }
  return {
    ...resumo(Number(achado.aplicado) || 0, Number(achado.atual) || 0),
    base,
    encerrado: false,
  }
}

/** 'AAAA-MM' em que a linha foi removida, ou null se continua aberta. */
export function encerramento(regs: Posicao[]): string | null {
  const p = posicao(regs)
  return p.encerrado ? p.base : null
}

/**
 * A linha aparece no mês? Aberta: sempre. Removida: só nos meses em que já
 * existia e antes do encerramento.
 */
export function visivelNoMes(regs: Posicao[], mes: string): boolean {
  const fim = encerramento(regs)
  if (fim === null) return true
  return mes < fim && posicao(regs, mes).base !== null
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
