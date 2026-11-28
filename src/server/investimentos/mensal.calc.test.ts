import { describe, it, expect } from 'vitest'
import { acumulado, doMes, primeiroDia, type Movimento } from './mensal.calc'

const movs: Movimento[] = [
  { mes: '2026-01-01', aporte: 1000, resultado: 50 },
  { mes: '2026-02-01', aporte: '0', resultado: '-120.5' },
  { mes: '2026-03-01', aporte: 300, resultado: 85 },
]

describe('mensal.calc', () => {
  it('soma todos os meses', () => {
    expect(acumulado(movs)).toEqual({ aplicado: 1300, resultado: 14.5, atual: 1314.5, retorno: (14.5 / 1300) * 100 })
  })

  it('soma só até o mês pedido', () => {
    const a = acumulado(movs, '2026-02')
    expect(a.aplicado).toBe(1000)
    expect(a.resultado).toBe(-70.5)
    expect(a.atual).toBe(929.5)
  })

  it('resgate (aporte negativo) reduz o aplicado', () => {
    expect(acumulado([...movs, { mes: '2026-04-01', aporte: -500, resultado: 0 }]).aplicado).toBe(800)
  })

  it('sem aplicado não tem retorno', () => {
    expect(acumulado([]).retorno).toBeNull()
  })

  it('acha o mês e monta a data', () => {
    expect(doMes(movs, '2026-03')?.aporte).toBe(300)
    expect(doMes(movs, '2026-05')).toBeUndefined()
    expect(primeiroDia('2026-07')).toBe('2026-07-01')
  })
})
