import { flushSync } from 'react-dom'
import { useSmetaStore } from '../store/smetaStore'

export function syncThemeColor() {
	const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
	if (themeColor) {
		themeColor.content = getComputedStyle(document.documentElement).getPropertyValue('--app-theme-color').trim()
	}
}

export function changeTheme(isDark: boolean) {
	const { setDark } = useSmetaStore.getState()
	const iosStandalone = 'standalone' in navigator && navigator.standalone === true
	// Let iOS sample the live page edge during the theme change.
	if (iosStandalone || !document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
		setDark(isDark)
		return
	}

	document.startViewTransition(() => {
		flushSync(() => setDark(isDark))
	})
}
