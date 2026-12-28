import { categoryName } from './categoryName'
import {
	LayoutGrid, List, AirVent, Anvil, BrickWall, ChevronRight, DoorOpen, Droplets, Fence, Flame,
	Folder, Grid2X2, Grid3X3, Hammer, Layers, Paintbrush, PaintRoller, PanelTop,
	PanelTopDashed, PanelsTopLeft, Shield, Shovel, Sparkles,
	Wallpaper, Waves, Zap, type LucideIcon
} from 'lucide-react'
import { useId, type CSSProperties } from 'react'
import { Link, type LinkProps } from 'react-router-dom'
import { useSmetaStore } from '../../store/smetaStore'
import { controlClass, surfaceClass } from '../ui/buttonStyles'
import { ConcreteMixer, Drywall, FacadeScaffolding, LogCabin, Roof, ScreedFloat } from './categoryIcons'

const categoryStyles = new Map<string, readonly [LucideIcon, string]>([
	['без категории', [Folder, '#62686f']],
	['бетонные работы', [ConcreteMixer, '#75859d']],
	['гипсокартонные работы', [Drywall, '#a99572']],
	['двери', [DoorOpen, '#855232']],
	['декоративная отделка', [Sparkles, '#c24bc6']],
	['демонтажные работы', [Hammer, '#bb234f']],
	['деревянное домостроение', [LogCabin, '#b57427']],
	['дренажные работы', [Waves, '#1aa899']],
	['заборы и ворота', [Fence, '#25884a']],
	['земляные работы', [Shovel, '#745a28']],
	['изоляционные работы', [Shield, '#584bbb']],
	['кладочные работы', [BrickWall, '#a94536']],
	['климатическое оборудование', [AirVent, '#61b8d3']],
	['кровельные работы', [Roof, '#713756']],
	['малярные работы', [PaintRoller, '#e04c9b']],
	['напольные покрытия', [Layers, '#7b9b2b']],
	['натяжные потолки', [PanelTopDashed, '#a08bf1']],
	['облицовочные работы', [Grid2X2, '#0f6e67']],
	['окна', [PanelsTopLeft, '#3672d0']],
	['отопление', [Flame, '#ef761f']],
	['поклейка обоев', [Wallpaper, '#749259']],
	['потолки', [PanelTop, '#405a8a']],
	['сантехнические работы', [Droplets, '#0084ae']],
	['сварочные работы', [Anvil, '#e14432']],
	['стяжка пола', [ScreedFloat, '#938644']],
	['тротуарная плитка', [Grid3X3, '#4d5680']],
	['фасадные работы', [FacadeScaffolding, '#d4826c']],
	['штукатурные работы', [Paintbrush, '#c28da4']],
	['электромонтажные работы', [Zap, '#e4b915']]
])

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

type CategoryVisual = { color: string } & ({ Icon: LucideIcon; initials?: never } | { initials: string; Icon?: never })

function categoryVisuals(categories: string[]) {
	const visuals = new Map<string, CategoryVisual>()
	const usedStyles = new Set<string>()
	const usedInitials = new Set<string>()

	for (const category of [...new Set(categories)].sort()) {
		const name = category.trim().toLowerCase().replace(/\s+/g, ' ') || 'без категории'
		const style = categoryStyles.get(name)
		if (style && !usedStyles.has(name)) {
			usedStyles.add(name)
			visuals.set(category, { Icon: style[0], color: style[1] })
			continue
		}

		const words = name.match(/[\p{L}\p{N}]+/gu) ?? []
		const base = (words.slice(0, 2).map(word => [...word][0]).join('') || '?').toUpperCase()
		let initials = base
		for (let suffix = 2; usedInitials.has(initials); suffix++) initials = `${base}${suffix}`

		const hue = usedInitials.size * 137.507764 % 360
		usedInitials.add(initials)
		visuals.set(category, { initials, color: `hsl(${hue} 58% 43%)` })
	}

	return visuals
}

type Props = { categories: string[] } & (
	| { onSelect: (category: string) => void; linkFor?: never }
	| { linkFor: (category: string) => Pick<LinkProps, 'to' | 'state'>; onSelect?: never }
)

