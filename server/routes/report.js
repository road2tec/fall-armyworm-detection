const router = require('express').Router();
const PDFDocument = require('pdfkit');
const path = require('path');
const crypto = require('crypto');
const { Scan } = require('../models');
const { auth } = require('../middleware/auth');
const advisory = require('../data/advisory.json');

const UP = path.join(__dirname, '..', 'uploads');
const LOCAL_FONT = path.join(__dirname, '..', 'assets', 'fonts', 'Nirmala.ttc');
// The font is not committed (Microsoft licence); fall back to the copy shipped with Windows.
const FONT = require('fs').existsSync(LOCAL_FONT) ? LOCAL_FONT : 'C:\\Windows\\Fonts\\Nirmala.ttc';
const T = {
  en: { title: 'Fall Armyworm Crop Analysis Report', id: 'Report ID', farmer: 'Farmer', field: 'Field', loc: 'Location', sow: 'Sowing date', age: 'Crop age (days)', stage: 'Crop stage', when: 'Analysis time', orig: 'Original photograph', ann: 'Annotated detection', det: 'Detection', larvae: 'Visible larvae', frass: 'Frass detected', dmg: 'Damage pattern detected', dmgpct: 'Leaf damage percentage', na: 'Not available (no validated segmentation)', yes: 'Yes', no: 'No', wx: 'Current weather', sev: 'Seven-day outlook', sevNote: 'Environmental suitability index (rule-based fallback, not a probability)', risk: 'Combined risk', actions: 'Recommended actions', model: 'Model', lim: 'Limitations', limText: 'AI results are decision support, not a diagnosis. Absence of detections does not prove a plant is healthy. Damage percentage is unavailable. Seven-day outlook is a rule-based index. Chemical treatment must follow locally approved labels and expert advice.', temp: 'Temperature', rh: 'Humidity', rain: 'Rain', source: 'Source',
    verdict: { faw_larva_detected: 'Fall Armyworm larva detected', suspected_faw_infestation: 'Suspected Fall Armyworm infestation', leaf_damage_cause_uncertain: 'Leaf damage detected - cause uncertain', no_visible_signs: 'No visible signs found by the model', unsupported_image: 'Unsupported image', image_quality_insufficient: 'Image quality insufficient', uncertain_more_photos_needed: 'Uncertain - additional photographs required' },
    level: { low: 'Low risk', medium: 'Medium risk', high: 'High risk', unknown: 'Insufficient evidence' } },
  mr: { title: 'लष्करी अळी पीक विश्लेषण अहवाल', id: 'अहवाल क्रमांक', farmer: 'शेतकरी', field: 'शेत', loc: 'ठिकाण', sow: 'पेरणी दिनांक', age: 'पिकाचे वय (दिवस)', stage: 'पिकाची अवस्था', when: 'विश्लेषण वेळ', orig: 'मूळ फोटो', ann: 'ओळख चिन्हांकित फोटो', det: 'ओळख', larvae: 'दिसणाऱ्या अळ्या', frass: 'विष्ठा (frass) आढळली', dmg: 'नुकसानीचा नमुना आढळला', dmgpct: 'पानांच्या नुकसानीची टक्केवारी', na: 'उपलब्ध नाही', yes: 'होय', no: 'नाही', wx: 'सध्याचे हवामान', sev: 'पुढील सात दिवसांचा अंदाज', sevNote: 'पर्यावरणीय अनुकूलता निर्देशांक (नियमांवर आधारित, संभाव्यता नव्हे)', risk: 'एकत्रित धोका', actions: 'शिफारस केलेल्या कृती', model: 'मॉडेल', lim: 'मर्यादा', limText: 'एआय निकाल हा निर्णयासाठी मदत आहे, निदान नव्हे. काही आढळले नाही म्हणजे पीक निरोगी आहे असे नाही. नुकसानीची टक्केवारी उपलब्ध नाही. रासायनिक उपाय केवळ स्थानिक मान्यताप्राप्त लेबल व तज्ज्ञ सल्ल्यानुसार करा.', temp: 'तापमान', rh: 'आर्द्रता', rain: 'पाऊस', source: 'स्रोत',
    verdict: { faw_larva_detected: 'लष्करी अळी आढळली', suspected_faw_infestation: 'लष्करी अळीच्या प्रादुर्भावाचा संशय', leaf_damage_cause_uncertain: 'पानांचे नुकसान आढळले - कारण अनिश्चित', no_visible_signs: 'मॉडेलला कोणतीही चिन्हे आढळली नाहीत', unsupported_image: 'असमर्थित फोटो', image_quality_insufficient: 'फोटोची गुणवत्ता अपुरी', uncertain_more_photos_needed: 'अनिश्चित - अधिक फोटो आवश्यक' },
    level: { low: 'कमी धोका', medium: 'मध्यम धोका', high: 'जास्त धोका', unknown: 'पुरेसा पुरावा नाही' } },
};

