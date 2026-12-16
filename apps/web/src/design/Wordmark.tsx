/** Marca: o vértice (duas linhas que se encontram) seguido do nome em Bodoni espaçada. */
export function Wordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 20 16" className="h-3.5 w-auto" aria-hidden="true">
        <path d="M1 15.25 10 1.25l9 14" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <span className="font-display text-[1.3125rem] leading-none font-medium tracking-[0.22em]">
        VÉRTICE
      </span>
    </span>
  )
}
