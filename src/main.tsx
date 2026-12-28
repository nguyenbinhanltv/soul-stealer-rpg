import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { App } from './ui/App';

// Fetch every face now, so no text changes shape when a screen first needs one. Only the accents of the italic wait:
// the title has no word in them.
document.fonts.forEach((face) => {
  if (face.style === 'italic' && /1ea0/i.test(face.unicodeRange)) return;
  face.load().catch(() => undefined);
});

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
