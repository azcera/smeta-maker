import { flushSync } from 'react-dom'
import { useSmetaStore } from '../store/smetaStore'

export function changeTheme(isDark: boolean) {
	const { setDark } = useSmetaStore.getState()
	if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
		setDark(isDark)
		return
	}

	document.startViewTransition(() => {
		flushSync(() => setDark(isDark))
	})
}
