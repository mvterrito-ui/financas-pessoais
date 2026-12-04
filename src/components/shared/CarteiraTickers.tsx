'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Plus, Trash2, Wallet, TrendingUp, TrendingDown, Percent, type LucideIcon } from 'lucide-react'
import { NovoAtivoDialog, type NovoAtivo, type TipoAtivo } from './NovoAtivoDialog'
import { PageLayout } from '@/components/layout/PageLayout'
import { StatCard } from '@/components/shared/StatCard'
import { EmptyState } from '@/components/shared/EmptyState'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { MoneyCommit } from '@/components/ui/money-input'
import { NumberCommit } from '@/components/ui/number-field'
import { formatBRL } from '@/server/fluxo/fluxo.calc'
import { useCotacao } from '@/lib/useRates'
import {
  investido,
  lucro,
  retornoPct,
  totais,
  valorAtual,
  type Fii,
  type Quotes,
} from '@/server/fii/fii.calc'
import { useApi } from '@/lib/useApi'
import { ordenar } from '@/lib/ordenacao'
import { ThOrdenavel, useOrdem } from '@/components/ui/th-ordenavel'

type Coluna = 'ticker' | 'quantidade' | 'preco_medio' | 'aplicado' | 'preco' | 'atual' | 'lp'

export type CarteiraConfig = {
  /** Base da API: '/api/fii' ou '/api/acao' (cotação em `${api}/quote`). */
  api: string
  titulo: string
  descricao: string
  icon: LucideIcon
  /** "FII", "ação"... usado nos botões e confirmações. */
  nome: string
  novoLabel: string
  vazioTitulo: string
  vazioDescricao: string
  tickerExemplo: string
  qtdLabel: string
  /** Pra busca/confirmação do código (e aviso se o tipo não bater). */
  tipoAtivo: TipoAtivo
  /** Moeda dos preços (ações dos EUA: US$). Padrão R$. */
  moeda?: 'BRL' | 'USD'
}

/**
 * Tela de carteira por ticker (FIIs, Ações): posição = ticker + quantidade +
 * preço médio, com cotação ao vivo. Cada módulo só passa a config.
 */
