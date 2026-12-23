'use client'

import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  ChevronRight,
  Eye,
  EyeOff,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  Target,
  Trash2,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { MoneyCommit } from '@/components/ui/money-input'
import { cn } from '@/lib/utils'
import {
  desvio,
  metaFora,
  textoMeta,
  itemVisivel,
  media,
  pctDaReceita,
  serieDoItem,
  somaDosItens,
  total,
  type Categoria,
  type Grupo,
  type Item,
  type Serie,
  type TipoGrupo,
  type Valores,
  type resumo as resumoFn,
} from '@/server/anual/anual.calc'
import { formatData } from '@/lib/utils'
import { mesAtualBR } from '@/server/patrimonio/patrimonio.calc'
import type { Transaction } from '@/server/fluxo/fluxo.calc'
import { MESES_CURTOS, TIPOS } from './tipos'
import { ordenar } from '@/lib/ordenacao'
import { ThOrdenavel, useOrdem } from '@/components/ui/th-ordenavel'

// Ordena as categorias dentro de cada grupo e subgrupo (os totais não mudam).
type ColunaGrade = 'nome' | 'total' | 'media' | `m${number}`

type Resumo = ReturnType<typeof resumoFn>
export type ModoGrade = 'comparar' | 'realizado' | 'planejado'

const fmt = (v: number | null | undefined) =>
  v === null || v === undefined
    ? '—'
    : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtCurto = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
const fmtPct = (p: number | null) =>
  p === null ? '—' : `${p.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`

// Larguras: 1ª coluna fixa (mais estreita no celular) + 12 meses + Total + Média.
const COL_NOME = 'sticky left-0 z-10 w-40 min-w-40 max-w-40 bg-card sm:w-60 sm:min-w-60 sm:max-w-60'
const COL_MES = 'w-28 min-w-28 px-1'
// Células fixas na rolagem lateral precisam de fundo SÓLIDO (com transparência
// os meses aparecem por trás). Mesmo tom de bg-muted/40 e bg-muted/30 sobre o card.
const FUNDO_CABECALHO = 'bg-[color-mix(in_oklab,var(--color-muted)_40%,var(--color-card))]'
const FUNDO_SUBGRUPO = 'bg-[color-mix(in_oklab,var(--color-muted)_70%,var(--color-card))]'
// Linhas zebradas: uma sim, uma não. Mistura um pouco da cor do texto no
// fundo, então escurece no tema claro e clareia no escuro.
const ZEBRA = 'bg-[color-mix(in_oklab,var(--color-card),var(--color-foreground)_5%)]'
const FUNDO_DESTAQUE = 'bg-[color-mix(in_oklab,var(--color-primary)_10%,var(--color-card))]'
// Total e Média ficam fixos à direita (a partir de telas médias; no celular
// não sobraria espaço pros meses). Os meses rolam por baixo deles.
const COL_TOTAL =
  'z-10 w-28 min-w-28 max-w-28 whitespace-nowrap px-2 md:sticky md:right-24 md:shadow-[-1px_0_0_var(--color-border)]'
const COL_MEDIA = 'z-10 w-24 min-w-24 max-w-24 whitespace-nowrap px-2 md:sticky md:right-0'
// Fundo próprio das duas colunas (faixa contínua), mais escuro nas linhas de total.
const FUNDO_FIXO = 'bg-[color-mix(in_oklab,var(--color-muted)_65%,var(--color-card))]'
const FUNDO_FIXO_FORTE = 'bg-[color-mix(in_oklab,var(--color-muted),var(--color-foreground)_9%)]'
const FUNDO_FIXO_ZEBRA = 'bg-[color-mix(in_oklab,var(--color-muted),var(--color-foreground)_5%)]'

// Ordem dos grupos na grade e no resumo: receitas, despesas, investimentos por último.
const ORDEM_TIPO: Record<TipoGrupo, number> = { receita: 0, despesa: 1, investimento: 2 }
const ROTULO_SUBTOTAL: Record<TipoGrupo, string> = {
  receita: 'Total de receitas',
  despesa: 'Total de despesas',
  investimento: 'Total de investimentos',
}
// Células vazias de Total e Média nas linhas de título (grupo, subgrupo, resumo).
function FixosVazios({ className }: { className?: string }) {
  return (
    <>
      <td className={cn(COL_TOTAL, FUNDO_FIXO, className)} />
      <td className={cn(COL_MEDIA, FUNDO_FIXO, className)} />
    </>
  )
}
// Cabeçalho e corpo usam as mesmas larguras (tabela fixa), pra as colunas
// das duas tabelas ficarem alinhadas: nome + 12 meses + Total + Média.
const TABELA =
  'w-full min-w-[107rem] table-fixed border-separate border-spacing-0 text-sm sm:min-w-[112rem]'
