import { useEffect, useRef, useState, useCallback } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Chart as C, CategoryScale, LinearScale, BarController, BarElement, LineController, LineElement, PointElement, Tooltip, Legend } from 'chart.js'
import { Chart } from 'react-chartjs-2'
import { api, blobUrl, download } from '../api'
import { useI18n } from '../i18n'
import { useAuth } from '../App'
import { useChartColors, chartOptions } from '../theme/useChartColors'

// the mixed weather chart uses the generic <Chart>, which needs both controllers registered explicitly
C.register(CategoryScale, LinearScale, BarController, BarElement, LineController, LineElement, PointElement, Tooltip, Legend)

const errMsg = (t, e) => (t('e_' + e.message) !== 'e_' + e.message ? t('e_' + e.message) : t('e_default'))
export const RiskBadge = ({ level }) => { const { t } = useI18n(); return <span className={'badge-risk risk-' + (level || 'unknown')}>{t('risk_' + (level || 'unknown'))}</span> }
const Empty = ({ icon, title, help, children }) => (<div className="empty"><i className={'bi ' + icon} /><h5 className="mt-2">{title}</h5><p>{help}</p>{children}</div>)
const Loading = () => { const { t } = useI18n(); return <div className="text-muted py-4">{t('loading')}</div> }
const ErrBox = ({ msg, retry }) => { const { t } = useI18n(); return <div className="alert alert-danger d-flex justify-content-between align-items-center">{msg}{retry && <button className="btn btn-sm btn-outline-danger" onClick={retry}>{t('retry')}</button>}</div> }
function useLoad(fn, deps = []) {
  const [data, setData] = useState(null); const [err, setErr] = useState(null); const { t } = useI18n()
  const run = useCallback(() => { setErr(null); fn().then(setData).catch((e) => setErr(errMsg(t, e))) }, deps) // eslint-disable-line
  useEffect(run, [run])
  return [data, err, run, setData]
}
function SecureImg({ path, alt }) {
  const [u, setU] = useState(null)
  useEffect(() => { let x; blobUrl(path).then((v) => { x = v; setU(v) }).catch(() => {}); return () => x && URL.revokeObjectURL(x) }, [path])
  return u ? <img className="img-fit" src={u} alt={alt} /> : <div className="img-fit bg-light" style={{ height: 180 }} />
}
const fmt = (d) => new Date(d).toLocaleString()

