import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LegalPage } from './components/LegalPage.tsx';
import './index.css';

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
