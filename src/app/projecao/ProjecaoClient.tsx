'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Sparkles,
  TrendingUp,
  PiggyBank,
  Wallet,
  HandCoins,
} from 'lucide-react'
import { PageLayout } from '@/components/layout/PageLayout'
import { useCotacao } from '@/lib/useRates'
import { StatCard } from '@/components/shared/StatCard'
import { EmptyState } from '@/components/shared/EmptyState'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { MoneyInput } from '@/components/ui/money-input'
import { NumberField } from '@/components/ui/number-field'
import { Label } from '@/components/ui/label'
import { formatBRL } from '@/server/fluxo/fluxo.calc'
import {
  emBRL,
  evolucaoBRL,
  type Moeda,
  type WealthPlace,
  type WealthSnapshot,
} from '@/server/patrimonio/patrimonio.calc'
import {
  taxaMensalComparavel,
  mensalParaAnual,
  anualParaMensal,
  projetar,
} from '@/server/patrimonio/projecao.calc'

const HORIZONTES = [1, 3, 5, 10, 15, 20] as const

// Taxa usada na conta: CDI atual (padrão), média do histórico ou digitada.
type Fonte = 'cdi' | 'historico' | 'manual'

const pct = (n: number, casas = 2) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })

export default function ProjecaoClient() {
  const router = useRouter()
  const [places, setPlaces] = useState<WealthPlace[]>([])
  const [snaps, setSnaps] = useState<WealthSnapshot[]>([])
  const { rates } = useCotacao()
  const [erro, setErro] = useState<string | null>(null)

  // controles
  const [cdi, setCdi] = useState<number | null>(null) // % ao ano
  const [anos, setAnos] = useState<number>(5)
  const [aporte, setAporte] = useState('0')
  const [fonte, setFonte] = useState<Fonte>('cdi')
  const [taxaInput, setTaxaInput] = useState('') // % ao ano, quando manual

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

  // Média do histórico ("igual com igual": bem novo não vira rendimento), em % ao ano.
  const histAnual = useMemo(() => {
    const m = taxaMensalComparavel(
      snaps.map((s) => ({
        mes: s.mes,
        place_id: s.place_id,
        valor: emBRL(Number(s.valor), moedaDoLugar[s.place_id] ?? 'BRL', rates),
      })),
    )
    return m === null ? null : mensalParaAnual(m) * 100
  }, [snaps, moedaDoLugar, rates])

  // Sem CDI disponível, cai pro histórico; sem nenhum dos dois, o usuário digita.
  const fonteEfetiva: Fonte =
    fonte === 'cdi' && cdi === null ? (histAnual !== null ? 'historico' : 'manual') : fonte
  const taxaAnual =
    fonteEfetiva === 'cdi'
      ? cdi!
      : fonteEfetiva === 'historico' && histAnual !== null
        ? histAnual
        : Number(taxaInput) || 0 // % ao ano
  const taxaMensal = anualParaMensal(taxaAnual / 100) // fração ao mês

  const valorInicial = serie.length ? serie[serie.length - 1].total : 0
  const projecao = useMemo(
    () => projetar(valorInicial, taxaMensal, Number(aporte) || 0, anos),
    [valorInicial, taxaMensal, aporte, anos],
  )

  const final = projecao[projecao.length - 1]
  const aplicado = valorInicial + final.aportado // dinheiro seu: o que já tem + aportes
  const rendimento = final.valor - aplicado // só os juros
  const maxBar = Math.max(1, ...projecao.map((p) => p.valor))

  function escolher(f: Fonte) {
    setFonte(f)
    setTaxaInput('')
  }

  return (
    <PageLayout
      title="Projeção inteligente"
      description="Até onde o patrimônio pode chegar, com base no CDI ou no seu histórico"
      icon={Sparkles}
    >
      {erro && (
        <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erro}
        </p>
      )}

      {places.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          titulo="Sem patrimônio pra projetar ainda"
          descricao="Preencha alguns meses no Patrimônio que a projeção aparece aqui."
        />
      ) : (
        <>
          {/* Controles */}
          <Card className="mb-5 grid gap-5 p-4 md:grid-cols-[auto_auto_1fr]">
            <div className="space-y-1.5">
              <Label htmlFor="taxa">Rendimento ao ano (%)</Label>
              <NumberField
                id="taxa"
                sufixo="% a.a."
                className="w-36"
                value={fonteEfetiva === 'manual' ? taxaInput : taxaAnual.toFixed(2)}
                placeholder="0,00"
                onValueChange={(v) => {
                  setTaxaInput(v)
                  setFonte('manual')
                }}
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {cdi !== null && (
                  <Button
                    type="button"
                    size="sm"
                    variant={fonteEfetiva === 'cdi' ? 'default' : 'outline'}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => escolher('cdi')}
                  >
                    CDI {pct(cdi)}%
                  </Button>
                )}
                {histAnual !== null && (
                  <Button
                    type="button"
                    size="sm"
                    variant={fonteEfetiva === 'historico' ? 'default' : 'outline'}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => escolher('historico')}
                  >
                    Histórico {pct(histAnual, 1)}%
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">≈ {pct(taxaMensal * 100)}% ao mês</p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="aporte">Aporte mensal (R$)</Label>
              <MoneyInput
                id="aporte"
                prefixo="R$"
                className="w-44"
                value={aporte}
                onValueChange={setAporte}
              />
              <p className="text-xs text-muted-foreground">Quanto você guarda por mês.</p>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Horizonte</Label>
              <div className="flex flex-wrap gap-2">
                {HORIZONTES.map((h) => (
                  <Button
                    key={h}
                    type="button"
                    size="sm"
                    variant={anos === h ? 'default' : 'outline'}
                    onClick={() => setAnos(h)}
                  >
                    {h} {h === 1 ? 'ano' : 'anos'}
                  </Button>
                ))}
              </div>
            </div>
          </Card>

          {/* KPIs */}
          <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Patrimônio hoje" value={formatBRL(valorInicial)} icon={Wallet} />
            <StatCard
              label="Valor aplicado"
              value={formatBRL(aplicado)}
              icon={HandCoins}
              sub={
                final.aportado > 0
                  ? `Hoje + ${formatBRL(final.aportado)} de aportes`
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
            <div className="flex h-60 items-end gap-2">
              {projecao.map((p) => {
                const alturaTotal = Math.max(4, (p.valor / maxBar) * 200)
                const fracAporte = p.valor > 0 ? (p.aportado / p.valor) * alturaTotal : 0
                return (
                  <div key={p.ano} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-[10px] tabular-nums text-muted-foreground">
                      {(p.valor / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}k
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
        </>
      )}
    </PageLayout>
  )
}