// ---------------- Dashboard
export function Dashboard() {
  const { t } = useI18n(); const { user } = useAuth()
  const [d, err, run] = useLoad(() => api('/dashboard'))
  if (err) return <ErrBox msg={err} retry={run} />
  if (!d) return <Loading />
  const l = d.latest
  return (
    <>
      <h3 className="mb-3">{t('dashboard')} <small className="text-muted fs-6">{user.name}</small></h3>
      <div className="row g-3 mb-3">
        {[['totalFields', d.fields], ['totalScans', d.scans], ['highRiskFields', d.highRiskFields], ['unread', d.unread]].map(([k, v]) => (
          <div className="col-6 col-lg-3" key={k}><div className="panel stat"><div className="n">{v}</div><div className="l">{t(k)}</div></div></div>))}
      </div>
      <div className="row g-3">
        <div className="col-lg-7"><div className="panel h-100">
          <h5>{t('latestScan')}</h5>
          {l ? <div className="d-flex gap-3 align-items-start flex-wrap">
            <div style={{ width: 200 }}><SecureImg path={`/scans/${l._id}/image?type=annotated`} alt="" /></div>
            <div><div className="fw-semibold mb-1">{t('v_' + l.result.verdict)}</div><RiskBadge level={l.risk?.level} />
              <div className="small text-muted mt-2">{l.field?.name} · {fmt(l.createdAt)}</div>
              <Link className="btn btn-sm btn-outline-primary mt-2" to={'/app/scans/' + l._id}>{t('result')}</Link></div></div>
            : <Empty icon="bi-camera" title={t('noScans')} help={t('noScansHelp')} />}
        </div></div>
        <div className="col-lg-5"><div className="panel h-100"><h5>{t('quickActions')}</h5>
          <div className="d-grid gap-2">
            <Link className="btn btn-primary" to="/app/scan"><i className="bi bi-camera me-2" />{t('scan')}</Link>
            <Link className="btn btn-outline-primary" to="/app/fields/new"><i className="bi bi-plus-lg me-2" />{t('addField')}</Link>
            <Link className="btn btn-outline-primary" to="/app/weather"><i className="bi bi-cloud-sun me-2" />{t('weather')}</Link>
            <Link className="btn btn-outline-primary" to="/app/guide"><i className="bi bi-book me-2" />{t('advice')}</Link>
          </div>
          {d.trend.length > 0 && <div className="mt-3"><div className="small text-muted mb-1">{t('riskTrend')}</div>
            <div className="d-flex gap-1 flex-wrap">{d.trend.map((s) => <span key={s._id} title={fmt(s.createdAt)} className={'risk-' + (s.risk?.level || 'unknown')} style={{ width: 14, height: 24, borderRadius: 3 }} />)}</div></div>}
        </div></div>
      </div>
      {d.fields === 0 && <div className="panel mt-3"><Empty icon="bi-tree" title={t('noFields')} help={t('noFieldsHelp')}><Link className="btn btn-accent" to="/app/fields/new">{t('addField')}</Link></Empty></div>}
    </>
  )
}

// ---------------- Fields
export function Fields() {
  const { t } = useI18n(); const [f, err, run] = useLoad(() => api('/fields'))
  const del = async (id) => { if (confirm(t('confirmDelete'))) { await api('/fields/' + id, { method: 'DELETE' }); run() } }
  if (err) return <ErrBox msg={err} retry={run} />
  if (!f) return <Loading />
  return (
    <>
      <div className="d-flex justify-content-between mb-3"><h3>{t('fields')}</h3><Link className="btn btn-primary" to="/app/fields/new"><i className="bi bi-plus-lg me-1" />{t('addField')}</Link></div>
      {f.length === 0 ? <div className="panel"><Empty icon="bi-tree" title={t('noFields')} help={t('noFieldsHelp')} /></div> :
        <div className="row g-3">{f.map((x) => (
          <div className="col-md-6 col-lg-4" key={x._id}><div className="panel h-100">
            <h5 className="mb-1">{x.name}</h5>
            <div className="small text-muted mb-2">{[x.location?.village, x.location?.district, x.location?.state].filter(Boolean).join(', ') || '-'}</div>
            <div>{t('cropAge')}: <b>{x.crop.ageDays} {t('days')}</b></div>
            <div>{t('cropStage')}: <b>{t(x.crop.stage)}</b> <small className="text-muted">({x.crop.overridden ? t('stageManual') : t('stageAuto')})</small></div>
            <div className="mt-3 d-flex gap-2"><Link className="btn btn-sm btn-outline-primary" to={'/app/fields/' + x._id}><i className="bi bi-pencil" /></Link>
              <Link className="btn btn-sm btn-outline-primary" to={'/app/scan?field=' + x._id}><i className="bi bi-camera" /></Link>
              <button className="btn btn-sm btn-outline-danger ms-auto" aria-label={t('delete')} onClick={() => del(x._id)}><i className="bi bi-trash" /></button></div>
          </div></div>))}</div>}
    </>
  )
}

