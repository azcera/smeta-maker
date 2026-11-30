import { type RefObject, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'

export function useSmartScrollToBottom(containerRef: RefObject<HTMLDivElement | null>) {
	const [searchParams, setSearchParams] = useSearchParams()

	useEffect(() => {
		const container = containerRef.current
		if (!container || searchParams.get('scroll') !== 'true') return

		container.scrollTop = container.scrollHeight
		const params = new URLSearchParams(searchParams)
		params.delete('scroll')
		setSearchParams(params, { replace: true })
	}, [containerRef, searchParams, setSearchParams])
}
