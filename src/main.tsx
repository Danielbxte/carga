import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/estilos/tokens.css';
import './ui/estilos/componentes.css';
import './ui/estilos/base.css';
import { App } from './app/App.tsx';

// iOS ignora «user-scalable=no» en la etiqueta viewport: se corta aquí el gesto de pellizcar
for (const gesto of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(gesto, (e) => e.preventDefault(), { passive: false });
}

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
