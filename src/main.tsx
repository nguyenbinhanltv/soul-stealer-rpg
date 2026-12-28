import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { readChosen } from './engine/settings';
import { load, speak } from './i18n';
import { browserLanguage } from './i18n/language';
import { App } from './ui/App';

// Fetch every face now, so no text changes shape when a screen first needs one. Only the accents of the italic wait:
// the title has no word in them.
document.fonts.forEach((face) => {
  if (face.style === 'italic' && /1ea0/i.test(face.unicodeRange)) return;
  face.load().catch(() => undefined);
});

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');
// The loading screen needs no dictionary, so nothing waits for this one. Should it not arrive, the other will do.
const language = readChosen().language ?? browserLanguage();
speak(language)
  .catch(() => speak(language === 'en' ? 'vi' : 'en'))
  // While nobody may choose, both of these asked for the English one.
  .catch(() => load('vi'))
  .catch(() => undefined);
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
