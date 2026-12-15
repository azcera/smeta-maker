import { RefreshCw, Save } from 'lucide-react'
import { useState, type RefObject, type SubmitEvent } from 'react'
import { Header } from '../../../components/layout/Header'
import { SelectComponent } from '../../../components/SelectComponent'
import { fieldClass, primaryActionClass, secondaryActionClass } from '../../../components/ui/buttonStyles'
import { useSmetaStore } from '../../../store/smetaStore'

interface WorkFormStepProps {
	isNew: boolean
	isDark: boolean
	currentPlaceName?: string
	name: string
	setName: (val: string) => void
	unit: string
	setUnit: (val: string) => void

	quantity: number
	setQuantity: (val: number) => void
	price: number
	setPrice: (val: number) => void
	quantityRef: RefObject<HTMLInputElement | null>
	onBack: () => void
	onSubmit: (e: SubmitEvent) => void
	onReplace?: () => void
}

export function WorkFormStep({
	isNew,
	isDark,
	currentPlaceName,
	name,
	setName,
	unit,
	setUnit,
	quantity,
	setQuantity,
	price,
	setPrice,
	quantityRef,
	onBack,
	onSubmit,
	onReplace
}: WorkFormStepProps) {
	const { dbUnits } = useSmetaStore()

	const [inputValue, setInputValue] = useState<string>(
		quantity ? String(quantity) : ''
	)

	return (
		<div
			id='editingPage'
			className={`workspace-page max-w-md lg:max-w-3xl mx-auto flex flex-col h-full min-h-0 overflow-hidden w-full ${
				isDark ? 'bg-neutral-950' : 'bg-slate-100'
			}`}
		>
			<Header
				subtitle={currentPlaceName}
				selectableSubtitle
				title={isNew ? 'Новая работа' : 'Редактирование'}
				onBackClick={onBack}
			/>
			<div id='work-form-tour-slot' className='tour-slot mx-4' />

			<form
				onSubmit={onSubmit}
				className='flex min-h-0 w-full flex-1 flex-col'
			>
				<div id='work-form-fields' className='app-scroll enter-options min-h-0 flex-1 space-y-4 px-4 pt-2 pb-4'>
					<div>
						<label
							htmlFor='work-name'
							className={`select-none block text-sm mb-1.5 ${isDark ? 'text-neutral-400' : 'text-slate-600'}`}
						>
							Наименование
						</label>
						<input
							id='work-name'
							maxLength={300}
							value={name}
							onChange={e => setName(e.target.value)}
							className={fieldClass}
						/>
					</div>

					<div className='grid grid-cols-2 gap-3 sm:grid-cols-3'>
						<div className='col-span-2 min-w-0 sm:col-span-1'>
							<label
								className={`select-none block text-sm mb-1.5 ${isDark ? 'text-neutral-400' : 'text-slate-600'}`}
							>
								Ед. изм.
							</label>

							<SelectComponent
								name='Единица измерения'
								className='relative flex min-w-0 max-w-full cursor-pointer select-none items-center justify-center rounded-lg text-base'
								buttonClassName={`${fieldClass} flex items-center justify-between pr-10 appearance-none truncate text-left cursor-pointer`}
								options={[...new Set([unit, ...dbUnits, 'комплекс'])].map(u => {
									return { id: u, name: u }
								})}
								setValue={setUnit}
								value={unit}
							/>
						</div>

						<div>
							<label htmlFor='countInput'
								className={`select-none block text-sm mb-1.5 ${isDark ? 'text-neutral-400' : 'text-slate-600'}`}
							>
								Количество
							</label>
							<input
								id='countInput'
								ref={quantityRef}
								disabled={unit === 'комплекс'}
								type='number'
								inputMode='decimal'
								step='any'
								min='0'
								value={unit === 'комплекс' ? '1' : inputValue}
								onChange={e => {
									const value = e.target.value
									setInputValue(value)
									setQuantity(Number(value))
								}}
								className={fieldClass}
							/>
						</div>

						<div>
							<label htmlFor='work-price'
								className={`select-none block text-sm mb-1.5 ${isDark ? 'text-neutral-400' : 'text-slate-600'}`}
							>
								{unit === 'комплекс' ? 'Цена' : `Цена за ${unit}`}
							</label>
							<input
								type='number'
								id='work-price'
								inputMode='decimal'
								step='any'
								min='0'
								value={price || ''}
								onChange={e =>
									setPrice(e.target.value === '' ? 0 : Number(e.target.value))
								}
								className={fieldClass}
							/>
						</div>
					</div>

					<div
						className={`select-none rounded-xl px-4 py-3 flex justify-between text-sm ${isDark ? 'bg-neutral-800' : 'bg-slate-50'}`}
					>
						<span className={isDark ? 'text-neutral-400' : 'text-slate-500'}>
							Сумма
						</span>
						<span className='select-text font-medium'>
							{((unit === 'комплекс' ? 1 : quantity) * price).toLocaleString('ru-RU')} ₽
						</span>
					</div>

					{onReplace && (
						<button
							type='button'
							onClick={onReplace}
							className={`${secondaryActionClass} w-full select-none`}
						>
							<RefreshCw className='h-5 w-5' aria-hidden='true' />
							Заменить работу
						</button>
					)}
				</div>
				<div className='app-bottom-bar shrink-0 border-t border-slate-200 dark:border-neutral-800'>
					<button
						id='addWorkButton'
						type='submit'
						className={`${primaryActionClass} w-full select-none`}
					>
						<Save className='h-5 w-5' aria-hidden='true' />
						{isNew ? 'Добавить работу' : 'Сохранить'}
					</button>
				</div>
			</form>
		</div>
	)
}
