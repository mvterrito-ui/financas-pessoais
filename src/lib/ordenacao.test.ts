import { describe, expect, it } from 'vitest'
import { ordenar, proximaOrdem } from './ordenacao'

type L = { nome: string; valor: number | null }
const lista: L[] = [
  { nome: 'banana', valor: 30 },
  { nome: 'Abacate', valor: null },
  { nome: 'ação 10', valor: 5 },
  { nome: 'ação 9', valor: 100 },
]
const valor = (l: L, c: 'nome' | 'valor') => l[c]

describe('ordenacao', () => {
  it('ordena números nas duas direções, com vazio no fim', () => {
    expect(ordenar(lista, { coluna: 'valor', direcao: 'asc' }, valor).map((l) => l.valor)).toEqual([
      5,
      30,
      100,
      null,
    ])
    expect(ordenar(lista, { coluna: 'valor', direcao: 'desc' }, valor).map((l) => l.valor)).toEqual(
      [100, 30, 5, null],
    )
  })

  it('ordena texto sem diferenciar maiúscula e com números na ordem natural', () => {
    expect(ordenar(lista, { coluna: 'nome', direcao: 'asc' }, valor).map((l) => l.nome)).toEqual([
      'Abacate',
      'ação 9',
      'ação 10',
      'banana',
    ])
  })

  it('sem ordem devolve a lista original sem alterar a de entrada', () => {
    const r = ordenar(lista, null, valor)
    expect(r).toEqual(lista)
    expect(r).not.toBe(lista)
  })

  it('clique alterna crescente, decrescente e original', () => {
    const a = proximaOrdem(null, 'nome')
    expect(a).toEqual({ coluna: 'nome', direcao: 'asc' })
    const b = proximaOrdem(a, 'nome')
    expect(b).toEqual({ coluna: 'nome', direcao: 'desc' })
    expect(proximaOrdem(b, 'nome')).toBeNull()
    expect(proximaOrdem(b, 'valor')).toEqual({ coluna: 'valor', direcao: 'asc' })
  })
})
