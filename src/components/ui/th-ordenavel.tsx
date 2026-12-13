'use client'

import { useState, type ReactNode, type ThHTMLAttributes } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { proximaOrdem, type Ordem } from '@/lib/ordenacao'

/** Estado da ordenação de uma tabela: [ordem, alternar(coluna)]. */
export function useOrdem<K extends string>(inicial: Ordem<K> = null) {
  const [ordem, setOrdem] = useState<Ordem<K>>(inicial)
  const alternar = (coluna: K) => setOrdem((o) => proximaOrdem(o, coluna))
  return [ordem, alternar] as const
}

/** Cabeçalho clicável: ordena a tabela pela coluna. */
export function ThOrdenavel<K extends string>({
  coluna,
  ordem,
  onOrdenar,
  direita,
  className,
  children,
  ...resto
}: Omit<ThHTMLAttributes<HTMLTableCellElement>, 'children'> & {
  coluna: K
  ordem: Ordem<K>
  onOrdenar: (coluna: K) => void
  /** Coluna alinhada à direita (valores). */
  direita?: boolean
  className?: string
  children: ReactNode
}) {
  const ativa = ordem?.coluna === coluna
  const Icone = !ativa ? ArrowUpDown : ordem.direcao === 'asc' ? ArrowUp : ArrowDown
  return (
    <th
      {...resto}
      className={cn(direita && 'text-right', className)}
      aria-sort={!ativa ? 'none' : ordem.direcao === 'asc' ? 'ascending' : 'descending'}
    >
      <button
        type="button"
        onClick={() => onOrdenar(coluna)}
        title="Ordenar por esta coluna"
        className={cn(
          'group/ord inline-flex items-center gap-1 font-[inherit] hover:text-foreground',
          direita && 'flex-row-reverse',
          ativa && 'text-foreground',
        )}
      >
        {children}
        <Icone
          className={cn('h-3 w-3 shrink-0', !ativa && 'opacity-30 group-hover/ord:opacity-70')}
        />
      </button>
    </th>
  )
}
