import { Moon, Sun } from 'lucide-react'
import { useSmetaStore } from '../store/smetaStore'
import { changeTheme } from './changeTheme'
import { iconActionClass } from './ui/buttonStyles'

export function ThemeToggle() {
	const isDark = useSmetaStore(state => state.isDark)
	const Icon = isDark ? Sun : Moon
	const label = isDark ? 'Включить светлую тему' : 'Включить тёмную тему'

	return (
		<button
			type='button'
			aria-label={label}
			title={label}
			onClick={() => changeTheme(!isDark)}
			className={iconActionClass}
		>
			<Icon size={22} aria-hidden='true' />
		</button>
	)
}
