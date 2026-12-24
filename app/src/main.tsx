import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {AppearanceProvider} from './lib/appearance';
import './index.css';
import App from './App';
import {initAnalytics} from './lib/analytics';

initAnalytics();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppearanceProvider>
      <App />
    </AppearanceProvider>
  </StrictMode>,
);
