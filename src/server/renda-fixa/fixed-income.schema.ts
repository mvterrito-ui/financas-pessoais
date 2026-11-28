import { z } from 'zod'
import { parcial } from '@/server/zod-util'

export const fixedIncomeCreateSchema = z.object({
  nome: z.string().trim().min(1, 'Informe o nome').max(80),
  instituicao: z.string().trim().max(80).optional().nullable(),
  tipo: z.string().trim().max(40).optional().nullable(),
  vencimento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use AAAA-MM-DD')
    .optional()
    .nullable(),
})

export const fixedIncomeUpdateSchema = parcial(fixedIncomeCreateSchema)

// Aporte e rendimento de um título num mês. O total do título (valor_aplicado
// e valor_atual) é a soma dos meses, recalculada a cada gravação.
export const fixedIncomeMesSchema = z.object({
  fixed_income_id: z.string().uuid(),
  mes: z.string().regex(/^\d{4}-\d{2}-01$/, 'Use AAAA-MM-01'),
  aporte: z.number().optional().default(0), // negativo = resgate
  resultado: z.number().optional().default(0), // negativo = perda
})

export type FixedIncomeCreate = z.infer<typeof fixedIncomeCreateSchema>
export type FixedIncomeUpdate = z.infer<typeof fixedIncomeUpdateSchema>
