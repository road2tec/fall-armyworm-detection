import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { useAuth } from '../App'
import ThemeSwitcher from '../theme/ThemeSwitcher'

export function LangSwitch() {
  const { lang, setLang } = useI18n()
  return (
    <div className="seg" role="group" aria-label="language">
      {[['en', 'EN'], ['mr', 'मराठी']].map(([k, l]) => (
        <button key={k} type="button" aria-pressed={lang === k} className={lang === k ? 'on' : ''} onClick={() => setLang(k)}>{l}</button>
      ))}
    </div>
  )
}
export const Brand = () => { const { t } = useI18n(); return <Link className="brand" to="/"><span className="brand-mark" aria-hidden="true"><i className="bi bi-flower1" /></span><span>{t('appName')}</span></Link> }

export function PublicShell({ children }) {
  const { user, logout } = useAuth(); const { t } = useI18n(); const { pathname } = useLocation()
  return (
    <>
      <header className="topbar"><div className="container topbar-in">
        <Brand />
        <div className="topbar-actions">
          <LangSwitch /><ThemeSwitcher />
          {user ? <>
            <Link className="btn btn-sm btn-primary" to={user.role === 'admin' ? '/admin' : '/app'}>{t(user.role === 'admin' ? 'admin' : 'dashboard')}</Link>
            <button className="icon-btn" aria-label={t('logout')} title={t('logout')} onClick={logout}><i className="bi bi-box-arrow-right" /></button>
          </> : <>
            {pathname !== '/login' && <Link className="btn btn-sm btn-outline-primary" to="/login">{t('login')}</Link>}
            {pathname !== '/register' && <Link className="btn btn-sm btn-primary d-none d-sm-inline-block" to="/register">{t('register')}</Link>}
          </>}
        </div>
      </div></header>
      <main key={pathname} className="page-fade">{children}</main>
    </>
  )
}

export function AppShell({ children }) {
  const { user, logout } = useAuth(); const { t } = useI18n(); const { pathname } = useLocation()
  const [unread, setUnread] = useState(0); const [open, setOpen] = useState(false)
  useEffect(() => { if (user && user.role !== 'admin') api('/dashboard').then((d) => setUnread(d.unread)).catch(() => {}) }, [user])
  useEffect(() => { setOpen(false); window.scrollTo(0, 0) }, [pathname])
  useEffect(() => { const esc = (e) => e.key === 'Escape' && setOpen(false); document.addEventListener('keydown', esc); return () => document.removeEventListener('keydown', esc) }, [])
  const items = user.role === 'admin' ? [['/admin', 'admin', 'bi-shield-check']] : [
    ['/app', 'dashboard', 'bi-speedometer2'], ['/app/fields', 'fields', 'bi-tree'], ['/app/scan', 'scan', 'bi-camera'],
    ['/app/weather', 'weather', 'bi-cloud-sun'], ['/app/history', 'history', 'bi-clock-history'], ['/app/alerts', 'alerts', 'bi-bell'],
    ['/app/guide', 'guide', 'bi-book'], ['/app/profile', 'profile', 'bi-person'],
  ]
  return (
    <div className="shell">
      <aside className={'sidebar' + (open ? ' open' : '')} id="sidebar">
        <div className="sidebar-head"><Brand /><button type="button" className="icon-btn on-dark d-lg-none" aria-label={t('close')} onClick={() => setOpen(false)}><i className="bi bi-x-lg" /></button></div>
        <nav aria-label={t('menu')}>
          {items.map(([to, k, ic]) => (
            <NavLink key={to} end={to === '/app'} to={to} className="side-link">
              <i className={'bi ' + ic} aria-hidden="true" /><span>{t(k)}</span>
              {k === 'alerts' && unread > 0 && <span className="count">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <button type="button" className="side-link as-btn mt-auto" onClick={logout}><i className="bi bi-box-arrow-right" aria-hidden="true" /><span>{t('logout')}</span></button>
      </aside>
      {open && <div className="scrim d-lg-none" onClick={() => setOpen(false)} />}
      <div className="shell-main">
        <header className="topbar"><div className="topbar-in px-3 px-lg-4">
          <button type="button" className="icon-btn d-lg-none" aria-label={t('menu')} aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen(true)}><i className="bi bi-list" /></button>
          <div className="user-chip"><i className="bi bi-person-circle" aria-hidden="true" /><span>{user.name}</span></div>
          <div className="topbar-actions"><LangSwitch /><ThemeSwitcher /></div>
        </div></header>
        <main key={pathname} className="page page-fade">{children}</main>
      </div>
    </div>
  )
}
