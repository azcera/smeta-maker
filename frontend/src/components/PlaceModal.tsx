import { X } from 'lucide-react'
import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useSmetaStore } from '../store/smetaStore'
import { useEscape } from '../utils/hooks/useEscape'
import { SelectComponent, type SwitcherOption } from './SelectComponent'

interface Props {
	open: boolean
	onClose: () => void
	value?: string
	placeId?: string
}

const PLACE_NAMES_OPTIONS: SwitcherOption[] = [
	{
		id: 'Коридор',
		name: 'Коридор'
	},
	{
		id: 'Ванная',
		name: 'Ванная'
	},
	{
		id: 'Кухня',
		name: 'Кухня'
	},
	{
		id: 'Санузел',
		name: 'Санузел'
	}
]

export default function PlaceModal({ open, ...props }: Props) {
	return open ? <PlaceForm key={props.placeId ?? "new"} {...props} /> : null
}

function PlaceForm({
	onClose,
	value = '',
	placeId
}: Omit<Props, 'open'>) {
	const { addPlace, isDark, renamePlace } = useSmetaStore()
	const [name, setName] = useState(value)
	const inputRef = useRef<HTMLInputElement>(null)
	useEscape(onClose, true, 'dialog')

	useEffect(() => {
		// после paint модалки
		const t = requestAnimationFrame(() => {
			inputRef.current?.focus()
		})
		return () => cancelAnimationFrame(t)
	}, [])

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
				aria-label={value ? 'Редактирование помещения' : 'Новое помещение'}
				className={`relative w-full max-w-sm rounded-2xl p-6 shadow-xl ${
					isDark ? 'bg-neutral-900' : 'bg-white'
				}`}
			>
				<div className='mb-5 flex items-center justify-between gap-2'>
					<h2 className='text-lg font-semibold'>
						{value.length > 0 ? 'Редактирование помещения' : 'Новое помещение'}
					</h2>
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

				<form
					onSubmit={handleSubmit}
					className='space-y-4'
				>
					<div>
						<label
							htmlFor='placeModalInput'
							className={`block text-sm mb-1.5 ${
								isDark ? 'text-neutral-400' : 'text-slate-600'
							}`}
						>
							Введите название помещения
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
							placeholder='Например: Кухня, Ванная, Коридор...'
							className={`w-full px-4 py-3 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500 ${
								isDark
									? 'bg-neutral-800 border border-neutral-700 text-white '
									: 'bg-slate-50 border border-slate-200 text-slate-900 '
							}`}
						/>
					</div>

					{!value && (
						<>
							<p
								className={`block text-sm mb-1.5 ${
									isDark ? 'text-neutral-400' : 'text-slate-600'
								}`}
							>
								Или выберите из вариантов:
							</p>
							<SelectComponent
								name='Наименования помещений'
								options={PLACE_NAMES_OPTIONS}
								setValue={v => {
									setName(v)
									addPlace(v.trim())
									onClose()
								}}
								value={''}
							/>
						</>
					)}
					<div className='flex gap-3 pt-1'>
						<button
							type='button'
							onClick={onClose}
							className={`flex-1 min-h-12 rounded-xl text-sm font-medium cursor-pointer transition-colors ${
								isDark
									? 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300'
									: 'bg-slate-100 hover:bg-slate-200 text-slate-700'
							}`}
						>
							Отмена
						</button>
						<button
							id='bluePlaceModalButton'
							type='submit'
							disabled={name.trim() === value}
							className={`flex-1 min-h-12 rounded-xl text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50  ${name.trim() === value ? 'cursor-not-allowed' : 'cursor-pointer'}`}
						>
							{value.length > 0 ? 'Изменить' : 'Добавить'}
						</button>
					</div>
				</form>
			</div>
		</div>
	)
}
