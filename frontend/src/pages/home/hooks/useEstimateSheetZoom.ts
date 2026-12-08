import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export const sheetZoomMin = 80
export const sheetZoomMax = 200
const zoomStep = 20

function getPinch(touches: TouchList) {
	const [first, second] = Array.from(touches)
	return {
		distance: Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY),
		x: (first.clientX + second.clientX) / 2,
		y: (first.clientY + second.clientY) / 2
	}
}

export function useEstimateSheetZoom() {
	const sheetRef = useRef<HTMLDivElement>(null)
	const zoomRef = useRef(100)
	const pendingScroll = useRef<{ left: number; top: number } | null>(null)
	const [zoom, setZoom] = useState(100)

	const zoomAt = useCallback((target: number, clientX?: number, clientY?: number) => {
		const sheet = sheetRef.current
		const nextZoom = Math.min(sheetZoomMax, Math.max(sheetZoomMin, target))
		if (!sheet || nextZoom === zoomRef.current) return

		const bounds = sheet.getBoundingClientRect()
		const x = clientX === undefined ? sheet.clientWidth / 2 : clientX - bounds.left
		const y = clientY === undefined ? sheet.clientHeight / 2 : clientY - bounds.top
		const ratio = nextZoom / zoomRef.current
		const { left, top } = pendingScroll.current ?? { left: sheet.scrollLeft, top: sheet.scrollTop }
		pendingScroll.current = { left: (left + x) * ratio - x, top: (top + y) * ratio - y }
		zoomRef.current = nextZoom
		setZoom(nextZoom)
	}, [])

	useLayoutEffect(() => {
		const sheet = sheetRef.current
		if (sheet && pendingScroll.current) {
			sheet.scrollTo(pendingScroll.current)
			pendingScroll.current = null
		}
	}, [zoom])

	useEffect(() => {
		const sheet = sheetRef.current
		if (!sheet) return
		let pinch: { distance: number; zoom: number } | null = null

		const handleWheel = (event: WheelEvent) => {
			if ((!event.ctrlKey && !event.shiftKey) || !event.cancelable) return
			const mode = event.deltaMode
			event.preventDefault()
			const pageSize = event.ctrlKey ? sheet.clientHeight : sheet.clientWidth
			const units = mode === WheelEvent.DOM_DELTA_LINE ? 16 : mode === WheelEvent.DOM_DELTA_PAGE ? pageSize : 1
			if (event.ctrlKey) {
				const delta = Math.max(-180, Math.min(180, (event.deltaY || event.deltaX) * units))
				zoomAt(zoomRef.current * Math.exp(-delta * 0.0015), event.clientX, event.clientY)
			} else {
				sheet.scrollLeft += (event.deltaX || event.deltaY) * units
			}
		}

		function startPinch(event: TouchEvent) {
			if (event.touches.length !== 2) {
				pinch = null
				return
			}
			if (event.cancelable) event.preventDefault()
			const { distance } = getPinch(event.touches)
			pinch = distance > 0 ? { distance, zoom: zoomRef.current } : null
		}

		function movePinch(event: TouchEvent) {
			if (!pinch || event.touches.length !== 2) return
			if (event.cancelable) event.preventDefault()
			const { distance, x, y } = getPinch(event.touches)
			zoomAt(pinch.zoom * distance / pinch.distance, x, y)
		}

		function endPinch() {
			pinch = null
		}

		sheet.addEventListener('wheel', handleWheel, { passive: false })
		sheet.addEventListener('touchstart', startPinch, { passive: false })
		sheet.addEventListener('touchmove', movePinch, { passive: false })
		sheet.addEventListener('touchend', endPinch)
		sheet.addEventListener('touchcancel', endPinch)
		return () => {
			sheet.removeEventListener('wheel', handleWheel)
			sheet.removeEventListener('touchstart', startPinch)
			sheet.removeEventListener('touchmove', movePinch)
			sheet.removeEventListener('touchend', endPinch)
			sheet.removeEventListener('touchcancel', endPinch)
		}
	}, [zoomAt])

	return {
		sheetRef,
		zoom,
		zoomIn: () => zoomAt(zoomRef.current + zoomStep),
		zoomOut: () => zoomAt(zoomRef.current - zoomStep)
	}
}
