import type { LucideIcon } from 'lucide-react'
import { useId, type ChangeEvent } from 'react'

interface Props {
	icon: LucideIcon
	title: string
	description?: string
	checked: boolean
	onToggle: (value: boolean) => void
	inputValue?: string
	onInputChange?: (event: ChangeEvent<HTMLInputElement>) => void
}

export default function Switcher({ icon: Icon, title, description, checked, onToggle, inputValue, onInputChange }: Props) {
	const inputId = useId()
	return (
		<div className='py-2'>
			<div className='flex items-center gap-3'>
				<div className='grid size-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'>
					<Icon size={18} aria-hidden='true' />
				</div>
				<div className='min-w-0 flex-1'>
					<p className='text-sm font-semibold'>{title}</p>
					{description && <p className='text-xs text-slate-600 dark:text-neutral-400'>{description}</p>}
				</div>
				<button
					type='button'
					role='switch'
					aria-label={title}
					aria-checked={checked}
					onClick={() => onToggle(!checked)}
					className='grid size-12 shrink-0 place-items-center rounded-full focus-visible:outline-blue-500'
				>
					<span className={`relative h-6 w-11 rounded-full transition-colors ${checked ? 'bg-blue-600' : 'bg-slate-400 dark:bg-neutral-600'}`}>
						<span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow motion-safe:transition-transform ${checked ? 'translate-x-5' : ''}`} />
					</span>
				</button>
			</div>
			{checked && inputValue !== undefined && (
				<div className='mt-2 flex items-center justify-between gap-3 pl-12'>
					<label htmlFor={inputId} className='text-xs text-slate-600 dark:text-neutral-400'>Сумма, ₽</label>
					<input
						id={inputId}
						type='number'
						aria-label={`${title}, ₽`}
						step='any'
						inputMode='decimal'
						min='0'
						value={inputValue}
						onChange={onInputChange}
						className='min-w-0 w-32 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-base outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-800'
					/>
				</div>
			)}
		</div>
	)
}
