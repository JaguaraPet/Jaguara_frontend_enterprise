import { expect, test } from '@playwright/test';
import { entrar, simularApi } from './api-falsa.ts';

const amanha = new Date(Date.now() + 86_400_000);
amanha.setUTCHours(13, 0, 0, 0);

const pedidos = () => [
  {
    id: 's1',
    servico: 'Banho',
    pet: 'Thor',
    tutor: 'Ana Ribeiro',
    dataHoraDesejada: amanha.toISOString(),
    status: 'PENDENTE',
    observacoes: 'Ele tem medo de secador.',
  },
  {
    id: 's2',
    servico: 'Banho e tosa',
    pet: 'Pipoca',
    tutor: 'Bruno Carvalho',
    dataHoraDesejada: amanha.toISOString(),
    status: 'PENDENTE',
  },
];

test.describe('Fluxo da empresa na web Enterprise', () => {
  test('DS-01: senha errada avisa e a certa abre a tela Hoje com o menu do perfil', async ({ page }) => {
    await simularApi(page);
    await page.goto('/entrar');
    await page.getByLabel('E-mail').fill('banho.cheiroso@exemplo.com');
    await page.getByLabel('Senha', { exact: true }).fill('SenhaErrada1');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('E-mail ou senha incorretos').first()).toBeVisible();

    await entrar(page);
    await expect(page).toHaveURL(/\/$/);
    const menu = page.getByRole('navigation');
    if (!(await menu.isVisible())) await page.getByRole('button', { name: 'Menu' }).click();
    await expect(menu.getByRole('link', { name: 'Pedidos' })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Catálogo' })).toBeVisible();
  });

  test('DS-03 e CT-41-01: aceita o pedido com a profissional e ele sai das pendentes', async ({ page }) => {
    const estado = await simularApi(page, { solicitacoes: pedidos() });
    await entrar(page);
    await page.goto('/solicitacoes');
    const cartao = page.getByRole('button', { name: 'Responder ao pedido: Banho · Thor' });
    await expect(cartao.getByText('“Ele tem medo de secador.”')).toBeVisible();
    await cartao.click();
    const pedido = page.getByRole('dialog', { name: 'Pedido: Banho · Thor' });
    await pedido.getByLabel('Profissional').first().selectOption({ label: 'Dra. Júlia Andrade' });
    await pedido.getByRole('button', { name: 'Aceitar pedido' }).click();

    await expect(page.getByText('Banho · Thor aceito')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Responder ao pedido: Banho · Thor' })).toHaveCount(0);
    expect(estado.agendamentos).toEqual([{ solicitacaoId: 's1', profissionalId: 'f1' }]);
  });

  test('CT-41-02: a recusa só sai com o motivo e aparece nas recusadas', async ({ page }) => {
    const estado = await simularApi(page, { solicitacoes: pedidos() });
    await entrar(page);
    await page.goto('/solicitacoes');
    await page.getByRole('button', { name: 'Responder ao pedido: Banho e tosa · Pipoca' }).click();
    const pedido = page.getByRole('dialog', { name: 'Pedido: Banho e tosa · Pipoca' });
    await pedido.getByRole('button', { name: 'Recusar' }).click();
    const confirmar = page.getByRole('button', { name: 'Confirmar recusa' });
    await expect(confirmar).toBeDisabled();
    await page.getByLabel('Motivo da recusa (vai para o tutor)').fill('Agenda cheia; sugerimos sábado às 9h.');
    await confirmar.click();
    await expect(page.getByText('Banho e tosa · Pipoca recusado')).toBeVisible();

    await page.getByRole('tab', { name: 'Recusadas' }).click();
    await expect(page.getByRole('cell', { name: 'Agenda cheia; sugerimos sábado às 9h.' })).toBeVisible();
    expect(estado.solicitacoes.find((s) => s.id === 's2')?.status).toBe('RECUSADA');
  });

  test('UC-38: cadastra um serviço no catálogo', async ({ page }) => {
    const estado = await simularApi(page);
    await entrar(page);
    await page.goto('/catalogo');
    await page.getByRole('link', { name: '+ Novo serviço' }).click();
    const formulario = page.getByRole('form', { name: 'Serviço' });
    await formulario.getByLabel('Nome', { exact: true }).fill('Hidratação');
    await formulario.getByLabel('Preço (R$)').fill('45,00');
    await formulario.getByLabel('Duração (minutos)').fill('30');
    await formulario.getByLabel('Descrição').fill('Hidratação dos pelos com produto neutro.');
    await formulario.getByRole('button', { name: 'Cadastrar serviço' }).click();

    await expect(page.getByRole('cell', { name: 'Hidratação', exact: true })).toBeVisible();
    expect(estado.servicos[0]).toMatchObject({ nome: 'Hidratação', preco: 45, duracaoMinutos: 30 });
  });

  test('rota protegida: sem sessão volta para o login', async ({ page }) => {
    await simularApi(page);
    await page.goto('/solicitacoes');
    await expect(page).toHaveURL(/\/entrar/);
  });
});