const STAGES = ['germination', 'seedling', 'vegetative', 'whorl', 'tasseling', 'silking', 'grain_development', 'maturity']
export function FieldForm() {
  const { t } = useI18n(); const nav = useNavigate(); const { id } = useParams(); const { user } = useAuth()
  const blank = { name: '', farmerName: user.name, areaAcres: '', sowingDate: '', variety: '', irrigation: 'rainfed', stageOverride: '', location: { state: 'Maharashtra', district: '', taluka: '', village: '', lat: '', lon: '' } }
  const [f, setF] = useState(id ? null : blank); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [hist, setHist] = useState({ kind: 'scouting', note: '' })
  useEffect(() => { if (id) api('/fields/' + id).then((x) => setF({ ...blank, ...x, sowingDate: x.sowingDate?.slice(0, 10), stageOverride: x.stageOverride || '', location: { ...blank.location, ...x.location } })) }, [id]) // eslint-disable-line
  if (!f) return <Loading />
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value }); const loc = (k) => (e) => setF({ ...f, location: { ...f.location, [k]: e.target.value } })
  const gps = () => navigator.geolocation?.getCurrentPosition((p) => setF({ ...f, location: { ...f.location, lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4) } }), () => setErr(t('cameraDenied')))
  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    const body = { ...f, areaAcres: f.areaAcres === '' ? undefined : +f.areaAcres, location: { ...f.location, lat: f.location.lat === '' ? undefined : +f.location.lat, lon: f.location.lon === '' ? undefined : +f.location.lon } }
    try { await api(id ? '/fields/' + id : '/fields', { method: id ? 'PATCH' : 'POST', body }); nav('/app/fields') } catch (x) { setErr(errMsg(t, x)) } finally { setBusy(false) }
  }
  const addHist = async () => { if (!hist.note) return; const r = await api(`/fields/${id}/history`, { method: 'POST', body: hist }); setF({ ...f, history: r.history }); setHist({ ...hist, note: '' }) }
  const inp = (k, label, type = 'text', req) => <div className="col-md-6"><label className="form-label">{t(label)}</label><input type={type} required={req} className="form-control" value={f[k] ?? ''} onChange={set(k)} /></div>
  return (
    <div className="row g-3">
      <form className="col-lg-8" onSubmit={submit}><div className="panel">
        <h4 className="mb-3">{id ? f.name : t('addField')}</h4>{err && <div className="alert alert-danger py-2">{err}</div>}
        <div className="row g-3">
          {inp('name', 'fieldName', 'text', true)}{inp('farmerName', 'farmerName')}
          {['state', 'district', 'taluka', 'village'].map((k) => <div className="col-md-6" key={k}><label className="form-label">{t(k === 'village' ? 'village' : k)}</label><input className="form-control" value={f.location[k] || ''} onChange={loc(k)} /></div>)}
          <div className="col-md-4"><label className="form-label">{t('lat')}</label><input type="number" step="any" min="-90" max="90" className="form-control" value={f.location.lat ?? ''} onChange={loc('lat')} /></div>
          <div className="col-md-4"><label className="form-label">{t('lon')}</label><input type="number" step="any" min="-180" max="180" className="form-control" value={f.location.lon ?? ''} onChange={loc('lon')} /></div>
          <div className="col-md-4 d-flex align-items-end"><button type="button" className="btn btn-outline-primary w-100" onClick={gps}><i className="bi bi-geo-alt me-1" />{t('useGps')}</button></div>
          <div className="col-12 small text-muted">{t('gpsNote')}</div>
          {inp('areaAcres', 'area', 'number')}{inp('sowingDate', 'sowing', 'date', true)}{inp('variety', 'variety')}
          <div className="col-md-6"><label className="form-label">{t('irrigation')}</label><select className="form-select" value={f.irrigation} onChange={set('irrigation')}>{['rainfed', 'drip', 'sprinkler', 'flood', 'other'].map((k) => <option key={k} value={k}>{t(k)}</option>)}</select></div>
          <div className="col-md-6"><label className="form-label">{t('stageOverride')}</label><select className="form-select" value={f.stageOverride} onChange={set('stageOverride')}><option value="">{t('stageAutoOpt')}</option>{STAGES.map((k) => <option key={k} value={k}>{t(k)}</option>)}</select></div>
        </div>
        <div className="mt-4 d-flex gap-2"><button className="btn btn-primary" disabled={busy}>{t('save')}</button><button type="button" className="btn btn-outline-secondary" onClick={() => nav('/app/fields')}>{t('cancel')}</button></div>
      </div></form>
      {id && <div className="col-lg-4"><div className="panel"><h5>{t('history_title')}</h5>
        <ul className="list-unstyled small">{(f.history || []).map((h, i) => <li key={i} className="mb-1"><b>{t(h.kind)}</b> · {new Date(h.date).toLocaleDateString()} · {h.note}</li>)}</ul>
        <select className="form-select form-select-sm mb-2" value={hist.kind} onChange={(e) => setHist({ ...hist, kind: e.target.value })}>{['scouting', 'infestation', 'treatment'].map((k) => <option key={k} value={k}>{t(k)}</option>)}</select>
        <input className="form-control form-control-sm mb-2" placeholder={t('note')} value={hist.note} onChange={(e) => setHist({ ...hist, note: e.target.value })} />
        <button className="btn btn-sm btn-primary" onClick={addHist}>{t('addNote')}</button></div></div>}
    </div>
  )
}

