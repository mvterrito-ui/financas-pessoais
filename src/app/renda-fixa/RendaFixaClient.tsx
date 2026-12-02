'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Landmark,
  Plus,
  Trash2,
  Wallet,
  TrendingUp,
  TrendingDown,
  Percent,
  Pencil,
} from 'lucide-react'
import { invalidarSincronizacao } from '@/lib/sincronizar'
import { PageLayout } from '@/components/layout/PageLayout'
import { StatCard } from '@/components/shared/StatCard'
import { EmptyState } from '@/components/shared/EmptyState'
import {
  HistoricoMensal,
  TabelaMensal,
  type CamposMes,
} from '@/components/shared/InvestimentoMensal'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { MonthPicker } from '@/components/ui/month-picker'
import { usePromptDialog } from '@/components/ui/prompt'
import { formatData, rotuloMes } from '@/lib/utils'
import { formatBRL } from '@/server/fluxo/fluxo.calc'
import { mesAtualBR } from '@/server/patrimonio/patrimonio.calc'
import type { FixedIncome } from '@/server/renda-fixa/renda-fixa.calc'
import {
  encerramento,
  primeiroDia,
  somaPosicoes,
  visivelNoMes,
  type Posicao,
} from '@/server/investimentos/mensal.calc'

type FixedIncomeMes = Posicao & { id: string; fixed_income_id: string }

const dataValida = (v?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v ?? '') ? v : null)

