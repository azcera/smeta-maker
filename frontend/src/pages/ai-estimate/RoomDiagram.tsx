import { formatNumber } from './aiDraft'
import type { RoomPlan } from './aiDraft'

const wallLabels = { top: 'Верхняя стена', right: 'Правая стена', bottom: 'Нижняя стена', left: 'Левая стена' }
const number = (value: number | null) => value === null ? '?' : formatNumber(value)

export function RoomDiagram({ plan }: { plan: RoomPlan }) {
	const scale = Math.min(222 / plan.width, 142 / plan.length)
	const width = plan.width * scale
	const height = plan.length * scale
	const left = (320 - width) / 2
	const top = (210 - height) / 2
	const right = left + width
	const bottom = top + height
	const { floor, wallsGross, wallsNet } = plan.metrics

	return (
		<figure className='rounded-2xl border border-slate-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900'>
			<figcaption className='font-semibold'>{plan.name}</figcaption>
			<svg viewBox='0 0 320 210' role='img' aria-label={`План помещения ${plan.name}, ${number(plan.width)} на ${number(plan.length)} м`} className='mx-auto my-2 w-full max-w-sm text-slate-900 dark:text-white'>
				<rect x={left} y={top} width={width} height={height} fill='currentColor' fillOpacity='.04' stroke='currentColor' strokeWidth='3' />
				<path d={`M${left} ${top - 17}H${right} M${left} ${top - 22}v10 M${right} ${top - 22}v10 M${left - 14} ${top}V${bottom} M${left - 19} ${top}h10 M${left - 19} ${bottom}h10`} stroke='currentColor' opacity='.55' fill='none' />
				<g fill='currentColor' fontSize='12' textAnchor='middle'>
					<text x='160' y={top - 23}>{number(plan.width)} м</text>
					<text transform={`translate(${left - 22} 105) rotate(-90)`}>{number(plan.length)} м</text>
				</g>
				{plan.openings.map(({ wall, offset, width: size, kind }, index) => {
					if (!wall || offset === null) return null
					const horizontal = wall === 'top' || wall === 'bottom'
					const x = horizontal ? left + offset * scale : wall === 'left' ? left : right
					const y = horizontal ? wall === 'top' ? top : bottom : top + offset * scale
					const color = kind === 'window' ? 'text-blue-600 dark:text-blue-400' : 'text-amber-700 dark:text-amber-400'
					if (size === null) return <circle key={index} cx={x} cy={y} r='4' fill='currentColor' className={color} />
					const endX = x + (horizontal ? size * scale : 0)
					const endY = y + (horizontal ? 0 : size * scale)
					return (
						<g key={index} className={color}>
							<line x1={x} y1={y} x2={endX} y2={endY} stroke='currentColor' strokeWidth='5' />
							<text x={(x + endX) / 2 + (horizontal ? 0 : wall === 'left' ? 10 : 8)} y={(y + endY) / 2 + (wall === 'top' ? 14 : wall === 'bottom' ? -8 : 4)} fill='currentColor' fontSize='10' textAnchor={horizontal ? 'middle' : 'start'}>{number(size)} м</text>
						</g>
					)
				})}
			</svg>
			<dl className='flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-neutral-400'>
				<div><dt className='inline'>Пол и потолок </dt><dd className='inline'>{number(floor)} м²</dd></div>
				{plan.height !== null && <div><dt className='inline'>Высота </dt><dd className='inline'>{number(plan.height)} м</dd></div>}
				{wallsGross !== null && <div><dt className='inline'>Стены {wallsNet === null ? 'до вычета проёмов' : 'с вычетом проёмов'} </dt><dd className='inline'>{number(wallsNet ?? wallsGross)} м²</dd></div>}
			</dl>
			{plan.openings.length > 0 && (
				<ul className='mt-3 space-y-1 text-xs'>
					{plan.openings.map(({ kind, wall, width, height, offset }, index) => (
						<li key={index}>
							<span className={kind === 'window' ? 'text-blue-700 dark:text-blue-400' : 'text-amber-800 dark:text-amber-400'}>{kind === 'window' ? 'Окно' : 'Дверь'}</span>
							{' · '}{wall ? wallLabels[wall] : 'стена не указана'}{' · '}{number(width)} × {number(height)} м
							{offset !== null && ` · отступ ${number(offset)} м${wall ? (wall === 'top' || wall === 'bottom' ? ' слева' : ' сверху') : ''}`}
						</li>
					))}
				</ul>
			)}
		</figure>
	)
}
