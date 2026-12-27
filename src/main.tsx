import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/playfair-display/wght.css';
import '@fontsource-variable/playfair-display/wght-italic.css';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// The opening screen (index.html) stays until its loading line is full, which starts when it
// first shows, so a slow start does not cut it short. A tap skips it.
const splash = document.getElementById('splash');
if (splash) {
  const close = () => {
    splash.classList.add('done');
    setTimeout(() => splash.remove(), 350);
  };
  splash.addEventListener('click', close, { once: true });
  const line = splash.querySelector('i')?.getAnimations() ?? [];
  Promise.all(line.map((a) => a.finished)).then(close, close);
}
