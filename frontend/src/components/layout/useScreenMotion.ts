import { useLayoutEffect, useRef } from 'react'
import type { Location } from 'react-router-dom'

// Several screens share one URL. Search text, focus and scroll flags are not screens.
function screenFor({ pathname, search, state }: Location, preview: boolean) {
	const params = new URLSearchParams(search)
	const path = pathname.replace(/\/+$/, '') || '/'
	if (preview) return { group: 'preview', key: path, depth: 1 }
	if (path === '/' || /^\/projects\/[^/]+$/.test(path)) {
		return { group: 'home', key: path, depth: 0 }
	}
	if (path.startsWith('/catalog/rates')) {
		const category = params.get('category')
		return { group: 'rates', key: category ?? '', depth: category === null ? 1 : 2 }
	}
	if (path.includes('/works/')) {
		const replacing = state?.replacing === true
		const form = path.endsWith('/new') && Boolean(state?.form)
		const category = state?.category
		return {
			group: 'work',
			key: JSON.stringify([path, params.get('placeId'), replacing, category, form]),
			depth: 1 + Number(replacing) + Number(category != null) + Number(form)
		}
	}
	return { group: path.endsWith('/ai') ? 'assistant' : 'settings', key: path, depth: 1 }
}

type Screen = ReturnType<typeof screenFor>

function direction(from: Screen, to: Screen) {
	if (from.group === to.group) return Math.sign(to.depth - from.depth)
	if (to.group === 'preview' || from.group === 'home') return 1
	if (from.group === 'preview' || to.group === 'home') return -1
	return 0
}

export function useScreenMotion(location: Location, preview: boolean) {
	const ref = useRef<HTMLDivElement>(null)
	const { group, key, depth } = screenFor(location, preview)
	const previous = useRef<Screen | null>(null)

	useLayoutEffect(() => {
		const from = previous.current
		const to = { group, key, depth }
		previous.current = to
		const panel = ref.current
		if (!panel || !from || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
		if (from.group === group && from.key === key && from.depth === depth) return

		// A back arrow can push a new entry, so use the screen hierarchy, not history action.
		const sign = direction(from, to)
		const offset = sign * Math.min(20, panel.clientWidth * 0.045)
		const animation = panel.animate([
			{ opacity: 0.45, transform: `translateX(${offset}px)` },
			{ opacity: 1, transform: 'none' }
		], {
			id: sign > 0 ? 'screen-forward' : sign < 0 ? 'screen-back' : 'screen-switch',
			duration: sign > 0 ? 220 : 180,
			easing: 'cubic-bezier(.22,.7,.25,1)'
		})
		return () => animation.cancel()
	}, [group, key, depth])

	return ref
}
