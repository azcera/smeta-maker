import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useSmetaStore } from '../store/smetaStore'
import { useEscape } from '../utils/hooks/useEscape'
import { destructiveActionClass, iconActionClass, primaryActionClass, secondaryActionClass, surfaceClass } from './ui/buttonStyles'

type ButtonType = {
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
	buttons
}: Props) {
	const { isDark } = useSmetaStore()
	useEscape(buttons.grey?.onClick ?? onClose, isOpen, 'dialog')

	if (!isOpen) return null

	return createPortal(
		<div className='app-modal fixed inset-x-0 z-50 flex items-center justify-center px-4'>
			{/* Затемнение */}
			<div
				className='enter-fade absolute inset-0 touch-none bg-black/60'
				onClick={onClose}
			/>

			{/* Модалка */}
			<div
				role='dialog'
				aria-modal='true'
				aria-label={title}
				className={`${surfaceClass} enter-options relative flex max-h-full w-full max-w-sm flex-col overflow-hidden rounded-2xl p-5 shadow-xl`}
			>
				<div className='mb-3 flex shrink-0 items-center justify-between gap-2'>
					<h2 className='text-lg font-semibold'>{title}</h2>
					<button
						type='button'
						aria-label='Закрыть'
						onClick={onClose}
						className={iconActionClass}
					>
						<X size={22} aria-hidden='true' />
					</button>
				</div>

				<div className='app-scroll'>
					<div
						className={`block pb-3 text-sm ${
							isDark ? 'text-neutral-400' : 'text-slate-600'
						}`}
					>
						{description}
					</div>
				</div>

				<div className='flex shrink-0 gap-3 pt-1'>
					{buttons.grey ? (
						<button
							type='button'
							onClick={buttons.grey.onClick}
							className={`${secondaryActionClass} flex-1`}
						>
							{buttons.grey.title}
						</button>
					) : null}

					<button
						id='blueModalButton'
						type={buttons.blue.form ? 'submit' : 'button'}
						form={buttons.blue.form}
						disabled={buttons.blue.disabled}
						onClick={buttons.blue.onClick}
						className={`${buttons.blue.destructive ? destructiveActionClass : primaryActionClass} flex-1`}
					>
						{buttons.blue.title}
					</button>
				</div>
			</div>
		</div>,
		document.body
	)
}
