import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LegalPage } from './components/LegalPage.tsx';
import { applyThemeToDocument, resolveInitialTheme } from './utils/theme.ts';
import './index.css';

applyThemeToDocument(resolveInitialTheme());

const legalPage = new URLSearchParams(window.location.search).get('legal');
const appContent =
  legalPage === 'privacy' || legalPage === 'terms' ? <LegalPage kind={legalPage} /> : <App />;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {appContent}
    </ErrorBoundary>
  </StrictMode>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => undefined);
  });
}
