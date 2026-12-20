'use client'

import { useCallback, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  Globe,
  Coins,
  TrendingUp,
  TrendingDown,
  Landmark,
  Plus,
  PiggyBank,
  Wallet,
  ChevronRight,
  Eye,
  EyeOff,
  ArrowLeftRight,
  CandlestickChart,
  Building2,
  Bitcoin,
  Handshake,
  type LucideIcon,
} from 'lucide-react'
import { PageLayout } from '@/components/layout/PageLayout'
import { StatCard } from '@/components/shared/StatCard'
import { Card } from '@/components/ui/card'
import { EvolucaoBarras } from '@/components/shared/EvolucaoBarras'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { MonthPicker } from '@/components/ui/month-picker'
import { usePromptDialog } from '@/components/ui/prompt'
import { cn, rotuloMes, mesAnterior } from '@/lib/utils'
import { formatBRL } from '@/server/fluxo/fluxo.calc'
import {
  ORIGENS,
  ehAutomatico,
  ehMoeda,
  totalMoedaEstrangeira,
  emBRL,
  evolucaoBRL,
  visivelNoMes,
  variacaoPct,
  type Moeda,
  type Origem,
  type WealthPlace,
} from '@/server/patrimonio/patrimonio.calc'
import { LinhaBem } from './LinhaBem'
import { useBensMes } from './useBensMes'
import { useCotacao } from '@/lib/useRates'

// Ícone de cada investimento automático (a lista ORIGENS fica no servidor, sem UI).
const ICONE_ORIGEM: Record<Origem, LucideIcon> = {
  acao: CandlestickChart,
  exterior: Globe,
  fii: Building2,
  renda_fixa: Landmark,
  cripto: Bitcoin,
  consorcio: Handshake,
}


const COLUNAS_CARDS: Record<number, string> = {
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
}

function fmtMoeda(v: number, moeda: Moeda) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: moeda })
}

