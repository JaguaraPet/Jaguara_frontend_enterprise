import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './layout/tabelas.css';
import { App } from './App.tsx';
import { observarTabelas } from './layout/tabelasResponsivas';
import { aplicarTema, observarTemaDoSistema } from './tema/modo';

aplicarTema();
observarTemaDoSistema();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

observarTabelas();
