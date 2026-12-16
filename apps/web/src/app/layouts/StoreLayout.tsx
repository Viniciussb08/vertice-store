import { Link, Outlet } from 'react-router'
import { Wordmark } from '../../design/Wordmark'

export function StoreLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#conteudo"
        className="label sr-only bg-ink px-4 py-3 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
      >
        Pular para o conteúdo
      </a>

      <header className="border-b border-rule">
        <div className="frame flex h-16 items-center justify-between">
          <Link to="/" aria-label="Vértice, página inicial">
            <Wordmark />
          </Link>
        </div>
      </header>

      <main id="conteudo" className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-rule">
        <div className="frame label flex flex-col gap-2 py-8 text-graphite sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} Vértice</span>
          <span>Roupas essenciais · corte preciso</span>
        </div>
      </footer>
    </div>
  )
}
