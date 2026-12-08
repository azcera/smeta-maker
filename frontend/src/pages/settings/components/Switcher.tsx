import type { LucideIcon } from 'lucide-react'
import type { ChangeEvent } from 'react'
import { useSmetaStore } from '../../../store/smetaStore'

interface Props {
	icons: {
		dark: LucideIcon
		light?: LucideIcon
	}
	switchable: boolean
	setSwitchable: (value: boolean) => void
	title: string
	description: {
		enabled: string
		disabled: string
	}
	inputValue?: string
	onInputChange?: (e: ChangeEvent<HTMLInputElement>) => void
}

export default function Switcher({
	icons,
	switchable,
	setSwitchable,
	title,
	description,
	inputValue,
	onInputChange
}: Props) {
	const { isDark } = useSmetaStore()

	const IconToRender = isDark ? icons.dark : icons.light || icons.dark

	return (
		<div
			className={`select-none rounded-2xl p-5 ${
				isDark ? 'bg-neutral-900' : 'bg-white border border-slate-200 shadow-sm'
			}`}
		>
			<div className='flex items-center justify-between gap-3'>
				<div className='flex min-w-0 flex-1 items-center gap-3'>
					<IconToRender
						className={`size-5 shrink-0 ${isDark ? 'text-blue-400' : 'text-amber-500'}`}
					/>

					<div>
						<p className='font-medium text-sm'>{title}</p>
						<p
							className={`text-xs ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}
						>
							{switchable ? description.enabled : description.disabled}
						</p>
					</div>
				</div>

				<button
					type="button"
					role="switch"
					aria-label={title}
					aria-checked={switchable}
					onClick={() => setSwitchable(!switchable)}
					className='grid h-12 w-14 shrink-0 place-items-center rounded-full'
				>
					<span
						className={`relative h-8 w-14 rounded-full transition-colors ${
							switchable ? 'bg-blue-600' : 'bg-slate-300'
						}`}
					>
						<span className={`absolute top-1 left-1 size-6 rounded-full bg-white shadow transition-transform ${switchable ? 'translate-x-6' : ''}`} />
					</span>
				</button>
			</div>
			{inputValue ? (
				<>
					<div
						className={`flex items-center mt-5 space-x-5 ${switchable ? 'opacity-100' : 'opacity-30'}`}
					>
						<input
							type='number'
							aria-label={title + ', ₽'}
							step='any'
							disabled={!switchable}
							inputMode='decimal'
							min='0'
							value={inputValue}
							onChange={onInputChange}
							className={` w-full px-4 py-3 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
								isDark
									? 'bg-neutral-800 border border-neutral-700 text-white '
									: 'bg-slate-50 border border-slate-200 text-slate-900 '
							}
					
					`}
						/>
						<label htmlFor=''>руб.</label>
					</div>
				</>
			) : null}
		</div>
	)
}
