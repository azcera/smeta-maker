import { useLayoutEffect, useRef } from 'react'

type Change = { removing?: string; restoring?: string; dragging?: string }
const timing = { duration: 210, easing: 'cubic-bezier(.2,.75,.3,1)' }

function rows(root: HTMLElement) {
	return root.querySelectorAll<HTMLElement>('[data-work-id], [data-room-heading]')
}

// Keep the real deletion synchronous. Only the outgoing visual stays for the fade.
function fadeOut(row: HTMLElement, root: HTMLElement) {
	const rect = row.getBoundingClientRect()
	const ghost = row.cloneNode(true) as HTMLElement
	ghost.inert = true
	ghost.querySelectorAll('*').forEach(child => {
		for (const attr of child.getAttributeNames()) {
			if (attr === 'id' || attr.startsWith('data-work-')) child.removeAttribute(attr)
		}
	})
	ghost.removeAttribute('id')
	ghost.removeAttribute('data-work-id')
	ghost.removeAttribute('data-work-index')
	const host = root.closest<HTMLElement>('#homePage')
	if (!host) return
	const bounds = host.getBoundingClientRect()
	Object.assign(ghost.style, {
		position: 'absolute', pointerEvents: 'none', zIndex: '15',
		left: rect.left - bounds.left + 'px', top: rect.top - bounds.top + 'px', width: rect.width + 'px'
	})
	host.append(ghost)
	const animation = ghost.animate([
		{ opacity: 1, transform: 'translateX(0)' },
		{ opacity: 0, transform: 'translateX(-22px)' }
	], { ...timing, duration: 150 })
	animation.onfinish = animation.oncancel = () => ghost.remove()
}

export function useWorkMotion() {
	const motionRef = useRef<HTMLDivElement>(null)
	const before = useRef<(Change & { tops: Map<HTMLElement, number> }) | null>(null)
	const running = useRef(new WeakMap<HTMLElement, Animation>())

	function capture(change: Change) {
		const root = motionRef.current
		if (!root || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
		const tops = new Map<HTMLElement, number>()
		let removing: HTMLElement | undefined
		for (const row of rows(root)) {
			if (change.dragging && row.dataset.workId === change.dragging) continue
			if (change.removing && row.dataset.workId === change.removing) removing = row
			const rect = row.getBoundingClientRect()
			if (rect.bottom >= 0 && rect.top <= innerHeight) tops.set(row, rect.top)
		}
		if (removing) fadeOut(removing, root)
		before.current = { ...change, tops }
	}

	useLayoutEffect(() => {
		const snapshot = before.current
		const root = motionRef.current
		if (!snapshot || !root) return
		before.current = null
		const items = Array.from(rows(root))
		for (const row of items) running.current.get(row)?.cancel()
		const positions = items.map(row => row.getBoundingClientRect().top)
		items.forEach((row, i) => {
			if (snapshot.restoring && row.dataset.workId === snapshot.restoring) {
				running.current.set(row, row.animate([
					{ opacity: 0, transform: 'translateX(-18px)' },
					{ opacity: 1, transform: 'none' }
				], { ...timing, duration: 260 }))
				return
			}
			const top = snapshot.tops.get(row)
			if (top === undefined || Math.abs(top - positions[i]) < 1) return
			running.current.set(row, row.animate([
				{ transform: `translateY(${top - positions[i]}px)` },
				{ transform: 'none' }
			], timing))
		})
	})

	return { motionRef, capture }
}
