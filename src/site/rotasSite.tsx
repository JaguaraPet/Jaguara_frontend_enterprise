import { createBrowserRouter } from 'react-router';
import type { RouteObject } from 'react-router';
import { Empresas } from './Empresas';
import { Inicio } from './Inicio';
import { LayoutSite } from './LayoutSite';
import { PagamentoConcluido } from './PagamentoConcluido';
import { PetCompartilhado } from './PetCompartilhado';
import { PetPerdido } from './PetPerdido';
import { Vitrine } from './Vitrine';

/** Páginas públicas, com o caminho base: '' no domínio do site e '/site' na Enterprise. */
export function rotasDoSite(base: '' | '/site'): RouteObject[] {
  return [
    {
      path: base || '/',
      element: <LayoutSite />,
      children: [
        { index: true, element: <Inicio /> },
        { path: 'empresas', element: <Empresas /> },
        ...(base
          ? []
          : [
              { path: 'e/:slug', element: <Vitrine /> },
              { path: 'perdido/:codigo', element: <PetPerdido /> },
              { path: 'compartilhado/:token', element: <PetCompartilhado /> },
              { path: 'pagamento-concluido', element: <PagamentoConcluido /> },
              { path: '*', element: <Inicio /> },
            ]),
      ],
    },
    // A página de cada empresa vale nos dois domínios.
    ...(base
      ? [
          { path: '/e/:slug', element: <LayoutSite />, children: [{ index: true, element: <Vitrine /> }] },
          { path: '/perdido/:codigo', element: <LayoutSite />, children: [{ index: true, element: <PetPerdido /> }] },
          {
            path: '/pagamento-concluido',
            element: <LayoutSite />,
            children: [{ index: true, element: <PagamentoConcluido /> }],
          },
          {
            path: '/compartilhado/:token',
            element: <LayoutSite />,
            children: [{ index: true, element: <PetCompartilhado /> }],
          },
        ]
      : []),
  ];
}

export const roteadorSite = createBrowserRouter(rotasDoSite(''));
