import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import './theme/themes.css'
import './styles.css'
import App from './App.jsx'
import { I18nProvider } from './i18n.jsx'
import { ThemeProvider } from './theme/ThemeProvider.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode><BrowserRouter><ThemeProvider><I18nProvider><App /></I18nProvider></ThemeProvider></BrowserRouter></StrictMode>
)
