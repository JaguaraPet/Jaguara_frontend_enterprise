import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './layout/tabelas.css';
import { App } from './App.tsx';
import { observarTabelas } from './layout/tabelasResponsivas';
import { aplicarMovimento, aplicarTema, observarTemaDoSistema } from './tema/modo';

aplicarTema();
aplicarMovimento();
observarTemaDoSistema();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

observarTabelas();