export default function PatrimonioClient() {
  const ask = usePromptDialog()
  const cotacao = useCotacao()
  const {
    places,
    snaps,
    mes,
    setMes,
    mesData,
    valores,
    anteriores,
    status,
    erro,
    editar,
    salvar,
    mudarMoeda,
    ocultarLugar,
    removerLugar,
    renomearLugar,
    criarLugar,
  } = useBensMes()
  // Mês fechado usa a cotação de fechamento daquele mês; o atual, a de hoje.
  const rates = cotacao.doMes(mesData)
  const { doMes } = cotacao

  async function novoLugar() {
    const v = await ask({
      title: 'Novo bem (manual)',
      fields: [{ name: 'name', label: 'Nome', placeholder: 'Conta corrente, Reserva, Imóvel...' }],
    })
    if (v?.name) await criarLugar(v.name)
  }


  // Investimentos (automáticos, na ordem dos módulos) x outros bens (manuais).
  const autos = useMemo(
    () =>
      ORIGENS.map((o) => places.find((p) => p.origem === o.origem)).filter(
        (p): p is WealthPlace => !!p,
      ),
    [places],
  )
  const todosManuais = useMemo(
    () => places.filter((p) => !ehAutomatico(p) && !ehMoeda(p)),
    [places],
  )
  // Contas em dólar/euro: editadas só em Moeda estrangeira; aqui vira uma linha com o total.
  const contasMoeda = useMemo(() => places.filter(ehMoeda), [places])
  const manuais = useMemo(
    () => todosManuais.filter((p) => visivelNoMes(p, mesData)),
    [todosManuais, mesData],
  )
  const ocultos = useMemo(
    () => todosManuais.filter((p) => !visivelNoMes(p, mesData)),
    [todosManuais, mesData],
  )
  const [verOcultos, setVerOcultos] = useState(false)
  const somaBRL = useCallback(
    (lista: WealthPlace[]) =>
      lista.reduce((s, p) => s + emBRL(Number(valores[p.id]) || 0, p.moeda, rates), 0),
    [valores, rates],
  )
  const totalInvestBRL = somaBRL(autos) + somaBRL(contasMoeda)
  const totalManualBRL = somaBRL(todosManuais) // ocultos continuam contando

  const moedaDoLugar = useMemo(
    () => Object.fromEntries(places.map((p) => [p.id, p.moeda])) as Record<string, Moeda>,
    [places],
  )

  // Total do mês em REAL (converte cada lugar pela sua moeda).
  const totalBRL = useMemo(
    () =>
      places.reduce(
        (s, p) => s + emBRL(Number(valores[p.id]) || 0, p.moeda, rates),
        0,
      ),
    [places, valores, rates],
  )

  const lugarCripto = places.find((p) => p.origem === 'cripto')
  const totalCripto = lugarCripto ? Number(valores[lugarCripto.id]) || 0 : 0
  const temCripto = !!lugarCripto && totalCripto > 0
  // Contas em dólar e euro do mês (já fazem parte do total e de Investimentos).
  const moedaEst = totalMoedaEstrangeira(
    contasMoeda,
    (id) => (valores[id] === undefined ? undefined : Number(valores[id]) || 0),
    rates,
  )
  const temMoeda = contasMoeda.length > 0
  // Cards da composição numa linha só no desktop (2 fixos + cripto + moeda).
  const qtdCards = 2 + Number(temCripto) + Number(temMoeda)

  // Mês anterior em real (dos dados salvos).
  const totalAnteriorBRL = useMemo(() => {
    const alvo = `${mesAnterior(mes)}-01`
    return snaps
      .filter((s) => s.mes.slice(0, 10) === alvo)
      .reduce((s, x) => s + emBRL(Number(x.valor), moedaDoLugar[x.place_id] ?? 'BRL', doMes(alvo)), 0)
  }, [snaps, mes, moedaDoLugar, doMes])

  const variacao = variacaoPct(totalBRL, totalAnteriorBRL)
  const serie = useMemo(
    () => evolucaoBRL(snaps, moedaDoLugar, doMes),
    [snaps, moedaDoLugar, doMes],
  )

  // Uma série por investimento, nos mesmos meses do gráfico total (mês sem valor = 0).
  const seriesInvest = useMemo(() => {
    const meses = serie.map((p) => p.mes)
    const somaPor = (ids: Set<string>) => {
      const porMes = new Map<string, number>()
      for (const s of snaps) {
        if (!ids.has(s.place_id)) continue
        const brl = emBRL(Number(s.valor), moedaDoLugar[s.place_id] ?? 'BRL', doMes(s.mes))
        porMes.set(s.mes, (porMes.get(s.mes) ?? 0) + brl)
      }
      return meses.map((mes) => ({ mes, total: porMes.get(mes) ?? 0 }))
    }
    const grupos = [
      ...autos.map((p) => {
        const o = ORIGENS.find((x) => x.origem === p.origem)!
        return { chave: p.id, nome: o.nome, href: o.href, icone: ICONE_ORIGEM[o.origem], ids: [p.id] }
      }),
      {
        chave: 'moeda',
        nome: 'Moeda estrangeira',
        href: '/moeda',
        icone: Coins,
        ids: contasMoeda.map((p) => p.id),
      },
    ]
    return grupos
      .map((g) => ({ ...g, serie: somaPor(new Set(g.ids)) }))
      .filter((g) => g.serie.slice(-12).some((p) => p.total !== 0))
  }, [serie, snaps, autos, contasMoeda, moedaDoLugar, doMes])


  async function renomear(p: WealthPlace) {
    const v = await ask({
      title: 'Editar nome',
      fields: [{ name: 'name', label: 'Nome', valor: p.name }],
    })
    if (v?.name) await renomearLugar(p, v.name)
  }

  return (
    <PageLayout
      title="Patrimônio"
      description="Quanto você tem, mês a mês (total em real)"
      icon={TrendingUp}
      actions={
        <Button onClick={novoLugar}>
          <Plus /> Novo bem
        </Button>
      }
    >
      {/* Mês + cotação */}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Mês</Label>
          <MonthPicker value={mes} onChange={setMes} />
        </div>
        <span className="ml-auto self-center text-xs text-muted-foreground">
          <ArrowLeftRight className="mr-1 inline h-3 w-3" />
          USD {formatBRL(rates.USD)} · EUR {formatBRL(rates.EUR)}{' '}
          ({cotacao.rotulo(mesData)})
        </span>
      </div>

      {/* KPI principal: total em real */}
      <div className="mb-3 grid gap-3 sm:grid-cols-2">
        <StatCard
          label={`Patrimônio em ${rotuloMes(mes)} (em real)`}
          value={formatBRL(totalBRL)}
          icon={Landmark}
          accent="primary"
          highlight
        />
        <StatCard
          label="Variação vs mês anterior"
          value={
            variacao === null
              ? '—'
              : `${variacao >= 0 ? '+' : ''}${variacao.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`
          }
          icon={variacao !== null && variacao < 0 ? TrendingDown : TrendingUp}
          accent={variacao === null ? 'default' : variacao >= 0 ? 'success' : 'destructive'}
          sub={
            totalAnteriorBRL
              ? `Antes: ${formatBRL(totalAnteriorBRL)}`
              : 'Sem mês anterior pra comparar'
          }
        />
      </div>

      {/* Composição: investimentos x outros bens; e moeda estrangeira */}
      <div className={cn('mb-5 grid gap-3 sm:grid-cols-2', COLUNAS_CARDS[qtdCards])}>
        <StatCard
          label="Investimentos"
          value={formatBRL(totalInvestBRL)}
          icon={PiggyBank}
          sub="Ações, FIIs, Renda Fixa, Cripto, Moeda e Consórcios"
        />
        <StatCard
          label="Outros bens (manual)"
          value={formatBRL(totalManualBRL)}
          icon={Wallet}
          sub={`${manuais.length} ${manuais.length === 1 ? 'item' : 'itens'}${ocultos.length ? ` · ${ocultos.length} ${ocultos.length === 1 ? 'oculto' : 'ocultos'}` : ''}`}
        />
        {temCripto && lugarCripto && (
          <StatCard
            label="Cripto"
            value={fmtMoeda(totalCripto, lugarCripto.moeda)}
            icon={Bitcoin}
            sub={`≈ ${formatBRL(emBRL(totalCripto, lugarCripto.moeda, rates))}`}
          />
        )}
        {temMoeda && (
          <StatCard
            label="Moeda estrangeira"
            value={formatBRL(moedaEst.brl)}
            icon={Coins}
            sub={
              (['USD', 'EUR'] as const)
                .filter((m) => moedaEst.porMoeda[m])
                .map((m) => fmtMoeda(moedaEst.porMoeda[m], m))
                .join(' · ') || 'Sem valor neste mês'
            }
          />
        )}
      </div>

      {erro && (
        <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {erro}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Valores por lugar */}
        <Card className="overflow-hidden">
          <div className="border-b border-border bg-muted/40 px-4 py-3 text-sm font-medium text-muted-foreground">
            Valores em {rotuloMes(mes)}
          </div>
          {/* Investimentos: valor vem dos módulos (só leitura) */}
          <SecaoTitulo titulo="Investimentos" detalhe="automático" total={totalInvestBRL} />
          <div className="divide-y divide-border">
            {autos.map((p) => {
              const o = ORIGENS.find((x) => x.origem === p.origem)!
              const tem = valores[p.id] !== undefined
              const nativo = Number(valores[p.id]) || 0
              return (
                <Link
                  key={p.id}
                  href={o.href}
                  className="group flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30"
                  title={`Editar em ${o.nome}`}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      {(() => {
                        const Icone = ICONE_ORIGEM[o.origem]
                        return <Icone className="h-[18px] w-[18px]" />
                      })()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block text-xs text-muted-foreground group-hover:text-primary">
                        Atualizado pelo módulo · editar
                      </span>
                    </span>
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="flex flex-col items-end">
                      <span className="text-base font-semibold tabular-nums">
                        {tem ? fmtMoeda(nativo, p.moeda) : '—'}
                      </span>
                      {p.moeda !== 'BRL' && nativo > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          ≈ {formatBRL(emBRL(nativo, p.moeda, rates))}
                        </span>
                      )}
                    </span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </span>
                </Link>
              )
            })}
            {contasMoeda.length > 0 && (
              <Link
                href="/moeda"
                className="group flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-muted/30"
                title="Editar em Moeda estrangeira"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <Coins className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">Moeda estrangeira</span>
                    <span className="block text-xs text-muted-foreground group-hover:text-primary">
                      {contasMoeda.length} {contasMoeda.length === 1 ? 'conta' : 'contas'} · editar
                    </span>
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="flex flex-col items-end">
                    <span className="text-base font-semibold tabular-nums">
                      {formatBRL(somaBRL(contasMoeda))}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {(['USD', 'EUR'] as const)
                        .map((m) => {
                          const doTipo = contasMoeda.filter((p) => p.moeda === m)
                          if (!doTipo.length) return null
                          return fmtMoeda(
                            doTipo.reduce((t, p) => t + (Number(valores[p.id]) || 0), 0),
                            m,
                          )
                        })
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </span>
              </Link>
            )}
          </div>

          {/* Outros bens: digitados à mão */}
          <SecaoTitulo titulo="Outros bens" detalhe="manual" total={totalManualBRL} />
          {manuais.length === 0 && (
            <p className="px-4 pt-4 text-sm text-muted-foreground">
              Conta corrente, reserva, imóvel… tudo que não é investimento.
            </p>
          )}
          <div className="divide-y divide-border">
            {manuais.map((p) => (
              <LinhaBem
                key={p.id}
                place={p}
                valor={valores[p.id] ?? ''}
                anterior={anteriores.get(p.id) ?? null}
                rates={rates}
                status={status[p.id]}
                onChange={(val) => editar(p.id, val)}
                onSave={() => salvar(p.id)}
                onMoeda={(m) => mudarMoeda(p.id, m)}
                onHide={() => ocultarLugar(p, true)}
                onRemove={() => removerLugar(p)}
                onRename={() => renomear(p)}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={novoLugar}
            className="flex w-full items-center justify-center gap-2 border-t border-dashed border-border px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-primary"
          >
            <Plus className="h-4 w-4" /> Adicionar bem
          </button>

          {/* Ocultos: fora da lista a partir do mês, mas continuam no total */}
          {ocultos.length > 0 && (
            <div className="border-t border-border bg-muted/20">
              <button
                type="button"
                onClick={() => setVerOcultos((v) => !v)}
                aria-expanded={verOcultos}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                <EyeOff className="h-3.5 w-3.5" />
                {ocultos.length} {ocultos.length === 1 ? 'bem oculto' : 'bens ocultos'}
                <ChevronRight
                  className={`ml-auto h-3.5 w-3.5 transition-transform ${verOcultos ? 'rotate-90' : ''}`}
                />
              </button>
              {verOcultos && (
                <div className="divide-y divide-border">
                  {ocultos.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-muted-foreground">
                          {p.name}
                        </div>
                        <div className="text-xs text-muted-foreground/80">
                          Oculto desde {rotuloMes(String(p.oculto_desde).slice(0, 7))} · continua no total
                          {valores[p.id] !== undefined && ` (${fmtMoeda(Number(valores[p.id]) || 0, p.moeda)})`}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => ocultarLugar(p, false)}
                        title="Volta a aparecer na lista"
                      >
                        <Eye /> Mostrar
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="flex items-center justify-between border-t border-border bg-muted/30 px-4 py-3 font-semibold">
            <span>Total (em real)</span>
            <span className="tabular-nums text-primary">{formatBRL(totalBRL)}</span>
          </div>
        </Card>

        {/* Evolução: total e, abaixo, um gráfico por investimento */}
        <div className="flex min-w-0 flex-col gap-3">
          <Card className="p-4">
            <div className="mb-4 text-sm font-medium text-muted-foreground">
              Evolução do patrimônio (em real)
            </div>
            {serie.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                Preencha os valores de alguns meses pra ver a evolução.
              </p>
            ) : (
              <EvolucaoBarras serie={serie} alturaBarra={180} />
            )}
          </Card>

          {seriesInvest.map((g) => {
            const Icone = g.icone
            const ultimo = g.serie[g.serie.length - 1]?.total ?? 0
            const penultimo = g.serie[g.serie.length - 2]?.total ?? 0
            const v = variacaoPct(ultimo, penultimo)
            return (
              <Card key={g.chave} className="px-4 pb-2 pt-3">
                <div className="mb-1 flex items-center justify-between gap-3 text-sm">
                  <Link
                    href={g.href}
                    className="flex min-w-0 items-center gap-2 font-medium hover:text-primary"
                  >
                    <Icone className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{g.nome}</span>
                  </Link>
                  <span className="flex items-baseline gap-2 tabular-nums">
                    {v !== null && (
                      <span
                        className={cn(
                          'text-xs',
                          v >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive',
                        )}
                      >
                        {v >= 0 ? '+' : ''}
                        {v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
                      </span>
                    )}
                    <span className="font-semibold">{formatBRL(ultimo)}</span>
                  </span>
                </div>
                <EvolucaoBarras serie={g.serie} alturaBarra={56} />
              </Card>
            )
          })}
        </div>
      </div>
    </PageLayout>
  )
}

function SecaoTitulo({ titulo, detalhe, total }: { titulo: string; detalhe: string; total: number }) {
  return (
    <div className="flex items-center justify-between border-y border-border bg-muted/20 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      <span>
        {titulo} <span className="font-normal normal-case">· {detalhe}</span>
      </span>
      <span className="tabular-nums normal-case">{formatBRL(total)}</span>
    </div>
  )
}
