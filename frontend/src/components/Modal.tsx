import { X, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useEscape } from '../utils/hooks/useEscape'
import { destructiveActionClass, iconActionClass, primaryActionClass, secondaryActionClass, surfaceClass } from './ui/buttonStyles'

type ButtonType = {
	id?: string
	icon?: LucideIcon
	title: string
	onClick?: () => void
	form?: string
	disabled?: boolean
	destructive?: boolean
}

interface Props {
	isOpen: boolean
	onClose: () => void
	title: string
	description: ReactNode
	tourSlot?: string
	buttons: {
		grey?: ButtonType
		blue: ButtonType
	}
}

export default function Modal({
	isOpen,
	onClose,
	title,
	description,
	tourSlot,
	buttons
}: Props) {
	const action = buttons.blue
	const Icon = action.icon
	useEscape(buttons.grey?.onClick ?? onClose, isOpen, 'dialog')

	if (!isOpen) return null

	return createPortal(
		<div className='app-modal fixed inset-x-0 z-50 flex flex-col items-center px-4'>
			<div className='enter-fade absolute inset-0 touch-none bg-slate-950/45 dark:bg-black/65' onClick={onClose} />
			<div className='modal-viewport pointer-events-none relative grid min-h-0 w-full flex-1 place-items-center'>
				<div
					role='dialog'
					aria-modal='true'
					aria-label={title}
					className={`${surfaceClass} enter-options pointer-events-auto flex max-h-full w-full max-w-[27rem] flex-col overflow-hidden rounded-2xl text-slate-900 shadow-xl dark:text-neutral-200`}
				>
					<header className='flex shrink-0 items-center gap-2 border-b border-slate-200 py-2 pr-2 pl-4 sm:pl-5 dark:border-neutral-800'>
						<h2 className='min-w-0 flex-1 text-lg leading-tight font-bold sm:text-xl'>{title}</h2>
						<button type='button' aria-label='Закрыть' onClick={onClose} className={iconActionClass}>
							<X size={21} aria-hidden='true' />
						</button>
					</header>
					{tourSlot && <div id={tourSlot} className='tour-slot mx-4' />}
					<div className='app-scroll p-4 wrap-anywhere sm:p-5'>
						{typeof description === 'string'
							? <p className='text-sm leading-relaxed text-slate-600 dark:text-neutral-400'>{description}</p>
							: description}
					</div>
					<footer className='flex shrink-0 gap-3 border-t border-slate-200 p-4 sm:px-5 dark:border-neutral-800'>
						{buttons.grey && (
							<button
								type='button'
								autoFocus={action.destructive}
								onClick={buttons.grey.onClick}
								className={`${secondaryActionClass} flex-1`}
							>
								{buttons.grey.title}
							</button>
						)}
						<button
							id={action.id ?? 'blueModalButton'}
							type={action.form ? 'submit' : 'button'}
							form={action.form}
							disabled={action.disabled}
							onClick={action.onClick}
							className={`${action.destructive ? destructiveActionClass : primaryActionClass} flex-1`}
						>
							{Icon && <Icon size={18} aria-hidden='true' />}
							{action.title}
						</button>
					</footer>
				</div>
			</div>
		</div>,
		document.body
	)
}
