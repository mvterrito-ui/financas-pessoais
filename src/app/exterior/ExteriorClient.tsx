'use client'

import { Globe } from 'lucide-react'
import { CarteiraTickers } from '@/components/shared/CarteiraTickers'

export default function ExteriorClient() {
  return (
    <CarteiraTickers
      config={{
        api: '/api/exterior',
        titulo: 'Ações internacionais',
        descricao: 'Ações e ETFs dos EUA, em dólar (cotação ao vivo)',
        icon: Globe,
        nome: 'ação internacional',
        novoLabel: 'Nova ação internacional',
        vazioTitulo: 'Nenhuma ação internacional ainda',
        vazioDescricao: 'Busque pelo código ou nome (ex.: AAPL, Apple, VOO) e informe quantidade e preço médio em dólar.',
        tickerExemplo: 'AAPL, Apple, VOO',
        qtdLabel: 'Quantas ações?',
        tipoAtivo: 'exterior',
        moeda: 'USD',
      }}
    />
  )
}