// ---------------- Scanner
export function Scanner() {
  const { t } = useI18n(); const nav = useNavigate()
  const [fields] = useLoad(() => api('/fields')); const [field, setField] = useState(new URLSearchParams(location.search).get('field') || '')
  const [file, setFile] = useState(null); const [prev, setPrev] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [over, setOver] = useState(false); const [cam, setCam] = useState(false)
  const vid = useRef(); const stream = useRef()
  const pick = (f) => { if (!f) return; setFile(f); setPrev(URL.createObjectURL(f)); setErr('') }
  const stopCam = () => { stream.current?.getTracks().forEach((x) => x.stop()); setCam(false) }
  useEffect(() => () => stream.current?.getTracks().forEach((x) => x.stop()), [])
  const openCam = async () => {
    try { stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); setCam(true); setTimeout(() => { vid.current.srcObject = stream.current }, 0) }
    catch { setErr(t('cameraDenied')) }
  }
  const snap = () => { const v = vid.current; const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); c.toBlob((b) => { pick(new File([b], 'capture.jpg', { type: 'image/jpeg' })); stopCam() }, 'image/jpeg', 0.92) }
  const go = async () => {
    setBusy(true); setErr(''); const fd = new FormData(); fd.append('image', file); if (field) fd.append('fieldId', field)
    try { const s = await api('/scans', { method: 'POST', form: fd }); nav('/app/scans/' + s._id) } catch (x) { setErr(errMsg(t, x)) } finally { setBusy(false) }
  }
  return (
    <div className="row g-3 justify-content-center"><div className="col-lg-8"><div className="panel">
      <h3>{t('scan')}</h3>{err && <div className="alert alert-danger py-2">{err}</div>}
      <label className="form-label">{t('chooseField')}</label>
      <select className="form-select mb-1" value={field} onChange={(e) => setField(e.target.value)}><option value="">-</option>{(fields || []).map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}</select>
      {!field && <div className="small text-muted mb-3">{t('noFieldScan')}</div>}
      {cam ? <div className="mt-3"><video ref={vid} autoPlay playsInline muted className="img-fit" /><div className="mt-2 d-flex gap-2"><button className="btn btn-accent" onClick={snap}><i className="bi bi-camera me-1" />{t('capture')}</button><button className="btn btn-outline-secondary" onClick={stopCam}>{t('stopCamera')}</button></div></div> :
        <label className={'dropzone d-block mt-3' + (over ? ' over' : '')} onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]) }}>
          <i className="bi bi-cloud-arrow-up fs-1" /><div>{t('upload')}</div>
          <input type="file" hidden accept=".jpg,.jpeg,.png,.webp,image/*" onChange={(e) => pick(e.target.files[0])} />
        </label>}
      {prev && !cam && <img src={prev} className="img-fit mt-3" alt="" style={{ maxHeight: 360, objectFit: 'contain' }} />}
      <div className="small text-muted mt-2">{t('photoTips')}</div>
      <div className="mt-3 d-flex gap-2 flex-wrap">
        {!cam && <button className="btn btn-outline-primary" onClick={openCam}><i className="bi bi-camera-video me-1" />{t('openCamera')}</button>}
        <button className="btn btn-primary ms-auto" disabled={!file || busy} onClick={go}>{busy ? <><span className="spinner-border spinner-border-sm me-2" />{t('analysing')}</> : t('analyse')}</button>
      </div>
    </div></div></div>
  )
}

