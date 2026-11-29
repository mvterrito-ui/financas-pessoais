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

// Total aplicado e valor atual de um título num mês. O total do título
// (valor_aplicado e valor_atual) é a posição do mês atual, recalculada a cada gravação.
export const fixedIncomeMesSchema = z.object({
  fixed_income_id: z.string().uuid(),
  mes: z.string().regex(/^\d{4}-\d{2}-01$/, 'Use AAAA-MM-01'),
  aplicado: z.number().min(0, 'Valor aplicado não pode ser negativo'),
  atual: z.number().min(0, 'Valor atual não pode ser negativo'),
})

export type FixedIncomeCreate = z.infer<typeof fixedIncomeCreateSchema>
export type FixedIncomeUpdate = z.infer<typeof fixedIncomeUpdateSchema>
