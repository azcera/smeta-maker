import { Menu } from 'lucide-react'
import { useContext } from 'react'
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
			className='grid size-12 shrink-0 place-items-center rounded-xl hover:bg-slate-200 dark:hover:bg-neutral-800'
		>
			<Menu size={22} aria-hidden='true' />
		</button>
	)
}
