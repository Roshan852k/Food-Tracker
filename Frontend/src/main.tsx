import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { ToastProvider } from './components/Toast'
import './index.css'
import { ReferenceProvider } from './lib/reference'
import { ThemeProvider } from './lib/theme'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
          <ReferenceProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </ReferenceProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
)
