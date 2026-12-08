import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import type { GeneratedSmeta } from '../../api/smetaApi'
import { EstimatePreview } from '../../pages/home/components/EstimatePreview'
import { useSmetaExport } from '../../pages/home/hooks/useSmetaExport'
import { WorkspaceExportContext } from '../../pages/home/hooks/useWorkspaceExport'
import type { ModalMessageType } from '../../types'
import Modal from '../Modal'
import { WorkspaceSidebar } from './WorkspaceSidebar'
import { MobileMenuContext, useWorkspaceMode, WorkspaceContext } from './workspaceMode'

export default function Layout() {
	const mode = useWorkspaceMode()
	const location = useLocation()
	const navigate = useNavigate()
	const exportRequest = useRef<symbol | null>(null)
	const [estimate, setEstimate] = useState<GeneratedSmeta | null>(null)
	const [error, setError] = useState<(ModalMessageType & { projectPath: string }) | null>(null)
	const { handleSave, saving } = useSmetaExport()
	const [drawerLocation, setDrawerLocation] = useState<string | null>(null)
	const desktop = mode !== 'mobile'
	const drawerOpen = mode !== 'dock' && drawerLocation === location.key
	const [currentLocationKey, setCurrentLocationKey] = useState(location.key)

	if (drawerLocation !== null && (drawerLocation !== location.key || mode === 'dock')) {
		setDrawerLocation(null)
	}
	if (currentLocationKey !== location.key) {
		setCurrentLocationKey(location.key)
		setEstimate(null)
		setError(null)
	}

	useLayoutEffect(() => () => { exportRequest.current = null }, [location.key])

	function save(projectPath: string) {
		if (saving) return
		const request = Symbol()
		exportRequest.current = request
		void handleSave(
			generated => { if (exportRequest.current === request) setEstimate(generated) },
			message => { if (exportRequest.current === request) setError({ ...message, projectPath }) }
		)
	}

	function closePreview() {
		setEstimate(null)
		requestAnimationFrame(() => document.getElementById(desktop ? 'generate-estimate' : 'mobile-menu-button')?.focus({ preventScroll: true }))
	}

	function changeDrawer(open: boolean) {
		setDrawerLocation(open ? location.key : null)
		if (!open && !desktop) {
			requestAnimationFrame(() => {
				if (!document.activeElement?.closest('[role="dialog"]')) {
					document.getElementById('mobile-menu-button')?.focus({ preventScroll: true })
				}
			})
		}
	}

	return (
		<WorkspaceContext.Provider value={desktop}>
			<WorkspaceExportContext.Provider value={{ save, saving }}>
				<div className={`relative flex h-full w-full flex-1 overflow-hidden bg-slate-100 text-slate-900 dark:bg-neutral-950 dark:text-white ${desktop ? 'isolate' : ''}`}>
					<WorkspaceSidebar
						docked={mode === 'dock'}
						mobile={!desktop}
						drawerOpen={drawerOpen}
						onDrawerChange={changeDrawer}
					/>
					<div className={`relative flex min-w-0 flex-1 flex-col overflow-hidden ${desktop ? 'workspace-content' : 'isolate'}`} inert={drawerOpen}>
						<MobileMenuContext.Provider value={desktop ? null : { open: () => changeDrawer(true), expanded: drawerOpen }}>
							<div className={estimate ? 'hidden' : 'contents'}><Outlet /></div>
						</MobileMenuContext.Provider>
						{estimate && <EstimatePreview estimate={estimate} onClose={closePreview} />}
					</div>
				</div>
				{error && createPortal(
					<Modal
						isOpen
						title={error.title}
						description={error.description}
						onClose={() => setError(null)}
						buttons={{ blue: { title: 'Ок', onClick: () => {
							setError(null)
							navigate(`${error.projectPath}/settings?focus=true`)
						} } }}
					/>,
					document.body
				)}
			</WorkspaceExportContext.Provider>
		</WorkspaceContext.Provider>
	)
}
