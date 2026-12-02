import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { useAuth } from '../App'

export function Landing() {
  const { t } = useI18n(); const { user } = useAuth()
  return (
    <>
      <section className="hero">
        <div className="container">
          <div className="col-lg-7">
            <p className="text-uppercase small mb-2" style={{ color: 'var(--maize)', letterSpacing: '.08em' }}>Spodoptera frugiperda · {t('faw')}</p>
            <h1 className="mb-3">{t('tagline')}</h1>
            <p className="lead mb-4">{t('heroSub')}</p>
            <Link className="btn btn-accent btn-lg" to={user ? '/app' : '/register'}>{t('getStarted')}</Link>
          </div>
        </div>
      </section>
      <section className="container py-5">
        <div className="row g-4">
          {[['bi-tree', 'how1'], ['bi-camera', 'how2'], ['bi-clipboard-check', 'how3']].map(([ic, k], i) => (
            <div className="col-md-4" key={k}><div className="panel h-100"><i className={'bi ' + ic + ' fs-3'} style={{ color: 'var(--green-2)' }} /><h5 className="mt-2">{i + 1}. {t(k)}</h5></div></div>
          ))}
        </div>
        <p className="text-muted small mt-4 mb-0"><i className="bi bi-info-circle me-1" />{t('limits')}</p>
      </section>
    </>
  )
}

function AuthForm({ mode }) {
  const { t, lang } = useI18n(); const { login } = useAuth()
  const [f, setF] = useState({ name: '', email: '', password: '', phone: '' }); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { const d = await api('/auth/' + mode, { method: 'POST', body: { ...f, language: lang } }); login(d.token, d.user) }
    catch (x) { setErr(t('e_' + x.message) === 'e_' + x.message ? t('e_default') : t('e_' + x.message)) } finally { setBusy(false) }
  }
  return (
    <div className="container py-5" style={{ maxWidth: 440 }}>
      <form className="panel" onSubmit={submit}>
        <h4 className="mb-3">{t(mode)}</h4>
        {err && <div className="alert alert-danger py-2" role="alert">{err}</div>}
        {mode === 'register' && <div className="mb-3"><label className="form-label">{t('name')}</label><input className="form-control" required value={f.name} onChange={set('name')} /></div>}
        <div className="mb-3"><label className="form-label">{t('email')}</label><input type="email" className="form-control" required value={f.email} onChange={set('email')} /></div>
        <div className="mb-3"><label className="form-label">{t('password')}</label><input type="password" minLength={mode === 'register' ? 8 : 1} className="form-control" required value={f.password} onChange={set('password')} /></div>
        {mode === 'register' && <div className="mb-3"><label className="form-label">{t('phone')}</label><input className="form-control" value={f.phone} onChange={set('phone')} /></div>}
        <button className="btn btn-primary w-100" disabled={busy}>{busy ? t('loading') : t(mode)}</button>
        <div className="small text-center mt-3">{mode === 'login' ? <Link to="/register">{t('register')}</Link> : <Link to="/login">{t('login')}</Link>}</div>
      </form>
    </div>
  )
}
export const Login = () => <AuthForm mode="login" />
export const Register = () => <AuthForm mode="register" />
