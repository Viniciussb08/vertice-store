/**
 * Catálogo de demonstração da Vértice.
 * Fotos: Unsplash, licença gratuita para uso comercial (créditos em docs/CREDITOS.md).
 * Preços em centavos. Estoque inicial aplicado só na criação da variante.
 */

const unsplash = (id: string) => `https://images.unsplash.com/${id}`

export type SeedCategory = { slug: string; name: string; description: string; position: number }

export type SeedVariant = {
  size: string
  color: string
  colorHex: string
  priceCents: number
  compareAtPriceCents?: number
  stock: number
}

export type SeedProduct = {
  slug: string
  skuPrefix: string
  name: string
  category: string
  description: string
  details: string
  publishedAt: string
  images: { url: string; alt: string; color?: string }[]
  variants: SeedVariant[]
}

export const categories: SeedCategory[] = [
  {
    slug: 'camisas',
    name: 'Camisas',
    description: 'Linho, algodão Oxford e popeline.',
    position: 1,
  },
  {
    slug: 'camisetas',
    name: 'Camisetas',
    description: 'Malhas de algodão de fibra longa.',
    position: 2,
  },
  {
    slug: 'malhas',
    name: 'Malhas',
    description: 'Tricôs de lã e algodão para meia-estação.',
    position: 3,
  },
  {
    slug: 'calcas',
    name: 'Calças',
    description: 'Modelagens retas e amplas, cintura confortável.',
    position: 4,
  },
  {
    slug: 'casacos',
    name: 'Casacos',
    description: 'Peças de cobertura para atravessar estações.',
    position: 5,
  },
  {
    slug: 'acessorios',
    name: 'Acessórios',
    description: 'Bolsas de lona e couro para o dia a dia.',
    position: 6,
  },
]

const sizes = ['P', 'M', 'G', 'GG'] as const

/** Gera uma variante por tamanho para cada cor, com estoques distintos por tamanho. */
function grid(
  colors: { color: string; colorHex: string; stock: readonly number[] }[],
  price: { priceCents: number; compareAtPriceCents?: number },
): SeedVariant[] {
  return colors.flatMap(({ color, colorHex, stock }) =>
    sizes.map((size, i) => ({ size, color, colorHex, ...price, stock: stock[i] ?? 0 })),
  )
}

