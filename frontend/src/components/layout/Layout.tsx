import { Outlet } from 'react-router-dom'

export default function Layout() {
	return (
		<div className='flex h-full w-full flex-1 flex-col overflow-hidden bg-slate-100 text-slate-900 transition-colors dark:bg-neutral-950 dark:text-white'>
			<Outlet />
		</div>
	)
}