router.get('/reports/:id.pdf', auth, async (req, res) => {
  try {
    const s = await Scan.findById(req.params.id).populate('field').populate('owner', 'name');
    if (!s || (String(s.owner._id) !== String(req.user._id) && req.user.role !== 'admin')) return res.status(404).json({ error: 'not_found' });
    const lang = req.query.lang === 'mr' ? 'mr' : 'en'; const t = T[lang];
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    doc.registerFont('F', FONT, 'NirmalaUI'); doc.font('F');
    res.type('pdf').attachment(`faw-report-${s._id}.pdf`); doc.pipe(res);
    const rid = 'FAW-' + crypto.createHash('sha1').update(String(s._id)).digest('hex').slice(0, 8).toUpperCase();
    const row = (k, v) => doc.fontSize(10).fillColor('#444').text(k + ': ', { continued: true }).fillColor('#000').text(String(v ?? '-'));
    doc.rect(0, 0, 600, 70).fill('#1f4d2b'); doc.fillColor('#fff').fontSize(18).text(t.title, 40, 25);
    doc.fillColor('#000').moveDown(3.5);
    const f = s.field || {}; const r = s.result || {}; const lc = f.location || {};
    row(t.id, rid); row(t.farmer, f.farmerName || s.owner.name); row(t.field, f.name);
    row(t.loc, [lc.village, lc.taluka, lc.district, lc.state].filter(Boolean).join(', '));
    row(t.sow, f.sowingDate && new Date(f.sowingDate).toLocaleDateString()); row(t.age, s.cropAgeDays); row(t.stage, s.cropStage);
    row(t.when, s.createdAt.toLocaleString()); doc.moveDown();
    const y = doc.y;
    try { doc.fontSize(9).text(t.orig, 40, y); doc.image(path.join(UP, s.imageFile), 40, y + 14, { fit: [240, 180] }); } catch {}
    try { doc.fontSize(9).text(t.ann, 300, y); doc.image(path.join(UP, s.annotatedFile), 300, y + 14, { fit: [240, 180] }); } catch {}
    doc.y = y + 205; doc.x = 40;
    doc.fontSize(13).text(t.det); row('', t.verdict[r.verdict] || r.verdict);
    row(t.larvae, r.larva_count); row(t.frass, r.frass_detected ? t.yes : t.no); row(t.dmg, r.damage_detected ? t.yes : t.no);
    row(t.dmgpct, t.na);
    (r.detections || []).forEach((d) => row(d.class, `${(d.confidence * 100).toFixed(0)}%`));
    doc.moveDown(0.5).fontSize(13).fillColor('#000').text(t.wx);
    const c = s.weather?.current; if (c) { row(t.temp, `${c.temperature_2m} °C`); row(t.rh, `${c.relative_humidity_2m} %`); row(t.rain, `${c.precipitation} mm`); row(t.source, `${s.weather.source} (${s.weather.fetched_at})`); } else row('', '-');
    doc.moveDown(0.5).fontSize(13).text(t.sev); doc.fontSize(9).text(t.sevNote); row('', s.suitability ? `${s.suitability.level} (GDD ${s.suitability.weekly_gdd})` : '-');
    doc.moveDown(0.5).fontSize(13).text(t.risk); doc.fontSize(12).text(t.level[s.risk?.level] || '-');
    doc.moveDown(0.5).fontSize(13).text(t.actions);
    (advisory.risk[s.risk?.level || 'unknown'][lang]).forEach((a) => doc.fontSize(10).text('• ' + a));
    doc.moveDown(0.5).fontSize(9).fillColor('#555').text(`${t.model}: ${r.model_version}`).moveDown(0.3).text(`${t.lim}: ${t.limText}`);
    doc.end();
  } catch (e) { if (!res.headersSent) res.status(500).json({ error: 'report_failed' }); }
});
module.exports = router;