// ---------------- Scan result
export function ScanResult() {
  const { t, lang } = useI18n(); const { id } = useParams(); const [s, err, run] = useLoad(() => api('/scans/' + id), [id]); const [adv] = useLoad(() => api('/advisory')); const [sent, setSent] = useState(false)
  if (err) return <ErrBox msg={err} retry={run} />
  if (!s) return <Loading />
  const r = s.result; const sv = s.suitability
  const fb = async () => { await api(`/scans/${id}/feedback`, { method: 'POST', body: { note: 'user_reported_wrong' } }); setSent(true) }
  return (
    <>
      <div className="d-flex flex-wrap justify-content-between gap-2 mb-3"><h3>{t('result')}</h3>
        <div className="d-flex gap-2"><button className="btn btn-primary btn-sm" onClick={() => download(`/reports/${id}.pdf?lang=en`, 'report-en.pdf')}><i className="bi bi-file-pdf me-1" />PDF (English)</button>
          <button className="btn btn-outline-primary btn-sm" onClick={() => download(`/reports/${id}.pdf?lang=mr`, 'report-mr.pdf')}><i className="bi bi-file-pdf me-1" />{t('download_pdf_mr')}</button></div></div>
      <div className="row g-3">
        <div className="col-lg-7"><div className="panel"><div className="row g-2">
          <div className="col-6"><div className="small text-muted mb-1">{t('original')}</div><SecureImg path={`/scans/${id}/image`} alt={t('original')} /></div>
          <div className="col-6"><div className="small text-muted mb-1">{t('annotated')}</div><SecureImg path={`/scans/${id}/image?type=annotated`} alt={t('annotated')} /></div></div>
          {r.detections.length > 0 && <table className="table table-sm mt-3 mb-0"><thead><tr><th>#</th><th>{t('annotated')}</th><th>{t('confidence')}</th></tr></thead>
            <tbody>{r.detections.map((d, i) => <tr key={i}><td>{i + 1}</td><td>{d.class}</td><td>{(d.confidence * 100).toFixed(0)}%</td></tr>)}</tbody></table>}</div></div>
        <div className="col-lg-5 d-grid gap-3 align-content-start">
          <div className="panel"><div className="small text-muted">{t('currentDetection')}</div><h5 className="mb-1">{t('v_' + r.verdict)}</h5>
            {r.verdict === 'no_visible_signs' && <div className="small text-muted mb-2">{t('v_no_visible_signs_note')}</div>}
            <table className="table table-sm mb-0"><tbody>
              <tr><td>{t('larvae')}</td><td><b>{r.larva_count}</b></td></tr>
              <tr><td>{t('frass')}</td><td>{r.frass_detected ? t('yes') : t('no')}</td></tr>
              <tr><td>{t('damagePattern')}</td><td>{r.damage_detected ? t('yes') : t('no')}</td></tr>
              <tr><td>{t('quality')}</td><td>{r.quality.ok ? t('good') : r.quality.issues.map((i) => t('issue_' + i)).join(', ')}</td></tr>
              <tr><td>{t('damagePct')}</td><td className="small text-muted">{t('damageNA')}</td></tr>
              <tr><td>{t('processing')}</td><td>{r.processing_ms} ms</td></tr>
              <tr><td>{t('model')}</td><td className="small">{r.model_version}</td></tr></tbody></table></div>
          <div className="panel"><div className="small text-muted">{t('combined')}</div><RiskBadge level={s.risk?.level} />
            <ul className="small mt-2 mb-0">{(s.risk?.reasons || []).map((x) => <li key={x}>{t('r_' + x)}</li>)}</ul>
            <hr /><div className="small text-muted">{t('forecast')} - {t('suitabilityTitle')}</div>
            {sv && sv.level !== 'unknown' ? <><b>{t('risk_' + sv.level)}</b><div className="small text-muted">{t('suitabilityNote')}</div></> : <div className="small text-muted">{t('r_missing_input')}</div>}</div>
          <div className="panel"><h6>{t('recommended')}</h6>{adv && <ul className="mb-2">{adv.risk[s.risk?.level || 'unknown'][lang].map((a, i) => <li key={i}>{a}</li>)}</ul>}
            <div className="small text-muted">{t('disclaimer')}</div>
            <button className="btn btn-sm btn-outline-secondary mt-2" disabled={sent} onClick={fb}>{sent ? t('feedbackSent') : t('wrongResult')}</button></div>
        </div></div>
    </>
  )
}

