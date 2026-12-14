import { cn } from '@/lib/utils'

export function SpiralIcon({ className }: { className?: string }) {
  return (
    <img
      src="/spiral.svg"
      alt=""
      aria-hidden="true"
      className={cn('shrink-0 select-none object-contain brightness-0 invert', className)}
    />
  )
}