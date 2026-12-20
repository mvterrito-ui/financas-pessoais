'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import {
  Globe,
  LayoutDashboard,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Scale,
  TrendingUp,
  Building2,
  CandlestickChart,
  Bitcoin,
  Landmark,
  ArrowLeftRight,
  Target,
  Repeat,
  Handshake,
  Coins,
  type LucideIcon,
} from 'lucide-react'
import { PageLayout } from '@/components/layout/PageLayout'
import { StatCard } from '@/components/shared/StatCard'
import { Card } from '@/components/ui/card'
import { EvolucaoBarras } from '@/components/shared/EvolucaoBarras'
import { MonthPicker } from '@/components/ui/month-picker'
import { Label } from '@/components/ui/label'
import { hojeISO, fimDoMes, rotuloMes } from '@/lib/utils'
import {
  formatBRL,
  saldo,
  totalEntradas,
  totalSaidas,
  txEmBRL,
  type Transaction,
} from '@/server/fluxo/fluxo.calc'
import {
  evolucaoBRL,
  totalMoedaEstrangeira,
  variacaoPct,
  type Moeda,
  type WealthPlace,
  type WealthSnapshot,
} from '@/server/patrimonio/patrimonio.calc'
import { totais as fiiTotais, type Fii, type Quotes } from '@/server/fii/fii.calc'
import {
  totalRendaFixa,
  type FixedIncome,
  type FixedIncomeMes,
} from '@/server/renda-fixa/renda-fixa.calc'
import { totalCripto, type CryptoMes } from '@/server/cripto/cripto.calc'
import { pagoEstimado, type Consorcio, type Reajuste } from '@/server/consorcio/consorcio.calc'
import { metaFora, pctDaReceita, textoMeta, type Grupo, type Item } from '@/server/anual/anual.calc'
import { sincronizarPatrimonio } from '@/lib/sincronizar'
import { useCotacao } from '@/lib/useRates'
import { useApi } from '@/lib/useApi'

// Grade de patrimônio + investimentos. Com muitos cards, duas linhas até a tela
// ter largura pra todos lado a lado (senão o valor quebra no meio). Quando a
// quantidade é ímpar, o card de patrimônio ocupa duas colunas.
const GRADE: Record<number, { grade: string; destaque?: string }> = {
  1: { grade: 'lg:grid-cols-1' },
  2: { grade: 'lg:grid-cols-2' },
  3: { grade: 'lg:grid-cols-3' },
  4: { grade: 'lg:grid-cols-4' },
  5: { grade: 'lg:grid-cols-3 xl:grid-cols-5', destaque: 'sm:col-span-2 xl:col-span-1' },
  6: { grade: 'lg:grid-cols-3 2xl:grid-cols-6' },
  7: {
    grade: 'lg:grid-cols-4 min-[1800px]:grid-cols-7',
    destaque: 'sm:col-span-2 min-[1800px]:col-span-1',
  },
  8: { grade: 'lg:grid-cols-4 min-[1800px]:grid-cols-8' },
}

// L/P com sinal e cor (verde ganho, vermelho perda).
function LP({ valor, rotulo = 'L/P', fmt = formatBRL }: { valor: number; rotulo?: string; fmt?: (n: number) => string }) {
  return (
    <span className={valor >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}>
      {rotulo} {valor >= 0 ? '+' : ''}
      {fmt(valor)}
    </span>
  )
}

const usd = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'USD' })

