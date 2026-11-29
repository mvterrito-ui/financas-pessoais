import { z } from 'zod'

const mes = z.string().regex(/^\d{4}-\d{2}-01$/, 'Use AAAA-MM-01')

// Define (upsert) o total aplicado e o valor atual de uma corretora num mês, em US$.
export const cryptoMesSchema = z.object({
  exchange: z.string().trim().min(1, 'Informe a corretora').max(60),
  mes,
  aplicado: z.number().min(0, 'Valor aplicado não pode ser negativo'),
  atual: z.number().min(0, 'Valor atual não pode ser negativo'),
})

export const cryptoRenomearSchema = z.object({
  de: z.string().trim().min(1).max(60),
  para: z.string().trim().min(1, 'Informe a corretora').max(60),
})

export type CryptoMesInput = z.infer<typeof cryptoMesSchema>
