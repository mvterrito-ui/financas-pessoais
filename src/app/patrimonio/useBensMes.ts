'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { rotuloMes, mesAnterior } from '@/lib/utils'
import {
  mesAtualBR,
  type Moeda,
  type WealthPlace,
  type WealthSnapshot,
} from '@/server/patrimonio/patrimonio.calc'
import { sincronizarPatrimonio } from '@/lib/sincronizar'
import type { StatusSalvar } from './LinhaBem'

// Bens do Patrimônio e o valor de cada um no mês escolhido: carregar, editar,
// salvar, trocar moeda, ocultar e remover. Usado no Patrimônio e em Moeda.
export function useBensMes() {
  const router = useRouter()
  const [places, setPlaces] = useState<WealthPlace[]>([])
  const [snaps, setSnaps] = useState<WealthSnapshot[]>([])
  const [mes, setMes] = useState(mesAtualBR().slice(0, 7)) // horário de Brasília
  const [valores, setValores] = useState<Record<string, string>>({})
  const [erro, setErro] = useState<string | null>(null)
  const [status, setStatus] = useState<Record<string, StatusSalvar>>({})

  const api = useCallback(
    async (url: string, init?: RequestInit) => {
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
      const [p, s] = await Promise.all([api('/api/place'), api('/api/snapshot')])
      setPlaces(p)
      setSnaps(s)
    } catch (e) {
      setErro((e as Error).message)
    }
  }, [api])

  // Carrega JÁ o que está salvo; em paralelo atualiza a foto do mês atual
  // (investimentos + manuais herdados) e, se atualizou, recarrega.
  useEffect(() => {
    carregar()
    sincronizarPatrimonio()
      .then((atualizou) => {
        if (atualizou) return carregar()
      })
      .catch((e) => setErro(`Não deu pra atualizar os investimentos: ${(e as Error).message}`))
  }, [carregar])


  const mesData = `${mes}-01`
  // Campos com digitação ainda NÃO salva. Quando os dados recarregam (outra
  // linha salvou, a sincronização terminou), esses não são sobrescritos —
  // antes o valor em digitação sumia e, no blur, "nada mudou" e não salvava.
  const sujos = useRef(new Set<string>())
  const mesDosSujos = useRef(mesData)
  useEffect(() => {
    if (mesDosSujos.current !== mesData) {
      sujos.current.clear() // trocou de mês: descarta rascunhos do outro mês
      mesDosSujos.current = mesData
    }
    const m: Record<string, string> = {}
    for (const s of snaps) {
      if (s.mes.slice(0, 10) === mesData) m[s.place_id] = String(s.valor)
    }
    setValores((antes) => {
      for (const id of sujos.current) if (antes[id] !== undefined) m[id] = antes[id]
      return m
    })
  }, [snaps, mesData])

  // Valores já salvos no mês e no mês anterior (por lugar, moeda nativa).
  const valoresDoMes = useCallback(
    (alvo: string) => {
      const m = new Map<string, number>()
      for (const s of snaps) if (s.mes.slice(0, 10) === alvo) m.set(s.place_id, Number(s.valor))
      return m
    },
    [snaps],
  )
  const salvos = useMemo(() => valoresDoMes(mesData), [valoresDoMes, mesData])
  const anteriores = useMemo(
    () => valoresDoMes(`${mesAnterior(mes)}-01`),
    [valoresDoMes, mes],
  )

  function marcar(place_id: string, st: StatusSalvar | null) {
    setStatus((atual) => {
      const novo = { ...atual }
      if (st) novo[place_id] = st
      else delete novo[place_id]
      return novo
    })
  }

  async function salvar(place_id: string) {
    const valor = valores[place_id] ?? ''
    const salvo = salvos.get(place_id)
    // Nada mudou (ou campo vazio que nunca teve valor) -> não salva.
    if (valor === '' ? salvo === undefined : Number(valor) === salvo) {
      sujos.current.delete(place_id)
      return
    }
    setErro(null)
    marcar(place_id, 'salvando')
    try {
      await api('/api/snapshot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ place_id, mes: mesData, valor: Number(valor) || 0 }),
      })
      sujos.current.delete(place_id)
      await carregar()
      marcar(place_id, 'salvo')
      // Some o "Salvo" depois de 2s (se não mudou de estado nesse meio-tempo).
      setTimeout(
        () =>
          setStatus((atual) => {
            if (atual[place_id] !== 'salvo') return atual
            const novo = { ...atual }
            delete novo[place_id]
            return novo
          }),
        2000,
      )
    } catch (e) {
      marcar(place_id, 'erro')
      setErro((e as Error).message)
    }
  }

  async function mudarMoeda(place_id: string, moeda: Moeda) {
    // O valor fica guardado na moeda do bem: trocar a moeda REINTERPRETA todo o
    // histórico (R$ 10.000 vira US$ 10.000). Confirma quando já há valores.
    if (
      snaps.some((s) => s.place_id === place_id) &&
      !confirm(
        `Trocar a moeda deste bem pra ${moeda}?\n\nOs valores já lançados (inclusive meses anteriores) passam a ser lidos em ${moeda}, sem conversão. Use só se a moeda estava errada desde o início.`,
      )
    )
      return
    try {
      await api(`/api/place/${place_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moeda }),
      })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function ocultarLugar(place: WealthPlace, ocultar: boolean) {
    if (
      ocultar &&
      !confirm(
        `Ocultar "${place.name}" a partir de ${rotuloMes(mes)}?\n\n` +
          'Ele só sai da lista. O valor continua contando no total e na evolução. ' +
          'Dá pra mostrar de novo depois.',
      )
    )
      return
    setErro(null)
    try {
      await api(`/api/place/${place.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oculto_desde: ocultar ? mesData : null }),
      })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function renomearLugar(place: WealthPlace, name: string) {
    const nome = name.trim()
    if (!nome || nome === place.name) return
    setErro(null)
    try {
      await api(`/api/place/${place.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nome }),
      })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function removerLugar(place: WealthPlace) {
    if (
      !confirm(
        `Remover "${place.name}" de vez?\n\n` +
          'Ele some do total e de TODO o histórico (gráficos e projeção). ' +
          'Se só não tem mais esse bem, zere o valor e use Ocultar: os meses anteriores continuam.',
      )
    )
      return
    setErro(null)
    try {
      await api(`/api/place/${place.id}`, { method: 'DELETE' })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  async function criarLugar(name: string, moeda: Moeda = 'BRL') {
    setErro(null)
    try {
      await api('/api/place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, moeda, ordem: places.length + 1 }),
      })
      await carregar()
    } catch (e) {
      setErro((e as Error).message)
    }
  }

  function editar(place_id: string, valor: string) {
    sujos.current.add(place_id)
    setValores((v) => ({ ...v, [place_id]: valor }))
  }

  return {
    places,
    snaps,
    mes,
    setMes,
    mesData,
    valores,
    anteriores,
    status,
    erro,
    setErro,
    editar,
    salvar,
    mudarMoeda,
    ocultarLugar,
    removerLugar,
    renomearLugar,
    criarLugar,
  }
}
