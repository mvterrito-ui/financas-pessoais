'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Bitcoin,
  Plus,
  Trash2,
  Wallet,
  TrendingUp,
  TrendingDown,
  Percent,
  ArrowLeftRight,
  ChevronRight,
  Pencil,
} from 'lucide-react'
import { invalidarSincronizacao } from '@/lib/sincronizar'
import { useCotacao } from '@/lib/useRates'
import { PageLayout } from '@/components/layout/PageLayout'
import { StatCard } from '@/components/shared/StatCard'
import { EmptyState } from '@/components/shared/EmptyState'
import {
  HistoricoMensal,
  TabelaMensal,
  type CamposMes,
} from '@/components/shared/InvestimentoMensal'
import { Button } from '@/components/ui/button'
import { MoneyCommit } from '@/components/ui/money-input'
import { Label } from '@/components/ui/label'
import { MonthPicker } from '@/components/ui/month-picker'
import { Modal } from '@/components/ui/modal'
import { usePromptDialog } from '@/components/ui/prompt'
import { formatBRL } from '@/server/fluxo/fluxo.calc'
import { mesAtualBR } from '@/server/patrimonio/patrimonio.calc'
import { rotuloMes } from '@/lib/utils'
import {
  corretoras,
  somaItens,
  totalCripto,
  type CryptoItem,
  type CryptoMes,
} from '@/server/cripto/cripto.calc'
import {
  encerramento,
  posicao,
  primeiroDia,
  visivelNoMes,
} from '@/server/investimentos/mensal.calc'

const fmtUSD = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'USD' })

