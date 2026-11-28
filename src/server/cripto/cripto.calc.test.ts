import { describe, it, expect } from 'vitest'
import { corretoras, somaItens, valorAtual, type CryptoMes } from './cripto.calc'

const m = (exchange: string, mes: string, aporte: number, resultado: number) =>
  ({ id: `${exchange}${mes}`, exchange, mes, aporte, resultado }) as CryptoMes

describe('cripto.calc', () => {
  it('lista as corretoras sem repetir, em ordem', () => {
    expect(corretoras([m('GATE', '2026-01-01', 1, 0), m('BINANCE', '2026-01-01', 1, 0), m('GATE', '2026-02-01', 1, 0)])).toEqual([
      'BINANCE',
      'GATE',
    ])
  })

  it('valor atual = soma de aportes e resultados até o mês', () => {
    const movs = [m('A', '2026-01-01', 1000, 50), m('A', '2026-02-01', 500, -80), m('B', '2026-03-01', 200, 10)]
    expect(valorAtual(movs)).toBe(1680)
    expect(valorAtual(movs, '2026-01')).toBe(1050)
  })

  it('soma os itens do detalhamento', () => {
    expect(somaItens([{ valor: 2980 }, { valor: '200' }])).toBe(3180)
  })
})
