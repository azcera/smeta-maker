import { createContext, useContext, useSyncExternalStore } from 'react'

const tablet = window.matchMedia('(min-width: 48rem)')
const desktop = window.matchMedia('(min-width: 75rem)')

function subscribe(onChange: () => void) {
	tablet.addEventListener('change', onChange)
	desktop.addEventListener('change', onChange)
	return () => {
		tablet.removeEventListener('change', onChange)
		desktop.removeEventListener('change', onChange)
	}
}

function readMode() {
	if (desktop.matches) return 'dock'
	if (tablet.matches) return 'drawer'
	return 'mobile'
}

export function useWorkspaceMode() {
	return useSyncExternalStore(subscribe, readMode)
}

export const WorkspaceContext = createContext(false)
export const MobileMenuContext = createContext<{ open: () => void; expanded: boolean } | null>(null)

export function useDesktopWorkspace() {
	return useContext(WorkspaceContext)
}
