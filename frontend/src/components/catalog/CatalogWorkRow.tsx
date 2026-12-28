import type { NormalizedWork } from '../../types'
import { controlClass, surfaceClass, surfaceHoverClass } from '../ui/buttonStyles'

interface Props {
	work: NormalizedWork
	showCategory?: boolean
	onSelect?: (work: NormalizedWork) => void
}

export function CatalogWorkRow({ work, showCategory, onSelect }: Props) {
	const category = work.category.trim()
	const rowClass = `${surfaceClass} flex min-h-12 w-full min-w-0 items-center gap-3 rounded-xl px-3 py-3 text-left sm:px-4`
	const content = (
		<>
			<span className='min-w-0 flex-1'>
				<span className='block text-sm leading-snug font-semibold wrap-anywhere'>{work.name}</span>
				{showCategory && category && <span className='mt-1 block text-xs wrap-anywhere text-slate-600 dark:text-neutral-400'>{category}</span>}
			</span>
			<span className='max-w-[40%] shrink-0 text-right'>
				<span className='block text-sm font-semibold tabular-nums wrap-anywhere'>{work.price.toLocaleString('ru-RU')} ₽</span>
				<span className='block text-xs wrap-anywhere text-slate-600 dark:text-neutral-400'>за {work.unit}</span>
			</span>
		</>
	)

	return onSelect ? (
		<button type='button' data-work onClick={() => onSelect(work)} className={`${controlClass} ${rowClass} ${surfaceHoverClass}`}>
			{content}
		</button>
	) : <div className={rowClass}>{content}</div>
}

export function CatalogWorkList({ works, showCategory, onSelect }: Omit<Props, 'work'> & { works: NormalizedWork[] }) {
	return (
		<ul className='space-y-2 pb-1'>
			{works.map(work => (
				<li key={onSelect ? work.id || work.name : work.id}>
					<CatalogWorkRow work={work} showCategory={showCategory} onSelect={onSelect} />
				</li>
			))}
		</ul>
	)
}

export function CatalogStatus({ children }: { children: string }) {
	return <p role='status' className='py-6 text-center text-sm text-slate-600 dark:text-neutral-400'>{children}</p>
}
