import { z } from 'zod'

const mes = z.string().regex(/^\d{4}-\d{2}-01$/, 'Use AAAA-MM-01')

// Define (upsert) o aporte e o resultado de uma corretora num mês, em US$.
export const cryptoMesSchema = z.object({
  exchange: z.string().trim().min(1, 'Informe a corretora').max(60),
  mes,
  aporte: z.number().optional().default(0), // negativo = resgate
  resultado: z.number().optional().default(0), // negativo = prejuízo
})

export const cryptoRenomearSchema = z.object({
  de: z.string().trim().min(1).max(60),
  para: z.string().trim().min(1, 'Informe a corretora').max(60),
})

export type CryptoMesInput = z.infer<typeof cryptoMesSchema>
