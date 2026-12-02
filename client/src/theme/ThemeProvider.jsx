/* eslint-disable react/only-export-components */
import { createContext, useCallback, useContext, useState } from 'react'
import { applyTheme, isTheme, readStoredTheme, STORAGE_KEY } from './themes'

const Ctx = createContext(null)

export function ThemeProvider({ children }) {
  const [theme, setState] = useState(() => { const t = readStoredTheme(); applyTheme(t); return t })
  const setTheme = useCallback((id) => {
    if (!isTheme(id)) return
    applyTheme(id) // synchronous, so anything reading computed colours during the next render sees the new theme
    try { localStorage.setItem(STORAGE_KEY, id) } catch { /* private mode: theme still applies for this visit */ }
    setState(id)
  }, [])
  return <Ctx.Provider value={{ theme, setTheme }}>{children}</Ctx.Provider>
}
export const useTheme = () => useContext(Ctx)
