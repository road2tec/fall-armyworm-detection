import { createContext, useContext, useEffect, useState } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { api, hasToken, setToken } from './api'
import { useI18n } from './i18n'
import { Landing, Login, Register } from './pages/Public'
import { Dashboard, Fields, FieldForm, Scanner, ScanResult, History, Weather, Alerts, Guide, Profile } from './pages/Farmer'
import { Admin } from './pages/Admin'
import { AppShell, PublicShell } from './components/Shell'

const AuthCtx = createContext()
export const useAuth = () => useContext(AuthCtx)

function Private({ children, role }) {
  const { user, ready } = useAuth(); const { t } = useI18n()
  if (!ready) return <div className="container py-5">{t('loading')}</div>
  if (!user) return <Navigate to="/login" replace />
  if (role === 'admin' && user.role !== 'admin') return <Navigate to="/app" replace />
  if (!role && user.role === 'admin') return <Navigate to="/admin" replace />
  return children
}

export default function App() {
  const [user, setUser] = useState(null); const [ready, setReady] = useState(() => !hasToken()); const nav = useNavigate(); const { setLang } = useI18n()
  const { pathname } = useLocation()
  const inApp = !!user && /^\/(app|admin)(\/|$)/.test(pathname)
  const Shell = inApp ? AppShell : PublicShell
  useEffect(() => {
    if (!hasToken()) return
    api('/auth/me').then((d) => setUser(d.user)).catch(() => {}).finally(() => setReady(true))
  }, [])
  const login = (token, u) => { setToken(token); setUser(u); if (u.language) setLang(u.language); nav(u.role === 'admin' ? '/admin' : '/app') }
  const logout = () => { setToken(null); setUser(null); nav('/') }
  return (
    <AuthCtx.Provider value={{ user, setUser, ready, login, logout }}>
      <Shell>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/app" element={<Private><Dashboard /></Private>} />
          <Route path="/app/fields" element={<Private><Fields /></Private>} />
          <Route path="/app/fields/new" element={<Private><FieldForm /></Private>} />
          <Route path="/app/fields/:id" element={<Private><FieldForm /></Private>} />
          <Route path="/app/scan" element={<Private><Scanner /></Private>} />
          <Route path="/app/scans/:id" element={<Private><ScanResult /></Private>} />
          <Route path="/app/history" element={<Private><History /></Private>} />
          <Route path="/app/weather" element={<Private><Weather /></Private>} />
          <Route path="/app/alerts" element={<Private><Alerts /></Private>} />
          <Route path="/app/guide" element={<Private><Guide /></Private>} />
          <Route path="/app/profile" element={<Private><Profile /></Private>} />
          <Route path="/admin" element={<Private role="admin"><Admin /></Private>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </AuthCtx.Provider>
  )
}
