// Cotações ao vivo usadas no servidor (sem token/conta).

// Preço atual no Yahoo Finance, pelo símbolo completo. Devolve
// { CHAVE: preço } usando a chave original; quem não tem cotação fica de fora.
async function precosYahoo(simbolos: { chave: string; simbolo: string }[]): Promise<Record<string, number>> {
  async function precoDe({ chave, simbolo }: { chave: string; simbolo: string }): Promise<[string, number] | null> {
    try {
      const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}`, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        next: { revalidate: 60 },
      })
      const data = await res.json()
      const preco = data?.chart?.result?.[0]?.meta?.regularMarketPrice
      return typeof preco === 'number' ? [chave, preco] : null
    } catch {
      return null
    }
  }
  const precos: Record<string, number> = {}
  for (const r of await Promise.all(simbolos.map(precoDe))) if (r) precos[r[0]] = r[1]
  return precos
}

// Só códigos com cara de ticker (nada de "../" na URL do Yahoo), no máximo 60.
const limpar = (tickers: string[], formato: RegExp) =>
  [...new Set(tickers.map((t) => t.trim().toUpperCase()).filter((t) => formato.test(t)))].slice(0, 60)

// Preço atual de ativos da B3 (ações e FIIs). No Yahoo levam sufixo ".SA"
// (BTLG11 -> BTLG11.SA). Retorna { BTLG11: 93.86, ... } em R$.
export async function precosB3(tickers: string[]): Promise<Record<string, number>> {
  return precosYahoo(limpar(tickers, /^[A-Z0-9]{1,12}$/).map((t) => ({ chave: t, simbolo: `${t}.SA` })))
}

// Ticker de bolsa dos EUA como o Yahoo usa: classe de ação com hífen (BRK-B).
export const normalizarTickerExterior = (t: string) => t.trim().toUpperCase().replace(/\./g, '-')
const TICKER_EXTERIOR = /^[A-Z][A-Z0-9-]{0,9}$/

// Preço atual de ações e ETFs dos EUA (sem sufixo no Yahoo), em US$.
export async function precosExterior(tickers: string[]): Promise<Record<string, number>> {
  return precosYahoo(
    limpar(tickers.map(normalizarTickerExterior), TICKER_EXTERIOR).map((t) => ({ chave: t, simbolo: t })),
  )
}

export type AtivoB3 = {
  ticker: string // sem o ".SA"
  nome: string // nome completo da empresa/fundo
  descricao: string // nome curto do pregão (ex: "PETROBRAS PN N2") ou a bolsa (ex: "NASDAQ")
  fii: boolean
  /** Só no exterior: fundo de índice (ETF) em vez de ação. */
  etf?: boolean
  preco: number | null
}

// Ticker "normal" da B3: 4 letras + 1-2 dígitos (PETR4, HGLG11). Descarta
// variantes estranhas do Yahoo (ex: HGLG11Q = fracionário/recibo).
const TICKER_B3 = /^[A-Z]{4}\d{1,2}$/

/** Fundo imobiliário? (o Yahoo marca tudo como EQUITY; o nome entrega.) */
export const pareceFii = (nome: string, descricao: string) =>
  /^FII\b/i.test(descricao.trim()) || /imobili/i.test(nome)

/**
 * Busca ativos da B3 pelo começo do código ou nome (Yahoo Finance, sem token).
 * Devolve até 6, já com o preço atual — pro usuário confirmar que achou o certo.
 */
export async function buscarAtivosB3(termo: string): Promise<AtivoB3[]> {
  const q = termo.trim()
  if (q.length < 2) return []
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=15&newsCount=0&lang=pt-BR&region=BR`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, next: { revalidate: 300 } },
    )
    const data = await res.json()
    const vistos = new Set<string>()
    const achados = ((data?.quotes ?? []) as Record<string, string>[])
      .filter((x) => x.exchange === 'SAO' && typeof x.symbol === 'string' && x.symbol.endsWith('.SA'))
      .map((x) => {
        const ticker = x.symbol.replace(/\.SA$/, '')
        const descricao = (x.shortname ?? '').replace(/\s+/g, ' ').trim()
        const nome = (x.longname ?? descricao ?? ticker).trim()
        return { ticker, nome, descricao, fii: pareceFii(nome, descricao) }
      })
      .filter((a) => TICKER_B3.test(a.ticker) && !vistos.has(a.ticker) && vistos.add(a.ticker))
      .slice(0, 6)
    const precos = await precosB3(achados.map((a) => a.ticker))
    return achados.map((a) => ({ ...a, preco: precos[a.ticker] ?? null }))
  } catch {
    return []
  }
}

// Bolsas dos EUA como o Yahoo identifica (campo `exchange`).
const BOLSAS_EUA = new Set(['NMS', 'NGM', 'NCM', 'NYQ', 'ASE', 'PCX', 'BTS', 'NAS', 'NYS'])

/**
 * Busca ações e ETFs das bolsas dos EUA pelo código ou nome (Yahoo, sem token).
 * Devolve até 6, já com o preço atual em US$.
 */
export async function buscarAtivosExterior(termo: string): Promise<AtivoB3[]> {
  const q = termo.trim()
  if (q.length < 2) return []
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotesCount=15&newsCount=0&lang=en-US&region=US`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, next: { revalidate: 300 } },
    )
    const data = await res.json()
    const vistos = new Set<string>()
    const achados = ((data?.quotes ?? []) as Record<string, string>[])
      .filter(
        (x) =>
          (x.quoteType === 'EQUITY' || x.quoteType === 'ETF') &&
          BOLSAS_EUA.has(x.exchange) &&
          typeof x.symbol === 'string' &&
          TICKER_EXTERIOR.test(x.symbol),
      )
      .map((x) => ({
        ticker: x.symbol,
        nome: (x.longname ?? x.shortname ?? x.symbol).replace(/\s+/g, ' ').trim(),
        descricao: x.exchDisp ?? x.exchange,
        fii: false,
        etf: x.quoteType === 'ETF',
      }))
      .filter((a) => !vistos.has(a.ticker) && vistos.add(a.ticker))
      .slice(0, 6)
    const precos = await precosExterior(achados.map((a) => a.ticker))
    return achados.map((a) => ({ ...a, preco: precos[a.ticker] ?? null }))
  } catch {
    return []
  }
}

// CDI atual em % ao ano (ex: 13.65). Tenta a BrasilAPI e, se falhar, a série
// 4389 do Banco Central (CDI anualizado). Atualiza uma vez por dia.
export async function cdiAnual(): Promise<number | null> {
  const fontes: [string, (d: unknown) => unknown][] = [
    ['https://brasilapi.com.br/api/taxas/v1/cdi', (d) => (d as { valor?: unknown })?.valor],
    [
      'https://api.bcb.gov.br/dados/serie/bcdata.sgs.4389/dados/ultimos/1?formato=json',
      (d) => Number(String((d as { valor?: string }[])?.[0]?.valor ?? '').replace(',', '.')),
    ],
  ]
  for (const [url, ler] of fontes) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, next: { revalidate: 86400 } })
      if (!res.ok) continue
      const valor = Number(ler(await res.json()))
      if (Number.isFinite(valor) && valor > 0 && valor < 100) return valor
    } catch {
      // tenta a próxima fonte
    }
  }
  return null
}
