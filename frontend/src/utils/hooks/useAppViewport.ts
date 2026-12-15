import { useLayoutEffect } from 'react'

export function useAppViewport() {
	useLayoutEffect(() => {
		const viewport = window.visualViewport
		if (!viewport) return

		const root = document.documentElement
		let frame = 0

		function measure() {
			frame = 0
			if (!viewport || Math.abs(viewport.scale - 1) > 0.02) return

			const keyboard = Math.max(window.innerHeight, root.clientHeight) - viewport.height > 100
			const opened = keyboard && !root.hasAttribute('data-keyboard')
			root.toggleAttribute('data-keyboard', keyboard)
			if (keyboard) {
				root.style.setProperty('--app-height', `${Math.round(viewport.height)}px`)
				root.style.setProperty('--app-top', `${Math.round(viewport.offsetTop)}px`)
				if (opened && document.activeElement instanceof HTMLElement) {
					const field = document.activeElement
					const scroller = field.closest('.app-scroll')
					if (scroller) {
						const bounds = field.getBoundingClientRect()
						const visible = scroller.getBoundingClientRect()
						if (bounds.bottom > visible.bottom) scroller.scrollTop += bounds.bottom - visible.bottom + 8
						else if (bounds.top < visible.top) scroller.scrollTop -= visible.top - bounds.top + 8
					}
				}
			} else {
				root.style.removeProperty('--app-height')
				root.style.removeProperty('--app-top')
			}
		}

		function schedule() {
			if (!frame) frame = requestAnimationFrame(measure)
		}

		measure()
		viewport.addEventListener('resize', schedule)
		viewport.addEventListener('scroll', schedule)
		window.addEventListener('resize', schedule)
		return () => {
			cancelAnimationFrame(frame)
			viewport.removeEventListener('resize', schedule)
			viewport.removeEventListener('scroll', schedule)
			window.removeEventListener('resize', schedule)
			root.removeAttribute('data-keyboard')
			root.style.removeProperty('--app-height')
			root.style.removeProperty('--app-top')
		}
	}, [])
}
