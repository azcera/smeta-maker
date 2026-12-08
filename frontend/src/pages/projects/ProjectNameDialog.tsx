import { useId, useState } from 'react'
import Modal from '../../components/Modal'

interface Props {
	onClose: () => void
	onSave: (name: string) => void
	initialName?: string
}

export function ProjectNameDialog({ onClose, onSave, initialName }: Props) {
	const formId = useId()
	const inputId = useId()
	const [name, setName] = useState(initialName ?? '')
	const renaming = initialName !== undefined

	return (
		<Modal
			title={renaming ? 'Переименовать проект' : 'Новый проект'}
			isOpen
			onClose={onClose}
			description={
				<form id={formId} onSubmit={event => {
					event.preventDefault()
					if (name.trim()) onSave(name.trim())
				}}>
					<label htmlFor={inputId} className='mb-2 block font-medium'>Название проекта</label>
					<input
						id={inputId}
						autoFocus
						required
						maxLength={200}
						value={name}
						onChange={event => setName(event.target.value)}
						placeholder='Например, квартира на Ленина'
						className='w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-3 text-base outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-800'
					/>
				</form>
			}
			buttons={{
				grey: { title: 'Отмена', onClick: onClose },
				blue: { title: renaming ? 'Сохранить' : 'Создать', form: formId, disabled: !name.trim() }
			}}
		/>
	)
}
