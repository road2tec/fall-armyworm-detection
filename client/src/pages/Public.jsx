import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useI18n } from '../i18n'
import { useAuth } from '../App'
import CropScanArt from '../components/CropScanArt'
import { useReveal } from '../components/useReveal'

const FEATURES = [['bi-camera', 'f1'], ['bi-cloud-sun', 'f2'], ['bi-bell', 'f3'], ['bi-journal-text', 'f4'], ['bi-file-earmark-pdf', 'f5'], ['bi-translate', 'f6']]
const STEPS = [['bi-tree', 'how1', 's1d'], ['bi-camera', 'how2', 's2d'], ['bi-clipboard-check', 'how3', 's3d'], ['bi-arrow-repeat', 'how4', 's4d']]
const BENEFITS = [['bi-alarm', 'b1'], ['bi-patch-question', 'b2'], ['bi-list-check', 'b3'], ['bi-phone', 'b4']]

const Head = ({ title, sub }) => <div className="section-head reveal"><h2>{title}</h2>{sub && <p>{sub}</p>}</div>

export function Landing() {
  const { t } = useI18n(); const { user } = useAuth(); const ref = useReveal()
  const start = user ? (user.role === 'admin' ? '/admin' : '/app') : '/register'
  return (
    <div ref={ref}>
      <section className="hero">
        <span className="blob b1" /><span className="blob b2" /><span className="blob b3" />
        <div className="container position-relative">
          <div className="row g-4 align-items-center">
            <div className="col-lg-7 min-w-0 fade-up">
              <span className="glass-badge"><i className="bi bi-shield-check" aria-hidden="true" /> {t('heroBadge')}</span>
              <h1>{t('tagline')}</h1>
              <p className="lead">{t('heroSub')}</p>
              <div className="d-flex flex-wrap gap-2">
                <Link className="btn btn-accent btn-lg" to={start}>{t('getStarted')} <i className="bi bi-arrow-right" aria-hidden="true" /></Link>
                <a className="btn btn-glass btn-lg" href="#how">{t('seeHow')}</a>
              </div>
              <p className="hero-sci"><em>Spodoptera frugiperda</em> · {t('faw')}</p>
            </div>
            <div className="col-lg-5 min-w-0 fade-up delay"><CropScanArt label={t('artLabel')} /></div>
          </div>
        </div>
      </section>

      <section className="section"><div className="container">
        <Head title={t('featTitle')} sub={t('featSub')} />
        <div className="auto-grid">
          {FEATURES.map(([ic, k]) => <article className="panel lift reveal" key={k}><span className="icon-tile"><i className={'bi ' + ic} aria-hidden="true" /></span><h3 className="h5">{t(k + 't')}</h3><p className="mb-0 text-muted">{t(k + 'd')}</p></article>)}
        </div>
      </div></section>

      <section className="section tinted" id="how"><div className="container">
        <Head title={t('stepsTitle')} />
        <ol className="timeline">
          {STEPS.map(([ic, k, d]) => <li className="reveal" key={k}><span className="icon-tile round"><i className={'bi ' + ic} aria-hidden="true" /></span><h3 className="h6">{t(k)}</h3><p className="mb-0 text-muted small">{t(d)}</p></li>)}
        </ol>
      </div></section>

      <section className="section"><div className="container">
        <Head title={t('benTitle')} />
        <div className="auto-grid narrow">
          {BENEFITS.map(([ic, k]) => <div className="benefit reveal" key={k}><i className={'bi ' + ic} aria-hidden="true" /><div><h3 className="h6 mb-1">{t(k + 't')}</h3><p className="mb-0 text-muted small">{t(k + 'd')}</p></div></div>)}
        </div>
      </div></section>

      <section className="section tinted"><div className="container">
        <Head title={t('safeTitle')} />
        <div className="auto-grid wide">
          <div className="panel reveal"><ul className="check-list">{['safe1', 'safe2'].map((k) => <li key={k}><i className="bi bi-lock" aria-hidden="true" />{t(k)}</li>)}</ul></div>
          <div className="panel reveal"><ul className="check-list warn">{['lim1', 'lim2', 'limits'].map((k) => <li key={k}><i className="bi bi-exclamation-triangle" aria-hidden="true" />{t(k)}</li>)}</ul></div>
        </div>
      </div></section>

      <section className="section"><div className="container"><div className="cta reveal">
        <div className="min-w-0"><h2>{t('ctaTitle')}</h2><p className="mb-0">{t('ctaText')}</p></div>
        <Link className="btn btn-accent btn-lg" to={start}>{t('getStarted')}</Link>
      </div></div></section>

      <footer className="footer"><div className="container"><div className="row g-3">
        <div className="col-md-8 min-w-0"><strong>{t('appName')}</strong><p className="small mb-0 mt-1">{t('footAbout')}</p><p className="small mb-0 mt-1">{t('disclaimer')}</p></div>
        <nav className="col-md-4 min-w-0 small" aria-label={t('footLinks')}><strong>{t('footLinks')}</strong>
          <div className="d-flex flex-column mt-1"><Link to="/login">{t('login')}</Link><Link to="/register">{t('register')}</Link><a href="#how">{t('stepsTitle')}</a></div></nav>
      </div></div></footer>
    </div>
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
  const field = (k, label, props) => <div className="mb-3"><label className="form-label" htmlFor={'auth-' + k}>{t(label)}</label><input id={'auth-' + k} className="form-control" value={f[k]} onChange={set(k)} {...props} /></div>
  return (
    <div className="container auth-wrap"><div className="auth-card">
      <div className="auth-brand">
        <span className="blob b1" /><span className="blob b2" />
        <div className="position-relative"><h2>{t('authTitle')}</h2><p className="mb-0">{t('authText')}</p></div>
        <div className="position-relative auth-art"><CropScanArt label={t('artLabel')} /></div>
      </div>
      <form className="auth-form" onSubmit={submit}>
        <h1 className="h3 mb-3">{t(mode)}</h1>
        {err && <div className="alert alert-danger py-2" role="alert">{err}</div>}
        {mode === 'register' && field('name', 'name', { required: true, autoComplete: 'name' })}
        {field('email', 'email', { type: 'email', required: true, autoComplete: 'email' })}
        {field('password', 'password', { type: 'password', required: true, minLength: mode === 'register' ? 8 : 1, autoComplete: mode === 'register' ? 'new-password' : 'current-password' })}
        {mode === 'register' && field('phone', 'phone', { autoComplete: 'tel' })}
        <button className="btn btn-primary w-100" disabled={busy}>{busy ? t('loading') : t(mode)}</button>
        <div className="small text-center mt-3">{mode === 'login' ? <Link to="/register">{t('register')}</Link> : <Link to="/login">{t('login')}</Link>}</div>
      </form>
    </div></div>
  )
}
export const Login = () => <AuthForm key="login" mode="login" />
export const Register = () => <AuthForm key="register" mode="register" />
