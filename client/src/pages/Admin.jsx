import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Chart as C, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js'
import { Bar } from 'react-chartjs-2'
import { api } from '../api'
import { useI18n } from '../i18n'
import { RiskBadge } from './Farmer'
import { useChartColors, chartOptions } from '../theme/useChartColors'

C.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)
const TABS = [['overview', 'adminOverview'], ['users', 'users'], ['review', 'review'], ['regional', 'regional'], ['settings', 'settings'], ['system', 'system']]

function useData(path, deps = []) {
  const [d, setD] = useState(null); const [err, setErr] = useState(false)
  const run = () => { setErr(false); api(path).then(setD).catch(() => setErr(true)) }
  useEffect(run, deps) // eslint-disable-line
  return [d, err, run]
}

export function Admin() {
  const { t } = useI18n(); const [tab, setTab] = useState('overview')
  return (
    <div className="row g-3">
      <div className="col-lg-3"><div className="panel d-grid gap-1 p-2">{TABS.map(([k, l]) => <a href="#" key={k} className={'sidebar-link' + (tab === k ? ' active' : '')} onClick={(e) => { e.preventDefault(); setTab(k) }}>{t(l)}</a>)}</div></div>
      <div className="col-lg-9">{{ overview: <Overview />, users: <Users />, review: <Review />, regional: <Regional />, settings: <Settings />, system: <System /> }[tab]}</div>
    </div>
  )
}
const Wait = ({ d, err, children }) => { const { t } = useI18n(); return err ? <div className="alert alert-danger">{t('e_default')}</div> : !d ? <div className="text-muted">{t('loading')}</div> : children }

function Overview() {
  const { t } = useI18n(); const [d, err] = useData('/admin/overview')
  return <Wait d={d} err={err}><div className="row g-3">{[['users', d?.users], ['totalFields', d?.fields], ['totalScans', d?.scans], ['flagged', d?.flagged]].map(([k, v]) => <div className="col-6 col-md-3" key={k}><div className="panel stat"><div className="n">{v}</div><div className="l">{t(k)}</div></div></div>)}</div></Wait>
}
function Users() {
  const { t } = useI18n(); const [d, err, run] = useData('/admin/users')
  const toggle = async (u) => { await api('/admin/users/' + u._id, { method: 'PATCH', body: { active: !u.active } }); run() }
  return <Wait d={d} err={err}><div className="panel table-responsive"><table className="table align-middle mb-0"><thead><tr><th>{t('name')}</th><th>{t('email')}</th><th>Role</th><th>{t('status')}</th><th /></tr></thead>
    <tbody>{d?.map((u) => <tr key={u._id}><td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.active ? t('active') : '-'}</td><td>{u.role !== 'admin' && <button className="btn btn-sm btn-outline-secondary" onClick={() => toggle(u)}>{u.active ? t('disable') : t('enable')}</button>}</td></tr>)}</tbody></table></div></Wait>
}
function Review() {
  const { t } = useI18n(); const [d, err, run] = useData('/admin/scans?status=flagged')
  const set = async (id, status) => { await api(`/admin/scans/${id}/review`, { method: 'PATCH', body: { status } }); run() }
  return <Wait d={d} err={err}><div className="panel table-responsive"><h5>{t('review')}</h5>{d?.length === 0 ? <div className="text-muted">-</div> : <table className="table align-middle mb-0"><tbody>
    {d?.map((s) => <tr key={s._id}><td>{new Date(s.createdAt).toLocaleString()}<div className="small text-muted">{s.owner?.name} · {s.field?.name}</div></td><td>{t('v_' + s.result.verdict)}</td><td><RiskBadge level={s.risk?.level} /></td>
      <td className="text-nowrap"><Link className="btn btn-sm btn-outline-primary me-1" to={'/app/scans/' + s._id}>{t('result')}</Link><button className="btn btn-sm btn-outline-success me-1" onClick={() => set(s._id, 'confirmed')}>{t('confirm')}</button><button className="btn btn-sm btn-outline-warning" onClick={() => set(s._id, 'corrected')}>OK</button></td></tr>)}</tbody></table>}</div></Wait>
}
function Regional() {
  const { t } = useI18n(); const c = useChartColors(); const [d, err] = useData('/admin/regional')
  return <Wait d={d} err={err}><div className="panel"><h5>{t('regional')}</h5><p className="small text-muted">{t('noObs')}</p>
    {d?.length ? <><div className="chart-box"><Bar options={chartOptions(c, { x: {}, y: { beginAtZero: true } })} data={{ labels: d.map((x) => x._id.district || '-'), datasets: [{ label: t('obs'), data: d.map((x) => x.observations), backgroundColor: c.bar }, { label: t('suspected'), data: d.map((x) => x.suspected), backgroundColor: c.accent }, { label: t('larvaCount'), data: d.map((x) => x.larva), backgroundColor: c.danger }] }} /></div>
      </> : <div className="text-muted">-</div>}</div></Wait>
}
function Settings() {
  const { t } = useI18n(); const [d, err] = useData('/admin/settings'); const [th, setTh] = useState(null); const [ok, setOk] = useState(false)
  useEffect(() => { if (d) setTh(d.thresholds) }, [d])
  const save = async () => { await api('/admin/settings/thresholds', { method: 'PUT', body: { value: { highProb: +th.highProb, medProb: +th.medProb } } }); setOk(true) }
  return <Wait d={th} err={err}><div className="panel"><h5>{t('thresholds')}</h5><div className="row g-3">
    {[['highProb', 'risk_high'], ['medProb', 'risk_medium']].map(([k, l]) => <div className="col-md-6" key={k}><label className="form-label">{t(l)} (0-1)</label><input type="number" step="0.05" min="0" max="1" className="form-control" value={th?.[k]} onChange={(e) => setTh({ ...th, [k]: e.target.value })} /></div>)}</div>
    <button className="btn btn-primary mt-3" onClick={save}>{t('save')}</button>{ok && <span className="text-success ms-2"><i className="bi bi-check-lg" /></span>}</div></Wait>
}
function System() {
  const { t } = useI18n(); const [d, err] = useData('/admin/system')
  return <Wait d={d} err={err}><div className="d-grid gap-3"><div className="panel"><h5>{t('mlService')}</h5><span className={'badge ' + (d?.ml.status === 'ok' ? 'bg-success' : 'bg-danger')}>{d?.ml.status}</span> <span className="small ms-2">{d?.ml.model}</span></div>
    <div className="panel"><h5>{t('modelCard')}</h5><pre className="small" style={{ whiteSpace: 'pre-wrap', maxHeight: 320, overflow: 'auto' }}>{d?.modelCard}</pre></div>
    <div className="panel"><h5>{t('errorLogs')}</h5>{d?.logs.length ? <ul className="small mb-0">{d.logs.map((l) => <li key={l._id}>{new Date(l.createdAt).toLocaleString()} [{l.level}] {l.message}</li>)}</ul> : '-'}</div></div></Wait>
}
