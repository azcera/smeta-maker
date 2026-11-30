import { useMemo, useSyncExternalStore } from 'react'

export function useIsScreenTooSmall(breakpointWidth: number): boolean {
	const media = useMemo(() => window.matchMedia('(max-width: ' + (breakpointWidth - 1) + 'px)'), [breakpointWidth])
	return useSyncExternalStore(
		onChange => {
			media.addEventListener('change', onChange)
			return () => media.removeEventListener('change', onChange)
		},
		() => media.matches
	)
}
