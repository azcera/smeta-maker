import { ChevronRight } from 'lucide-react'
import { useSmetaStore } from '../../../store/smetaStore'

interface Props {
	item: string
	onSelectCategory: () => void
}

export function CategoryComponent({ item, onSelectCategory }: Props) {
	const { isDark } = useSmetaStore()
	return (
		<button
			type='button'
			data-category
			onClick={onSelectCategory}
			className={`flex min-h-12 w-full shrink-0 items-center justify-between gap-2 rounded-xl border px-4 py-3 text-left transition-colors ${
				isDark
					? 'bg-neutral-900 border-neutral-800 hover:bg-neutral-800'
					: 'bg-white border-slate-200 hover:bg-slate-50'
			}`}
		>
			<span className='text-sm font-medium'>{item || 'Без категории'}</span>
			<ChevronRight className='shrink-0' aria-hidden='true' />
		</button>
	)
}
