import { describe, it, expect } from 'vitest'
import {
  emBRL,
  evolucaoBRL,
  totalMoedaEstrangeira,
  variacaoPct,
  type Moeda,
  type WealthSnapshot,
} from './patrimonio.calc'

const rates = { USD: 5, EUR: 6 }

describe('patrimonio.calc', () => {
  it('converte moeda pra real', () => {
    expect(emBRL(10, 'BRL', rates)).toBe(10)
    expect(emBRL(10, 'USD', rates)).toBe(50)
    expect(emBRL(10, 'EUR', rates)).toBe(60)
  })

  it('agrupa por mês já convertido pra real', () => {
    const snaps = [
      { id: 'a', place_id: 'p1', mes: '2026-01-01', valor: 100 }, // BRL
      { id: 'b', place_id: 'p2', mes: '2026-01-01', valor: 10 }, // USD -> 50
      { id: 'c', place_id: 'p1', mes: '2026-02-01', valor: 200 },
    ] as WealthSnapshot[]
    const moeda: Record<string, Moeda> = { p1: 'BRL', p2: 'USD' }
    const serie = evolucaoBRL(snaps, moeda, rates)
    expect(serie).toEqual([
      { mes: '2026-01-01', total: 150 },
      { mes: '2026-02-01', total: 200 },
    ])
  })

  it('evolução usa a cotação de cada mês', () => {
    const snaps = [
      { id: 'a', place_id: 'p2', mes: '2026-01-01', valor: 10 },
      { id: 'b', place_id: 'p2', mes: '2026-02-01', valor: 10 },
    ] as WealthSnapshot[]
    const porMes = (mes: string) => (mes.startsWith('2026-01') ? { USD: 5, EUR: 6 } : { USD: 6, EUR: 7 })
    expect(evolucaoBRL(snaps, { p2: 'USD' }, porMes).map((p) => p.total)).toEqual([50, 60])
  })

  it('variação percentual (e null quando não há base)', () => {
    expect(variacaoPct(110, 100)).toBeCloseTo(10)
    expect(variacaoPct(90, 100)).toBeCloseTo(-10)
    expect(variacaoPct(100, 0)).toBeNull()
  })

  it('totalMoedaEstrangeira: só contas manuais em US$ ou €, convertidas pra real', () => {
    const places = [
      { id: 'a', origem: null, moeda: 'USD' as Moeda },
      { id: 'b', origem: null, moeda: 'EUR' as Moeda },
      { id: 'c', origem: null, moeda: 'BRL' as Moeda }, // conta em real: fica de fora
      { id: 'd', origem: 'cripto', moeda: 'USD' as Moeda }, // investimento: fica de fora
      { id: 'e', origem: null, moeda: 'USD' as Moeda }, // sem valor no mês
    ]
    const valores: Record<string, number> = { a: 100, b: 10, c: 999, d: 999 }
    const r = totalMoedaEstrangeira(places, (id) => valores[id], rates)
    expect(r.porMoeda).toEqual({ USD: 100, EUR: 10 })
    expect(r.brl).toBe(100 * 5 + 10 * 6)
  })
})
