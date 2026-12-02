// Theme registry. Keep ids in sync with themes.css and the inline script in index.html (a unit test checks this).
export const THEMES = [
  { id: 'field', name: { en: 'Maize Field', mr: 'मक्याचे शेत' }, swatch: ['#166534', '#fcd34d', '#faf8f2'] },
  { id: 'harvest', name: { en: 'Harvest Clay', mr: 'सुगीची माती' }, swatch: ['#9a3412', '#bef264', '#fdf7f1'] },
  { id: 'monsoon', name: { en: 'Monsoon Sky', mr: 'पावसाळी आभाळ' }, swatch: ['#075985', '#bef264', '#f4f9fc'] },
  { id: 'jamun', name: { en: 'Jamun', mr: 'जांभूळ' }, swatch: ['#6b21a8', '#fcd34d', '#faf7fd'] },
  { id: 'night', name: { en: 'Night Scout (dark)', mr: 'रात्रीची पाहणी (गडद)' }, swatch: ['#34d399', '#fcd34d', '#0c1310'], dark: true },
]
export const DEFAULT_THEME = 'field'
export const STORAGE_KEY = 'theme'
export const isTheme = (id) => THEMES.some((t) => t.id === id)

export function readStoredTheme() {
  try { const v = localStorage.getItem(STORAGE_KEY); return isTheme(v) ? v : DEFAULT_THEME } catch { return DEFAULT_THEME }
}
export function applyTheme(id) {
  const el = document.documentElement
  el.setAttribute('data-theme', id)
  el.setAttribute('data-bs-theme', THEMES.find((t) => t.id === id)?.dark ? 'dark' : 'light')
}
