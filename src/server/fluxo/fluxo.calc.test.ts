import { describe, it, expect } from 'vitest'
import {
  txEmBRL,
  totalEntradas,
  totalSaidas,
  saldo,
  formatBRL,
  addMeses,
  gerarParcelas,
  porCategoria,
  valorEmBRL,
  type Transaction,
} from './fluxo.calc'

const txs = [
  { tipo: 'entrada', valor: 100 },
  { tipo: 'saida', valor: 30 },
  { tipo: 'saida', valor: '20' }, // numeric do Postgres pode vir string
] as Transaction[]

describe('fluxo.calc', () => {
  it('soma entradas, saídas e saldo (aceita string)', () => {
    expect(totalEntradas(txs)).toBe(100)
    expect(totalSaidas(txs)).toBe(50)
    expect(saldo(txs)).toBe(50)
  })

  it('lista vazia => tudo zero', () => {
    expect(saldo([])).toBe(0)
  })

  it('formata em real', () => {
    expect(formatBRL(1234.5)).toContain('1.234,50')
  })
})

describe('moeda / conversão', () => {
  const rates = { USD: 5, EUR: 6 }

  it('valorEmBRL converte pela cotação (BRL = 1)', () => {
    expect(valorEmBRL(10, 'BRL', rates)).toBe(10)
    expect(valorEmBRL(10, 'USD', rates)).toBe(50)
    expect(valorEmBRL(10, 'EUR', rates)).toBe(60)
    expect(valorEmBRL(10, 'EUR')).toBe(10) // sem rates = valor cru
    expect(valorEmBRL(10, undefined, rates)).toBe(10) // sem moeda = BRL
  })

  it('totalEntradas soma convertendo as moedas', () => {
    const txs = [
      { tipo: 'entrada', valor: 100, moeda: 'BRL' },
      { tipo: 'entrada', valor: 100, moeda: 'EUR' }, // 600
    ] as Transaction[]
    expect(totalEntradas(txs, rates)).toBe(700)
    expect(totalEntradas(txs)).toBe(200) // sem rates: soma cru
  })
})

describe('porCategoria', () => {
  const cats = [
    { id: 'c1', name: 'Mercado' },
    { id: 'c2', name: 'Aluguel' },
  ]
  const txs = [
    { tipo: 'saida', valor: 300, item_id: 'c1' },
    { tipo: 'saida', valor: 100, item_id: 'c1' },
    { tipo: 'saida', valor: 600, item_id: 'c2' },
    { tipo: 'saida', valor: 50, item_id: null }, // sem categoria
    { tipo: 'entrada', valor: 5000, item_id: null }, // ignorado (outro tipo)
  ] as Transaction[]

  it('agrupa saídas por categoria, com % do total, ordenado desc', () => {
    const r = porCategoria(txs, cats, 'saida')
    expect(r.map((x) => x.name)).toEqual(['Aluguel', 'Mercado', 'Sem categoria'])
    expect(r[0]).toMatchObject({ name: 'Aluguel', total: 600 })
    expect(r[0].pct).toBeCloseTo(57.1, 1) // 600 / 1050
    expect(r[1]).toMatchObject({ name: 'Mercado', total: 400 }) // 300 + 100
    expect(r[2]).toMatchObject({ name: 'Sem categoria', total: 50 })
  })

  it('lista vazia => []', () => {
    expect(porCategoria([], cats, 'saida')).toEqual([])
  })
})

describe('parcelamento', () => {
  it('addMeses avança o mês e não estoura o dia (31/01 -> 28/02)', () => {
    expect(addMeses('2026-01-15', 1)).toBe('2026-02-15')
    expect(addMeses('2026-01-31', 1)).toBe('2026-02-28') // fev não tem 31
    expect(addMeses('2026-12-10', 1)).toBe('2027-01-10') // vira o ano
    expect(addMeses('2026-06-09', 0)).toBe('2026-06-09')
  })

  it('divide certinho quando dá exato (1200 em 12x = 100 cada)', () => {
    const ps = gerarParcelas(1200, 12, '2026-06-09')
    expect(ps).toHaveLength(12)
    expect(ps.every((p) => p.valor === 100)).toBe(true)
    expect(ps[0]).toMatchObject({ num: 1, data: '2026-06-09', valor: 100 })
    expect(ps[11]).toMatchObject({ num: 12, data: '2027-05-09' })
  })

  it('joga a sobra de centavos na última parcela (100 em 3x)', () => {
    const ps = gerarParcelas(100, 3, '2026-06-09')
    expect(ps.map((p) => p.valor)).toEqual([33.33, 33.33, 33.34])
    const soma = ps.reduce((s, p) => s + p.valor, 0)
    expect(soma).toBeCloseTo(100, 2) // soma das parcelas = total exato
  })

  it('converte cada lançamento pela cotação do mês dele', () => {
    const porMes = (data: string) =>
      data.startsWith('2026-10') ? { USD: 5, EUR: 6 } : { USD: 5.5, EUR: 6.5 }
    const txs = [
      { id: '1', tipo: 'saida', valor: 10, moeda: 'USD', data: '2026-10-20' },
      { id: '2', tipo: 'saida', valor: 10, moeda: 'USD', data: '2026-12-01' },
      { id: '3', tipo: 'saida', valor: 100, moeda: 'BRL', data: '2026-10-05' },
    ] as Transaction[]
    expect(txEmBRL(txs[0], porMes)).toBe(50)
    expect(totalSaidas(txs, porMes)).toBe(50 + 55 + 100)
    expect(totalSaidas(txs, { USD: 5, EUR: 6 })).toBe(200)
  })
})
