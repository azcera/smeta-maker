import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

interface ActionsMenuProps {
	label: string
	opensUp?: boolean
	actions: { label: string; onClick: () => void; disabled?: boolean }[]
}

export function ActionsMenu({ label, opensUp, actions }: ActionsMenuProps) {
	const [open, setOpen] = useState(false)
	const container = useRef<HTMLDivElement>(null)
	const trigger = useRef<HTMLButtonElement>(null)

	useEffect(() => {
		if (!open) return
		const closeOutside = (event: PointerEvent) => {
			if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false)
		}
		const closeOnEscape = (event: KeyboardEvent) => {
			if (event.key !== 'Escape') return
			setOpen(false)
			trigger.current?.focus()
		}
		document.addEventListener('pointerdown', closeOutside)
		document.addEventListener('keydown', closeOnEscape)
		return () => {
			document.removeEventListener('pointerdown', closeOutside)
			document.removeEventListener('keydown', closeOnEscape)
		}
	}, [open])

	return (
		<div ref={container} className='relative shrink-0'>
			<button
				type='button'
				ref={trigger}
				aria-label={label}
				aria-expanded={open}
				onClick={() => setOpen(value => !value)}
				className={`grid place-items-center bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700 ${opensUp ? 'size-14 rounded-2xl' : 'size-12 rounded-xl'}`}
			>
				<Ellipsis size={22} aria-hidden='true' />
			</button>
			{open && (
				<div className={`absolute right-0 z-30 w-56 rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-neutral-700 dark:bg-neutral-900 ${opensUp ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
					{actions.map(action => (
						<button
							key={action.label}
							type='button'
							disabled={action.disabled}
							onClick={() => {
								setOpen(false)
								trigger.current?.focus()
								action.onClick()
							}}
							className='block min-h-12 w-full rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-neutral-800'
						>
							{action.label}
						</button>
					))}
				</div>
			)}
		</div>
	)
}
