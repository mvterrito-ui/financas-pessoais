'use client'

import { useMemo, useState } from 'react'
import { ArrowLeftRight, Coins, DollarSign, Euro, Eye, EyeOff, ChevronRight, Plus, Landmark } from 'lucide-react'
import { PageLayout } from '@/components/layout/PageLayout'
import { StatCard } from '@/components/shared/StatCard'
import { EmptyState } from '@/components/shared/EmptyState'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { MonthPicker } from '@/components/ui/month-picker'
import { usePromptDialog } from '@/components/ui/prompt'
import { cn, rotuloMes } from '@/lib/utils'
import { formatBRL } from '@/server/fluxo/fluxo.calc'
import { ehMoeda, emBRL, visivelNoMes, type Moeda, type WealthPlace } from '@/server/patrimonio/patrimonio.calc'
import { LinhaBem } from '@/app/patrimonio/LinhaBem'
import { useBensMes } from '@/app/patrimonio/useBensMes'
import { useCotacao } from '@/lib/useRates'

const fmtMoeda = (v: number, moeda: Moeda) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: moeda })

// Contas em dólar e euro. São bens do Patrimônio (valor por mês, na moeda da
// conta); aqui ficam reunidas e convertidas pela cotação do dia.
export default function MoedaClient() {
  const ask = usePromptDialog()
  const cotacao = useCotacao()
  const {
    places,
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
  const [verOcultos, setVerOcultos] = useState(false)

  const contas = useMemo(() => places.filter(ehMoeda), [places])
  const visiveis = contas.filter((p) => visivelNoMes(p, mesData))
  const ocultas = contas.filter((p) => !visivelNoMes(p, mesData))

  const nativo = (moeda: Moeda) =>
    contas.filter((p) => p.moeda === moeda).reduce((s, p) => s + (Number(valores[p.id]) || 0), 0)
  const totalUSD = nativo('USD')
  const totalEUR = nativo('EUR')
  const temUSD = contas.some((p) => p.moeda === 'USD')
  const temEUR = contas.some((p) => p.moeda === 'EUR')
  const totalBRL = contas.reduce((s, p) => s + emBRL(Number(valores[p.id]) || 0, p.moeda, rates), 0)
  const qtdCards = 1 + Number(temUSD) + Number(temEUR)

  async function novaConta() {
    const v = await ask({
      title: 'Nova conta em moeda estrangeira',
      fields: [
        { name: 'name', label: 'Nome', placeholder: 'Wise, Revolut, dólar em espécie...' },
        {
          name: 'moeda',
          label: 'Moeda',
          type: 'select',
          options: [
            { value: 'USD', label: 'Dólar (US$)' },
            { value: 'EUR', label: 'Euro (€)' },
          ],
        },
      ],
    })
    if (v?.name) await criarLugar(v.name, v.moeda === 'EUR' ? 'EUR' : 'USD')
  }


  async function renomear(p: WealthPlace) {
    const v = await ask({
      title: 'Editar conta',
      fields: [
        { name: 'name', label: 'Nome', valor: p.name },
        {
          name: 'moeda',
          label: 'Moeda',
          type: 'select',
          valor: p.moeda,
          options: [
            { value: 'USD', label: 'Dólar (US$)' },
            { value: 'EUR', label: 'Euro (€)' },
          ],
        },
      ],
    })
    if (!v) return
    if (v.name) await renomearLugar(p, v.name)
    const moeda: Moeda = v.moeda === 'EUR' ? 'EUR' : 'USD'
    if (moeda !== p.moeda) await mudarMoeda(p.id, moeda)
  }

  return (
    <PageLayout
      title="Moeda estrangeira"
      description="Dinheiro em dólar e euro, convertido pela cotação do dia"
      icon={Coins}
      actions={
        <Button onClick={novaConta}>
          <Plus /> Nova conta
        </Button>
      }
    >
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Mês</Label>
          <MonthPicker value={mes} onChange={setMes} />
        </div>
        <span className="ml-auto self-center text-xs text-muted-foreground">
          <ArrowLeftRight className="mr-1 inline h-3 w-3" />
          USD {formatBRL(rates.USD)} · EUR {formatBRL(rates.EUR)} ({cotacao.rotulo(mesData)})
        </span>
      </div>

      {erro && (
        <p className="mb-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{erro}</p>
      )}

      {contas.length === 0 ? (
        <EmptyState
          icon={Coins}
          titulo="Nenhuma conta em moeda estrangeira"
          descricao="Cadastre contas em dólar ou euro. O valor entra no Patrimônio convertido pela cotação do dia."
          acao={
            <Button onClick={novaConta}>
              <Plus /> Nova conta
            </Button>
          }
        />
      ) : (
        <>
          <div
            className={cn(
              'mb-5 grid gap-3',
              qtdCards === 3 ? 'sm:grid-cols-3' : qtdCards === 2 ? 'sm:grid-cols-2' : '',
            )}
          >
            <StatCard
              label={`Total em ${rotuloMes(mes)} (em real)`}
              value={formatBRL(totalBRL)}
              icon={Landmark}
              accent="primary"
              highlight
            />
            {temUSD && (
              <StatCard
                label="Em dólar"
                value={fmtMoeda(totalUSD, 'USD')}
                icon={DollarSign}
                sub={`≈ ${formatBRL(totalUSD * rates.USD)}`}
              />
            )}
            {temEUR && (
              <StatCard
                label="Em euro"
                value={fmtMoeda(totalEUR, 'EUR')}
                icon={Euro}
                sub={`≈ ${formatBRL(totalEUR * rates.EUR)}`}
              />
            )}
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-border bg-muted/40 px-4 py-3 text-sm font-medium text-muted-foreground">
              Saldos em {rotuloMes(mes)}
            </div>
            <div className="divide-y divide-border">
              {visiveis.map((p) => (
                <LinhaBem
                  key={p.id}
                  place={p}
                  valor={valores[p.id] ?? ''}
                  anterior={anteriores.get(p.id) ?? null}
                  rates={rates}
                  status={status[p.id]}
                  onChange={(val) => editar(p.id, val)}
                  onSave={() => salvar(p.id)}
                  onHide={() => ocultarLugar(p, true)}
                  onRemove={() => removerLugar(p)}
                  onRename={() => renomear(p)}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={novaConta}
              className="flex w-full items-center justify-center gap-2 border-t border-dashed border-border px-4 py-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-primary"
            >
              <Plus className="h-4 w-4" /> Adicionar conta
            </button>

            {ocultas.length > 0 && (
              <div className="border-t border-border bg-muted/20">
                <button
                  type="button"
                  onClick={() => setVerOcultos((v) => !v)}
                  aria-expanded={verOcultos}
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <EyeOff className="h-3.5 w-3.5" />
                  {ocultas.length} {ocultas.length === 1 ? 'conta oculta' : 'contas ocultas'}
                  <ChevronRight
                    className={`ml-auto h-3.5 w-3.5 transition-transform ${verOcultos ? 'rotate-90' : ''}`}
                  />
                </button>
                {verOcultos && (
                  <div className="divide-y divide-border">
                    {ocultas.map((p) => (
                      <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-muted-foreground">{p.name}</div>
                          <div className="text-xs text-muted-foreground/80">
                            Oculta desde {rotuloMes(String(p.oculto_desde).slice(0, 7))} · continua no total
                          </div>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => ocultarLugar(p, false)}>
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
        </>
      )}
    </PageLayout>
  )
}
