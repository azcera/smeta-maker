import {
	AirVent, Armchair, Boxes, BrickWall, ClipboardList, DoorOpen, Droplets, Flame, Folder, Grid2X2,
	Hammer, HardHat, Layers, PaintRoller, Pipette, Ruler, Shovel, Snowflake,
	Square, TreeDeciduous, Wrench, Zap
} from 'lucide-react'
import { Link, type LinkProps } from 'react-router-dom'
import { controlClass, surfaceClass } from '../ui/buttonStyles'

const categoryStyles = [
	[/демонтаж|разбор|снос/, Hammer, 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'],
	[/электр|слаботоч|освещен|кабел/, Zap, 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'],
	[/сантех|водопровод|канализ|водоснаб|трубопровод/, Droplets, 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'],
	[/отоплен|радиатор|котель|тёпл.*пол|тепл.*пол/, Flame, 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300'],
	[/вентиляц|кондицион/, AirVent, 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'],
	[/гидроизоля|герметизац/, Pipette, 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300'],
	[/теплоизоля|утеплен|шумоизоля/, Snowflake, 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'],
	[/плиточ|плитк|керамогранит|мозаик/, Grid2X2, 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950 dark:text-fuchsia-300'],
	[/отделоч|отделк|маляр|штукатур|шпакл|покрас|обо[еи]/, PaintRoller, 'bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300'],
	[/двер|окон|окн|остеклен/, DoorOpen, 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'],
	[/потол/, Square, 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'],
	[/полы|полов|полу|полам|стяжк|наполь|ламинат|паркет/, Layers, 'bg-lime-100 text-lime-900 dark:bg-lime-950 dark:text-lime-300'],
	[/кладк|стен|перегород|гипсокартон|кирпич/, BrickWall, 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'],
	[/мебел|столяр/, Armchair, 'bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300'],
	[/землян|земель|грунт|фундамент/, Shovel, 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-300'],
	[/благоустрой|ландшафт|озелен/, TreeDeciduous, 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'],
	[/замер|проектир|подготов/, Ruler, 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'],
	[/строител|фасад|кровл|бетон/, HardHat, 'bg-stone-200 text-stone-800 dark:bg-stone-800 dark:text-stone-200'],
	[/монтаж|ремонт/, Wrench, 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200']
] as const

const otherStyles = [
	[Folder, 'bg-gray-200 text-gray-800 dark:bg-neutral-700 dark:text-neutral-100'],
	[Boxes, 'bg-lime-100 text-lime-900 dark:bg-lime-950 dark:text-lime-300'],
	[ClipboardList, 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'],
	[Folder, 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'],
	[Boxes, 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950 dark:text-cyan-300']
] as const

const shortLabels = new Map([
	['демонтажные работы', 'Демонтаж'],
	['электромонтажные работы', 'Электрика'],
	['сантехнические работы', 'Сантехника'],
	['отделочные работы', 'Отделка'],
	['штукатурные работы', 'Штукатурка'],
	['общестроительные работы', 'Строительство'],
	['вентиляция и кондиционирование', 'Климат и вентиляция'],
	['благоустройство', 'Благо\u00adустройство']
])

function categoryVisual(name: string) {
	const style = categoryStyles.find(([pattern]) => pattern.test(name))
	if (style) return [style[1], style[2]] as const
	if (name === 'без категории') return otherStyles[0]
	const hash = [...name].reduce((value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) >>> 0, 0)
	return otherStyles[hash % otherStyles.length]
}

type Props = { categories: string[] } & (
	| { onSelect: (category: string) => void; linkFor?: never }
	| { linkFor: (category: string) => Pick<LinkProps, 'to' | 'state'>; onSelect?: never }
)

const tileClass = `${controlClass} ${surfaceClass} flex h-full min-h-28 w-full min-w-0 flex-col items-center gap-2.5 rounded-xl px-1 py-3 text-center text-sm leading-tight font-semibold hyphens-auto wrap-anywhere hover:border-blue-300 dark:hover:border-blue-700`

export function CategoryGrid({ categories, onSelect, linkFor }: Props) {
	return (
		<div className='catalog-category-grid enter-options'>
			<ul aria-label='Категории работ'>
				{categories.map(category => {
					const name = category.trim() || 'Без категории'
					const normalized = name.toLowerCase()
					const label = shortLabels.get(normalized) ?? name
					const accessibleLabel = label.replaceAll('\u00ad', '') === name ? undefined : `${label} — ${name}`
					const [Icon, color] = categoryVisual(normalized)
					const content = (
						<>
							<span className={`grid size-12 shrink-0 place-items-center rounded-xl ${color}`}>
								<Icon size={28} strokeWidth={2.2} aria-hidden='true' />
							</span>
							<span className='flex min-w-0 flex-1 items-center'>{label}</span>
						</>
					)
					return (
						<li key={category} className='min-w-0'>
							{linkFor ? (
								<Link {...linkFor(category)} className={tileClass} title={name} aria-label={accessibleLabel}>{content}</Link>
							) : (
								<button type='button' data-category className={tileClass} title={name} aria-label={accessibleLabel} onClick={() => onSelect(category)}>
									{content}
								</button>
							)}
						</li>
					)
				})}
			</ul>
		</div>
	)
}
