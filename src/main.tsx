import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/estilos/tokens.css';
import './ui/estilos/componentes.css';
import './ui/estilos/base.css';
import { App } from './app/App.tsx';

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
