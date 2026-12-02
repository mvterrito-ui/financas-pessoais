// Cálculos puros da projeção de patrimônio, usados no back e no front.
// Ideia: "se eu aportar R$ X por mês, a Y% ao ano, no que vira?"

// Taxa anual -> mensal equivalente (ex: CDI 12,68% a.a. -> 1% a.m.).
export function anualParaMensal(taxaAnual: number): number {
  return Math.pow(1 + taxaAnual, 1 / 12) - 1
}

export type PontoProjecao = {
  ano: number // 0 = hoje, 1 = daqui 1 ano...
  valor: number // projeção cheia (rendimento + aportes)
  semAporte: number // só o rendimento do que já tem (pra comparar)
  aportado: number // quanto foi colocado de aporte até aqui
}

// Projeta 'anos' à frente, mês a mês: cada mês rende a taxa MENSAL e recebe o
// aporte fixo. taxaMensal e aporteMensal vêm direto do usuário.
export function projetar(
  valorInicial: number,
  taxaMensal: number,
  aporteMensal: number,
  anos: number,
): PontoProjecao[] {
  const pontos: PontoProjecao[] = [
    { ano: 0, valor: valorInicial, semAporte: valorInicial, aportado: 0 },
  ]
  let valor = valorInicial
  let semAporte = valorInicial
  let aportado = 0
  for (let m = 1; m <= anos * 12; m++) {
    valor = valor * (1 + taxaMensal) + aporteMensal
    semAporte = semAporte * (1 + taxaMensal)
    aportado += aporteMensal
    if (m % 12 === 0) pontos.push({ ano: m / 12, valor, semAporte, aportado })
  }
  return pontos
}
