import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const gap = 14
type Position = { x: number; y: number; side?: 'top' | 'right' | 'bottom' | 'left' }

function visibleBounds(target: HTMLElement, boundary: DOMRect) {
	const rect = target.getBoundingClientRect()
	let top = Math.max(rect.top, boundary.top)
	let left = Math.max(rect.left, boundary.left)
	let right = Math.min(rect.right, boundary.right)
	let bottom = Math.min(rect.bottom, boundary.bottom)

	for (let parent = target.parentElement; parent; parent = parent.parentElement) {
		if (!parent.matches('.app-scroll')) continue
		const clip = parent.getBoundingClientRect()
		top = Math.max(top, clip.top)
		left = Math.max(left, clip.left)
		right = Math.min(right, clip.right)
		bottom = Math.min(bottom, clip.bottom)
	}

	return new DOMRect(left, top, Math.max(0, right - left), Math.max(0, bottom - top))
}

function cardPosition(boundary: DOMRect, card: DOMRect, target: DOMRect, sidebar: boolean): Position {
	const centeredX = target.left + (target.width - card.width) / 2
	const centeredY = target.top + (target.height - card.height) / 2
	const below: Position = { x: centeredX, y: target.bottom + gap, side: 'top' }
	const above: Position = { x: centeredX, y: target.top - card.height - gap, side: 'bottom' }
	const right: Position = { x: target.right + gap, y: centeredY, side: 'left' }
	const left: Position = { x: target.left - card.width - gap, y: centeredY, side: 'right' }
	const candidates = sidebar ? [right, left, below, above] : [below, above, right, left]
	const clampX = (x: number) => Math.max(boundary.left, Math.min(x, boundary.right - card.width))
	const clampY = (y: number) => Math.max(boundary.top, Math.min(y, boundary.bottom - card.height))

	const controls = Array.from(document.querySelectorAll(
		'header, #addPlaceButton, #addWorkButton, #saveReorder, #generate-estimate, #settingsButton, #workspace-projects'
	), element => element.getBoundingClientRect())
	let best: Position | undefined
	let leastOverlap = Infinity
	for (const point of candidates) {
		const horizontal = point === right || point === left
		const x = clampX(point.x)
		const y = clampY(point.y)
		if (horizontal ? x !== point.x : y !== point.y) continue
		const overlap = controls.reduce((area, rect) => area +
			Math.max(0, Math.min(x + card.width, rect.right) - Math.max(x, rect.left)) *
			Math.max(0, Math.min(y + card.height, rect.bottom) - Math.max(y, rect.top)), 0)
		if (overlap === 0) return { x, y, side: point.side }
		if (overlap < leastOverlap) {
			leastOverlap = overlap
			best = { x, y, side: point.side }
		}
	}

	if (best) return best
	const y = target.top - boundary.top > boundary.bottom - target.bottom ? above.y : below.y
	return { x: clampX(centeredX), y: clampY(y) }
}

export function TourPopover({ target, children }: { target: HTMLElement | null; children: ReactNode }) {
	const boundsRef = useRef<HTMLDivElement>(null)
	const cardRef = useRef<HTMLDivElement>(null)
	const spotlightRef = useRef<HTMLDivElement>(null)

	useLayoutEffect(() => {
		const bounds = boundsRef.current
		const layer = bounds?.parentElement
		const card = cardRef.current
		const spotlight = spotlightRef.current
		if (!bounds || !layer || !card || !spotlight) return

		let frame = 0
		let previous: DOMRect | undefined
		function invalidatePosition() {
			previous = undefined
		}

		function trackPosition() {
			if (!target) return
			const rect = target.getBoundingClientRect()
			// A layout shift or transform can move the target without resizing it.
			if (rect.x !== previous?.x || rect.y !== previous.y ||
				rect.width !== previous.width || rect.height !== previous.height) {
				previous = rect
				update()
			}
			frame = requestAnimationFrame(trackPosition)
		}

		function update() {
			if (!bounds || !layer || !card || !spotlight) return
			const boundary = bounds.getBoundingClientRect()
			const rect = target && visibleBounds(target, layer.getBoundingClientRect())
			const visible = rect && rect.width > 4 && rect.height > 4
			const size = card.getBoundingClientRect()
			const position = visible
				? cardPosition(boundary, size, rect, Boolean(target?.closest('aside')))
				: { x: boundary.right - size.width, y: boundary.bottom - size.height }

			spotlight.hidden = !visible
			if (visible) {
				spotlight.style.left = `${rect.left - boundary.left - 4}px`
				spotlight.style.top = `${rect.top - boundary.top - 4}px`
				spotlight.style.width = `${rect.width + 8}px`
				spotlight.style.height = `${rect.height + 8}px`
				card.style.setProperty('--tour-arrow-x', `${rect.left + rect.width / 2 - position.x}px`)
				card.style.setProperty('--tour-arrow-y', `${rect.top + rect.height / 2 - position.y}px`)
			}
			if (position.side) card.dataset.arrow = position.side
			else delete card.dataset.arrow
			card.style.left = `${position.x - boundary.left}px`
			card.style.top = `${position.y - boundary.top}px`
			card.style.visibility = 'visible'
		}

		if (target) trackPosition()
		else update()
		const observer = new ResizeObserver(update)
		observer.observe(bounds)
		observer.observe(card)
		window.addEventListener('scroll', invalidatePosition, true)
		return () => {
			cancelAnimationFrame(frame)
			observer.disconnect()
			window.removeEventListener('scroll', invalidatePosition, true)
		}
	}, [target])

	return createPortal(
		<div className='tour-layer'>
			<div className='tour-bounds' ref={boundsRef}>
				<div className='tour-spotlight' ref={spotlightRef} aria-hidden='true' hidden />
				<div className='tour-popover' ref={cardRef}>{children}</div>
			</div>
		</div>,
		document.body
	)
}
