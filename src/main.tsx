import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { readChosen } from './engine/settings';
import { speak } from './i18n';
import { browserLanguage } from './i18n/language';
import { App } from './ui/App';

// Fetch every face now, so no text changes shape when a screen first needs one.
document.fonts.forEach((face) => face.load().catch(() => undefined));

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element');
const page = createRoot(root);
// The first screen already has words on it. Should they not arrive, the page still comes up and says what it can.
void speak(readChosen().language ?? browserLanguage())
  .catch(() => undefined)
  .then(() =>
    page.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  );
