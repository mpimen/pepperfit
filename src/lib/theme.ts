/**
 * Tema claro/oscuro. Se guarda en localStorage (no en Dexie) porque hay que leerlo de forma síncrona antes de
 * pintar para no parpadear (ver el script de index.html) y es una preferencia del dispositivo, no un dato a copiar.
 */
export type ThemePref = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

export const THEME_KEY = 'pepperfit-theme'
/** color de la barra de estado / fondo para cada tema (igual que --color-bg) */
export const THEME_BG: Record<Theme, string> = { light: '#eceef1', dark: '#0f1012' }

export function resolveTheme(pref: ThemePref, prefersDark: boolean): Theme {
  if (pref === 'system') return prefersDark ? 'dark' : 'light'
  return pref
}

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

export function applyTheme(pref: ThemePref = getThemePref()): Theme {
  const theme = resolveTheme(pref, darkQuery().matches)
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_BG[theme])
  return theme
}

export function setThemePref(pref: ThemePref): void {
  try {
    if (pref === 'system') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, pref)
  } catch {
    // modo privado sin almacenamiento: se aplica igualmente a esta sesión
  }
  applyTheme(pref)
}

/** Sigue los cambios del sistema (p. ej. modo oscuro automático al anochecer) cuando la preferencia es "Sistema". */
export function watchSystemTheme(): void {
  darkQuery().addEventListener('change', () => applyTheme())
}
