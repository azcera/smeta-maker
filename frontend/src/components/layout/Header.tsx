import { ArrowLeft } from 'lucide-react'
import type { ReactElement } from 'react'
import { useSmetaStore } from '../../store/smetaStore'

interface Props {
	onBackClick: () => void
	backLabel?: string
	title: string
	subtitle?: string
	selectableSubtitle?: boolean
	backButtonClassName?: string
	headerClasses?: string
	child?: ReactElement
	action?: ReactElement
}

export function Header({
	onBackClick,
	backLabel = 'Назад',
	subtitle,
	selectableSubtitle,
	backButtonClassName,
	title,
	headerClasses,
	child,
	action
}: Props) {
	const { isDark } = useSmetaStore()

	return (
		<div
			className={`fixed top-0 left-0 right-0 z-20 px-4 pb-4 space-y-4 ${
				isDark ? 'bg-neutral-950' : 'bg-slate-100'
			} ${headerClasses ?? ''}`}
			style={{
				paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))',
				paddingLeft: 'max(1rem, env(safe-area-inset-left, 0px))',
				paddingRight: 'max(1rem, env(safe-area-inset-right, 0px))'
			}}
		>
			{/* центрируем контент хедера как на страницах */}
			<div className='max-w-md mx-auto w-full space-y-4'>
				<div className='flex items-center gap-3'>
					<button
						type='button'
						onClick={onBackClick}
						aria-label={backLabel}
						className={`${backButtonClassName ?? 'p-2 -ml-2'} shrink-0 rounded-xl cursor-pointer ${
							isDark ? 'hover:bg-neutral-800' : 'hover:bg-slate-200'
						}`}
					>
						<ArrowLeft className='w-5 h-5' />
					</button>
					<div className='min-w-0'>
						<h1 className='text-xl font-bold'>{title}</h1>
						{subtitle && (
							<p
								className={`truncate text-xs ${selectableSubtitle ? 'select-text' : ''} ${
									isDark ? 'text-neutral-400' : 'text-slate-500'
								}`}
							>
								{subtitle}
							</p>
						)}
					</div>
					{action && <div className='ml-auto shrink-0'>{action}</div>}
				</div>
				{child}
			</div>
		</div>
	)
}
