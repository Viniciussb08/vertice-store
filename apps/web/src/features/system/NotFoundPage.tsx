import { Link } from 'react-router'

type Props = {
  eyebrow?: string
  title?: string
  description?: string
}

export function NotFoundPage({
  eyebrow = 'Erro 404',
  title = 'Fora de coleção.',
  description = 'A página que você procurou não existe ou foi retirada.',
}: Props) {
  return (
    <section className="frame grid min-h-[60vh] content-center gap-8 py-24 md:grid-cols-12">
      <p className="label text-graphite md:col-span-3">{eyebrow}</p>
      <div className="md:col-span-9">
        <h1 className="font-display text-d1">{title}</h1>
        <p className="mt-6 max-w-[46ch] text-lead text-graphite">{description}</p>
        <Link to="/" className="link-draw mt-10 inline-block text-body font-medium">
          Voltar ao início
        </Link>
      </div>
    </section>
  )
}

export function RouteErrorPage() {
  return (
    <NotFoundPage
      eyebrow="Erro inesperado"
      title="Algo saiu do lugar."
      description="Não foi possível carregar esta página. Tente novamente em instantes."
    />
  )
}
