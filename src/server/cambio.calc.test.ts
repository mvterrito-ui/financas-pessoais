import { describe, it, expect } from 'vitest'
import { fechamentoMensal, ratesDoMes } from './cambio.calc'

describe('cambio.calc', () => {
  const meses = fechamentoMensal({
    '2026-09-29': { BRL: 5.1, EUR: 0.85 },
    '2026-09-30': { BRL: 5.2, EUR: 0.8 },
    '2026-10-31': { BRL: 5.5, EUR: 0.88 },
    '2026-11-02': { BRL: 0, EUR: 0.9 },
  })

  it('pega o último dia de cada mês e converte o euro pra real', () => {
    expect(meses['2026-09'].USD).toBe(5.2)
    expect(meses['2026-09'].EUR).toBeCloseTo(6.5)
    expect(meses['2026-10'].USD).toBe(5.5)
    expect(meses['2026-11']).toBeUndefined()
  })

  it('mês fechado usa o fechamento; mês atual usa a cotação do dia', () => {
    const hoje = { USD: 6, EUR: 7 }
    expect(ratesDoMes('2026-09-01', '2026-12-01', hoje, meses).USD).toBe(5.2)
    expect(ratesDoMes('2026-12-01', '2026-12-01', hoje, meses)).toBe(hoje)
    expect(ratesDoMes('2020-01-01', '2026-12-01', hoje, meses)).toBe(hoje)
  })
})
