import { createRoot } from 'react-dom/client';
import { App, Red } from './App.tsx';
import { di } from './nucleo.ts';
import './estilo.css';

// Lo que ocupa la barra de desplazamiento: se guarda ese hueco cuando una ventana la quita.
const regla = Object.assign(document.createElement('div'), { style: 'position:absolute;width:99px;height:99px;overflow:scroll;visibility:hidden' });
document.body.append(regla);
document.documentElement.style.setProperty('--hueco', `${regla.offsetWidth - regla.clientWidth}px`);
regla.remove();

createRoot(document.getElementById('raiz')!).render(<Red><App /></Red>);

// Una versión nueva se instala sola, pero solo se cambia a ella cuando la persona lo pide o cierra la app.
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').then((r) => {
  const habia = !!navigator.serviceWorker.controller;
  const avisa = (w: ServiceWorker | null) => { if (w && habia) di('Hay una versión nueva', 'nube', { nombre: 'Actualizar', haz: () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('actualiza'); } }, true); };
  if (!r) return;
  if (r.waiting) avisa(r.waiting);
  r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => w.state === 'installed' && avisa(w)); });
}, () => {});