// ---------------- History
export function History() {
  const { t } = useI18n(); const [s, err, run] = useLoad(() => api('/scans'))
  if (err) return <ErrBox msg={err} retry={run} />
  if (!s) return <Loading />
  return (
    <>
      <div className="d-flex justify-content-between mb-3"><h3>{t('history')}</h3><button className="btn btn-outline-primary btn-sm" onClick={() => download('/scans.csv', 'scans.csv')}><i className="bi bi-filetype-csv me-1" />{t('exportCsv')}</button></div>
      {s.length === 0 ? <div className="panel"><Empty icon="bi-clock-history" title={t('noScans')} help={t('noScansHelp')}><Link to="/app/scan" className="btn btn-accent">{t('scan')}</Link></Empty></div> :
        <div className="panel table-responsive"><table className="table table-stack align-middle mb-0"><thead><tr><th>{t('date')}</th><th>{t('filterField')}</th><th>{t('result')}</th><th>{t('combined')}</th><th /></tr></thead>
          <tbody>{s.map((x) => <tr key={x._id}><td data-label={t('date')}>{fmt(x.createdAt)}</td><td data-label={t('filterField')}>{x.field?.name || '-'}</td><td data-label={t('result')}>{t('v_' + x.result.verdict)}</td><td data-label={t('combined')}><RiskBadge level={x.risk?.level} /></td><td><Link to={'/app/scans/' + x._id}>{t('result')}</Link></td></tr>)}</tbody></table></div>}
    </>
  )
}

