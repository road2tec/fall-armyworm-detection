import { createContext, useContext, useEffect, useState } from 'react'
import { Routes, Route, Navigate, NavLink, Link, useNavigate } from 'react-router-dom'
import { api, setToken } from './api'
import { useI18n } from './i18n'
import { Landing, Login, Register } from './pages/Public'
import { Dashboard, Fields, FieldForm, Scanner, ScanResult, History, Weather, Alerts, Guide, Profile } from './pages/Farmer'
import { Admin } from './pages/Admin'

const AuthCtx = createContext()
export const useAuth = () => useContext(AuthCtx)

function LangSwitch() {
  const { lang, setLang } = useI18n()
  return (
    <div className="btn-group btn-group-sm" role="group" aria-label="language">
      {[['en', 'EN'], ['mr', 'मराठी']].map(([k, l]) => (
        <button key={k} className={'btn ' + (lang === k ? 'btn-accent' : 'btn-outline-light')} onClick={() => setLang(k)}>{l}</button>
      ))}
    </div>
  )
}

function Shell({ children }) {
  const { user, logout } = useAuth(); const { t } = useI18n(); const [unread, setUnread] = useState(0)
  useEffect(() => { if (user) api('/dashboard').then((d) => setUnread(d.unread)).catch(() => {}) }, [user])
  const items = user?.role === 'admin' ? [['/admin', 'admin', 'bi-shield-check']] : [
    ['/app', 'dashboard', 'bi-speedometer2'], ['/app/fields', 'fields', 'bi-tree'], ['/app/scan', 'scan', 'bi-camera'],
    ['/app/weather', 'weather', 'bi-cloud-sun'], ['/app/history', 'history', 'bi-clock-history'], ['/app/alerts', 'alerts', 'bi-bell'], ['/app/guide', 'guide', 'bi-book'],
  ]
  return (
    <>
      <nav className="navbar navbar-expand-lg topbar">
        <div className="container">
          <Link className="navbar-brand fw-semibold" to="/"><span className="brand-dot" />{t('appName')}</Link>
          <button className="navbar-toggler border-0" data-bs-toggle="collapse" data-bs-target="#nv" aria-label="menu"><i className="bi bi-list text-white fs-3" /></button>
          <div className="collapse navbar-collapse" id="nv">
            <ul className="navbar-nav me-auto">
              {user && items.map(([to, k, ic]) => (
                <li className="nav-item" key={to}><NavLink end={to === '/app'} className="nav-link" to={to}><i className={'bi ' + ic + ' me-1'} />{t(k)}{k === 'alerts' && unread > 0 && <span className="badge bg-warning text-dark ms-1">{unread}</span>}</NavLink></li>
              ))}
            </ul>
            <div className="d-flex gap-2 align-items-center py-2">
              <LangSwitch />
              {user ? <>
                {user.role !== 'admin' && <Link className="btn btn-sm btn-outline-light" to="/app/profile"><i className="bi bi-person" /> {user.name.split(' ')[0]}</Link>}
                <button className="btn btn-sm btn-outline-light" onClick={logout}>{t('logout')}</button></> :
                <><Link className="btn btn-sm btn-outline-light" to="/login">{t('login')}</Link><Link className="btn btn-sm btn-accent" to="/register">{t('register')}</Link></>}
            </div>
          </div>
        </div>
      </nav>
      {children}
    </>
  )
}

function Private({ children, role }) {
  const { user, ready } = useAuth(); const { t } = useI18n()
  if (!ready) return <div className="container py-5">{t('loading')}</div>
  if (!user) return <Navigate to="/login" replace />
  if (role === 'admin' && user.role !== 'admin') return <Navigate to="/app" replace />
  if (!role && user.role === 'admin') return <Navigate to="/admin" replace />
  return <div className="container py-4">{children}</div>
}

export default function App() {
  const [user, setUser] = useState(null); const [ready, setReady] = useState(false); const nav = useNavigate(); const { setLang } = useI18n()
  useEffect(() => {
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
