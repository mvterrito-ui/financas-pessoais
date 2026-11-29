import { describe, it, expect } from 'vitest'
import { corretoras, somaItens, totalCripto, valorAtual, type CryptoMes } from './cripto.calc'

const m = (exchange: string, mes: string, aplicado: number, atual: number) =>
  ({ id: `${exchange}${mes}`, exchange, mes, aplicado, atual }) as CryptoMes

describe('cripto.calc', () => {
  it('lista as corretoras sem repetir, em ordem', () => {
    expect(
      corretoras([
        m('GATE', '2026-01-01', 1, 1),
        m('BINANCE', '2026-01-01', 1, 1),
        m('GATE', '2026-02-01', 1, 1),
      ]),
    ).toEqual(['BINANCE', 'GATE'])
  })

  it('soma a posição de cada corretora no mês', () => {
    const regs = [
      m('A', '2026-01-01', 1000, 1050),
      m('A', '2026-03-01', 1500, 1400),
      m('B', '2026-02-01', 200, 260),
    ]
    expect(valorAtual(regs, '2026-01')).toBe(1050)
    // fevereiro: A repete janeiro, B tem o próprio
    expect(totalCripto(regs, '2026-02')).toMatchObject({
      aplicado: 1200,
      atual: 1310,
      resultado: 110,
    })
    expect(valorAtual(regs)).toBe(1660)
  })

  it('soma os itens do detalhamento', () => {
    expect(somaItens([{ valor: 2980 }, { valor: '200' }])).toBe(3180)
  })
})