export function CarteiraTickers({ config: c }: { config: CarteiraConfig }) {
  const Icon = c.icon
  const { rates } = useCotacao()
  const emDolar = c.moeda === 'USD'
  const fmt = emDolar ? (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'USD' }) : formatBRL
  // Em dólar, mostra também quanto dá em real (cotação ao vivo).
  const emReal = (v: number) => (emDolar ? `≈ ${formatBRL(v * rates.USD)}` : undefined)
  const [itens, setItens] = useState<Fii[]>([])
  const [quotes, setQuotes] = useState<Quotes>({})
  const [erro, setErro] = useState<string | null>(null)

  const api = useApi({ investimento: true })

  const buscar = useCallback(() => api(c.api) as Promise<Fii[]>, [api, c.api])
  const carregar = useCallback(async () => {
    try {
      setItens(await buscar())
    } catch (e) {
      setErro((e as Error).message)
    }
  }, [buscar])

  useEffect(() => {
    let vivo = true
    buscar()
      .then((i) => vivo && setItens(i))
      .catch((e) => vivo && setErro((e as Error).message))
    return () => {
      vivo = false
    }
  }, [buscar])

  // Busca cotação ao vivo sempre que a lista de tickers muda.
  const tickers = useMemo(() => itens.map((f) => f.ticker).join(','), [itens])
  useEffect(() => {
    if (!tickers) return
    api(`${c.api}/quote?tickers=${tickers}`)
      .then((d) => setQuotes(d.precos ?? {}))
      .catch(() => {})
  }, [tickers, api, c.api])

  async function salvar(id: string, campo: 'quantidade' | 'preco_medio', valor: string) {
    setErro(null)
    try {
      await api(`${c.api}/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [campo]: Number(valor) || 0 }),
      })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  const [novoAberto, setNovoAberto] = useState(false)
  const novo = () => setNovoAberto(true)

  async function salvarNovo(a: NovoAtivo) {
    await api(c.api, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(a),
    })
    await carregar()
  }

  async function excluir(id: string) {
    try {
      if (!confirm(`Remover esta posição (${c.nome})?`)) return
      await api(`${c.api}/${id}`, { method: 'DELETE' })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  const t = totais(itens, quotes)

  const [ordem, ordenarPor] = useOrdem<Coluna>()
  const linhas = ordenar(itens, ordem, (f, c) => {
    switch (c) {
      case 'ticker':
        return f.ticker
      case 'quantidade':
        return Number(f.quantidade)
      case 'preco_medio':
        return Number(f.preco_medio)
      case 'aplicado':
        return investido(f)
      case 'preco':
        return quotes[f.ticker]
      case 'atual':
        return valorAtual(f, quotes)
      case 'lp':
        return lucro(f, quotes)
    }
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
    <PageLayout
      title={c.titulo}
      description={c.descricao}
      icon={Icon}
      actions={
        <Button onClick={novo}>
          <Plus /> {c.novoLabel}
        </Button>
      }
    >
      {/* KPIs */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Investido" value={fmt(t.aplicado)} icon={Wallet} sub={emReal(t.aplicado)} />
        <StatCard label="Valor atual" value={fmt(t.atual)} icon={Icon} accent="primary" sub={emReal(t.atual)} />
        <StatCard
          label="Lucro / Prejuízo"
          sub={emReal(t.resultado)}
          value={fmt(t.resultado)}
          icon={t.resultado >= 0 ? TrendingUp : TrendingDown}
          accent={t.resultado >= 0 ? 'success' : 'destructive'}
        />
        <StatCard
          label="Retorno"
          value={
            t.retorno === null
              ? '—'
              : `${t.retorno >= 0 ? '+' : ''}${t.retorno.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
          }
          icon={Percent}
          accent={t.retorno === null ? 'default' : t.retorno >= 0 ? 'success' : 'destructive'}
          highlight
        />
      </div>

      {erro && (
        <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erro}
        </p>
      )}

      {itens.length === 0 ? (
        <EmptyState
          icon={c.icon}
          titulo={c.vazioTitulo}
          descricao={c.vazioDescricao}
          acao={
            <Button onClick={novo}>
              <Plus /> {c.novoLabel}
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full min-w-max text-sm">
            <thead className="border-b border-border bg-muted/40 text-left text-muted-foreground">
              <tr>
                {th('ticker', 'Ticker')}
                {th('quantidade', 'Qtd.')}
                {th('preco_medio', 'Preço médio')}
                {th('aplicado', 'Valor aplicado', true)}
                {th('preco', 'Preço atual')}
                {th('atual', 'Valor atual', true)}
                {th('lp', 'L/P', true)}
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {linhas.map((f) => {
                const preco = quotes[f.ticker]
                const lp = lucro(f, quotes)
                const ret = retornoPct(investido(f), lp)
                return (
                  <tr key={f.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3 font-semibold">{f.ticker}</td>
                    <td className="px-4 py-3">
                      <NumberCommit
                        casas={emDolar ? 6 : 4}
                        aria-label={`Quantidade de ${f.ticker}`}
                        inicial={f.quantidade}
                        className="w-28"
                        onCommit={(v) => salvar(f.id, 'quantidade', v)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <MoneyCommit
                        prefixo={emDolar ? 'US$' : 'R$'}
                        aria-label={`Preço médio de ${f.ticker}`}
                        inicial={f.preco_medio}
                        className="w-32"
                        onCommit={(v) => salvar(f.id, 'preco_medio', v)}
                      />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{fmt(investido(f))}</td>
                    <td className="px-4 py-3 tabular-nums text-muted-foreground">
                      {preco == null ? '—' : fmt(preco)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {fmt(valorAtual(f, quotes))}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-semibold tabular-nums ${lp >= 0 ? 'text-emerald-600' : 'text-destructive'}`}
                    >
                      {lp >= 0 ? '+' : ''}
                      {fmt(lp)}
                      {ret !== null && (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          ({ret >= 0 ? '+' : ''}
                          {ret.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => excluir(f.id)}
                        aria-label="Remover posição"
                        title="Remover posição"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-border bg-muted/30 font-semibold">
                <td className="px-4 py-3" colSpan={3}>
                  Total
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{fmt(t.aplicado)}</td>
                <td></td>
                <td className="px-4 py-3 text-right tabular-nums text-primary">
                  {fmt(t.atual)}
                </td>
                <td
                  className={`px-4 py-3 text-right tabular-nums ${t.resultado >= 0 ? 'text-emerald-600' : 'text-destructive'}`}
                >
                  {t.resultado >= 0 ? '+' : ''}
                  {fmt(t.resultado)}
                </td>
                <td></td>
              </tr>
            </tfoot>
          </table>
          </div>
        </Card>
      )}
      <NovoAtivoDialog
        open={novoAberto}
        tipo={c.tipoAtivo}
        titulo={c.novoLabel}
        qtdLabel={c.qtdLabel}
        exemplo={c.tickerExemplo}
        onClose={() => setNovoAberto(false)}
        onSalvar={salvarNovo}
      />
    </PageLayout>
  )
}