function Colunas() {
  return (
    <colgroup>
      <col className="w-40 sm:w-60" />
      {MESES_CURTOS.map((m) => (
        <col key={m} className="w-28" />
      ))}
      <col className="w-28" />
      <col className="w-24" />
    </colgroup>
  )
}
// border-separate (necessário pro sticky) ignora borda em <tr>: vai em cada <td>.
const LINHA = 'border-t border-border'

function BotaoIcone({
  titulo,
  onClick,
  perigo,
  children,
}: {
  titulo: string
  onClick: () => void
  perigo?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      title={titulo}
      aria-label={titulo}
      onClick={onClick}
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors',
        perigo ? 'hover:bg-destructive/10 hover:text-destructive' : 'hover:bg-muted hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

// No desktop as ações ficam por cima do nome (absolute) pra não mudar a altura da linha.
const ACOES_DESKTOP =
  'desk:absolute desk:right-1 desk:top-1/2 desk:z-30 desk:-translate-y-1/2 desk:hidden desk:rounded-md desk:bg-card desk:pl-1 desk:group-hover/linha:flex desk:group-focus-within/linha:flex'

// Ações da linha. Desktop com mouse: aparecem no hover. Toque: botão "⋯".
function Acoes({ aberto, onAlternar, children }: { aberto: boolean; onAlternar: () => void; children: ReactNode }) {
  return (
    <>
      <button
        type="button"
        aria-label="Ações"
        aria-expanded={aberto}
        onClick={onAlternar}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted desk:hidden"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
      <div
        onClick={() => aberto && onAlternar()}
        className={cn(
          'shrink-0 items-center',
          aberto
            ? 'absolute right-9 top-1/2 z-30 flex -translate-y-1/2 rounded-lg border border-border bg-card p-0.5 shadow-lg desk:border-0 desk:p-0 desk:shadow-none'
            : 'hidden',
          ACOES_DESKTOP,
        )}
      >
        {children}
      </div>
    </>
  )
}

export function GradeAnual(props: {
  modo: ModoGrade
  mesDestaque: number | null
  grupos: Grupo[]
  categorias: Categoria[]
  itens: Item[]
  /** Soma dos lançamentos (em real). */
  realizado: Valores
  /** Planejado efetivo: digitado, senão o das recorrências. */
  plano: Valores
  /** Só o planejado digitado (o que a célula edita no modo Planejado). */
  manual: Valores
  /** O que as recorrências preveem (sugestão no modo Planejado). */
  recorrente: Valores
  /** Realizado que veio de recorrências (gastos fixos). */
  realRecorrente: Valores
  /** Realizado lançado avulso. */
  realAvulso: Valores
  resumoReal: Resumo
  resumoPlano: Resumo
  /** Lançamentos de cada célula (chave item|mês). */
  lancamentos: Map<string, Transaction[]>
  /** Muda quando uma edição é desfeita, pra os campos voltarem ao valor salvo. */
  desfeito: number
  onSalvar: (itemId: string, mes: string, valor: string) => void
  /** Realizado digitado numa célula simples (0 ou 1 lançamento em real). */
  onSalvarReal: (item: Item, tipo: TipoGrupo, mes: string, valor: string) => void
  /** Célula com vários lançamentos ou outra moeda: abre a lista. */
  onAbrirCelula: (item: Item, tipo: TipoGrupo, mes: string) => void
  onRepetir: (item: Item) => void
  onEditarItem: (item: Item) => void
  onOcultarItem: (item: Item, oculto: boolean) => void
  onRemoverItem: (item: Item) => void
  onNovoItem: (g: Grupo, subgrupoId?: string | null) => void
  onNovaCategoria: (g: Grupo) => void
  onEditarCategoria: (c: Categoria) => void
  onRemoverCategoria: (c: Categoria) => void
  onEditarGrupo: (g: Grupo) => void
  onRemoverGrupo: (g: Grupo) => void
}) {
  const { modo, mesDestaque, categorias, itens, resumoReal, resumoPlano } = props
  const grupos = [...props.grupos].sort((a, b) => ORDEM_TIPO[a.tipo] - ORDEM_TIPO[b.tipo])
  const ultimoDespesa = grupos.filter((g) => g.tipo === 'despesa').at(-1)?.id
  // Despesas do ano divididas pela origem do lançamento.
  const idsDespesa = itens
    .filter((i) => grupos.some((g) => g.id === i.group_id && g.tipo === 'despesa'))
    .map((i) => i.id)
  const despesasFixas = somaDosItens(idsDespesa, resumoReal.meses, props.realRecorrente)
  const despesasAvulsas = somaDosItens(idsDespesa, resumoReal.meses, props.realAvulso)
  const pctDasDespesas = (serie: Serie) => {
    const p = pctDaReceita(total(serie), total(resumoReal.despesa))
    return p === null ? '' : ` · ${fmtPct(p)}`
  }
  const meses = resumoReal.meses
  const mesAtual = mesAtualBR() // AAAA-MM-01
  const [fechados, setFechados] = useState<Set<string>>(new Set())
  const [verOcultos, setVerOcultos] = useState<Set<string>>(new Set())
  const [menu, setMenu] = useState<string | null>(null)
  const alternarMenu = (id: string) => () => setMenu((m) => (m === id ? null : id))
  const alternar = (set: Set<string>, id: string) => {
    const novo = new Set(set)
    if (novo.has(id)) novo.delete(id)
    else novo.add(id)
    return novo
  }

  const destaque = (i: number) => i === mesDestaque && 'bg-primary/[0.04]'

  // Ao abrir (e ao trocar de ano), rola até o mês atual ficar colado no Total.
  // Ano passado: até dezembro. Ano futuro: fica em janeiro.
  // Cabeçalho e corpo são duas tabelas com as mesmas colunas: o cabeçalho fica
  // preso no topo da página (rolagem vertical é só a da tela) e a rolagem
  // lateral de um acompanha a do outro.
  const cabecalho = useRef<HTMLDivElement>(null)
  const rolagem = useRef<HTMLDivElement>(null)
  const sincronizar = (de: HTMLDivElement | null, para: HTMLDivElement | null) => {
    if (de && para && para.scrollLeft !== de.scrollLeft) para.scrollLeft = de.scrollLeft
  }
  const ano = meses[0]?.slice(0, 4)
  useLayoutEffect(() => {
    const cab = cabecalho.current
    const corpo = rolagem.current
    if (!cab || !corpo || !ano) return
    const anoAtual = mesAtual.slice(0, 4)
    let alvo = 0
    if (ano <= anoAtual) {
      const ultimo = ano < anoAtual ? 11 : (mesDestaque ?? 11)
      const th = cab.querySelector<HTMLElement>(`[data-mes="${ultimo}"]`)
      const fixos = cab.querySelector<HTMLElement>('[data-fixo-direita]')
      if (!th) return
      const larguraFixos =
        fixos && getComputedStyle(fixos).right !== 'auto' // fixo à direita só em telas médias
          ? cab.getBoundingClientRect().right - fixos.getBoundingClientRect().left
          : 0
      alvo = th.offsetLeft + th.offsetWidth - (cab.clientWidth - larguraFixos)
    }
    corpo.scrollLeft = alvo
    cab.scrollLeft = corpo.scrollLeft
  }, [ano, mesDestaque, mesAtual])

  const [ordem, ordenarPor] = useOrdem<ColunaGrade>()
  const ordenarItens = (lista: Item[]) =>
    ordenar(lista, ordem, (item, c) => {
      if (c === 'nome') return item.name
      const serie = serieDoItem(item.id, meses, modo === 'planejado' ? props.plano : props.realizado)
      if (c === 'total') return serie.some((v) => v !== undefined) ? total(serie) : null
      if (c === 'media') return media(serie)
      return serie[Number(c.slice(1))]
    })
  // Totais exibidos: planejado no modo Planejado; realizado nos outros.
  const rExibido = modo === 'planejado' ? resumoPlano : resumoReal

  // "de X" do modo Comparar: o planejado digitado, vermelho quando foge do plano.
  function dePlano(tipo: TipoGrupo, real: number | undefined, plano: number | undefined) {
    if (modo !== 'comparar' || plano === undefined) return null
    const d = desvio(tipo, real ?? 0, plano)
    return (
      <span
        className={cn('px-1.5 text-[10px] leading-3 tabular-nums', d?.ruim ? 'text-destructive' : 'text-muted-foreground')}
        title={d ? `Planejado ${fmt(plano)} · diferença ${fmt(d.diferenca)}` : undefined}
      >
        de {fmtCurto(plano)}
      </span>
    )
  }


  // Célula editável do realizado: com 0 ou 1 lançamento em real, digita direto;
  // com mais de um (ou em outra moeda), abre a lista desses lançamentos.
  function celulaReal(item: Item, tipo: TipoGrupo, mes: string, i: number, real: number | undefined, plano: number | undefined) {
    const lancs = props.lancamentos.get(`${item.id}|${mes}`) ?? []
    const simples = lancs.length === 0 || (lancs.length === 1 && (lancs[0].moeda ?? 'BRL') === 'BRL')
    const rotulo = `Realizado de ${item.name} em ${MESES_CURTOS[i]}`
    // Mês atual ou futuro sem lançamento: o planejado vai dentro do campo (não
    // aumenta a linha). Em mês que já terminou fica embaixo, com o vermelho do desvio.
    const textoPlano =
      modo === 'comparar' && plano !== undefined && lancs.length === 0 && mes >= mesAtual ? `de ${fmtCurto(plano)}` : null
    return (
      <div className="flex flex-col items-end">
        {simples ? (
          <MoneyCommit
            tamanho="grade"
            key={`${lancs[0]?.id ?? 'novo'}-${lancs[0]?.valor ?? ''}-${props.desfeito}`}
            aria-label={rotulo}
            title={
              lancs[0]
                ? `${lancs[0].descricao || 'Sem descrição'} · ${formatData(lancs[0].data)}`
                : textoPlano
                  ? `Planejado ${fmt(plano)}. Digite pra criar um lançamento`
                  : 'Digite pra criar um lançamento'
            }
            aria-description={textoPlano ? `Planejado ${fmt(plano)}` : undefined}
            placeholder={textoPlano ?? '—'}
            inicial={lancs[0] ? String(lancs[0].valor) : ''}
            onCommit={(v) => props.onSalvarReal(item, tipo, mes, v)}
          />
        ) : (
          <button
            type="button"
            onClick={() => props.onAbrirCelula(item, tipo, mes)}
            aria-label={`${rotulo}: ${lancs.length} lançamentos`}
            title="Ver e editar os lançamentos"
            className="flex h-7 w-full items-center justify-end gap-1.5 rounded-md border border-dashed border-input px-[5px] text-base tabular-nums hover:border-primary/40 hover:bg-card md:text-sm"
          >
            <span className="text-[10px] text-muted-foreground">{lancs.length}×</span>
            <span className="font-medium">{fmt(real)}</span>
          </button>
        )}
        {!textoPlano && dePlano(tipo, real, plano)}
      </div>
    )
  }

  function linhaItem(item: Item, tipo: TipoGrupo, recuo: boolean, zebra: boolean) {
    const real = serieDoItem(item.id, meses, props.realizado)
    const plano = serieDoItem(item.id, meses, props.plano)
    const exibida = modo === 'planejado' ? plano : real
    return (
      <tr key={item.id} className={cn('group/linha', zebra && ZEBRA)}>
        <td className={cn(COL_NOME, LINHA, zebra && ZEBRA, 'py-0.5 pr-1', recuo ? 'pl-8' : 'pl-4')}>
          <div className="flex items-center gap-1">
            <span className={cn('min-w-0 flex-1 truncate', item.oculto && 'text-muted-foreground')} title={item.name}>
              {item.oculto && <EyeOff className="mr-1 inline h-3 w-3" />}
              {item.name}
            </span>
            <Acoes aberto={menu === `i-${item.id}`} onAlternar={alternarMenu(`i-${item.id}`)}>
              {modo === 'planejado' && (
                <BotaoIcone titulo="Repetir o planejado nos meses seguintes" onClick={() => props.onRepetir(item)}>
                  <Repeat className="h-3.5 w-3.5" />
                </BotaoIcone>
              )}
              <BotaoIcone titulo="Editar categoria" onClick={() => props.onEditarItem(item)}>
                <Pencil className="h-3.5 w-3.5" />
              </BotaoIcone>
              {item.oculto ? (
                <BotaoIcone titulo="Mostrar de novo" onClick={() => props.onOcultarItem(item, false)}>
                  <Eye className="h-3.5 w-3.5" />
                </BotaoIcone>
              ) : (
                <BotaoIcone titulo="Ocultar (mantém o histórico)" onClick={() => props.onOcultarItem(item, true)}>
                  <EyeOff className="h-3.5 w-3.5" />
                </BotaoIcone>
              )}
              <BotaoIcone titulo="Remover categoria" perigo onClick={() => props.onRemoverItem(item)}>
                <Trash2 className="h-3.5 w-3.5" />
              </BotaoIcone>
            </Acoes>
          </div>
        </td>
        {meses.map((mes, i) => {
          const manual = props.manual.get(`${item.id}|${mes}`)
          const sugestao = props.recorrente.get(`${item.id}|${mes}`)
          return (
            <td key={mes} className={cn(COL_MES, LINHA, 'py-0.5 text-right', destaque(i))}>
              {modo === 'planejado' ? (
                <MoneyCommit
                  tamanho="grade"
                  aria-label={`Planejado de ${item.name} em ${MESES_CURTOS[i]}`}
                  placeholder={sugestao !== undefined ? fmt(sugestao) : '—'}
                  title={sugestao !== undefined && manual === undefined ? 'Vem das recorrências (digite pra mudar)' : undefined}
                  inicial={manual ?? ''}
                  onCommit={(v) => props.onSalvar(item.id, mes, v)}
                />
              ) : (
                celulaReal(item, tipo, mes, i, real[i], plano[i])
              )}
            </td>
          )
        })}
        <td
          className={cn(
            COL_TOTAL,
            LINHA,
            zebra ? FUNDO_FIXO_ZEBRA : FUNDO_FIXO,
            'py-0.5 text-right font-medium tabular-nums',
          )}
        >
          {fmt(total(exibida))}
        </td>
        <td
          className={cn(
            COL_MEDIA,
            LINHA,
            zebra ? FUNDO_FIXO_ZEBRA : FUNDO_FIXO,
            'py-0.5 text-right tabular-nums text-muted-foreground',
          )}
        >
          {fmt(media(exibida))}
        </td>
      </tr>
    )
  }

  // Linha de totais (grupo ou resumo).
  function linhaTotal(rotulo: ReactNode, tipo: TipoGrupo, real: Serie, plano: Serie, classe?: string) {
    const exibida = modo === 'planejado' ? plano : real
    return (
      <tr className={cn('font-semibold', classe)}>
        <td className={cn(COL_NOME, LINHA, 'bg-muted px-4 py-1.5')}>
          <span className="block truncate">{rotulo}</span>
        </td>
        {exibida.map((v, i) => (
          <td key={i} className={cn(COL_MES, LINHA, 'bg-muted px-2.5 py-1.5 text-right', destaque(i))}>
            <span className={cn('tabular-nums', v === undefined && 'text-muted-foreground/60')}>{fmt(v)}</span>
          </td>
        ))}
        <td className={cn(COL_TOTAL, LINHA, FUNDO_FIXO_FORTE, 'py-1.5 text-right tabular-nums')}>{fmt(total(exibida))}</td>
        <td className={cn(COL_MEDIA, LINHA, FUNDO_FIXO_FORTE, 'py-1.5 text-right tabular-nums text-muted-foreground')}>
          {fmt(media(exibida))}
        </td>
      </tr>
    )
  }

  // Subtotal do resumo: só pra leitura, não entra na conta do saldo.
  function linhaSubtotal(tipo: TipoGrupo) {
    return linhaLeitura(
      ROTULO_SUBTOTAL[tipo],
      modo === 'planejado' ? resumoPlano[tipo] : resumoReal[tipo],
      'Só pra leitura: já está somado nas linhas acima',
    )
  }

  // Linha em itálico, só pra leitura (subtotais e a divisão das despesas).
  function linhaLeitura(rotulo: ReactNode, exibida: Serie, titulo: string) {
    const borda = 'border-t border-dashed border-border'
    return (
      <tr className="italic text-muted-foreground" title={titulo}>
        <td className={cn(COL_NOME, borda, 'bg-card py-1.5 pl-8 pr-4')}>
          <span className="block truncate">{rotulo}</span>
        </td>
        {exibida.map((v, i) => (
          <td key={i} className={cn(COL_MES, borda, 'px-2.5 py-1.5 text-right tabular-nums', destaque(i))}>
            {fmt(v)}
          </td>
        ))}
        <td className={cn(COL_TOTAL, borda, FUNDO_FIXO, 'py-1.5 text-right tabular-nums')}>{fmt(total(exibida))}</td>
        <td className={cn(COL_MEDIA, borda, FUNDO_FIXO, 'py-1.5 text-right tabular-nums')}>{fmt(media(exibida))}</td>
      </tr>
    )
  }

  // "% da receita" embaixo de um total; vermelho quando foge da meta do grupo.
  function linhaPct(tipo: TipoGrupo, serie: Serie, meta: number | null) {
    const pctAno = pctDaReceita(total(serie), total(rExibido.receita))
    return (
      <tr className="text-xs text-muted-foreground">
        <td className={cn(COL_NOME, 'bg-card px-4 py-1')}>% da receita</td>
        {serie.map((v, i) => {
          const pct = pctDaReceita(v, rExibido.receita[i])
          return (
            <td
              key={i}
              className={cn(
                COL_MES,
                'px-2.5 py-1 text-right tabular-nums',
                destaque(i),
                metaFora(tipo, pct, meta) && 'font-semibold text-destructive',
              )}
            >
              {fmtPct(pct)}
            </td>
          )
        })}
        <td
          className={cn(
            COL_TOTAL,
            FUNDO_FIXO,
            'py-1 text-right tabular-nums',
            metaFora(tipo, pctAno, meta) && 'font-semibold text-destructive',
          )}
        >
          {fmtPct(pctAno)}
        </td>
        <td className={cn(COL_MEDIA, FUNDO_FIXO)} />
      </tr>
    )
  }

  return (
    <Card className="mb-5 overflow-clip">
      {/* Cabeçalho: preso no topo ao rolar a página; a barra lateral fica aqui. */}
      <div
        ref={cabecalho}
        onScroll={() => sincronizar(cabecalho.current, rolagem.current)}
        className="sticky top-0 z-30 overflow-x-auto overscroll-x-contain [scrollbar-width:thin]"
      >
        <table className={TABELA}>
          <Colunas />
          <thead>
            <tr className="text-xs font-medium text-muted-foreground">
              <ThOrdenavel
                coluna="nome"
                ordem={ordem}
                onOrdenar={ordenarPor}
                className={cn(
                  COL_NOME,
                  FUNDO_CABECALHO,
                  'top-0 z-30 border-b border-border px-4 py-2 text-left',
                )}
              >
                Categoria
              </ThOrdenavel>
              {MESES_CURTOS.map((m, i) => (
                <ThOrdenavel
                  key={m}
                  coluna={`m${i}`}
                  ordem={ordem}
                  onOrdenar={ordenarPor}
                  direita
                  data-mes={i}
                  className={cn(
                    COL_MES,
                    'sticky top-0 z-20 border-b border-border px-2.5 py-2',
                    i === mesDestaque ? cn(FUNDO_DESTAQUE, 'text-primary') : FUNDO_CABECALHO,
                  )}
                >
                  {m}
                </ThOrdenavel>
              ))}
              <ThOrdenavel
                coluna="total"
                ordem={ordem}
                onOrdenar={ordenarPor}
                direita
                data-fixo-direita
                className={cn(COL_TOTAL, FUNDO_FIXO_FORTE, 'sticky top-0 z-30 border-b border-border py-2.5')}
              >
                Total
              </ThOrdenavel>
              <ThOrdenavel
                coluna="media"
                ordem={ordem}
                onOrdenar={ordenarPor}
                direita
                className={cn(COL_MEDIA, FUNDO_FIXO_FORTE, 'sticky top-0 z-30 border-b border-border py-2.5')}
              >
                Média
              </ThOrdenavel>
            </tr>
          </thead>
        </table>
      </div>

      <div
        ref={rolagem}
        onScroll={() => sincronizar(rolagem.current, cabecalho.current)}
        className="overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <table className={TABELA}>
          <Colunas />
          {grupos.map((g) => {
            const tipo = TIPOS[g.tipo]
            const aberto = !fechados.has(g.id)
            const doGrupo = itens.filter((i) => i.group_id === g.id)
            const temValor = (i: Item) =>
              itemVisivel(i, [
                ...serieDoItem(i.id, meses, props.realizado),
                ...serieDoItem(i.id, meses, props.plano),
              ])
            const mostrarOcultos = verOcultos.has(g.id)
            const visiveis = doGrupo.filter((i) => mostrarOcultos || temValor(i))
            const qtdOcultos = doGrupo.length - doGrupo.filter(temValor).length
            const subs = categorias.filter((c) => c.group_id === g.id)
            const soltos = visiveis.filter((i) => !i.category_id || !subs.some((c) => c.id === i.category_id))
            const totalReal = resumoReal.porGrupo.get(g.id) ?? []
            const totalPlano = resumoPlano.porGrupo.get(g.id) ?? []
            const totalExibido = modo === 'planejado' ? totalPlano : totalReal
            let n = 0 // contador da zebra dentro do grupo

            return (
              <Fragment key={g.id}>
              <tbody>
                {/* Cabeçalho do grupo */}
                <tr className="group/linha">
                  <td className={cn(COL_NOME, 'border-t-4 border-background px-2 py-2')}>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setFechados((s) => alternar(s, g.id))}
                        aria-expanded={aberto}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                        title={g.descricao ?? g.name}
                      >
                        <ChevronRight
                          className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', aberto && 'rotate-90')}
                        />
                        <span className="truncate font-semibold">{g.name}</span>
                      </button>
                      <Acoes aberto={menu === `g-${g.id}`} onAlternar={alternarMenu(`g-${g.id}`)}>
                        <BotaoIcone titulo="Nova categoria" onClick={() => props.onNovoItem(g)}>
                          <Plus className="h-3.5 w-3.5" />
                        </BotaoIcone>
                        <BotaoIcone titulo="Novo subgrupo" onClick={() => props.onNovaCategoria(g)}>
                          <FolderPlus className="h-3.5 w-3.5" />
                        </BotaoIcone>
                        <BotaoIcone titulo="Editar grupo e meta" onClick={() => props.onEditarGrupo(g)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </BotaoIcone>
                        <BotaoIcone titulo="Remover grupo" perigo onClick={() => props.onRemoverGrupo(g)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </BotaoIcone>
                      </Acoes>
                    </div>
                  </td>
                  <td colSpan={12} className="border-t-4 border-background px-3 py-2">
                    <div className="sticky left-[calc(10rem+0.75rem)] flex w-max max-w-[calc(100vw-14rem)] flex-wrap sm:max-w-[40rem] items-center gap-2 text-xs sm:left-[calc(15rem+0.75rem)]">
                      <span className={cn('rounded-full px-2 py-0.5 font-semibold ring-1 ring-inset', tipo.selo)}>
                        {tipo.label}
                      </span>
                      {g.meta_pct != null && g.tipo !== 'receita' && (
                        <span className="flex items-center gap-1 text-muted-foreground">
                          <Target className="h-3 w-3" /> Meta: {textoMeta(g.tipo, Number(g.meta_pct))}
                        </span>
                      )}
                      {g.descricao && <span className="truncate text-muted-foreground">{g.descricao}</span>}
                      {qtdOcultos > 0 && (
                        <button
                          type="button"
                          onClick={() => setVerOcultos((s) => alternar(s, g.id))}
                          className="ml-2 flex items-center gap-1 text-muted-foreground hover:text-foreground"
                        >
                          <EyeOff className="h-3 w-3" />
                          {mostrarOcultos ? 'Esconder ocultas' : `${qtdOcultos} oculta${qtdOcultos > 1 ? 's' : ''}`}
                        </button>
                      )}
                    </div>
                  </td>
                  <FixosVazios className="border-t-4 border-background" />
                </tr>

                {aberto && (
                  <>
                    {doGrupo.length === 0 && (
                      <tr>
                        <td colSpan={13} className={cn(LINHA, 'px-4 py-3 text-sm text-muted-foreground')}>
                          <button
                            type="button"
                            onClick={() => props.onNovoItem(g)}
                            className="sticky left-4 inline-flex items-center gap-1 font-medium text-primary hover:underline"
                          >
                            <Plus className="h-3.5 w-3.5" /> Adicionar a primeira categoria
                          </button>
                        </td>
                        <FixosVazios className={LINHA} />
                      </tr>
                    )}

                    {ordenarItens(soltos).map((i) => linhaItem(i, g.tipo, false, n++ % 2 === 1))}

                    {subs.map((c) => (
                      <Fragment key={c.id}>
                        <tr className="group/linha">
                          <td className={cn(COL_NOME, LINHA, FUNDO_SUBGRUPO, 'py-1 pl-4 pr-1')}>
                            <div className="flex items-center gap-1">
                              <span className="min-w-0 flex-1 truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                {c.name}
                              </span>
                              <Acoes aberto={menu === `c-${c.id}`} onAlternar={alternarMenu(`c-${c.id}`)}>
                                <BotaoIcone titulo={`Nova categoria em ${c.name}`} onClick={() => props.onNovoItem(g, c.id)}>
                                  <Plus className="h-3.5 w-3.5" />
                                </BotaoIcone>
                                <BotaoIcone titulo="Renomear subgrupo" onClick={() => props.onEditarCategoria(c)}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </BotaoIcone>
                                <BotaoIcone titulo="Remover subgrupo" perigo onClick={() => props.onRemoverCategoria(c)}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </BotaoIcone>
                              </Acoes>
                            </div>
                          </td>
                          <td colSpan={12} className={cn(LINHA, FUNDO_SUBGRUPO)} />
                          <FixosVazios className={LINHA} />
                        </tr>
                        {ordenarItens(visiveis.filter((i) => i.category_id === c.id)).map((i) =>
                          linhaItem(i, g.tipo, true, n++ % 2 === 1),
                        )}
                      </Fragment>
                    ))}
                  </>
                )}

                {linhaTotal(`Total ${g.name}`, g.tipo, totalReal, totalPlano)}
                {g.tipo !== 'receita' &&
                  linhaPct(g.tipo, totalExibido, g.meta_pct == null ? null : Number(g.meta_pct))}
              </tbody>
              {g.id === ultimoDespesa && (
                <tbody>
                  <tr>
                    <td className={cn(COL_NOME, 'border-t-4 border-background')} />
                    <td colSpan={12} className="border-t-4 border-background" />
                    <FixosVazios className="border-t-4 border-background" />
                  </tr>
                  {linhaTotal('Total de despesas', 'despesa', resumoReal.despesa, resumoPlano.despesa, 'font-bold')}
                  {linhaPct('despesa', modo === 'planejado' ? resumoPlano.despesa : resumoReal.despesa, null)}
                  {modo !== 'planejado' && (
                    <>
                      {linhaLeitura(
                        `Recorrentes (fixas)${pctDasDespesas(despesasFixas)}`,
                        despesasFixas,
                        'Lançamentos que vieram de uma recorrência. Só pra leitura: já estão no total acima',
                      )}
                      {linhaLeitura(
                        `Avulsas${pctDasDespesas(despesasAvulsas)}`,
                        despesasAvulsas,
                        'Lançamentos feitos à mão. Só pra leitura: já estão no total acima',
                      )}
                    </>
                  )}
                </tbody>
              )}
              </Fragment>
            )
          })}

          {/* Resumo: receitas − investimentos − despesas = saldo */}
          <tbody>
            <tr>
              <td className={cn(COL_NOME, 'border-t-4 border-background px-4 pb-1 pt-4')}>
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Resumo</span>
                <span className="mt-0.5 block text-[10px] italic text-muted-foreground">
                  Em itálico, subtotais só pra leitura
                </span>
              </td>
              <td colSpan={12} className="border-t-4 border-background" />
              <FixosVazios className="border-t-4 border-background" />
            </tr>
            {grupos.map((g, idx) => (
              <Fragment key={g.id}>
                {linhaTotal(
                  <span className="flex items-center gap-2 font-normal">
                    <span className="text-muted-foreground">{g.tipo === 'receita' ? '+' : '−'}</span>
                    <span className="truncate">{g.name}</span>
                  </span>,
                  g.tipo,
                  resumoReal.porGrupo.get(g.id) ?? [],
                  resumoPlano.porGrupo.get(g.id) ?? [],
                  'font-normal',
                )}
                {/* Fim de um tipo: subtotal dele (só leitura). */}
                {grupos[idx + 1]?.tipo !== g.tipo && linhaSubtotal(g.tipo)}
              </Fragment>
            ))}
            <tr className="text-base font-bold">
              <td className={cn(COL_NOME, 'border-t-2 border-foreground/20 bg-muted px-4 py-2.5')}>= Saldo</td>
              {rExibido.saldo.map((v, i) => (
                <td
                  key={i}
                  className={cn(
                    COL_MES,
                    'border-t-2 border-foreground/20 bg-muted px-2.5 py-2 text-right tabular-nums',
                    v !== undefined && (v >= 0 ? 'text-success' : 'text-destructive'),
                  )}
                >
                  {fmt(v)}
                </td>
              ))}
              <td
                className={cn(
                  COL_TOTAL,
                  FUNDO_FIXO_FORTE,
                  'border-t-2 border-foreground/20 py-2.5 text-right tabular-nums',
                  total(rExibido.saldo) >= 0 ? 'text-success' : 'text-destructive',
                )}
              >
                {fmt(total(rExibido.saldo))}
              </td>
              <td
                className={cn(
                  COL_MEDIA,
                  FUNDO_FIXO_FORTE,
                  'border-t-2 border-foreground/20 py-2.5 text-right tabular-nums text-muted-foreground',
                )}
              >
                {fmt(media(rExibido.saldo))}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Card>
  )
}
