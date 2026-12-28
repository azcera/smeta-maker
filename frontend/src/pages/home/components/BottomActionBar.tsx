import { useEffect, useRef, useState, type RefObject } from 'react'
import { controlClass } from '../../../components/ui/buttonStyles'

interface BottomActionBarProps {
	scrollRef: RefObject<HTMLDivElement | null>
	total: number
	canEdit: boolean
	editing: boolean
	onToggle: () => void
}

export function BottomActionBar({ scrollRef, total, canEdit, editing, onToggle }: BottomActionBarProps) {
	const barRef = useRef<HTMLElement>(null)
	const [scrolling, setScrolling] = useState(false)

	useEffect(() => {
		const list = scrollRef.current
		const bar = barRef.current
		if (!list || !bar) return

		// Reserve the last row's clearance even when the bar slides off screen.
		const observer = new ResizeObserver(() => {
			list.style.setProperty('--total-height', `${bar.offsetHeight}px`)
		})
		observer.observe(bar)

		let timer: ReturnType<typeof setTimeout>
		function onScroll() {
			setScrolling(true)
			clearTimeout(timer)
			timer = setTimeout(() => setScrolling(false), 180)
		}
		list.addEventListener('scroll', onScroll, { passive: true })
		return () => {
			clearTimeout(timer)
			list.removeEventListener('scroll', onScroll)
			observer.disconnect()
			list.style.removeProperty('--total-height')
		}
	}, [scrollRef])

	return (
		<footer
			ref={barRef}
			inert={scrolling}
			className='mobile-total absolute inset-x-4 bottom-0 z-30 flex items-center justify-between gap-2 rounded-2xl border pl-4 pr-1 text-sm'
		>
			<div className='flex min-h-12 min-w-0 flex-wrap items-center gap-x-1 py-1'>
				<span>Итого</span>
				<span className='min-w-0 wrap-anywhere font-semibold tabular-nums text-slate-900 dark:text-neutral-200'>
					{total.toLocaleString('ru-RU')} ₽
				</span>
			</div>
			{canEdit && (
				<button
					type='button'
					id={editing ? 'saveReorder' : 'manageWorks'}
					className={`${controlClass} manage-works shrink-0 rounded-xl px-3 font-semibold`}
					onClick={onToggle}
				>
					<span key={String(editing)} className='enter-fade block'>{editing ? 'Готово' : 'Править работы'}</span>
				</button>
			)}
		</footer>
	)
}
