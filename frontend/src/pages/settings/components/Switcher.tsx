import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'
import { DecimalInput } from '../../../components/ui/DecimalInput'
import { controlClass, fieldClass } from '../../../components/ui/buttonStyles'

interface Props {
	icon: LucideIcon
	title: string
	description?: string
	checked: boolean
	onToggle: (value: boolean) => void
	hideInput?: boolean
	combined?: boolean
	onInputFocus?: () => void
	inputValue?: number
	onInputChange?: (value: number) => void
}

export default function Switcher({ icon: Icon, title, description, checked, onToggle, hideInput, combined, onInputFocus, inputValue, onInputChange }: Props) {
	const inputId = useId()
	const visible = checked && !hideInput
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
					className={`${controlClass} grid size-12 shrink-0 place-items-center rounded-xl`}
				>
					<span className={`relative h-6 w-11 rounded-full motion-safe:transition-colors ${checked ? 'bg-blue-700 dark:bg-blue-500' : 'bg-slate-500 dark:bg-neutral-600'}`}>
						<span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow motion-safe:transition-transform ${checked ? 'translate-x-5' : ''}`} />
					</span>
				</button>
			</div>
			{inputValue !== undefined && (
				<div inert={!visible} className={`grid motion-safe:transition-[grid-template-rows,opacity] duration-200 ${visible ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
					<div className='overflow-hidden'>
						<div className='flex items-center justify-between gap-3 pt-2 pl-12'>
							<label key={String(combined)} htmlFor={inputId} className='enter-options text-xs text-slate-600 dark:text-neutral-400'>{combined ? 'Общая сумма' : 'Сумма'}, ₽</label>
							<DecimalInput
								id={inputId}
								onFocus={onInputFocus}
								aria-label={combined ? 'Общая сумма, ₽' : `${title}, ₽`}
								value={inputValue}
								onValueChange={value => onInputChange?.(Number(value))}
								className={`${fieldClass} min-w-0 max-w-32`}
							/>
						</div>
					</div>
				</div>
			)}
		</div>
	)
}
