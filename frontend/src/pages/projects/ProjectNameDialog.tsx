import { Check, Plus } from 'lucide-react'
import { useId, useState } from 'react'
import Modal from '../../components/Modal'
import { fieldClass } from '../../components/ui/buttonStyles'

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
	const canSave = Boolean(name.trim()) && name.trim() !== initialName

	return (
		<Modal
			title={renaming ? 'Переименовать проект' : 'Новый проект'}
			isOpen
			onClose={onClose}
			description={
				<form id={formId} onSubmit={event => {
					event.preventDefault()
					if (canSave) onSave(name.trim())
				}}>
					<label htmlFor={inputId} className='mb-2 block font-semibold'>Название проекта</label>
					<input
						id={inputId}
						autoFocus
						required
						maxLength={200}
						value={name}
						onChange={event => setName(event.target.value)}
						placeholder='Например, квартира на Ленина'
						className={fieldClass}
					/>
				</form>
			}
			buttons={{
				grey: { title: 'Отмена', onClick: onClose },
				blue: {
					title: renaming ? 'Сохранить' : 'Создать',
					icon: renaming ? Check : Plus,
					form: formId,
					disabled: !canSave
				}
			}}
		/>
	)
}
