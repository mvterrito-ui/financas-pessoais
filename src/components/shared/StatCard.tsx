import { type ReactNode } from 'react'
import { type LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'

type Accent = 'default' | 'primary' | 'success' | 'destructive' | 'warning'

interface StatCardProps {
  label: string
  value: ReactNode
  sub?: ReactNode
  icon?: LucideIcon
  accent?: Accent
  /** Indicador principal da tela: leve tom esmeralda e borda na cor da marca. */
  highlight?: boolean
  /** Versão menor, pra linhas com muitos cards lado a lado. */
  compact?: boolean
  className?: string
}

const valueColor: Record<Accent, string> = {
  default: 'text-foreground',
  primary: 'text-primary',
  success: 'text-emerald-600',
  destructive: 'text-destructive',
  warning: 'text-amber-600',
}
const iconColor: Record<Accent, string> = {
  default: 'bg-muted text-muted-foreground',
  primary: 'bg-primary/10 text-primary',
  success: 'bg-emerald-500/10 text-emerald-600',
  destructive: 'bg-destructive/10 text-destructive',
  warning: 'bg-warning/15 text-amber-600',
}

// Valor: rótulo+ícone em cima e o número embaixo, com a largura toda (o número
// nunca invade o ícone); o tamanho acompanha a tela.
const VALOR =
  'text-[clamp(1.3rem,0.95rem+0.75vw,1.65rem)] font-semibold leading-tight tracking-tight tabular-nums break-words'
const VALOR_COMPACTO =
  'text-[clamp(1.1rem,0.85rem+0.45vw,1.3rem)] font-semibold leading-tight tracking-tight tabular-nums break-words'

// Card de indicador (KPI) padronizado, usado nos resumos das telas.
export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  accent = 'default',
  highlight,
  compact,
  className,
}: StatCardProps) {
  return (
    <Card
      className={cn(
        'relative overflow-hidden',
        compact ? 'p-3.5' : 'p-4',
        highlight && 'border-primary/30 ring-1 ring-primary/15',
        className,
      )}
    >
      {highlight && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(90% 110% at 100% 0%, color-mix(in oklab, var(--color-primary) 11%, transparent), transparent 65%)',
          }}
        />
      )}
      <div className="relative flex items-center justify-between gap-3">
        <div className="min-w-0 text-[13px] font-medium leading-snug text-muted-foreground">{label}</div>
        {Icon && (
          <span
            className={cn(
              'flex shrink-0 items-center justify-center rounded-xl',
              compact ? 'h-8 w-8' : 'h-9 w-9',
              iconColor[highlight && accent === 'default' ? 'primary' : accent],
            )}
          >
            <Icon className={compact ? 'h-4 w-4' : 'h-[17px] w-[17px]'} />
          </span>
        )}
      </div>
      <div className={cn('relative mt-2', compact ? VALOR_COMPACTO : VALOR, valueColor[highlight && accent === 'primary' ? 'default' : accent])}>
        {value}
      </div>
      {sub && <div className="relative mt-1 text-xs text-muted-foreground">{sub}</div>}
    </Card>
  )
}
