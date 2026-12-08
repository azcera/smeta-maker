import { useEffect, useEffectEvent } from 'react'

const escapeLayers = { screen: 0, control: 1, dialog: 2, popup: 3 } as const
const handlers = new Map<() => void, number>()

function handleEscape(event: KeyboardEvent) {
	if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing ||
		document.querySelector(':modal, .driver-active')) return

	let top: (() => void) | undefined
	let priority = -1
	for (const [handler, layer] of handlers) {
		if (layer < priority) continue
		top = handler
		priority = layer
	}
	if (!top) return
	event.preventDefault()
	if (!event.repeat) top()
}

export function useEscape(action: () => void, enabled = true, layer: keyof typeof escapeLayers = 'screen') {
	const onEscape = useEffectEvent(action)
	useEffect(() => {
		if (!enabled) return
		const handler = () => onEscape()
		if (!handlers.size) window.addEventListener('keydown', handleEscape)
		handlers.set(handler, escapeLayers[layer])
		return () => {
			handlers.delete(handler)
			if (!handlers.size) window.removeEventListener('keydown', handleEscape)
		}
	}, [enabled, layer])
}
