import { useSmetaStore } from '../../../store/smetaStore'
import type { NormalizedWork } from '../../../types'

interface SearchComponentProps {
	item: NormalizedWork
	onSelectWork: (item: NormalizedWork) => void
}

export default function SearchComponent({
	item,
	onSelectWork
}: SearchComponentProps) {
	const { isDark } = useSmetaStore()
	return (
		<button
			type='button'
			data-work
			onClick={() => onSelectWork(item)}
			className={`min-h-12 w-full shrink-0 rounded-xl border px-4 py-3 text-left transition-colors ${
				isDark
					? 'bg-neutral-900 border-neutral-800 hover:bg-neutral-800'
					: 'bg-white border-slate-200 hover:bg-slate-50'
			}`}
		>
			<span className='block text-sm font-medium'>{item.name}</span>
			<span
				className={`mt-1 block text-xs ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}
			>
				{item.unit} · {item.price.toLocaleString('ru-RU')} ₽
				{item.category && ` · ${item.category}`}
			</span>
		</button>
	)
}
