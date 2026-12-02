import { describe, it, expect } from 'vitest'
import { totalRendaFixa, type FixedIncomeMes } from './renda-fixa.calc'

const mes = (fixed_income_id: string, m: string, aplicado: number, atual: number) =>
  ({ fixed_income_id, mes: m, aplicado, atual }) as FixedIncomeMes

describe('renda-fixa.calc', () => {
  const meses = [
    mes('a', '2026-01-01', 1000, 1050),
    mes('a', '2026-03-01', 1000, 1100),
    mes('b', '2026-02-01', 500, 520),
    mes('x', '2026-02-01', 9000, 9000),
  ]

  it('soma a posição dos títulos ativos no mês', () => {
    const titulos = [{ id: 'a' }, { id: 'b' }, { id: 'x', ativo: false }]
    expect(totalRendaFixa(titulos, meses, '2026-02')).toMatchObject({
      aplicado: 1500,
      atual: 1570,
      resultado: 70,
    })
    expect(totalRendaFixa(titulos, meses, '2026-03').atual).toBe(1620)
  })

  it('título sem lançamento não soma nada', () => {
    expect(totalRendaFixa([{ id: 'novo' }], meses).atual).toBe(0)
  })
})
