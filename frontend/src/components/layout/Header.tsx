import { ArrowLeft } from 'lucide-react'
import type { ReactElement } from 'react'
import { useSmetaStore } from '../../store/smetaStore'
import { useEscape } from '../../utils/hooks/useEscape'

interface Props {
	onBackClick: () => void
	backLabel?: string
	title: string
	titleId?: string
	subtitle?: string
	selectableSubtitle?: boolean
	overlay?: boolean
	headerClasses?: string
	child?: ReactElement
	action?: ReactElement
}

export function Header({
	onBackClick,
	backLabel = 'Назад',
	subtitle,
	selectableSubtitle,
	overlay = false,
	title,
	titleId,
	headerClasses,
	child,
	action
}: Props) {
	const { isDark } = useSmetaStore()
	useEscape(onBackClick)

	return (
		<header
			className={`${overlay ? 'absolute inset-x-0 top-0' : 'relative shrink-0'} z-20 px-4 pb-4 ${
				isDark ? 'bg-neutral-950' : 'bg-slate-100'
			} ${headerClasses ?? ''}`}
			style={{
				paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))',
				paddingLeft: 'max(1rem, env(safe-area-inset-left, 0px))',
				paddingRight: 'max(1rem, env(safe-area-inset-right, 0px))'
			}}
		>
			{/* центрируем контент хедера как на страницах */}
			<div className='mx-auto w-full space-y-4'>
				<div className='flex items-center gap-3'>
					<button
						type='button'
						onClick={onBackClick}
						aria-label={backLabel}
						className={`grid size-12 shrink-0 place-items-center rounded-xl ${
							isDark ? 'hover:bg-neutral-800' : 'hover:bg-slate-200'
						}`}
					>
						<ArrowLeft size={22} aria-hidden='true' />
					</button>
					<div className='min-w-0'>
						<h1 id={titleId} className='text-xl leading-7 font-bold'>{title}</h1>
						{subtitle && (
							<p
								title={subtitle}
								className={`no-touch-selection truncate text-xs leading-4 ${selectableSubtitle ? 'select-text' : ''} ${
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
		</header>
	)
}
