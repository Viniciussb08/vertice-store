import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { NotFoundPage, RouteErrorPage } from '../features/system/NotFoundPage'
import { StoreLayout } from './layouts/StoreLayout'

// Guia de estilo: só existe no build de desenvolvimento.
// A home real entra na Etapa 5; até lá o índice aponta para o guia em dev.
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      { index: true, element: <Navigate to="/design" replace /> },
      {
        path: 'design',
        lazy: async () => ({
          Component: (await import('../features/system/StyleGuidePage')).StyleGuidePage,
        }),
      },
    ]
  : []

export const router = createBrowserRouter([
  {
    element: <StoreLayout />,
    // Exibido enquanto uma rota carregada sob demanda é baixada no primeiro acesso.
    hydrateFallbackElement: <div className="min-h-dvh" />,
    children: [
      {
        errorElement: <RouteErrorPage />,
        children: [...devRoutes, { path: '*', element: <NotFoundPage /> }],
      },
    ],
  },
])