// ---------------- Weather / outlook
export function Weather() {
  const { t } = useI18n(); const c = useChartColors(); const [fields] = useLoad(() => api('/fields')); const [fid, setFid] = useState(''); const [p, setP] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)
  useEffect(() => { if (fields?.length && !fid) setFid(fields[0]._id) }, [fields]) // eslint-disable-line
  const load = useCallback(() => { if (!fid) return; setBusy(true); setErr(''); setP(null); api(`/fields/${fid}/prediction`).then(setP).catch((e) => setErr(errMsg(t, e))).finally(() => setBusy(false)) }, [fid]) // eslint-disable-line
  useEffect(load, [load])
  if (!fields) return <Loading />
  if (!fields.length) return <div className="panel"><Empty icon="bi-cloud-sun" title={t('noFields')} help={t('noFieldsHelp')}><Link className="btn btn-accent" to="/app/fields/new">{t('addField')}</Link></Empty></div>
  const w = p?.weather; const d = w?.daily
  return (
    <>
      <div className="d-flex flex-wrap gap-2 justify-content-between mb-3"><h3>{t('weather')}</h3>
        <select className="form-select w-auto" value={fid} onChange={(e) => setFid(e.target.value)}>{fields.map((f) => <option key={f._id} value={f._id}>{f.name}</option>)}</select></div>
      {busy && <Loading />}{err && <ErrBox msg={err} retry={load} />}
      {p && !w && <div className="alert alert-warning">{p.error === 'no_location' ? t('noLocation') : t('weatherFail')}</div>}
      {w && <>
        <div className="row g-3 mb-3">
          {[['temperature', w.current.temperature_2m + ' °C'], ['humidity', w.current.relative_humidity_2m + ' %'], ['rainfall', w.current.precipitation + ' mm'], ['wind', w.current.wind_speed_10m + ' km/h']].map(([k, v]) => <div className="col-6 col-lg-3" key={k}><div className="panel stat"><div className="n">{v}</div><div className="l">{t(k)}</div></div></div>)}</div>
        <div className="small text-muted mb-2">{t('source')}: {w.source} · {t('updated')}: {w.fetched_at}{w.cached && ' · ' + t('cachedData')}</div>
        <div className="panel mb-3"><h5>{t('forecast7')}</h5>
          <div className="chart-box"><Chart type="bar" data={{ labels: d.time.map((x) => x.slice(5)), datasets: [
            { type: 'line', label: t('maxT') + ' °C', data: d.temperature_2m_max, borderColor: c.danger, backgroundColor: c.danger, yAxisID: 'y' },
            { type: 'line', label: t('minT') + ' °C', data: d.temperature_2m_min, borderColor: c.primary, backgroundColor: c.primary, yAxisID: 'y' },
            { type: 'bar', label: t('rainfall') + ' mm', data: d.precipitation_sum, backgroundColor: c.bar, yAxisID: 'y1' }] }}
            options={chartOptions(c, { x: {}, y: { title: { display: true, text: '°C' } }, y1: { position: 'right', beginAtZero: true, suggestedMax: 5, grid: { drawOnChartArea: false }, title: { display: true, text: 'mm' } } })} /></div></div>
        <div className="day-grid mb-3">{d.time.map((x, i) => <div className="panel text-center p-2 small" key={x}><b>{x.slice(5)}</b><div>{d.temperature_2m_max[i]}° / {d.temperature_2m_min[i]}°</div><div>{d.precipitation_sum[i]} mm ({d.precipitation_probability_max[i] ?? '-'}%)</div></div>)}</div>
        {p.suitability && <div className="panel"><h5>{t('forecast')} - {t('suitabilityTitle')}</h5><RiskBadge level={p.suitability.level} />
          <div className="mt-2">{t('cropStage')}: <b>{t(p.crop.stage)}</b> · {t('cropAge')}: <b>{p.crop.ageDays} {t('days')}</b> · {t('gdd')}: <b>{p.suitability.weekly_gdd}</b> (base {p.suitability.gdd_base_c} °C)</div>
          <div className="small text-muted mt-2">{t('suitabilityNote')}</div></div>}
      </>}
    </>
  )
}

