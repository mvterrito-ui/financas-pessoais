import { describe, it, expect } from 'vitest'
import {
  doMes,
  encerramento,
  posicao,
  primeiroDia,
  somaPosicoes,
  visivelNoMes,
  type Posicao,
} from './mensal.calc'

const regs: Posicao[] = [
  { mes: '2026-01-01', aplicado: 1000, atual: 1050 },
  { mes: '2026-03-01', aplicado: '1300', atual: '1250.5' },
]

describe('mensal.calc', () => {
  it('usa o registro do próprio mês', () => {
    expect(posicao(regs, '2026-03')).toEqual({
      aplicado: 1300,
      atual: 1250.5,
      resultado: -49.5,
      retorno: (-49.5 / 1300) * 100,
      base: '2026-03',
      encerrado: false,
    })
  })

  it('mês sem registro repete o último preenchido', () => {
    const p = posicao(regs, '2026-02')
    expect(p.aplicado).toBe(1000)
    expect(p.atual).toBe(1050)
    expect(p.base).toBe('2026-01')
  })

  it('sem mês usa o mais recente', () => {
    expect(posicao(regs).base).toBe('2026-03')
  })

  it('antes do primeiro registro é zero e sem retorno', () => {
    const p = posicao(regs, '2025-12')
    expect(p.atual).toBe(0)
    expect(p.retorno).toBeNull()
    expect(p.base).toBeNull()
  })

  it('soma a posição de cada linha no mês', () => {
    const outra: Posicao[] = [{ mes: '2026-02-01', aplicado: 200, atual: 210 }]
    const s = somaPosicoes([regs, outra], '2026-02')
    expect(s.aplicado).toBe(1200)
    expect(s.atual).toBe(1260)
    expect(s.resultado).toBe(60)
  })

  it('acha o mês e monta a data', () => {
    expect(doMes(regs, '2026-03')?.aplicado).toBe('1300')
    expect(doMes(regs, '2026-02')).toBeUndefined()
    expect(primeiroDia('2026-07')).toBe('2026-07-01')
  })

  it('encerramento zera dali em diante e mantém os meses anteriores', () => {
    const removido: Posicao[] = [
      ...regs,
      { mes: '2026-06-01', aplicado: 0, atual: 0, encerrado: true },
    ]
    expect(posicao(removido, '2026-05').atual).toBe(1250.5)
    expect(posicao(removido, '2026-06')).toMatchObject({ atual: 0, encerrado: true })
    expect(posicao(removido, '2026-09').atual).toBe(0)
    expect(encerramento(removido)).toBe('2026-06')
    expect(encerramento(regs)).toBeNull()
    expect(somaPosicoes([removido], '2026-04').atual).toBe(1250.5)
  })

  it('linha removida só aparece nos meses em que existia', () => {
    const removido: Posicao[] = [...regs, { mes: '2026-06-01', aplicado: 0, atual: 0, encerrado: true }]
    expect(visivelNoMes(removido, '2025-12')).toBe(false)
    expect(visivelNoMes(removido, '2026-02')).toBe(true)
    expect(visivelNoMes(removido, '2026-06')).toBe(false)
    expect(visivelNoMes(regs, '2025-12')).toBe(true)
  })
})
