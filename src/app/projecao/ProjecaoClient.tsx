'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Sparkles, TrendingUp, PiggyBank, Wallet, HandCoins, RotateCcw } from 'lucide-react'
import { PageLayout } from '@/components/layout/PageLayout'
import { useCotacao } from '@/lib/useRates'
import { StatCard } from '@/components/shared/StatCard'
import { Card } from '@/components/ui/card'
import { MoneyInput } from '@/components/ui/money-input'
import { NumberField } from '@/components/ui/number-field'
import { Label } from '@/components/ui/label'
import { formatBRL } from '@/server/fluxo/fluxo.calc'
import {
  evolucaoBRL,
  type Moeda,
  type WealthPlace,
  type WealthSnapshot,
} from '@/server/patrimonio/patrimonio.calc'
import { anualParaMensal, projetar } from '@/server/patrimonio/projecao.calc'

const ANOS_MAX = 30
const ANOS_PADRAO = 15

// Valor curto pro topo das barras: 850k, 1,2 mi.
const curto = (v: number) =>
  v >= 1_000_000
    ? `${(v / 1_000_000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`
    : `${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}k`

const pct = (n: number, casas = 2) =>
  n.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  })

export default function ProjecaoClient() {
  const router = useRouter()
  const [places, setPlaces] = useState<WealthPlace[]>([])
  const [snaps, setSnaps] = useState<WealthSnapshot[]>([])
  const { rates } = useCotacao()
  const [erro, setErro] = useState<string | null>(null)

  // controles
  const [cdi, setCdi] = useState<number | null>(null) // % ao ano
  const [anos, setAnos] = useState<number>(ANOS_PADRAO)
  const [aporte, setAporte] = useState('0')
  const [taxaInput, setTaxaInput] = useState<string | null>(null) // % ao ano; null = CDI
  const [inicialInput, setInicialInput] = useState<string | null>(null) // null = patrimônio de hoje

  const api = useCallback(
    async (url: string) => {
      const res = await fetch(url)
      if (res.status === 401) {
        router.push('/login')
        throw new Error('Sessão expirada')
      }
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new Error(body?.error ?? 'Erro na requisição')
      return body
    },
    [router],
  )

  useEffect(() => {
    Promise.all([api('/api/place'), api('/api/snapshot')])
      .then(([p, s]) => {
        setPlaces(p)
        setSnaps(s)
      })
      .catch((e) => setErro((e as Error).message))
    api('/api/cdi')
      .then((r) => setCdi(typeof r?.anual === 'number' ? r.anual : null))
      .catch(() => setCdi(null))
  }, [api])

  const moedaDoLugar = useMemo(
    () => Object.fromEntries(places.map((p) => [p.id, p.moeda])) as Record<string, Moeda>,
    [places],
  )

  // Série histórica do patrimônio todo, já em real e somada por mês.
  const serie = useMemo(() => evolucaoBRL(snaps, moedaDoLugar, rates), [snaps, moedaDoLugar, rates])

  // Taxa: CDI atual até o usuário digitar outra. Sem CDI, vale o que for digitado.
  const usandoCdi = taxaInput === null && cdi !== null
  const taxaAnual = usandoCdi ? cdi! : Number(taxaInput) || 0 // % ao ano
  const taxaMensal = anualParaMensal(taxaAnual / 100) // fração ao mês

  // Valor inicial: patrimônio do último mês salvo, ou o que o usuário digitar.
  const patrimonioHoje = serie.length ? serie[serie.length - 1].total : 0
  const valorInicial = inicialInput === null ? patrimonioHoje : Number(inicialInput) || 0
  const projecao = useMemo(
    () => projetar(valorInicial, taxaMensal, Number(aporte) || 0, anos),
    [valorInicial, taxaMensal, aporte, anos],
  )

  const final = projecao[projecao.length - 1]
  const aplicado = valorInicial + final.aportado // dinheiro seu: o que já tem + aportes
  const rendimento = final.valor - aplicado // só os juros
  const maxBar = Math.max(1, ...projecao.map((p) => p.valor))

  return (
    <PageLayout
      title="Projeção inteligente"
      description="Até onde o patrimônio pode chegar, com base no CDI ou na taxa que você escolher"
      icon={Sparkles}
    >
      {erro && (
        <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erro}
        </p>
      )}

      {/* Controles */}
      <Card className="mb-5 grid gap-5 p-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="inicial">Valor inicial (R$)</Label>
          <MoneyInput
            id="inicial"
            prefixo="R$"
            className="w-full max-w-52"
            value={inicialInput ?? patrimonioHoje.toFixed(2)}
            onValueChange={setInicialInput}
          />
          {inicialInput === null ? (
            <p className="text-xs text-muted-foreground">Seu patrimônio hoje.</p>
          ) : (
            <button
              type="button"
              className="flex items-center gap-1 text-xs text-primary hover:underline"
              onClick={() => setInicialInput(null)}
            >
              <RotateCcw className="h-3 w-3" /> Usar patrimônio de hoje ({formatBRL(patrimonioHoje)}
              )
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="taxa">Rendimento ao ano (%)</Label>
          <NumberField
            id="taxa"
            sufixo="% a.a."
            className="w-full max-w-40"
            value={taxaInput ?? (cdi !== null ? cdi.toFixed(2) : '')}
            placeholder="0,00"
            onValueChange={setTaxaInput}
          />
          {usandoCdi ? (
            <p className="text-xs text-muted-foreground">
              CDI atual · ≈ {pct(taxaMensal * 100)}% ao mês
            </p>
          ) : (
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              ≈ {pct(taxaMensal * 100)}% ao mês
              {cdi !== null && (
                <button
                  type="button"
                  className="flex items-center gap-1 text-primary hover:underline"
                  onClick={() => setTaxaInput(null)}
                >
                  <RotateCcw className="h-3 w-3" /> Usar CDI ({pct(cdi)}%)
                </button>
              )}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="aporte">Aporte mensal (R$)</Label>
          <MoneyInput
            id="aporte"
            prefixo="R$"
            className="w-full max-w-52"
            value={aporte}
            onValueChange={setAporte}
          />
          <p className="text-xs text-muted-foreground">Quanto você guarda por mês.</p>
        </div>

        <div className="space-y-2 sm:col-span-3">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="anos">Horizonte</Label>
            <span className="text-sm font-semibold tabular-nums">
              {anos} {anos === 1 ? 'ano' : 'anos'}
            </span>
          </div>
          <input
            id="anos"
            type="range"
            min={1}
            max={ANOS_MAX}
            step={1}
            value={anos}
            onChange={(e) => setAnos(Number(e.target.value))}
            className="w-full accent-primary"
          />
          {/* Marcas na posição real do ano (o polegar tem ~16px, daí o ajuste) */}
          <div className="relative mx-2 h-3 text-[10px] tabular-nums text-muted-foreground">
            {[1, 5, 10, 15, 20, 25, 30].map((n) => (
              <span
                key={n}
                className="absolute -translate-x-1/2"
                style={{ left: `${((n - 1) / (ANOS_MAX - 1)) * 100}%` }}
              >
                {n}a
              </span>
            ))}
          </div>
        </div>
      </Card>

      {/* KPIs */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={inicialInput === null ? 'Patrimônio hoje' : 'Valor inicial'}
          value={formatBRL(valorInicial)}
          icon={Wallet}
        />
        <StatCard
          label="Valor aplicado"
          value={formatBRL(aplicado)}
          icon={HandCoins}
          sub={
            final.aportado > 0
              ? `${inicialInput === null ? 'Hoje' : 'Inicial'} + ${formatBRL(final.aportado)} de aportes`
              : 'Sem aportes no período'
          }
        />
        <StatCard
          label="Rendimento"
          value={formatBRL(rendimento)}
          icon={PiggyBank}
          accent="success"
          sub="O que o dinheiro rendeu sozinho"
        />
        <StatCard
          label={`Em ${anos} ${anos === 1 ? 'ano' : 'anos'}`}
          value={formatBRL(final.valor)}
          icon={TrendingUp}
          accent="primary"
          highlight
          sub={`a ${pct(taxaAnual)}% ao ano`}
        />
      </div>

      {/* Gráfico de projeção (barras por ano) */}
      <Card className="p-4">
        <div className="mb-4 text-sm font-medium text-muted-foreground">
          Projeção ano a ano {final.aportado > 0 && '(barra cheia = total; faixa clara = aportes)'}
        </div>
        <div className="flex h-60 items-end gap-1 sm:gap-2">
          {projecao.map((p) => {
            const alturaTotal = Math.max(4, (p.valor / maxBar) * 200)
            const fracAporte = p.valor > 0 ? (p.aportado / p.valor) * alturaTotal : 0
            return (
              <div key={p.ano} className="flex flex-1 flex-col items-center gap-1">
                <span
                  className={`text-[10px] tabular-nums text-muted-foreground ${
                    projecao.length > 11 ? 'hidden lg:inline' : ''
                  }`}
                >
                  {curto(p.valor)}
                </span>
                <div
                  className="relative w-full overflow-hidden rounded-t bg-primary/80 transition-all hover:bg-primary"
                  style={{ height: `${alturaTotal}px` }}
                  title={`Ano ${p.ano}: ${formatBRL(p.valor)}`}
                >
                  {/* faixa dos aportes (base da barra) */}
                  <div
                    className="absolute bottom-0 left-0 w-full bg-white/35"
                    style={{ height: `${fracAporte}px` }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground">
                  {p.ano === 0 ? 'hoje' : `${p.ano}a`}
                </span>
              </div>
            )
          })}
        </div>
      </Card>
    </PageLayout>
  )
}
