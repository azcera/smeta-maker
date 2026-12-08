import { X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useSmetaStore } from '../store/smetaStore'
import { useEscape } from '../utils/hooks/useEscape'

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

	return (
		<div className='fixed inset-0 z-50 flex items-center justify-center p-4'>
			{/* Затемнение */}
			<div
				className='absolute inset-0 bg-black/60 backdrop-blur-sm'
				onClick={onClose}
			/>

			{/* Модалка */}
			<div
				role='dialog'
				aria-modal='true'
				aria-label={title}
				className={`relative w-full max-w-sm rounded-2xl p-6 shadow-xl ${
					isDark ? 'bg-neutral-900' : 'bg-white'
				}`}
			>
				<div className='flex items-center justify-between gap-2 mb-5'>
					<h2 className='text-lg font-semibold'>{title}</h2>
					<button
						type='button'
						aria-label='Закрыть'
						onClick={onClose}
						className={`grid size-12 shrink-0 place-items-center rounded-xl cursor-pointer transition-colors ${
							isDark ? 'hover:bg-neutral-800' : 'hover:bg-slate-100'
						}`}
					>
						<X size={22} aria-hidden='true' />
					</button>
				</div>

				<div>
					<div
						className={`block text-sm mb-5 ${
							isDark ? 'text-neutral-400' : 'text-slate-600'
						}`}
					>
						{description}
					</div>
				</div>

				<div className='flex gap-3 pt-1'>
					{buttons.grey ? (
						<button
							type='button'
							onClick={buttons.grey.onClick}
							className={`flex-1 min-h-12 rounded-xl text-sm font-medium cursor-pointer transition-colors ${
								isDark
									? 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300'
									: 'bg-slate-100 hover:bg-slate-200 text-slate-700'
							}`}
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
						className={`flex-1 min-h-12 rounded-xl text-sm font-medium text-white cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${buttons.blue.destructive ? 'bg-red-700 hover:bg-red-800' : 'bg-blue-600 hover:bg-blue-700'}`}
					>
						{buttons.blue.title}
					</button>
				</div>
			</div>
		</div>
	)
}