export default function DashboardClient() {
  const [mes, setMes] = useState(hojeISO().slice(0, 7))
  const { rates, doMes, rotulo } = useCotacao()

  const [txs, setTxs] = useState<Transaction[]>([])
  const [places, setPlaces] = useState<WealthPlace[]>([])
  const [snaps, setSnaps] = useState<WealthSnapshot[]>([])
  const [fiis, setFiis] = useState<Fii[]>([])
  const [fiiQuotes, setFiiQuotes] = useState<Quotes>({})
  const [acoes, setAcoes] = useState<Fii[]>([])
  const [acaoQuotes, setAcaoQuotes] = useState<Quotes>({})
  const [exterior, setExterior] = useState<Fii[]>([])
  const [exteriorQuotes, setExteriorQuotes] = useState<Quotes>({})
  const [rendaFixa, setRendaFixa] = useState<FixedIncome[]>([])
  const [rfMeses, setRfMeses] = useState<FixedIncomeMes[]>([])
  const [cryptos, setCryptos] = useState<CryptoMes[]>([])
  const [consorcios, setConsorcios] = useState<Consorcio[]>([])
  const [reajustes, setReajustes] = useState<Reajuste[]>([])
  const [plano, setPlano] = useState<{ grupos: Grupo[]; itens: Item[] }>({ grupos: [], itens: [] })

  const api = useApi()
  const [erro, setErro] = useState<string | null>(null)
  const falhou = useCallback((e: unknown) => setErro((e as Error).message), [])

  // Carrega tudo (uma vez) e a cotação. Em paralelo, atualiza a foto do mês
  // no Patrimônio (em segundo plano) e, se atualizou, recarrega só o patrimônio.
  useEffect(() => {
    Promise.all([
      api('/api/place'),
      api('/api/snapshot'),
      api('/api/fii'),
      api('/api/crypto'),
      api('/api/anual/estrutura'),
      api('/api/fixed-income'),
      api('/api/fixed-income/mes'),
      api('/api/acao'),
      api('/api/exterior'),
      api('/api/consorcio'),
      api('/api/consorcio/reajuste'),
    ]).then(([p, s, f, c, b, rf, rfm, ac, ex, cs, rj]) => {
      setPlaces(p)
      setSnaps(s)
      setFiis(f)
      setCryptos(c)
      setPlano(b)
      setRendaFixa(rf)
      setRfMeses(rfm)
      setAcoes(ac)
      setExterior(ex)
      setConsorcios(cs)
      setReajustes(rj)
    }).catch(falhou)
    sincronizarPatrimonio()
      .then((atualizou) => {
        if (!atualizou) return
        return Promise.all([api('/api/place'), api('/api/snapshot')]).then(([p, s]) => {
          setPlaces(p)
          setSnaps(s)
        })
      })
      .catch(() => {})
  }, [api, falhou])

  // Cotação dos FIIs quando a lista chega.
  const tickers = useMemo(() => fiis.map((f) => f.ticker).join(','), [fiis])
  useEffect(() => {
    if (!tickers) return
    api(`/api/fii/quote?tickers=${tickers}`)
      .then((d) => setFiiQuotes(d.precos ?? {}))
      .catch(() => {}) // sem cotação: usa o preço médio
  }, [tickers, api])

  // Cotação das ações (mesma fonte do FII).
  const tickersAcoes = useMemo(() => acoes.map((a) => a.ticker).join(','), [acoes])
  useEffect(() => {
    if (!tickersAcoes) return
    api(`/api/acao/quote?tickers=${tickersAcoes}`)
      .then((d) => setAcaoQuotes(d.precos ?? {}))
      .catch(() => {})
  }, [tickersAcoes, api])

  // Cotação das ações internacionais (em US$).
  const tickersExterior = useMemo(() => exterior.map((a) => a.ticker).join(','), [exterior])
  useEffect(() => {
    if (!tickersExterior) return
    api(`/api/exterior/quote?tickers=${tickersExterior}`)
      .then((d) => setExteriorQuotes(d.precos ?? {}))
      .catch(() => {})
  }, [tickersExterior, api])

  // Lançamentos do mês selecionado. Trocando de mês rápido, a resposta
  // atrasada do mês anterior é descartada.
  useEffect(() => {
    let vivo = true
    api(`/api/transaction?de=${mes}-01&ate=${fimDoMes(mes)}`)
      .then((t) => vivo && setTxs(t))
      .catch((e) => vivo && falhou(e))
    return () => {
      vivo = false
    }
  }, [mes, api, falhou])

  // ---- Cálculos ----
  // Lançamentos pela cotação do mês deles; investimentos pela de hoje.
  const entradas = totalEntradas(txs, doMes)
  const saidas = totalSaidas(txs, doMes)
  const saldoMes = saldo(txs, doMes)

  const moedaDoLugar = useMemo(
    () => Object.fromEntries(places.map((p) => [p.id, p.moeda])) as Record<string, Moeda>,
    [places],
  )
  const serie = useMemo(
    () => evolucaoBRL(snaps, moedaDoLugar, doMes),
    [snaps, moedaDoLugar, doMes],
  )
  const patAtual = serie.length ? serie[serie.length - 1].total : 0
  const patAnterior = serie.length > 1 ? serie[serie.length - 2].total : 0
  const patVar = variacaoPct(patAtual, patAnterior)
  const patMes = serie.length ? serie[serie.length - 1].mes.slice(0, 7) : mes

  const fii = fiiTotais(fiis, fiiQuotes)
  const acao = fiiTotais(acoes, acaoQuotes)
  const ext = fiiTotais(exterior, exteriorQuotes) // em US$
  // Renda fixa e cripto: posição no mês de hoje, pelos lançamentos mensais.
  const rf = useMemo(
    () => totalRendaFixa(rendaFixa, rfMeses, hojeISO().slice(0, 7)),
    [rendaFixa, rfMeses],
  )
  const cy = useMemo(() => totalCripto(cryptos, hojeISO().slice(0, 7)), [cryptos])
  // Contas em dólar e euro no mesmo mês do card de patrimônio (já estão no total dele).
  const moedaEst = useMemo(() => {
    const doMesPat = new Map(
      snaps.filter((s) => s.mes.slice(0, 7) === patMes).map((s) => [s.place_id, Number(s.valor)]),
    )
    return totalMoedaEstrangeira(places, (id) => doMesPat.get(id), doMes(patMes))
  }, [places, snaps, patMes, doMes])
  const fmtNativo = (v: number, m: 'USD' | 'EUR') =>
    v.toLocaleString('pt-BR', { style: 'currency', currency: m })
  const consAtivos = consorcios.filter((c) => c.status !== 'encerrado')
  const consPago = consAtivos.reduce((t, c) => t + pagoEstimado(c, reajustes), 0)

  // Só os investimentos com dinheiro aplicado; valor atual em cima, L/P embaixo.
  const investimentos: { chave: string; label: string; icon: LucideIcon; valor: number; sub: ReactNode }[] = [
    { chave: 'acao', label: 'Ações', icon: CandlestickChart, valor: acao.atual, sub: <LP valor={acao.resultado} />, ok: acao.aplicado > 0 },
    {
      chave: 'exterior',
      label: 'Internacional',
      icon: Globe,
      valor: ext.atual * rates.USD,
      sub: (
        <>
          {usd(ext.atual)} · <LP valor={ext.resultado} fmt={usd} />
        </>
      ),
      ok: ext.aplicado > 0,
    },
    { chave: 'fii', label: 'FIIs', icon: Building2, valor: fii.atual, sub: <LP valor={fii.resultado} />, ok: fii.aplicado > 0 },
    { chave: 'rf', label: 'Renda Fixa', icon: Landmark, valor: rf.atual, sub: <LP valor={rf.resultado} rotulo="Rend." />, ok: rf.aplicado > 0 },
    {
      chave: 'cripto',
      label: 'Cripto',
      icon: Bitcoin,
      valor: cy.atual * rates.USD,
      sub: <LP valor={cy.resultado * rates.USD} />,
      ok: cy.aplicado > 0,
    },
    {
      chave: 'moeda',
      label: 'Moeda estrangeira',
      icon: Coins,
      valor: moedaEst.brl,
      sub: (['USD', 'EUR'] as const)
        .filter((m) => moedaEst.porMoeda[m])
        .map((m) => fmtNativo(moedaEst.porMoeda[m], m))
        .join(' · '),
      ok: moedaEst.brl > 0,
    },
    {
      chave: 'consorcio',
      label: 'Consórcios',
      icon: Handshake,
      valor: consPago,
      sub: `Pago em ${consAtivos.length} ${consAtivos.length === 1 ? 'cota' : 'cotas'}`,
      ok: consPago > 0,
    },
  ].filter((i) => i.ok)
  const qtdLinha = investimentos.length + 1 // + patrimônio
  const compacto = qtdLinha >= 6
  const grade = GRADE[qtdLinha] ?? GRADE[8]

  // Metas do mês: quanto cada grupo do plano levou da receita do mês.
  const grupoDoItem = new Map(plano.itens.map((i) => [i.id, i.group_id]))
  const metas = plano.grupos
    .filter((g) => g.tipo !== 'receita')
    .map((g) => {
      const valor = txs
        .filter((t) => t.item_id && grupoDoItem.get(t.item_id) === g.id)
        .reduce((s, t) => s + txEmBRL(t, doMes), 0)
      const pct = pctDaReceita(valor, entradas)
      const meta = g.meta_pct == null ? null : Number(g.meta_pct)
      return { g, valor, pct, meta, fora: metaFora(g.tipo, pct, meta) }
    })
    .filter((m) => m.valor > 0 || m.meta !== null)

  return (
    <PageLayout
      title="Visão geral"
      description="Resumo do mês e dos investimentos"
      icon={LayoutDashboard}
    >
      {erro && (
        <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Não deu pra carregar tudo: {erro}
        </p>
      )}
      {/* Patrimônio + investimentos, lado a lado */}
      <div className={`mb-5 grid gap-3 sm:grid-cols-2 ${grade.grade}`}>
        <StatCard
          label={`Patrimônio (${rotuloMes(patMes)})`}
          value={formatBRL(patAtual)}
          icon={Landmark}
          highlight
          compact={compacto}
          className={grade.destaque}
          sub={
            patVar === null
              ? 'Sem mês anterior pra comparar'
              : `${patVar >= 0 ? 'Subiu' : 'Caiu'} ${Math.abs(patVar).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% vs mês anterior`
          }
        />
        {investimentos.map((i) => (
          <StatCard
            key={i.chave}
            label={i.label}
            value={formatBRL(i.valor)}
            icon={i.icon}
            compact={compacto}
            sub={i.sub}
          />
        ))}
      </div>

      {/* Mês de referência (lançamentos e metas) */}
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Mês de referência</Label>
          <MonthPicker value={mes} onChange={setMes} />
        </div>
        <span className="ml-auto self-center text-xs text-muted-foreground">
          <ArrowLeftRight className="mr-1 inline h-3 w-3" />
          USD {formatBRL(doMes(mes).USD)} · EUR {formatBRL(doMes(mes).EUR)} ({rotulo(mes)})
        </span>
      </div>

      {/* Fluxo do mês */}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard label="Entradas" value={formatBRL(entradas)} icon={ArrowUpRight} accent="success" />
        <StatCard label="Saídas" value={formatBRL(saidas)} icon={ArrowDownRight} accent="destructive" />
        <StatCard
          label="Saldo do mês"
          value={formatBRL(saldoMes)}
          icon={Scale}
          accent={saldoMes >= 0 ? 'success' : 'destructive'}
          highlight
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Evolução do patrimônio */}
        <Card className="min-w-0 p-4">
          <div className="mb-4 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <TrendingUp className="h-4 w-4" /> Evolução do patrimônio
          </div>
          {serie.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Registre o patrimônio de alguns meses pra ver aqui.
            </p>
          ) : (
            <EvolucaoBarras serie={serie} alturaBarra={150} />
          )}
        </Card>

        {/* Metas do mês por grupo do plano */}
        <Card className="p-4">
          <div className="mb-4 flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <Target className="h-4 w-4" /> Metas de {rotuloMes(mes)} (% da receita)
          </div>
          {entradas === 0 || metas.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {entradas === 0
                ? 'Sem receita lançada nesse mês.'
                : 'Defina metas nos grupos do Controle Anual (editar grupo).'}
            </p>
          ) : (
            <ul className="space-y-3">
              {metas.map(({ g, valor, pct, meta, fora }) => (
                <li key={g.id} className="text-sm">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="truncate">{g.name}</span>
                    <span className="shrink-0 tabular-nums">
                      <span className={fora ? 'font-semibold text-destructive' : 'font-medium'}>
                        {pct === null ? '—' : `${pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`}
                      </span>
                      <span className="text-muted-foreground"> · {formatBRL(valor)}</span>
                    </span>
                  </div>
                  <div className="relative h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${fora ? 'bg-destructive' : 'bg-primary'}`}
                      style={{ width: `${Math.min(100, pct ?? 0)}%` }}
                    />
                    {meta !== null && (
                      <div
                        className="absolute top-0 h-full w-0.5 bg-foreground/60"
                        style={{ left: `${Math.min(100, meta)}%` }}
                        title={`Meta: ${textoMeta(g.tipo, meta)}`}
                      />
                    )}
                  </div>
                  {meta !== null && <div className="mt-0.5 text-[11px] text-muted-foreground">Meta: {textoMeta(g.tipo, meta)}</div>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Atalhos */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-6">
        {[
          { to: '/fluxo', label: 'Lançamentos', icon: Wallet },
          { to: '/recorrencias', label: 'Recorrências', icon: Repeat },
          { to: '/patrimonio', label: 'Patrimônio', icon: TrendingUp },
          { to: '/acoes', label: 'Ações', icon: CandlestickChart },
          { to: '/fii', label: 'FIIs', icon: Building2 },
          { to: '/cripto', label: 'Cripto', icon: Bitcoin },
        ].map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            href={to}
            className="vidro group flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium transition-colors hover:border-primary/30 hover:bg-accent"
          >
            <Icon className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-primary" />
            {label}
          </Link>
        ))}
      </div>
    </PageLayout>
  )
}