const tileClass = `${controlClass} ${surfaceClass} flex h-full w-full min-w-0 items-center gap-3 rounded-xl px-3 py-3 text-left text-sm leading-tight font-semibold hyphens-auto wrap-anywhere hover:border-blue-300 dark:hover:border-blue-700`
const iconClass = 'category-icon grid size-9 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--category-color)_12%,white)] text-[color:color-mix(in_srgb,var(--category-color)_55%,black)] dark:bg-[color-mix(in_srgb,var(--category-color)_25%,#171717)] dark:text-[color:color-mix(in_srgb,var(--category-color)_58%,white)]'
const textRowClass = `${controlClass} flex h-full min-h-12 w-full items-center gap-3 border-b border-slate-200 dark:border-neutral-800 px-2 py-3 text-left text-sm font-medium hover:bg-slate-50 dark:hover:bg-neutral-800`
const modeLabelClass = 'relative flex min-h-10 items-center justify-center gap-2 cursor-pointer rounded-lg px-3 text-sm font-medium motion-safe:transition-colors peer-checked:text-blue-700 dark:peer-checked:text-blue-300 peer-focus-visible:outline-2 peer-focus-visible:outline-blue-600 dark:peer-focus-visible:outline-blue-400'
const viewOptions = [['icons', 'Плитки'], ['text', 'Список']] as const

export function CategoryGrid({ categories, onSelect, linkFor }: Props) {
	const categoryView = useSmetaStore(store => store.categoryView)
	const setCategoryView = useSmetaStore(store => store.setCategoryView)
	const viewGroup = useId()
	const showIcons = categoryView === 'icons'
	const visuals = categoryVisuals(categories)
	const categoryClass = showIcons ? tileClass : textRowClass

	if (categories.length === 0) return null

	return (
		<div className='space-y-2'>
			<div className="category-toolbar">
				<h2>Категории работ <span>{categories.length}</span></h2>
				<fieldset className="relative grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-neutral-900">
					<legend className='sr-only'>Вид категорий</legend>
					<span aria-hidden='true' className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-white shadow-sm dark:bg-neutral-700 motion-safe:transition-transform motion-safe:duration-250 ${showIcons ? '' : 'translate-x-full'}`} />
					{viewOptions.map(([value, label]) => (
						<label key={value}>
							<input type='radio' name={viewGroup} value={value} checked={categoryView === value} onChange={() => setCategoryView(value)} className='peer sr-only' />
							<span className={modeLabelClass}>{value === 'icons' ? <LayoutGrid size={17} /> : <List size={17} />}{label}</span>
						</label>
					))}
				</fieldset>
			</div>
			<div key={categoryView} className={showIcons ? 'catalog-category-grid enter-fade' : 'enter-fade'}>
				<ul aria-label='Категории работ' className={showIcons ? undefined : 'grid grid-cols-1 gap-2 md:grid-cols-[repeat(auto-fit,minmax(min(100%,19rem),1fr))] md:gap-x-3'}>
					{categories.map(category => {
						const name = categoryName(category)
						const label = showIcons ? shortLabels.get(name.toLowerCase()) ?? name : name
						const accessibleLabel = label.replaceAll('\u00ad', '') === name ? undefined : `${label} — ${name}`
						const visual = visuals.get(category)
						const Icon = visual?.Icon
						const content = visual ? (
							<>
								<span className={showIcons ? iconClass : 'grid size-6 shrink-0 place-items-center text-slate-500 dark:text-neutral-400'} style={{ '--category-color': visual.color } as CSSProperties} aria-hidden='true'>
									{Icon ? <Icon size={21} strokeWidth={1.8} /> : <span className='text-base'>{visual.initials}</span>}
								</span>
								<span className='flex min-w-0 flex-1 items-center'>{label}</span>
							</>
						) : (
							<>
								<span className='min-w-0 wrap-break-word'>{name}</span>
								<ChevronRight size={20} className='shrink-0' aria-hidden='true' />
							</>
						)
						return (
							<li key={category} className='min-w-0'>
								{linkFor ? (
									<Link {...linkFor(category)} className={categoryClass} title={name} aria-label={accessibleLabel}>{content}</Link>
								) : (
									<button type='button' data-category className={categoryClass} title={name} aria-label={accessibleLabel} onClick={() => onSelect(category)}>
										{content}
									</button>
								)}
							</li>
						)
					})}
				</ul>
			</div>
		</div>
	)
}
