import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './layout/tabelas.css';
import { App } from './App.tsx';
import { CamposDoProduto } from './componentes/CamposDoProduto';
import { DicasDoProduto } from './componentes/DicasDoProduto';
import { observarTabelas } from './layout/tabelasResponsivas';
import { aplicarEscala, aplicarMovimento, aplicarTema, observarEscala, observarTemaDoSistema } from './tema/modo';

aplicarTema();
aplicarMovimento();
aplicarEscala();
observarEscala();
observarTemaDoSistema();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <CamposDoProduto />
    <DicasDoProduto />
  </StrictMode>,
);

observarTabelas();