export default function CriptoClient() {
  const router = useRouter()
  const ask = usePromptDialog()
  const [movs, setMovs] = useState<CryptoMes[]>([])
  const [mes, setMes] = useState(mesAtualBR().slice(0, 7))
  const usd = useCotacao().rates.USD
  const [erro, setErro] = useState<string | null>(null)
  const [historico, setHistorico] = useState<string | null>(null) // corretora

  // detalhamento de uma corretora
  const [detalhe, setDetalhe] = useState<string | null>(null)
  const [detItens, setDetItens] = useState<CryptoItem[]>([])

  const api = useCallback(
    async (url: string, init?: RequestInit) => {
      // Mexeu num investimento -> o Patrimônio sincroniza na próxima visita.
      if (init?.method && init.method !== 'GET') invalidarSincronizacao()
      const res = await fetch(url, init)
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

  const carregar = useCallback(async () => {
    try {
      setMovs(await api('/api/crypto'))
    } catch (e) {
      setErro((e as Error).message)
    }
  }, [api])

  useEffect(() => {
    carregar()
  }, [carregar])

  const nomes = useMemo(() => corretoras(movs), [movs])
  const movsDe = useCallback(
    (exchange: string) => movs.filter((m) => m.exchange === exchange),
    [movs],
  )
  // Removida: aparece só nos meses anteriores ao encerramento.
  const visiveis = nomes.filter((n) => visivelNoMes(movsDe(n), mes))
  const t = totalCripto(movs, mes)

  async function salvarMes(exchange: string, mesAlvo: string, campos: CamposMes) {
    setErro(null)
    try {
      await api('/api/crypto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exchange, mes: primeiroDia(mesAlvo), ...campos }),
      })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function novaCorretora() {
    const v = await ask({
      title: 'Nova corretora',
      fields: [
        { name: 'exchange', label: 'Nome da corretora', placeholder: 'Binance' },
        { name: 'aplicado', label: 'Valor aplicado', type: 'money', prefixo: 'US$' },
        { name: 'atual', label: 'Valor atual', type: 'money', prefixo: 'US$' },
      ],
    })
    const nome = v?.exchange?.trim()
    if (!v || !nome) return
    if (nomes.some((n) => n === nome && encerramento(movsDe(n)) === null)) {
      setErro(`A corretora ${nome} já existe.`)
      return
    }
    // Valores iniciais entram no mês escolhido na tela.
    const aplicado = Number(v.aplicado) || 0
    await salvarMes(nome, mes, { aplicado, atual: Number(v.atual) || aplicado })
  }

  async function renomear(exchange: string) {
    const v = await ask({
      title: 'Editar corretora',
      fields: [{ name: 'exchange', label: 'Nome da corretora', valor: exchange }],
    })
    const para = v?.exchange?.trim()
    if (!para || para === exchange) return
    setErro(null)
    try {
      await api('/api/crypto', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ de: exchange, para }),
      })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function excluir(exchange: string) {
    const atual = rotuloMes(mesAtualBR().slice(0, 7))
    const aviso = `Remover a corretora ${exchange}?\n\nEla sai a partir de ${atual}. Os meses anteriores continuam no histórico e no Patrimônio.`
    if (!confirm(aviso)) return
    setErro(null)
    try {
      await api(`/api/crypto?exchange=${encodeURIComponent(exchange)}`, { method: 'DELETE' })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  // ---- detalhamento da corretora ----
  const carregarDetalhe = useCallback(
    async (exchange: string) => {
      setDetItens(await api(`/api/crypto-item?exchange=${encodeURIComponent(exchange)}`))
    },
    [api],
  )

  async function abrirDetalhe(exchange: string) {
    setDetItens([]) // não mostrar (nem somar) os itens da corretora anterior
    setDetalhe(exchange)
    setErro(null)
    try {
      await carregarDetalhe(exchange)
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function novoItem() {
    try {
      if (!detalhe) return
      const v = await ask({
        title: 'Novo item',
        fields: [
          { name: 'label', label: 'Nome', placeholder: 'TRADE, HOLD, LTC…' },
          { name: 'valor', label: 'Valor', type: 'money', prefixo: 'US$' },
        ],
      })
      if (!v?.label) return
      await api('/api/crypto-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exchange: detalhe,
          label: v.label,
          valor: Number(v.valor) || 0,
          ordem: detItens.length + 1,
        }),
      })
      await carregarDetalhe(detalhe)
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function salvarItem(id: string, valor: string) {
    if (!detalhe) return
    try {
      await api(`/api/crypto-item/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ valor: Number(valor) || 0 }),
      })
      await carregarDetalhe(detalhe)
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function excluirItem(id: string) {
    if (!detalhe || !confirm('Remover este item do detalhamento?')) return
    try {
      await api(`/api/crypto-item/${id}`, { method: 'DELETE' })
      await carregarDetalhe(detalhe)
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  // A soma dos itens vira o valor atual do mês.
  async function usarSoma(exchange: string) {
    await salvarMes(exchange, mes, {
      aplicado: posicao(movsDe(exchange), mes).aplicado,
      atual: Math.round(somaItens(detItens) * 100) / 100,
    })
    setDetalhe(null)
  }

  const valorDetalhe = detalhe ? posicao(movsDe(detalhe), mes) : null

  return (
    <PageLayout
      title="Cripto"
      description="Valor aplicado e valor atual mês a mês, por corretora (valores em US$)"
      icon={Bitcoin}
      actions={
        <Button onClick={novaCorretora}>
          <Plus /> Nova corretora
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
          USD {formatBRL(usd)}
        </span>
      </div>

      {/* KPIs: posição no fim do mês escolhido */}
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard
          label={`Total aplicado em ${rotuloMes(mes)}`}
          value={fmtUSD(t.aplicado)}
          icon={Wallet}
          sub={`≈ ${formatBRL(t.aplicado * usd)}`}
        />
        <StatCard
          label="Lucro / Prejuízo"
          value={fmtUSD(t.resultado)}
          icon={t.resultado >= 0 ? TrendingUp : TrendingDown}
          accent={t.resultado >= 0 ? 'success' : 'destructive'}
          sub={`Valor: ${fmtUSD(t.atual)} · ≈ ${formatBRL(t.atual * usd)}`}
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

      {nomes.length === 0 ? (
        <EmptyState
          icon={Bitcoin}
          titulo="Nenhuma corretora ainda"
          descricao="Adicione uma corretora com o valor aplicado e o valor atual."
          acao={
            <Button onClick={novaCorretora}>
              <Plus /> Nova corretora
            </Button>
          }
        />
      ) : (
        <TabelaMensal
          rotuloLinha="Corretora"
          mes={mes}
          prefixo="US$"
          fmt={fmtUSD}
          onSalvar={salvarMes}
          onHistorico={setHistorico}
          linhas={visiveis.map((n) => {
            const fim = encerramento(movsDe(n))
            if (fim) {
              return {
                chave: n,
                regs: movsDe(n),
                titulo: n,
                subtitulo: `Removida em ${rotuloMes(fim)}`,
              }
            }
            return {
              chave: n,
              regs: movsDe(n),
              titulo: (
                <button
                  onClick={() => abrirDetalhe(n)}
                  className="text-primary underline-offset-2 hover:underline"
                  title="Ver detalhamento"
                >
                  {n}
                  <ChevronRight className="ml-0.5 inline h-3.5 w-3.5" />
                </button>
              ),
              acoes: (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                    onClick={() => renomear(n)}
                    aria-label={`Editar ${n}`}
                    title="Editar nome"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => excluir(n)}
                    aria-label={`Remover ${n}`}
                    title="Remover corretora"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              ),
            }
          })}
        />
      )}

      <HistoricoMensal
        aberto={historico !== null}
        onFechar={() => setHistorico(null)}
        titulo={historico ? `${historico} · mês a mês` : ''}
        regs={historico ? movsDe(historico) : []}
        anoInicial={Number(mes.slice(0, 4))}
        prefixo="US$"
        fmt={fmtUSD}
        onSalvar={(m, campos) => historico && salvarMes(historico, m, campos)}
      />

      {/* Detalhamento da corretora */}
      <Modal
        open={detalhe !== null}
        onClose={() => setDetalhe(null)}
        title={detalhe ? `Detalhamento · ${detalhe}` : ''}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label>Composição (US$)</Label>
            <Button variant="outline" size="sm" onClick={novoItem}>
              <Plus /> Item
            </Button>
          </div>

          {detItens.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Sem itens. Adicione (ex: TRADE, HOLD, LTC…) pra destrinchar.
            </p>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {detItens.map((it) => (
                <div key={it.id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className="flex-1 font-medium">{it.label}</span>
                  <MoneyCommit
                    prefixo="US$"
                    aria-label={`Valor de ${it.label}`}
                    inicial={it.valor}
                    className="w-36"
                    onCommit={(v) => salvarItem(it.id, v)}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => excluirItem(it.id)}
                    aria-label="Remover item"
                    title="Remover item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {detItens.length > 0 && (
            <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm">
              <span className="font-medium">Soma dos itens</span>
              <span className="font-semibold tabular-nums">{fmtUSD(somaItens(detItens))}</span>
            </div>
          )}
          {detalhe && valorDetalhe && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                Aplicado: {fmtUSD(valorDetalhe.aplicado)} · Valor atual em {rotuloMes(mes)}:{' '}
                {fmtUSD(valorDetalhe.atual)}
              </span>
              {detItens.length > 0 &&
                Math.abs(somaItens(detItens) - valorDetalhe.atual) >= 0.01 && (
                  <Button size="sm" variant="outline" onClick={() => usarSoma(detalhe)}>
                    Usar a soma como valor de {rotuloMes(mes)}
                  </Button>
                )}
            </div>
          )}
        </div>
      </Modal>
    </PageLayout>
  )
}
