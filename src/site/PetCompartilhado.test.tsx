import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PetCompartilhado } from './PetCompartilhado';

const json = (corpo: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } }));

const abrir = () =>
  render(
    <MemoryRouter initialEntries={['/compartilhado/tok123']}>
      <Routes>
        <Route path="/compartilhado/:token" element={<PetCompartilhado />} />
      </Routes>
    </MemoryRouter>,
  );

describe('UC-11 · Perfil do pet compartilhado por link', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('deve mostrar os dados básicos e só as seções liberadas', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((req: Request) => {
        const url = typeof req === 'string' ? req : req.url;
        if (url.endsWith('/vacinas')) {
          return json([{ nomeVacina: 'V10', dataAplicacao: '2026-03-10', dataProximaDose: '2027-03-10', responsavelAplicacao: 'Dra. Bia' }]);
        }
        if (url.endsWith('/alergias')) return json([{ tipo: 'ALERGIA', descricao: 'Frango', gravidade: 'GRAVE' }]);
        return json({
          pet: { nome: 'Thor', especie: 'Cachorro', raca: 'Labrador', sexo: 'MACHO', castrado: true, idadeAnos: 4 },
          escopos: ['PERFIL_BASICO', 'VACINAS', 'ALERGIAS'],
          secoes: ['vacinas', 'alergias'],
          dataExpiracao: '2026-12-01T12:00:00Z',
        });
      }),
    );
    abrir();
    expect(await screen.findByRole('heading', { name: 'Thor' })).toBeInTheDocument();
    expect(screen.getByText('Cachorro · Labrador · macho · castrado · 4 anos')).toBeInTheDocument();
    expect(await screen.findByText('V10')).toBeInTheDocument();
    expect(screen.getByText(/por Dra\. Bia · próxima dose em 10\/03\/2027/)).toBeInTheDocument();
    expect(await screen.findByText('Frango')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Exames/ })).not.toBeInTheDocument();
  });

  it('deve mostrar a ficha para quem cuida: recado, rotinas, alimentação e peso', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((req: Request) => {
        const url = typeof req === 'string' ? req : req.url;
        if (url.endsWith('/rotinas')) return json([{ titulo: 'Passeio', regra: 'Todo dia · 07:00 e 19:00' }]);
        if (url.endsWith('/alimentacao')) return json([{ alimento: 'Ração light', metaDiariaGramas: 250, refeicoesPorDia: 2 }]);
        if (url.endsWith('/peso')) return json([{ data: '2026-11-20', pesoKg: 29.5 }]);
        return json({
          pet: { nome: 'Thor' },
          escopos: ['ROTINAS', 'ALIMENTACAO', 'PESO'],
          secoes: ['rotinas', 'alimentacao', 'peso'],
          recado: 'Me liga se ele não comer: 11 99999-0000.',
        });
      }),
    );
    abrir();
    expect(await screen.findByText('Me liga se ele não comer: 11 99999-0000.')).toBeInTheDocument();
    expect(await screen.findByText('Passeio')).toBeInTheDocument();
    expect(screen.getByText('Todo dia · 07:00 e 19:00')).toBeInTheDocument();
    expect(await screen.findByText('250 g por dia, em 2 refeições')).toBeInTheDocument();
    expect(await screen.findByText('29,5 kg')).toBeInTheDocument();
  });

  it('deve avisar quando o link não vale mais', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json({ title: 'Expirado' }, 410)));
    abrir();
    expect(await screen.findByText('Este link não vale mais')).toBeInTheDocument();
  });
});