export const products: SeedProduct[] = [
  {
    slug: 'camisa-de-linho-lavado',
    skuPrefix: 'CAM-LIN',
    name: 'Camisa de linho lavado',
    category: 'camisas',
    description:
      'Linho europeu lavado em pedra, que chega macio desde o primeiro uso. Modelagem reta, ombro levemente caído e barra com fenda lateral para usar por dentro ou por fora.',
    details:
      'Composição: 100% linho.\nModelagem: reta, comprimento médio.\nCuidados: lavar em ciclo delicado com água fria, secar à sombra, passar do avesso em temperatura média.',
    publishedAt: '2026-11-28',
    images: [
      {
        url: unsplash('photo-1713881587420-113c1c43e28a'),
        alt: 'Camisa de linho off-white pendurada no varal',
        color: 'Off-white',
      },
      {
        url: unsplash('photo-1713881676551-b16f22ce4719'),
        alt: 'Camisa de linho off-white no varal, outro ângulo',
        color: 'Off-white',
      },
      {
        url: unsplash('photo-1713881842156-3d9ef36418cc'),
        alt: 'Camisa de linho azul-bruma pendurada no varal',
        color: 'Azul-bruma',
      },
      {
        url: unsplash('photo-1713881649391-a1c8ddaf83cd'),
        alt: 'Camisa de linho azul-bruma no varal, outro ângulo',
        color: 'Azul-bruma',
      },
    ],
    variants: grid(
      [
        { color: 'Off-white', colorHex: '#EEEBE3', stock: [6, 12, 9, 3] },
        { color: 'Azul-bruma', colorHex: '#8FA3B5', stock: [4, 8, 1, 0] },
      ],
      { priceCents: 38900 },
    ),
  },
  {
    slug: 'camisa-oxford-algodao',
    skuPrefix: 'CAM-OXF',
    name: 'Camisa Oxford de algodão',
    category: 'camisas',
    description:
      'O tecido Oxford clássico, de trama aparente e toque firme, em uma camisa de colarinho com botões e bolso único. Fica mais bonita a cada lavagem.',
    details:
      'Composição: 100% algodão.\nModelagem: regular.\nCuidados: lavar a 30 °C, não usar secadora, passar em temperatura média.',
    publishedAt: '2026-10-15',
    images: [
      {
        url: unsplash('photo-1602810316693-3667c854239a'),
        alt: 'Camisa Oxford azul dobrada sobre superfície branca',
      },
      {
        url: unsplash('photo-1582261484646-a545de6d2382'),
        alt: 'Homem vestindo camisa Oxford azul',
      },
    ],
    variants: grid([{ color: 'Azul Oxford', colorHex: '#6F8FB8', stock: [5, 10, 10, 4] }], {
      priceCents: 32900,
    }),
  },
  {
    slug: 'camiseta-algodao-pima',
    skuPrefix: 'TEE-PIM',
    name: 'Camiseta de algodão pima',
    category: 'camisetas',
    description:
      'Malha de algodão pima de fibra longa: lisa, resistente e com caimento que não deforma. Gola careca com ribana estreita e costuras reforçadas nos ombros.',
    details:
      'Composição: 100% algodão pima.\nGramatura: 180 g/m².\nCuidados: lavar do avesso em água fria, secar à sombra.',
    publishedAt: '2026-12-05',
    images: [
      {
        url: unsplash('photo-1581655353564-df123a1eb820'),
        alt: 'Camiseta branca de gola careca estendida',
        color: 'Branco',
      },
      {
        url: unsplash('photo-1620799139507-2a76f79a2f4d'),
        alt: 'Camiseta branca vista de frente',
        color: 'Branco',
      },
      {
        url: unsplash('photo-1521572163474-6864f9cf17ab'),
        alt: 'Homem vestindo camiseta branca de algodão',
        color: 'Branco',
      },
    ],
    variants: grid([{ color: 'Branco', colorHex: '#F7F6F2', stock: [15, 30, 24, 10] }], {
      priceCents: 14900,
    }),
  },
  {
    slug: 'camiseta-manga-longa',
    skuPrefix: 'TEE-MLG',
    name: 'Camiseta manga longa',
    category: 'camisetas',
    description:
      'A mesma malha pima da nossa camiseta, em versão de manga longa com punho canelado. Base para sobreposições no inverno ou peça única nas noites frescas.',
    details:
      'Composição: 100% algodão pima.\nGramatura: 200 g/m².\nCuidados: lavar do avesso em água fria.',
    publishedAt: '2026-09-20',
    images: [
      {
        url: unsplash('photo-1620799140408-edc6dcb6d633'),
        alt: 'Camiseta branca de manga longa estendida',
      },
    ],
    variants: grid([{ color: 'Branco', colorHex: '#F7F6F2', stock: [8, 14, 12, 6] }], {
      priceCents: 17900,
    }),
  },
  {
    slug: 'sueter-la-merino',
    skuPrefix: 'MAL-MER',
    name: 'Suéter de lã merino',
    category: 'malhas',
    description:
      'Tricô de lã merino extrafina, que aquece sem pesar e não pinica. Ponto jérsei, gola careca e acabamento em ribana nos punhos e na barra.',
    details:
      'Composição: 100% lã merino.\nModelagem: regular.\nCuidados: lavar à mão em água fria com sabão neutro, secar na horizontal.',
    publishedAt: '2026-08-30',
    images: [
      {
        url: unsplash('photo-1773747310819-ae0ca63f5385'),
        alt: 'Suéter de tricô cru pendurado em ambiente interno',
        color: 'Cru',
      },
      {
        url: unsplash('photo-1773747310674-b42a55d72003'),
        alt: 'Suéter cru em cabide, textura macia do tricô',
        color: 'Cru',
      },
      {
        url: unsplash('photo-1773747310662-e7cc9e681226'),
        alt: 'Suéter de tricô marrom em cabide branco',
        color: 'Tabaco',
      },
    ],
    variants: [
      ...grid([{ color: 'Cru', colorHex: '#E6DCC8', stock: [3, 7, 5, 2] }], { priceCents: 49900 }),
      ...grid([{ color: 'Tabaco', colorHex: '#7A5536', stock: [2, 4, 4, 1] }], {
        priceCents: 41900,
        compareAtPriceCents: 49900,
      }),
    ],
  },
  {
    slug: 'sueter-cinza-mescla',
    skuPrefix: 'MAL-CIN',
    name: 'Suéter cinza mescla',
    category: 'malhas',
    description:
      'Tricô de algodão e lã em cinza mescla, de trama mais aberta e toque seco. Corte levemente amplo para usar sobre camisas.',
    details: 'Composição: 70% algodão, 30% lã.\nCuidados: lavar à mão, secar na horizontal.',
    publishedAt: '2026-07-12',
    images: [
      {
        url: unsplash('photo-1574201635302-388dd92a4c3f'),
        alt: 'Pessoa vestindo suéter de tricô cinza',
      },
    ],
    variants: grid([{ color: 'Cinza mescla', colorHex: '#9C9A96', stock: [0, 6, 5, 3] }], {
      priceCents: 42900,
    }),
  },
  {
    slug: 'calca-de-linho-com-cordao',
    skuPrefix: 'CAL-LIN',
    name: 'Calça de linho com cordão',
    category: 'calcas',
    description:
      'Calça de linho com cintura em elástico e cordão, perna reta e barra cropped. Leve o bastante para o verão, estruturada o bastante para a cidade.',
    details:
      'Composição: 100% linho.\nModelagem: reta, cintura média.\nCuidados: lavar em ciclo delicado, secar à sombra.',
    publishedAt: '2026-12-10',
    images: [
      {
        url: unsplash('photo-1789110520148-bb52ba37759b'),
        alt: 'Calça de linho terra com cordão e tênis branco',
        color: 'Terra',
      },
      {
        url: unsplash('photo-1789110520143-9f54f069b43f'),
        alt: 'Calça de linho mostarda com cordão e tênis branco',
        color: 'Mostarda',
      },
      {
        url: unsplash('photo-1789110520410-4fce7246f844'),
        alt: 'Calça de linho sálvia com cordão e tênis branco',
        color: 'Sálvia',
      },
    ],
    variants: grid(
      [
        { color: 'Terra', colorHex: '#8A5A3C', stock: [4, 9, 7, 3] },
        { color: 'Mostarda', colorHex: '#C8A043', stock: [3, 5, 4, 0] },
        { color: 'Sálvia', colorHex: '#A9B89A', stock: [5, 6, 6, 2] },
      ],
      { priceCents: 34900 },
    ),
  },
  {
    slug: 'calca-pantalona-areia',
    skuPrefix: 'CAL-PAN',
    name: 'Calça pantalona',
    category: 'calcas',
    description:
      'Pantalona de cintura alta e pernas amplas que caem retas até o chão. Pregas frontais e bolsos faca. Alfaiataria sem rigidez.',
    details:
      'Composição: 55% linho, 45% viscose.\nModelagem: ampla, cintura alta.\nCuidados: lavar à mão ou a seco.',
    publishedAt: '2026-11-02',
    images: [
      {
        url: unsplash('photo-1789110853687-71692f0e86be'),
        alt: 'Mulher de costas vestindo calça pantalona areia e camiseta branca',
      },
    ],
    variants: grid([{ color: 'Areia', colorHex: '#D2C2A6', stock: [3, 6, 4, 2] }], {
      priceCents: 39900,
    }),
  },
  {
    slug: 'trench-coat-gabardine',
    skuPrefix: 'CAS-TRE',
    name: 'Trench coat de gabardine',
    category: 'casacos',
    description:
      'O trench em gabardine de algodão com acabamento repelente à água. Abotoamento duplo, cinto, dragonas e forro parcial. Um casaco para durar décadas.',
    details:
      'Composição: 100% algodão (gabardine).\nForro: 100% viscose.\nCuidados: lavagem a seco.',
    publishedAt: '2026-06-18',
    images: [
      {
        url: unsplash('photo-1782565196778-121dbcffaf96'),
        alt: 'Mulher vestindo trench coat bege ao ar livre',
      },
      {
        url: unsplash('photo-1579171931975-97962e46be2d'),
        alt: 'Mulher de trench coat bege com as mãos à frente',
      },
    ],
    variants: grid([{ color: 'Caramelo', colorHex: '#B58D5E', stock: [2, 3, 3, 1] }], {
      priceCents: 129900,
    }),
  },
  {
    slug: 'bolsa-tote-de-lona',
    skuPrefix: 'ACE-TOT',
    name: 'Bolsa tote de lona',
    category: 'acessorios',
    description:
      'Lona de algodão encorpada, alças longas para usar no ombro e bolso interno. Cabe um notebook de 14" e o resto do dia.',
    details:
      'Composição: 100% algodão (lona 12 oz).\nDimensões: 40 × 38 × 12 cm.\nCuidados: lavar à mão.',
    publishedAt: '2026-10-01',
    images: [
      {
        url: unsplash('photo-1544816155-12df9643f363'),
        alt: 'Bolsa tote de lona natural',
        color: 'Natural',
      },
      {
        url: unsplash('photo-1548863227-3af567fc3b27'),
        alt: 'Bolsa tote de lona clara',
        color: 'Natural',
      },
    ],
    variants: [
      { size: 'Único', color: 'Natural', colorHex: '#E9E1CF', priceCents: 15900, stock: 25 },
    ],
  },
  {
    slug: 'bolsa-tote-de-couro',
    skuPrefix: 'ACE-COU',
    name: 'Bolsa tote de couro',
    category: 'acessorios',
    description:
      'Couro bovino de curtimento vegetal, sem forro, com bordas pintadas à mão. Estrutura macia que ganha forma com o uso.',
    details:
      'Composição: couro bovino.\nDimensões: 36 × 32 × 14 cm.\nCuidados: hidratar o couro a cada seis meses.',
    publishedAt: '2026-11-20',
    images: [
      { url: unsplash('photo-1578237493287-8d4d2b03591a'), alt: 'Bolsa tote de couro preta' },
    ],
    variants: [{ size: 'Único', color: 'Preto', colorHex: '#1C1B1A', priceCents: 89900, stock: 4 }],
  },
]

export const coupons = [
  {
    code: 'BEMVINDO10',
    description: '10% na primeira compra acima de R$ 200.',
    type: 'PERCENTAGE' as const,
    value: 10,
    minSubtotalCents: 20000,
    maxDiscountCents: 15000,
    perUserLimit: 1,
  },
  {
    code: 'VERTICE50',
    description: 'R$ 50 em compras acima de R$ 500.',
    type: 'FIXED' as const,
    value: 5000,
    minSubtotalCents: 50000,
    usageLimit: 200,
  },
]
