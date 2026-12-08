import { Check } from 'lucide-react'
import { primaryActionClass } from '../../../components/ui/buttonStyles'

interface BottomActionBarProps {
	total: number
	showTotal: boolean
	isReorder: boolean
	onFinishReorder: () => void
}

export function BottomActionBar({
	total,
	showTotal,
	isReorder,
	onFinishReorder
}: BottomActionBarProps) {
	const formattedTotal = `${total.toLocaleString('ru-RU')} ₽`

	return (
		<footer className='pointer-events-none absolute inset-x-0 bottom-0 z-30'>
			<div
				className='flex items-center justify-end px-3 min-[360px]:px-4'
				style={{
					paddingBottom: 'max(env(safe-area-inset-bottom), 8px)'
				}}
			>
				<div
					aria-hidden={!showTotal}
					className={`absolute bottom-full left-1/2 mb-3 flex min-h-12 max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1.5 rounded-2xl bg-slate-200 px-3 text-sm whitespace-nowrap text-slate-700 dark:bg-neutral-800 dark:text-neutral-200 motion-safe:transition-[opacity,translate] motion-safe:duration-180 motion-safe:ease-out ${
						showTotal ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'
					}`}
				>
					<span>Итого</span>
					<span className='truncate font-semibold text-slate-900 dark:text-white'>{formattedTotal}</span>
				</div>

				{isReorder && (
					<button
						type='button'
						id='saveReorder'
						onClick={onFinishReorder}
						className={`pointer-events-auto flex-1 ${primaryActionClass}`}
					>
						<Check size={22} aria-hidden='true' />
						Сохранить изменения
					</button>
				)}
			</div>
		</footer>
	)
}
