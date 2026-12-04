import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App.jsx';
import { AuthProvider } from './features/auth/AuthProvider.jsx';
import { ToastProvider } from './app/ToastProvider.jsx';
import { ErrorBoundary } from './app/ErrorBoundary.jsx';
import './styles/index.css';
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  </StrictMode>,
);
