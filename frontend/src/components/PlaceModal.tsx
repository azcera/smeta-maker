import { Bath, CookingPot, DoorOpen, HousePlus, Toilet, X } from 'lucide-react'
import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { createPortal } from 'react-dom'
import { useSmetaStore } from '../store/smetaStore'
import { useEscape } from '../utils/hooks/useEscape'
import { fieldClass, iconActionClass, primaryActionClass, secondaryActionClass, surfaceClass } from './ui/buttonStyles'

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
	const [name, setName] = useState(value)
	const inputRef = useRef<HTMLInputElement>(null)
	useEscape(onClose, true, 'dialog')

	useEffect(() => {
		if (window.matchMedia('(pointer: coarse)').matches && (showTour || !value)) return
		const t = requestAnimationFrame(() => {
			inputRef.current?.focus({ preventScroll: true })
		})
		return () => cancelAnimationFrame(t)
	}, [showTour, value])

	const handleSubmit = (e: SubmitEvent<HTMLFormElement> | null) => {
		if (e) {
			e.preventDefault()
		}
		if (!name.trim()) return
		if (value.length > 0) {
			if (placeId) {
				renamePlace(placeId, name.trim())
			}
		} else {
			addPlace(name.trim())
		}
		onClose()
	}

	function addPreset(preset: string) {
		if (!preset) return
		addPlace(preset)
		onClose()
	}

	return createPortal(
		<div className='app-modal fixed inset-x-0 z-50 flex flex-col items-center px-4'>
			{/* Затемнение */}
			<div
				className='enter-fade absolute inset-0 touch-none bg-slate-950/60'
				onClick={onClose}
			/>

			{/* Модалка */}
			<div className='place-modal-viewport pointer-events-none relative grid min-h-0 w-full flex-1 place-items-center'>
				<div
					role='dialog'
					aria-modal='true'
					aria-label={value ? 'Редактирование помещения' : 'Новое помещение'}
					className={`${surfaceClass} enter-options pointer-events-auto relative flex max-h-full w-full max-w-sm flex-col overflow-hidden rounded-2xl p-4 shadow-xl`}
				>
					<div className='mb-3 flex shrink-0 items-center gap-3'>
						<span className='grid size-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 dark:bg-neutral-800 dark:text-neutral-100'>
							<HousePlus size={22} aria-hidden='true' />
						</span>
						<h2 className='min-w-0 flex-1 text-[17px] leading-tight font-bold'>
							{value.length > 0 ? 'Редактирование помещения' : 'Новое помещение'}
						</h2>
						<button
							type='button'
							aria-label='Закрыть'
							onClick={onClose}
							className={iconActionClass}
						>
							<X size={22} aria-hidden='true' />
						</button>
					</div>
					<div id='place-tour-slot' className='tour-slot' />

					<form
						onSubmit={handleSubmit}
						className='flex min-h-0 flex-col'
					>
						<div className='app-scroll -mx-1 space-y-4 px-1 pt-2 pb-3'>
							<div>
								<label
									htmlFor='placeModalInput'
									className='mb-1.5 block text-sm font-medium text-slate-700 dark:text-neutral-300'
								>
									Название
								</label>
								<input
									id='placeModalInput'
									ref={inputRef}
									value={name}
									spellCheck
									onChange={e => {
										const value =
											e.target.value.length === 1
												? e.target.value.toUpperCase()
												: e.target.value

										setName(value)
									}}
									maxLength={200}
									placeholder='Например, гостиная'
									className={fieldClass}
								/>
							</div>

							{!value && (
								<div role='group' aria-label='Быстрое добавление помещения'>
									<p className='place-presets-heading mb-2 text-sm font-medium text-slate-700 dark:text-neutral-300'>Быстрое добавление</p>
									<div className='place-presets-grid grid grid-cols-2 gap-2'>
										{placeNames.map(({ name: preset, icon: Icon }) => (
											<button key={preset} type='button' aria-label={preset} title={preset} className={`${secondaryActionClass} place-preset justify-start px-2.5 text-left font-medium`} onClick={() => addPreset(preset)}>
												<Icon size={20} aria-hidden='true' className='shrink-0 text-blue-700 dark:text-blue-400' />
												<span className='place-preset-label'>{preset}</span>
											</button>
										))}
									</div>
								</div>
							)}
						</div>
						<div className='flex shrink-0 gap-2 border-t border-slate-200 pt-3 dark:border-neutral-800'>
							<button
								type='button'
								onClick={onClose}
								className={`${secondaryActionClass} flex-1`}
							>
								Отмена
							</button>
							<button
								id='bluePlaceModalButton'
								type='submit'
								disabled={!name.trim() || name.trim() === value}
								className={`${primaryActionClass} flex-1`}
							>
								{value.length > 0 ? 'Изменить' : 'Добавить'}
							</button>
						</div>
					</form>
				</div>
			</div>
		</div>,
		document.body
	)
}
