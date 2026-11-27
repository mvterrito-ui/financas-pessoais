import * as React from 'react'
import { cn } from '@/lib/utils'

// Card padrão: vidro (translúcido, com desfoque e brilho no topo), canto 2xl.
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'vidro rounded-2xl text-card-foreground',
        className,
      )}
      {...props}
    />
  )
}
