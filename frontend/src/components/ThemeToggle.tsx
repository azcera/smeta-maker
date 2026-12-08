import { Moon, Sun } from 'lucide-react'
import { useSmetaStore } from '../store/smetaStore'

export function ThemeToggle() {
	const isDark = useSmetaStore(state => state.isDark)
	const setDark = useSmetaStore(state => state.setDark)
	const Icon = isDark ? Sun : Moon
	const label = isDark ? 'Включить светлую тему' : 'Включить тёмную тему'

	return (
		<button
			type='button'
			aria-label={label}
			title={label}
			onClick={() => setDark(!isDark)}
			className='grid size-12 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 outline-none transition-colors hover:bg-slate-200 focus-visible:ring-2 focus-visible:ring-blue-500 dark:bg-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-700'
		>
			<Icon size={22} aria-hidden='true' />
		</button>
	)
}
