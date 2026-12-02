import { useMemo } from 'react'
import { useTheme } from './ThemeProvider'

// Canvas/SVG attributes cannot resolve CSS variables, so read the computed triplets and hand charts concrete colours.
export function readChartColors() {
  const css = getComputedStyle(document.documentElement)
  const rgb = (name, alpha = 1) => `rgba(${css.getPropertyValue('--' + name).trim() || '128,128,128'}, ${alpha})`
  return {
    text: rgb('text-soft'), grid: rgb('tint-3', 0.7), ticks: rgb('text-muted'),
    primary: rgb('primary'), accent: rgb('accent-500'), danger: rgb('bad'), info: rgb('info'), bar: rgb('brand-400', 0.55),
    tooltipBg: rgb('card'), tooltipText: rgb('text'), tooltipBorder: rgb('tint-3'),
  }
}
export function useChartColors() {
  const { theme } = useTheme()
  return useMemo(() => readChartColors(), [theme]) // eslint-disable-line
}
export function chartOptions(c, scales) {
  const axis = (s = {}) => ({ ...s, ticks: { color: c.ticks, ...s.ticks }, grid: { color: c.grid, ...s.grid }, title: s.title ? { ...s.title, color: c.ticks } : undefined })
  return {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: c.text, boxWidth: 12 } },
      tooltip: { backgroundColor: c.tooltipBg, titleColor: c.tooltipText, bodyColor: c.tooltipText, borderColor: c.tooltipBorder, borderWidth: 1 },
    },
    scales: Object.fromEntries(Object.entries(scales).map(([k, v]) => [k, axis(v)])),
  }
}
