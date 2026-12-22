import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// 1. styles and animations
import './styles/main.css';

import './i18n';
import App from './App.tsx'; // Corrected extension
import { AuthProvider } from './context/AuthContext';
import { QueryClientProvider } from '@tanstack/react-query';
import { createAppQueryClient } from './services/queryClient';

const queryClient = createAppQueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
