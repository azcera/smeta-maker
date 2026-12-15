import { Search } from 'lucide-react'
import type { Ref } from 'react'
import { fieldClass } from '../ui/buttonStyles'

interface Props {
	id?: string
	value: string
	onChange: (value: string) => void
	inputRef?: Ref<HTMLInputElement>
}

export function WorkSearchField({ id, value, onChange, inputRef }: Props) {
	return (
		<div className='relative'>
			<Search size={20} aria-hidden='true' className='pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-500 dark:text-neutral-400' />
			<input
				id={id}
				ref={inputRef}
				type='search'
				aria-label='Поиск работ'
				placeholder='Поиск по названию работы'
				value={value}
				onChange={event => onChange(event.target.value)}
				className={`${fieldClass} pl-11`}
			/>
		</div>
	)
}
