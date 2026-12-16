import { useQuery } from '@tanstack/react-query'
import { formatBRL, healthResponseSchema } from '@vertice/shared'
import type { ReactNode } from 'react'
import { api } from '../../lib/api'

/**
 * Guia de estilo vivo (somente em desenvolvimento). Referência dos tokens da
 * direção de arte e verificação da integração front ↔ API.
 */

const palette = [
  {
    name: 'Papel',
    token: 'paper',
    hex: '#F2EFE8',
    use: 'Fundo de todas as páginas.',
    className: 'bg-paper border border-rule',
  },
  {
    name: 'Tinta',
    token: 'ink',
    hex: '#151412',
    use: 'Texto, ações principais, marca.',
    className: 'bg-ink',
  },
  {
    name: 'Grafite',
    token: 'graphite',
    hex: '#5E5A53',
    use: 'Texto secundário, bordas de campos.',
    className: 'bg-graphite',
  },
  {
    name: 'Fio',
    token: 'rule',
    hex: '#D9D4C8',
    use: 'Separadores. Nunca para texto.',
    className: 'bg-rule',
  },
  {
    name: 'Óxido',
    token: 'oxide',
    hex: '#A4401C',
    use: 'Remarcação, estado ativo. Com parcimônia.',
    className: 'bg-oxide',
  },
]

const typeScale: { meta: string; sample: ReactNode; className: string }[] = [
  {
    meta: 'Display 1 · Bodoni Moda',
    className: 'font-display text-d1',
    sample: (
      <>
        Linho lavado, <em>verão inteiro.</em>
      </>
    ),
  },
  {
    meta: 'Display 2 · Bodoni Moda',
    className: 'font-display text-d2',
    sample: 'A coleção essencial',
  },
  {
    meta: 'Display 3 · Bodoni Moda',
    className: 'font-display text-d3',
    sample: 'Camisa Oxford de algodão',
  },
  {
    meta: 'Título · Schibsted Grotesk 500',
    className: 'text-h font-medium',
    sample: 'Resumo do pedido',
  },
  {
    meta: 'Lead · Schibsted Grotesk',
    className: 'text-lead max-w-[60ch]',
    sample: 'Modelagem reta, ombro levemente caído e tecido que amacia a cada lavagem.',
  },
  {
    meta: 'Corpo · Schibsted Grotesk',
    className: 'text-body max-w-[64ch]',
    sample:
      'Composição 100% linho europeu. Lavar à mão ou em ciclo delicado, em água fria. Secar à sombra, sem torcer. Passar em temperatura média, do avesso.',
  },
  {
    meta: 'Rótulo · IBM Plex Mono',
    className: 'label',
    sample: 'SKU VX-CAM-OXF-M-AREIA · Pedido VX-000123',
  },
]

function Section({
  index,
  title,
  children,
}: {
  index: string
  title: string
  children: ReactNode
}) {
  return (
    <section className="grid gap-8 border-t border-rule py-16 md:grid-cols-12">
      <h2 className="label text-graphite md:col-span-3">
        {index} — {title}
      </h2>
      <div className="md:col-span-9">{children}</div>
    </section>
  )
}

function ApiStatus() {
  const health = useQuery({
    queryKey: ['system', 'health'],
    queryFn: ({ signal }) => api('/health', { schema: healthResponseSchema, signal }),
  })

  const state = health.isPending
    ? { tone: 'bg-rule', text: 'Consultando a API…' }
    : health.isError
      ? { tone: 'bg-oxide', text: `Sem resposta da API: ${health.error.message}` }
      : { tone: 'bg-ink', text: `API respondendo · versão ${health.data.version}` }

  return (
    <p className="flex items-center gap-3" role="status" data-testid="api-status">
      <span className={`size-2.5 ${state.tone}`} aria-hidden="true" />
      <span>{state.text}</span>
    </p>
  )
}

export function StyleGuidePage() {
  return (
    <div className="frame">
      <header className="grid gap-8 py-20 md:grid-cols-12 md:py-28">
        <p className="label text-graphite md:col-span-3">Guia de estilo · uso interno</p>
        <div className="md:col-span-9">
          <h1 className="font-display text-d1">
            Peças essenciais,
            <br />
            <em>corte preciso.</em>
          </h1>
          <p className="mt-8 max-w-[52ch] text-lead text-graphite">
            Tokens, tipografia e regras visuais da Vértice. Toda tela nova parte daqui: papel,
            tinta, fios finos e fotografia grande. Cantos retos, nada de gradiente.
          </p>
        </div>
      </header>

      <Section index="01" title="Paleta">
        <ul className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-5">
          {palette.map((color) => (
            <li key={color.token}>
              <div className={`aspect-[4/3] sm:aspect-[3/4] ${color.className}`} />
              <p className="mt-4 font-medium">{color.name}</p>
              <p className="label mt-1 text-graphite">
                {color.token} · {color.hex}
              </p>
              <p className="mt-2 text-small text-graphite">{color.use}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section index="02" title="Tipografia">
        <ul>
          {typeScale.map((row) => (
            <li
              key={row.meta}
              className="grid gap-3 border-b border-rule py-8 first:pt-0 last:border-b-0 lg:grid-cols-9"
            >
              <p className="label text-graphite lg:col-span-2">{row.meta}</p>
              <p className={`lg:col-span-7 ${row.className}`}>{row.sample}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section index="03" title="Preço">
        <dl className="grid gap-10 sm:grid-cols-2">
          <div>
            <dt className="text-body">Camisa Oxford de algodão</dt>
            <dd className="mt-1 text-body font-medium">{formatBRL(38900)}</dd>
          </div>
          <div>
            <dt className="text-body">Calça de linho com prega</dt>
            <dd className="mt-1 flex gap-3 text-body">
              <s className="text-graphite">{formatBRL(54900)}</s>
              <span className="font-medium text-oxide">{formatBRL(43920)}</span>
            </dd>
          </div>
        </dl>
        <p className="mt-8 max-w-[60ch] text-small text-graphite">
          Valores trafegam em centavos inteiros e só viram texto na borda, via{' '}
          <code className="font-mono">formatBRL</code> do pacote compartilhado.
        </p>
      </Section>

      <Section index="04" title="Integração">
        <ApiStatus />
      </Section>
    </div>
  )
}
