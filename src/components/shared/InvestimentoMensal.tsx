'use client'

import { useState, type ReactNode } from 'react'
import { CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { MoneyCommit } from '@/components/ui/money-input'
import { cn } from '@/lib/utils'
import { acumulado, doMes, type Movimento } from '@/server/investimentos/mensal.calc'

// Tabela e histórico de investimentos lançados mês a mês (Cripto e Renda Fixa).

export type CamposMes = { aporte: number; resultado: number }

export type LinhaMensal = {
  chave: string
  titulo: ReactNode
  subtitulo?: ReactNode
  movs: Movimento[]
  /** Botões extras no fim da linha (editar, remover...). */
  acoes?: ReactNode
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const cor = (v: number) => (v >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive')
const pct = (v: number | null) =>
  v === null ? '' : ` (${v >= 0 ? '+' : ''}${v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)`

/** Grava o mês mantendo o outro campo como estava. */
function campos(movs: Movimento[], mes: string, campo: keyof CamposMes, valor: string): CamposMes {
  const atual = doMes(movs, mes)
  return {
    aporte: campo === 'aporte' ? Number(valor) || 0 : Number(atual?.aporte ?? 0),
    resultado: campo === 'resultado' ? Number(valor) || 0 : Number(atual?.resultado ?? 0),
  }
}

export function TabelaMensal({
  linhas,
  mes,
  prefixo,
  fmt,
  rotuloResultado,
  rotuloLinha,
  onSalvar,
  onHistorico,
}: {
  linhas: LinhaMensal[]
  /** 'AAAA-MM' */
  mes: string
  prefixo: string
  fmt: (n: number) => string
  /** "Resultado" no cripto, "Rendimento" na renda fixa. */
  rotuloResultado: string
  /** Cabeçalho da 1ª coluna (Corretora, Título). */
  rotuloLinha: string
  onSalvar: (chave: string, mes: string, campos: CamposMes) => void
  onHistorico: (chave: string) => void
}) {
  const doMesTotal = linhas.reduce(
    (t, l) => {
      const m = doMes(l.movs, mes)
      return { aporte: t.aporte + Number(m?.aporte ?? 0), resultado: t.resultado + Number(m?.resultado ?? 0) }
    },
    { aporte: 0, resultado: 0 },
  )
  const total = acumulado(linhas.flatMap((l) => l.movs), mes)

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-max text-sm">
          <thead className="border-b border-border bg-muted/40 text-left text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">{rotuloLinha}</th>
              <th className="px-4 py-3 font-medium">Aporte no mês</th>
              <th className="px-4 py-3 font-medium">{rotuloResultado} no mês</th>
              <th className="px-4 py-3 text-right font-medium">Total aplicado</th>
              <th className="px-4 py-3 text-right font-medium">Valor no fim do mês</th>
              <th className="px-4 py-3 text-right font-medium">L/P total</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l) => {
              const m = doMes(l.movs, mes)
              const a = acumulado(l.movs, mes)
              return (
                <tr key={l.chave} className="border-b border-border last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-medium">{l.titulo}</div>
                    {l.subtitulo && <div className="text-xs text-muted-foreground">{l.subtitulo}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <MoneyCommit
                      prefixo={prefixo}
                      permitirNegativo
                      title="Quanto colocou neste mês (negativo para resgate)"
                      aria-label="Aporte no mês"
                      inicial={m?.aporte ?? ''}
                      className="w-36"
                      onCommit={(v) => onSalvar(l.chave, mes, campos(l.movs, mes, 'aporte', v))}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <MoneyCommit
                      prefixo={prefixo}
                      permitirNegativo
                      title="Quanto ganhou ou perdeu neste mês (negativo para perda)"
                      aria-label={`${rotuloResultado} no mês`}
                      inicial={m?.resultado ?? ''}
                      className="w-36"
                      onCommit={(v) => onSalvar(l.chave, mes, campos(l.movs, mes, 'resultado', v))}
                    />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{fmt(a.aplicado)}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">{fmt(a.atual)}</td>
                  <td className={cn('whitespace-nowrap px-4 py-3 text-right tabular-nums', cor(a.resultado))}>
                    {a.resultado >= 0 ? '+' : ''}
                    {fmt(a.resultado)}
                    <span className="text-xs text-muted-foreground">{pct(a.retorno)}</span>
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
              <td className="px-4 py-3 tabular-nums">{fmt(doMesTotal.aporte)}</td>
              <td className={cn('px-4 py-3 tabular-nums', cor(doMesTotal.resultado))}>
                {doMesTotal.resultado >= 0 ? '+' : ''}
                {fmt(doMesTotal.resultado)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums">{fmt(total.aplicado)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{fmt(total.atual)}</td>
              <td className={cn('px-4 py-3 text-right tabular-nums', cor(total.resultado))}>
                {total.resultado >= 0 ? '+' : ''}
                {fmt(total.resultado)}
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
  movs,
  anoInicial,
  prefixo,
  fmt,
  rotuloResultado,
  onSalvar,
}: {
  aberto: boolean
  onFechar: () => void
  titulo: string
  movs: Movimento[]
  anoInicial: number
  prefixo: string
  fmt: (n: number) => string
  rotuloResultado: string
  onSalvar: (mes: string, campos: CamposMes) => void
}) {
  const [ano, setAno] = useState(anoInicial)
  const [anoBase, setAnoBase] = useState(anoInicial)
  if (anoInicial !== anoBase) {
    setAnoBase(anoInicial)
    setAno(anoInicial)
  }

  return (
    <Modal open={aberto} onClose={onFechar} title={titulo}>
      <div className="mb-3 flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => setAno(ano - 1)} aria-label="Ano anterior">
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm font-semibold tabular-nums">{ano}</span>
        <Button variant="ghost" size="icon" onClick={() => setAno(ano + 1)} aria-label="Próximo ano">
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Mês</th>
              <th className="px-2 py-2 font-medium">Aporte</th>
              <th className="px-2 py-2 font-medium">{rotuloResultado}</th>
              <th className="px-3 py-2 text-right font-medium">Valor no fim</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {MESES.map((nome, i) => {
              const mes = `${ano}-${String(i + 1).padStart(2, '0')}`
              const m = doMes(movs, mes)
              const valor = acumulado(movs, mes).atual
              return (
                <tr key={mes}>
                  <td className="px-3 py-1.5 font-medium capitalize">{nome}</td>
                  <td className="px-2 py-1.5">
                    <MoneyCommit
                      prefixo={prefixo}
                      permitirNegativo
                      tamanho="grade"
                      aria-label={`Aporte em ${nome}/${ano}`}
                      inicial={m?.aporte ?? ''}
                      className="w-32"
                      onCommit={(v) => onSalvar(mes, campos(movs, mes, 'aporte', v))}
                    />
                  </td>
                  <td className="px-2 py-1.5">
                    <MoneyCommit
                      prefixo={prefixo}
                      permitirNegativo
                      tamanho="grade"
                      aria-label={`${rotuloResultado} em ${nome}/${ano}`}
                      inicial={m?.resultado ?? ''}
                      className="w-32"
                      onCommit={(v) => onSalvar(mes, campos(movs, mes, 'resultado', v))}
                    />
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground">{fmt(valor)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Aporte negativo é resgate. O valor no fim soma todos os meses até ali.
      </p>
    </Modal>
  )
}
