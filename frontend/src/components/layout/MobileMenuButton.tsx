import { Menu } from 'lucide-react'
import { useContext } from 'react'
import { iconActionClass } from '../ui/buttonStyles'
import { MobileMenuContext } from './workspaceMode'

export function MobileMenuButton({ onClick }: { onClick?: () => void }) {
	const menu = useContext(MobileMenuContext)
	if (!menu) return null

	return (
		<button
			id='mobile-menu-button'
			type='button'
			aria-label='Открыть меню'
			aria-controls='mobile-workspace-menu'
			aria-expanded={menu.expanded}
			onClick={() => {
				onClick?.()
				menu.open()
			}}
			className={iconActionClass}
		>
			<Menu size={22} aria-hidden='true' />
		</button>
	)
}
