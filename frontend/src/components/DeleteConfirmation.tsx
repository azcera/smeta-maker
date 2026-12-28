import { DoorOpen, FileText, Folder, Trash2 } from 'lucide-react'
import Modal from './Modal'

const targets = {
	project: { title: 'Удалить проект?', icon: Folder },
	room: { title: 'Удалить помещение?', icon: DoorOpen },
	estimate: { title: 'Очистить смету?', icon: FileText }
}

interface Props {
	target: keyof typeof targets
	name: string
	message: string
	onClose: () => void
	onConfirm: () => void
}

export function DeleteConfirmation({ target, name, message, onClose, onConfirm }: Props) {
	const { title, icon: Icon } = targets[target]
	return (
		<Modal
			isOpen
			title={title}
			onClose={onClose}
			description={
				<div className='space-y-3'>
					<div className='flex items-center gap-3 rounded-xl bg-slate-100 p-3 dark:bg-neutral-800'>
						<Icon size={20} className='shrink-0 text-slate-600 dark:text-neutral-300' aria-hidden='true' />
						<span className='min-w-0 select-text font-semibold'>{name.trim() || 'Без названия'}</span>
					</div>
					<p className='text-sm leading-relaxed text-slate-700 dark:text-neutral-300'>{message}</p>
				</div>
			}
			buttons={{
				grey: { title: 'Отмена', onClick: onClose },
				blue: {
					title: target === 'estimate' ? 'Очистить' : 'Удалить',
					icon: Trash2,
					destructive: true,
					onClick: onConfirm
				}
			}}
		/>
	)
}
