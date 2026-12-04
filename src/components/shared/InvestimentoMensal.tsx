'use client'

import { useState, type ReactNode } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { MoneyCommit } from '@/components/ui/money-input'
import { cn, rotuloMes } from '@/lib/utils'
import { ordenar } from '@/lib/ordenacao'
import { ThOrdenavel, useOrdem } from '@/components/ui/th-ordenavel'
import {
  doMes,
  posicao,
  somaPosicoes,
  type PosicaoNoMes,
  type Posicao,
} from '@/server/investimentos/mensal.calc'

// Tabela e histórico de investimentos lançados mês a mês (Cripto e Renda Fixa):
// em cada mês o usuário informa o total aplicado e o valor atual. Mês sem
// registro repete o último preenchido.

export type CamposMes = { aplicado: number; atual: number }

export type LinhaMensal = {
  chave: string
  /** Texto usado pra ordenar pela 1ª coluna. */
  nome: string
  titulo: ReactNode
  subtitulo?: ReactNode
  regs: Posicao[]
  /** Botões extras no fim da linha (editar, remover...). */
  acoes?: ReactNode
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const cor = (v: number) => (v >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive')
const pct = (v: number | null) =>
  v === null
    ? ''
    : ` (${v >= 0 ? '+' : ''}${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`
const num = (n: number) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** Grava o mês: o campo editado com o novo valor, o outro como está na posição. */
function campos(p: PosicaoNoMes, campo: keyof CamposMes, valor: string): CamposMes {
  const v = Math.max(0, Number(valor) || 0)
  return {
    aplicado: campo === 'aplicado' ? v : p.aplicado,
    atual: campo === 'atual' ? v : p.atual,
  }
}

function LP({
  valor,
  retorno,
  fmt,
}: {
  valor: number
  retorno: number | null
  fmt: (n: number) => string
}) {
  return (
    <span className={cor(valor)}>
      {valor >= 0 ? '+' : ''}
      {fmt(valor)}
      <span className="text-xs text-muted-foreground">{pct(retorno)}</span>
    </span>
  )
}

export function TabelaMensal({
  linhas,
  mes,
  prefixo,
  fmt,
  rotuloLinha,
  onSalvar,
  onHistorico,
}: {
  linhas: LinhaMensal[]
  /** 'AAAA-MM' */
  mes: string
  prefixo: string
  fmt: (n: number) => string
  /** Cabeçalho da 1ª coluna (Corretora, Título). */
  rotuloLinha: string
  onSalvar: (chave: string, mes: string, campos: CamposMes) => void
  onHistorico: (chave: string) => void
}) {
  const total = somaPosicoes(
    linhas.map((l) => l.regs),
    mes,
  )

  type Coluna = 'nome' | 'aplicado' | 'atual' | 'lp'
  const [ordem, ordenarPor] = useOrdem<Coluna>()
  const ordenadas = ordenar(linhas, ordem, (l, c) => {
    if (c === 'nome') return l.nome
    const p = posicao(l.regs, mes)
    if (!p.base) return null
    return c === 'aplicado' ? p.aplicado : c === 'atual' ? p.atual : p.resultado
  })
  const th = (coluna: Coluna, rotulo: string, direita = false) => (
    <ThOrdenavel
      coluna={coluna}
      ordem={ordem}
      onOrdenar={ordenarPor}
      direita={direita}
      className="px-4 py-3 font-medium"
    >
      {rotulo}
    </ThOrdenavel>
  )

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-max text-sm">
          <thead className="border-b border-border bg-muted/40 text-left text-muted-foreground">
            <tr>
              {th('nome', rotuloLinha)}
              {th('aplicado', 'Valor aplicado')}
              {th('atual', 'Valor atual')}
              {th('lp', 'Lucro / Prejuízo', true)}
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {ordenadas.map((l) => {
              const p = posicao(l.regs, mes)
              const herdado = p.base !== null && p.base !== mes
              // Remonta os campos quando muda o mês ou o valor salvo.
              const chave = `${l.chave}|${mes}|${p.base}|${p.aplicado}|${p.atual}`
              return (
                <tr key={l.chave} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-medium">{l.titulo}</div>
                    {l.subtitulo && (
                      <div className="text-xs text-muted-foreground">{l.subtitulo}</div>
                    )}
                    {herdado && (
                      <div className="text-xs text-muted-foreground">
                        Valores de {rotuloMes(p.base!)}, atualize se mudou
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <MoneyCommit
                      key={`a${chave}`}
                      prefixo={prefixo}
                      title="Total aplicado até este mês"
                      aria-label="Valor aplicado"
                      inicial={p.base ? p.aplicado : ''}
                      className={cn('w-40', herdado && 'opacity-70')}
                      onCommit={(v) => onSalvar(l.chave, mes, campos(p, 'aplicado', v))}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <MoneyCommit
                      key={`v${chave}`}
                      prefixo={prefixo}
                      title="Quanto vale no fim deste mês"
                      aria-label="Valor atual"
                      inicial={p.base ? p.atual : ''}
                      className={cn('w-40', herdado && 'opacity-70')}
                      onCommit={(v) => onSalvar(l.chave, mes, campos(p, 'atual', v))}
                    />
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                    {p.base ? <LP valor={p.resultado} retorno={p.retorno} fmt={fmt} /> : '—'}
                  </td>
                  <td className="px-2 py-3">
                    <div className="flex items-center justify-end">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => onHistorico(l.chave)}
                        aria-label="Ver todos os meses"
                        title="Ver todos os meses"
                      >
                        <CalendarRange className="h-4 w-4" />
                      </Button>
                      {l.acoes}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-border bg-muted/30 font-semibold">
              <td className="px-4 py-3">Total</td>
              <td className="px-4 py-3 tabular-nums">{fmt(total.aplicado)}</td>
              <td className="px-4 py-3 tabular-nums">{fmt(total.atual)}</td>
              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                <LP valor={total.resultado} retorno={total.retorno} fmt={fmt} />
              </td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Card>
  )
}

/** Os 12 meses de um ano de uma linha, editáveis (bom pra preencher o passado). */
export function HistoricoMensal({
  aberto,
  onFechar,
  titulo,
  regs,
  anoInicial,
  prefixo,
  fmt,
  onSalvar,
}: {
  aberto: boolean
  onFechar: () => void
  titulo: string
  regs: Posicao[]
  anoInicial: number
  prefixo: string
  fmt: (n: number) => string
  onSalvar: (mes: string, campos: CamposMes) => void
}) {
  const [ano, setAno] = useState(anoInicial)
  const [anoBase, setAnoBase] = useState(anoInicial)
  if (anoInicial !== anoBase) {
    setAnoBase(anoInicial)
    setAno(anoInicial)
  }

  type Coluna = 'mes' | 'aplicado' | 'atual' | 'lp'
  const [ordem, ordenarPor] = useOrdem<Coluna>()
  const meses = ordenar(
    MESES.map((nome, i) => {
      const mes = `${ano}-${String(i + 1).padStart(2, '0')}`
      return { nome, mes, p: posicao(regs, mes) }
    }),
    ordem,
    ({ mes, p }, c) => {
      if (c === 'mes') return mes
      if (!p.base || p.encerrado) return null
      return c === 'aplicado' ? p.aplicado : c === 'atual' ? p.atual : p.resultado
    },
  )
  const th = (coluna: Coluna, rotulo: string, className: string, direita = false) => (
    <ThOrdenavel
      coluna={coluna}
      ordem={ordem}
      onOrdenar={ordenarPor}
      direita={direita}
      className={className}
    >
      {rotulo}
    </ThOrdenavel>
  )

  return (
    <Modal open={aberto} onClose={onFechar} title={titulo}>
      <div className="mb-3 flex items-center justify-between">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setAno(ano - 1)}
          aria-label="Ano anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm font-semibold tabular-nums">{ano}</span>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setAno(ano + 1)}
          aria-label="Próximo ano"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              {th('mes', 'Mês', 'px-3 py-2 font-medium')}
              {th('aplicado', 'Aplicado', 'px-2 py-2 font-medium')}
              {th('atual', 'Atual', 'px-2 py-2 font-medium')}
              {th('lp', 'L/P', 'px-3 py-2 font-medium', true)}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {meses.map(({ nome, mes, p }) => {
              const proprio = doMes(regs, mes)
              const chave = `${mes}|${p.base}|${p.aplicado}|${p.atual}`
              if (p.encerrado) {
                return (
                  <tr key={mes}>
                    <td className="px-3 py-1.5 font-medium capitalize">{nome}</td>
                    <td colSpan={3} className="px-3 py-1.5 text-muted-foreground">
                      Removido em {rotuloMes(p.base!)}
                    </td>
                  </tr>
                )
              }
              return (
                <tr key={mes}>
                  <td className="px-3 py-1.5 font-medium capitalize">{nome}</td>
                  <td className="px-2 py-1.5">
                    <MoneyCommit
                      key={`a${chave}`}
                      prefixo={prefixo}
                      tamanho="grade"
                      aria-label={`Aplicado em ${nome}/${ano}`}
                      inicial={proprio ? p.aplicado : ''}
                      placeholder={p.base ? num(p.aplicado) : '0,00'}
                      className="w-32"
                      onCommit={(v) => onSalvar(mes, campos(p, 'aplicado', v))}
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <MoneyCommit
                      key={`v${chave}`}
                      prefixo={prefixo}
                      tamanho="grade"
                      aria-label={`Atual em ${nome}/${ano}`}
                      inicial={proprio ? p.atual : ''}
                      placeholder={p.base ? num(p.atual) : '0,00'}
                      className="w-32"
                      onCommit={(v) => onSalvar(mes, campos(p, 'atual', v))}
                    />
                  </td>
                  <td
                    className={cn(
                      'whitespace-nowrap px-3 py-1.5 text-right tabular-nums',
                      !proprio && 'opacity-60',
                    )}
                  >
                    {p.base ? <LP valor={p.resultado} retorno={null} fmt={fmt} /> : '—'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Mês em branco repete o último mês preenchido.
      </p>
    </Modal>
  )
}
