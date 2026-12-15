import { Ellipsis } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { controlClass, iconActionClass, quietToneClass, surfaceClass, surfaceHoverClass } from '../../../components/ui/buttonStyles'
import { useEscape } from '../../../utils/hooks/useEscape'

interface ActionsMenuProps {
	label: string
	opensUp?: boolean
	actions: { label: string; onClick: () => void; disabled?: boolean }[]
}

export function ActionsMenu({ label, opensUp, actions }: ActionsMenuProps) {
	const [open, setOpen] = useState(false)
	const container = useRef<HTMLDivElement>(null)
	const trigger = useRef<HTMLButtonElement>(null)
	useEscape(() => {
		setOpen(false)
		trigger.current?.focus()
	}, open, 'popup')

	useEffect(() => {
		if (!open) return
		const closeOutside = (event: PointerEvent) => {
			if (event.target instanceof Node && !container.current?.contains(event.target)) setOpen(false)
		}
		document.addEventListener('pointerdown', closeOutside)
		return () => {
			document.removeEventListener('pointerdown', closeOutside)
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
				className={`${iconActionClass} ${surfaceClass} ${surfaceHoverClass}`}
			>
				<Ellipsis size={22} aria-hidden='true' />
			</button>
			{open && (
				<div className={`${surfaceClass} enter-options absolute right-0 z-30 w-56 rounded-xl p-1 shadow-lg ${opensUp ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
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
							className={`${controlClass} ${quietToneClass} block min-h-12 w-full rounded-lg px-3 py-2 text-left text-sm font-medium`}
						>
							{action.label}
						</button>
					))}
				</div>
			)}
		</div>
	)
}
