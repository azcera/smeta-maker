import { Bath, Check, CookingPot, DoorOpen, Plus, Toilet } from 'lucide-react'
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react'
import Modal from './Modal'
import { useSmetaStore } from '../store/smetaStore'
import { controlClass, fieldClass, surfaceClass } from './ui/buttonStyles'

interface Props {
	open: boolean
	onClose: () => void
	value?: string
	placeId?: string
}

const placeNames = [
	{ name: 'Кухня', icon: CookingPot },
	{ name: 'Ванная', icon: Bath },
	{ name: 'Коридор', icon: DoorOpen },
	{ name: 'Санузел', icon: Toilet }
]

export default function PlaceModal({ open, ...props }: Props) {
	return open ? <PlaceForm key={props.placeId ?? "new"} {...props} /> : null
}

function PlaceForm({
	onClose,
	value = '',
	placeId
}: Omit<Props, 'open'>) {
	const { addPlace, renamePlace, showTour } = useSmetaStore()
	const editing = placeId !== undefined
	const title = editing ? 'Редактирование помещения' : 'Новое помещение'
	const [name, setName] = useState(value)
	const inputRef = useRef<HTMLInputElement>(null)
	const formId = useId()

	useEffect(() => {
		if (window.matchMedia('(pointer: coarse)').matches && (showTour || !editing)) return
		const t = requestAnimationFrame(() => {
			inputRef.current?.focus({ preventScroll: true })
		})
		return () => cancelAnimationFrame(t)
	}, [showTour, editing])

	function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault()
		const trimmed = name.trim()
		if (!trimmed || (editing && trimmed === value)) return
		if (editing) renamePlace(placeId, trimmed)
		else addPlace(trimmed)
		onClose()
	}

	return (
		<Modal
			isOpen
			title={title}
			onClose={onClose}
			tourSlot='place-tour-slot'
			description={
				<form id={formId} onSubmit={handleSubmit} className='space-y-5'>
					<div>
						<label htmlFor='placeModalInput' className='mb-2 block font-semibold'>
							Название помещения
						</label>
						<input
							id='placeModalInput'
							ref={inputRef}
							value={name}
							spellCheck
							onChange={event => {
								const text = event.target.value
								setName(text.length === 1 ? text.toUpperCase() : text)
							}}
							maxLength={200}
							placeholder='Например, гостиная'
							className={fieldClass}
						/>
					</div>
					{!editing && (
						<div role='group' aria-label='Быстрое добавление помещения'>
							<p className='place-presets-heading mb-3 font-semibold'>Быстрое добавление</p>
							<div className='place-presets-grid grid grid-cols-2 gap-2'>
								{placeNames.map(({ name: preset, icon: Icon }) => (
									<button
										key={preset}
										type='button'
										aria-label={preset}
										title={preset}
										className={`${controlClass} ${surfaceClass} place-preset flex min-h-14 min-w-0 items-center gap-2 rounded-xl p-2 text-sm font-medium hover:border-blue-300 dark:hover:border-blue-400`}
										onClick={() => {
											addPlace(preset)
											onClose()
										}}
									>
										<span className='grid size-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'>
											<Icon size={18} aria-hidden='true' />
										</span>
										<span className='place-preset-label'>{preset}</span>
									</button>
								))}
							</div>
						</div>
					)}
				</form>
			}
			buttons={{
				grey: { title: 'Отмена', onClick: onClose },
				blue: {
					id: 'bluePlaceModalButton',
					title: editing ? 'Сохранить' : 'Добавить',
					icon: editing ? Check : Plus,
					form: formId,
					disabled: !name.trim() || (editing && name.trim() === value)
				}
			}}
		/>
	)
}