export default function RendaFixaClient() {
  const router = useRouter()
  const ask = usePromptDialog()
  const [itens, setItens] = useState<FixedIncome[]>([])
  const [movs, setMovs] = useState<FixedIncomeMes[]>([])
  const [mes, setMes] = useState(mesAtualBR().slice(0, 7))
  const [historico, setHistorico] = useState<FixedIncome | null>(null)
  const [erro, setErro] = useState<string | null>(null)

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
      const [i, m] = await Promise.all([
        api('/api/fixed-income?todos=1'),
        api('/api/fixed-income/mes'),
      ])
      setItens(i)
      setMovs(m)
    } catch (e) {
      setErro((e as Error).message)
    }
  }, [api])

  useEffect(() => {
    carregar()
  }, [carregar])

  const movsDe = (id: string) => movs.filter((m) => m.fixed_income_id === id)
  // Removido com mês de encerramento: aparece só nos meses anteriores a ele.
  // Removido antes disso existir: fica de fora.
  const visiveis = itens.filter((f) => {
    const regs = movsDe(f.id)
    if (f.ativo === false && encerramento(regs) === null) return false
    return visivelNoMes(regs, mes)
  })
  const t = somaPosicoes(
    visiveis.map((f) => movsDe(f.id)),
    mes,
  )

  async function salvarMes(id: string, mesAlvo: string, campos: CamposMes) {
    setErro(null)
    try {
      await api('/api/fixed-income/mes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fixed_income_id: id, mes: primeiroDia(mesAlvo), ...campos }),
      })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function novo() {
    try {
      const v = await ask({
        title: 'Nova aplicação',
        fields: [
          { name: 'nome', label: 'Título', placeholder: 'Tesouro Selic 2029, CDB Banco X…' },
          { name: 'instituicao', label: 'Instituição', placeholder: 'XP, Nubank…' },
          { name: 'tipo', label: 'Tipo', placeholder: 'Tesouro, CDB, LCI…' },
          { name: 'aplicado', label: 'Valor aplicado', type: 'money', prefixo: 'R$' },
          { name: 'atual', label: 'Valor atual', type: 'money', prefixo: 'R$' },
          { name: 'vencimento', label: 'Vencimento (opcional)', type: 'date' },
        ],
      })
      if (!v?.nome) return
      const criado = await api('/api/fixed-income', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: v.nome,
          instituicao: v.instituicao || null,
          tipo: v.tipo || null,
          vencimento: dataValida(v.vencimento),
        }),
      })
      // Valores iniciais entram no mês escolhido na tela.
      const aplicado = Number(v.aplicado) || 0
      const atual = Number(v.atual) || aplicado
      if (criado?.id && (aplicado || atual)) {
        await api('/api/fixed-income/mes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fixed_income_id: criado.id,
            mes: primeiroDia(mes),
            aplicado,
            atual,
          }),
        })
      }
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function editar(f: FixedIncome) {
    try {
      const v = await ask({
        title: 'Editar aplicação',
        fields: [
          { name: 'nome', label: 'Título', valor: f.nome },
          { name: 'instituicao', label: 'Instituição', valor: f.instituicao ?? '' },
          { name: 'tipo', label: 'Tipo', valor: f.tipo ?? '' },
          {
            name: 'vencimento',
            label: 'Vencimento (opcional)',
            type: 'date',
            valor: f.vencimento ?? '',
          },
        ],
      })
      if (!v?.nome) return
      await api(`/api/fixed-income/${f.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: v.nome,
          instituicao: v.instituicao || null,
          tipo: v.tipo || null,
          vencimento: dataValida(v.vencimento),
        }),
      })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function excluir(id: string) {
    try {
      const atual = rotuloMes(mesAtualBR().slice(0, 7))
      const aviso = `Remover esta aplicação?\n\nEla sai a partir de ${atual}. Os meses anteriores continuam no histórico e no Patrimônio.`
      if (!confirm(aviso)) return
      await api(`/api/fixed-income/${id}`, { method: 'DELETE' })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  return (
    <PageLayout
      title="Renda Fixa"
      description="Tesouro, CDB, LCI/LCA e afins, com valor aplicado e valor atual mês a mês"
      icon={Landmark}
      actions={
        <Button onClick={novo}>
          <Plus /> Nova aplicação
        </Button>
      }
    >
      <div className="mb-4 space-y-1">
        <Label className="text-xs text-muted-foreground">Mês</Label>
        <MonthPicker value={mes} onChange={setMes} />
      </div>

      {/* KPIs: posição no fim do mês escolhido */}
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={`Aplicado em ${rotuloMes(mes)}`}
          value={formatBRL(t.aplicado)}
          icon={Wallet}
        />
        <StatCard label="Valor atual" value={formatBRL(t.atual)} icon={Landmark} />
        <StatCard
          label="Rendimento"
          value={formatBRL(t.resultado)}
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

      {itens.every((f) => f.ativo === false) ? (
        <EmptyState
          icon={Landmark}
          titulo="Nenhuma aplicação ainda"
          descricao="Adicione seus títulos de renda fixa (Tesouro, CDB, LCI/LCA…) com o valor aplicado e o valor atual."
          acao={
            <Button onClick={novo}>
              <Plus /> Nova aplicação
            </Button>
          }
        />
      ) : (
        <TabelaMensal
          rotuloLinha="Título"
          mes={mes}
          prefixo="R$"
          fmt={formatBRL}
          onSalvar={salvarMes}
          onHistorico={(id) => setHistorico(itens.find((f) => f.id === id) ?? null)}
          linhas={visiveis.map((f) => {
            const fim = f.ativo === false ? encerramento(movsDe(f.id)) : null
            return {
              chave: f.id,
              regs: movsDe(f.id),
              titulo: f.nome,
              subtitulo:
                [
                  f.tipo,
                  f.instituicao,
                  f.vencimento ? `vence ${formatData(f.vencimento)}` : null,
                  fim ? `removida em ${rotuloMes(fim)}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || undefined,
              acoes: fim ? undefined : (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                    onClick={() => editar(f)}
                    aria-label={`Editar ${f.nome}`}
                    title="Editar aplicação"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => excluir(f.id)}
                    aria-label={`Remover ${f.nome}`}
                    title="Remover aplicação"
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
        titulo={historico ? `${historico.nome} · mês a mês` : ''}
        regs={historico ? movsDe(historico.id) : []}
        anoInicial={Number(mes.slice(0, 4))}
        prefixo="R$"
        fmt={formatBRL}
        onSalvar={(m, campos) => historico && salvarMes(historico.id, m, campos)}
      />
    </PageLayout>
  )
}
