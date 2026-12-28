import { ArrowLeftRight, Check, Plus } from 'lucide-react'
import { useState, type RefObject, type SubmitEvent } from 'react'
import { Header } from '../../../components/layout/Header'
import { SelectComponent } from '../../../components/SelectComponent'
import { controlClass, fieldClass, primaryActionClass, surfaceClass } from '../../../components/ui/buttonStyles'
import { useSmetaStore } from '../../../store/smetaStore'

interface WorkFormStepProps {
	isNew: boolean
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

	const fixedPrice = unit === 'комплекс'
	const amount = (fixedPrice ? 1 : quantity) * price
	const labelClass = 'mb-2 block text-sm font-medium'

	return (
		<div id='editingPage' className='workspace-page mx-auto flex h-full min-h-0 w-full max-w-md flex-col overflow-hidden'>
			<Header
				subtitle={currentPlaceName}
				selectableSubtitle
				title={isNew ? 'Новая работа' : 'Редактирование работы'}
				onBackClick={onBack}
			/>
			<div id='work-form-tour-slot' className='tour-slot mx-4' />

			<form onSubmit={onSubmit} className='flex min-h-0 w-full flex-1 flex-col'>
				<div id='work-form-fields' className='app-scroll min-h-0 flex-1 p-4 lg:p-7'>
					<div className='mx-auto max-w-2xl space-y-4'>
						<section className={`${surfaceClass} rounded-2xl p-4 sm:p-5`}>
							<div className='mb-3 flex items-center justify-between gap-2'>
								<label htmlFor='work-name' className='font-semibold'>Название работы</label>
								{onReplace && (
									<button
										type='button'
										onClick={onReplace}
										aria-label='Заменить работу'
										className={`${controlClass} -my-3 -mr-2 flex items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950`}
									>
										<ArrowLeftRight size={16} aria-hidden='true' />Заменить
									</button>
								)}
							</div>
							<textarea
								id='work-name'
								rows={2}
								maxLength={300}
								placeholder='Например, укладка плитки'
								value={name}
								onChange={event => setName(event.target.value.replace(/[\r\n]+/g, ' '))}
								className={`${fieldClass} block field-sizing-content resize-none leading-snug`}
							/>
						</section>

						<section className={`${surfaceClass} space-y-4 rounded-2xl p-4 sm:p-5`}>
							<h2 className='font-semibold'>Стоимость работы</h2>
							<div className='grid grid-cols-2 gap-3 md:grid-cols-3'>
								<div className='min-w-0'>
									<span className={labelClass}>Ед. изм.</span>
									<SelectComponent
										name='Единица измерения'
										className='relative flex min-w-0 items-center'
										buttonClassName={`${fieldClass} flex cursor-pointer appearance-none items-center truncate pr-10 text-left`}
										options={[...new Set([unit, ...dbUnits, 'комплекс'])].map(u => ({ id: u, name: u }))}
										setValue={setUnit}
										value={unit}
									/>
								</div>
								<div className='min-w-0'>
									<label htmlFor='countInput' className={labelClass}>Количество</label>
									<input
										id='countInput'
										ref={quantityRef}
										disabled={fixedPrice}
										type='number'
										inputMode='decimal'
										step='any'
										min='0'
										placeholder='0'
										value={fixedPrice ? '1' : inputValue}
										onChange={event => {
											setInputValue(event.target.value)
											setQuantity(Number(event.target.value))
										}}
										className={fieldClass}
									/>
								</div>
								<div className='col-span-2 min-w-0 md:col-span-1'>
									<label htmlFor='work-price' className={labelClass}>
										{fixedPrice ? 'Цена за комплекс' : `Цена за ${unit}`}
									</label>
									<div className='relative'>
										<input
											type='number'
											id='work-price'
											inputMode='decimal'
											step='any'
											min='0'
											placeholder='0'
											value={price || ''}
											onChange={event => setPrice(Number(event.target.value))}
											className={`${fieldClass} pr-10`}
										/>
										<span aria-hidden='true' className='pointer-events-none absolute inset-y-0 right-4 flex items-center text-slate-500 dark:text-neutral-400'>₽</span>
									</div>
								</div>
							</div>

							<div className='flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100 px-4 py-3 tabular-nums dark:bg-neutral-800'>
								<div className='min-w-0 text-sm'>
									<span className='font-medium'>Итого</span>
									{!fixedPrice && quantity > 0 && (
										<p className='mt-0.5 wrap-anywhere text-xs text-slate-600 dark:text-neutral-400'>
											{quantity.toLocaleString('ru-RU')} {unit} × {price.toLocaleString('ru-RU')} ₽
										</p>
									)}
								</div>
								<output htmlFor='countInput work-price' className='ml-auto select-text wrap-anywhere text-xl font-semibold'>
									{amount.toLocaleString('ru-RU')} ₽
								</output>
							</div>
						</section>
					</div>
				</div>
				<footer className='app-bottom-bar shrink-0 border-t border-slate-200 dark:border-neutral-800'>
					<div className='mx-auto flex max-w-2xl justify-end'>
						<button id='addWorkButton' type='submit' className={`${primaryActionClass} w-full md:w-auto md:px-6`}>
							{isNew ? <Plus size={19} aria-hidden='true' /> : <Check size={19} aria-hidden='true' />}
							{isNew ? 'Добавить работу' : 'Сохранить изменения'}
						</button>
					</div>
				</footer>
			</form>
		</div>
	)
}