// ---------------- Alerts
export function Alerts() {
  const { t } = useI18n(); const [n, err, run, setN] = useLoad(() => api('/notifications'))
  useEffect(() => { const i = setInterval(() => api('/notifications').then((x) => { setN((old) => { x.filter((a) => !a.read && !(old || []).some((o) => o._id === a._id)).forEach((a) => { try { if (Notification.permission === 'granted') new Notification(t('a_' + a.type)) } catch {} }); return x }) }).catch(() => {}), 60000); return () => clearInterval(i) }, []) // eslint-disable-line
  const enable = () => { try { Notification.requestPermission() } catch {} }
  const mark = async () => { await api('/notifications/read', { method: 'POST', body: {} }); run() }
  if (err) return <ErrBox msg={err} retry={run} />
  if (!n) return <Loading />
  return (
    <>
      <div className="d-flex flex-wrap justify-content-between gap-2 mb-3"><h3>{t('alerts')}</h3>
        <div className="d-flex gap-2">{'Notification' in window && Notification.permission === 'default' && <button className="btn btn-outline-primary btn-sm" onClick={enable}>{t('enableBrowser')}</button>}<button className="btn btn-outline-secondary btn-sm" onClick={mark}>{t('markRead')}</button></div></div>
      {n.length === 0 ? <div className="panel"><Empty icon="bi-bell" title={t('noAlerts')} help="" /></div> :
        <div className="list-group">{n.map((a) => <div key={a._id} className={'list-group-item d-flex gap-3 ' + (a.read ? '' : 'border-start border-4 border-warning')}>
          <i className={'bi fs-5 ' + (a.severity === 'critical' ? 'bi-exclamation-octagon text-danger' : a.severity === 'warning' ? 'bi-exclamation-triangle text-warning' : 'bi-info-circle text-primary')} />
          <div><div className="fw-semibold">{t('a_' + a.type)}</div><div className="small text-muted">{a.params?.field && t('in_field') + ': ' + a.params.field + ' · '}{fmt(a.createdAt)}</div></div></div>)}</div>}
    </>
  )
}

// ---------------- Guide / advisory
export function Guide() {
  const { t, lang } = useI18n(); const [a, err, run] = useLoad(() => api('/advisory'))
  if (err) return <ErrBox msg={err} retry={run} />
  if (!a) return <Loading />
  return (
    <>
      <h3 className="mb-3">{t('guide')}</h3>
      <div className="row g-3 mb-4">{a.education.map((e) => <div className="col-md-6" key={e.id}><div className="panel h-100"><h5>{e.title[lang]}</h5><p className="mb-0">{e.body[lang]}</p></div></div>)}</div>
      <h4 className="mb-3">{t('advice')}</h4>
      <div className="row g-3">{['low', 'medium', 'high'].map((k) => <div className="col-md-4" key={k}><div className="panel h-100"><RiskBadge level={k} /><ul className="mt-2 mb-0">{a.risk[k][lang].map((x, i) => <li key={i}>{x}</li>)}</ul></div></div>)}</div>
      <p className="small text-muted mt-3">{t('disclaimer')}</p>
    </>
  )
}

// ---------------- Profile
export function Profile() {
  const { t, setLang } = useI18n(); const { user, setUser } = useAuth(); const [f, setF] = useState({ name: user.name, phone: user.phone || '', language: user.language, browserNotify: user.prefs?.browserNotify ?? true }); const [ok, setOk] = useState(false)
  const save = async (e) => { e.preventDefault(); const d = await api('/auth/me', { method: 'PATCH', body: { name: f.name, phone: f.phone, language: f.language, prefs: { browserNotify: f.browserNotify } } }); setUser(d.user); setLang(f.language); setOk(true) }
  return (
    <form className="panel mx-auto" style={{ maxWidth: 520 }} onSubmit={save}><h4>{t('profile')}</h4>
      <div className="mb-3"><label className="form-label">{t('name')}</label><input className="form-control" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></div>
      <div className="mb-3"><label className="form-label">{t('email')}</label><input className="form-control" value={user.email} disabled /></div>
      <div className="mb-3"><label className="form-label">{t('phone')}</label><input className="form-control" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
      <div className="mb-3"><label className="form-label">{t('language')}</label><select className="form-select" value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}><option value="en">English</option><option value="mr">मराठी</option></select></div>
      <div className="form-check mb-3"><input id="bn" type="checkbox" className="form-check-input" checked={f.browserNotify} onChange={(e) => setF({ ...f, browserNotify: e.target.checked })} /><label htmlFor="bn" className="form-check-label">{t('enableBrowser')}</label></div>
      <button className="btn btn-primary">{t('save')}</button>{ok && <span className="text-success ms-3"><i className="bi bi-check-lg" /></span>}
    </form>
  )
}
