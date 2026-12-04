// Ordenação de tabelas pelo cabeçalho. Funções puras.

export type Direcao = 'asc' | 'desc'
export type Ordem<K extends string> = { coluna: K; direcao: Direcao } | null
export type ValorOrdenavel = string | number | null | undefined

const vazio = (v: ValorOrdenavel) => v === null || v === undefined || v === '' || Number.isNaN(v)

/** Compara dois valores: número com número, texto em português. */
export function comparar(a: ValorOrdenavel, b: ValorOrdenavel): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' })
}

/**
 * Lista ordenada pela coluna escolhida. Sem ordem, devolve a lista como veio.
 * Valores vazios ficam sempre no fim, nas duas direções.
 */
export function ordenar<T, K extends string>(
  itens: readonly T[],
  ordem: Ordem<K>,
  valor: (item: T, coluna: K) => ValorOrdenavel,
): T[] {
  if (!ordem) return [...itens]
  const sinal = ordem.direcao === 'asc' ? 1 : -1
  return itens
    .map((item) => ({ item, v: valor(item, ordem.coluna) }))
    .sort((a, b) => {
      const va = vazio(a.v)
      const vb = vazio(b.v)
      if (va || vb) return va === vb ? 0 : va ? 1 : -1
      return sinal * comparar(a.v, b.v)
    })
    .map((x) => x.item)
}

/** Clique no cabeçalho: crescente, depois decrescente, depois volta à ordem original. */
export function proximaOrdem<K extends string>(atual: Ordem<K>, coluna: K): Ordem<K> {
  if (!atual || atual.coluna !== coluna) return { coluna, direcao: 'asc' }
  if (atual.direcao === 'asc') return { coluna, direcao: 'desc' }
  return null
}
