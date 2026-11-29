import { createBrowserRouter, Navigate } from 'react-router';
import type { RouteObject } from 'react-router';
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
        // A antiga página para empresas virou parte da inicial: o endereço leva até a parte dela.
        { path: 'empresas', element: <Navigate to={{ pathname: base || '/', hash: '#para-empresas' }} replace /> },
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
