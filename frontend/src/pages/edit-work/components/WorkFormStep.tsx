import { RefreshCw, Save } from 'lucide-react'
import { useState, type RefObject, type SubmitEvent } from 'react'
import { Header } from '../../../components/layout/Header'
import { SelectComponent } from '../../../components/SelectComponent'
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
	const inputClass = `w-full min-h-[54px] px-4 py-3 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
		isDark
			? 'bg-neutral-900 border border-neutral-700 text-white placeholder:text-neutral-500'
			: 'bg-white border border-slate-200 text-slate-900 placeholder:text-slate-400'
	}`

	const { dbUnits } = useSmetaStore()

	const [inputValue, setInputValue] = useState<string>(
		quantity ? String(quantity) : ''
	)

	return (
		<div
			id='editingPage'
			className={`max-w-md mx-auto flex flex-col h-dvh overflow-hidden relative w-full ${
				isDark ? 'bg-neutral-950' : 'bg-slate-100'
			}`}
		>
			<Header
				subtitle={currentPlaceName}
				selectableSubtitle
				title={isNew ? 'Новая работа' : 'Редактирование'}
				onBackClick={onBack}
				headerClasses='static! shrink-0'
				backButtonClassName='grid size-11 place-items-center'
			/>

			<form
				onSubmit={onSubmit}
				className='app-scroll flex min-h-0 w-full flex-1 flex-col gap-4 px-4 pt-2'
				style={{
					paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))'
				}}
			>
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
						className={inputClass}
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
							buttonClassName={`w-full min-h-[54px] flex items-center justify-between pr-10 appearance-none truncate text-left cursor-pointer px-4 py-3 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
								isDark
									? 'bg-neutral-900 border border-neutral-700 text-white placeholder:text-neutral-500'
									: 'bg-white border border-slate-200 text-slate-900 placeholder:text-slate-400'
							}`}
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
							className={inputClass}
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
							className={inputClass}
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

				<div className='mt-auto flex shrink-0 flex-col gap-2'>
					{onReplace && (
						<button
							type='button'
							onClick={onReplace}
							className='flex min-h-12 w-full select-none items-center justify-center gap-2 rounded-2xl bg-slate-200 font-semibold hover:bg-slate-300 dark:bg-neutral-800 dark:hover:bg-neutral-700'
						>
							<RefreshCw className='h-5 w-5' aria-hidden='true' />
							Заменить работу
						</button>
					)}
					<button
						id='addWorkButton'
						type='submit'
						className={`select-none w-full min-h-14 font-semibold rounded-2xl flex items-center justify-center gap-2 cursor-pointer ${
							isDark
								? 'bg-white text-black hover:bg-neutral-100'
								: 'bg-blue-600 text-white hover:bg-blue-700'
						}`}
					>
						<Save className='h-5 w-5' aria-hidden='true' />
						{isNew ? 'Добавить работу' : 'Сохранить'}
					</button>
				</div>
			</form>
		</div>
	)
}
