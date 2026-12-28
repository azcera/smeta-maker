import { lazy, Suspense, useLayoutEffect, useRef, useState, type TouchEvent } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import type { GeneratedSmeta } from '../../api/smetaApi'
import { EstimatePreview } from '../../pages/home/components/EstimatePreview'
import { useSmetaExport } from '../../pages/home/hooks/useSmetaExport'
import { WorkspaceExportContext } from '../../pages/home/hooks/useWorkspaceExport'
import type { ModalMessageType } from '../../types'
import { useSmetaStore } from '../../store/smetaStore'
import { syncThemeColor } from '../changeTheme'
import Modal from '../Modal'
import { useScreenMotion } from './useScreenMotion'
import { WorkspaceSidebar } from './WorkspaceSidebar'
import { MobileMenuContext, useWorkspaceMode, WorkspaceContext } from './workspaceMode'

const InteractiveTour = lazy(() => import('../InteractiveTour'))

export default function Layout() {
	const mode = useWorkspaceMode()
	const showTour = useSmetaStore(state => state.showTour)
	const location = useLocation()
	const navigate = useNavigate()
	const exportRequest = useRef<symbol | null>(null)
	const drawerGesture = useRef<{ id: number; x: number; y: number; open: boolean } | null>(null)
	const [estimate, setEstimate] = useState<GeneratedSmeta | null>(null)
	const screenRef = useScreenMotion(location, estimate !== null)
	const [error, setError] = useState<(ModalMessageType & { projectPath: string }) | null>(null)
	const { handleSave, saving } = useSmetaExport()
	const [drawerLocation, setDrawerLocation] = useState<string | null>(null)
	const desktop = mode !== 'mobile'
	const drawerOpen = mode !== 'dock' && drawerLocation === location.key
	const mobileDrawerOpen = !desktop && drawerOpen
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

	useLayoutEffect(() => {
		if (!mobileDrawerOpen) return

		const root = document.documentElement
		root.setAttribute('data-mobile-menu-open', '')
		syncThemeColor()
		return () => {
			root.removeAttribute('data-mobile-menu-open')
			syncThemeColor()
		}
	}, [mobileDrawerOpen])

	function save(projectPath: string) {
		if (saving) return
		const request = Symbol()
		exportRequest.current = request
		void handleSave(
			generated => {
				if (exportRequest.current !== request) return
				setEstimate(generated)
				setDrawerLocation(null)
			},
			message => { if (exportRequest.current === request) setError({ ...message, projectPath }) }
		)
	}

	function closePreview() {
		setEstimate(null)
		const { showTour, tourStep } = useSmetaStore.getState()
		if (showTour && tourStep === 5 && mode !== 'dock') {
			setDrawerLocation(location.key)
			return
		}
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

	function startDrawerGesture(event: TouchEvent) {
		drawerGesture.current = null
		if (desktop || showTour || event.touches.length !== 1 || !(event.target instanceof Element) ||
			document.querySelector('.app-modal, dialog[open]') ||
			event.target.closest('input, textarea, select, [contenteditable], [data-work-id]')) return

		const touch = event.touches[0]
		// Leave the screen edge to system navigation.
		const startsInsidePage = touch.clientX >= 48 && touch.clientX <= 112
		if (drawerOpen ? !event.target.closest('.mobile-drawer') : !startsInsidePage) return
		drawerGesture.current = { id: touch.identifier, x: touch.clientX, y: touch.clientY, open: drawerOpen }
	}

	function trackDrawerGesture(event: TouchEvent) {
		const start = drawerGesture.current
		if (!start) return
		const touch = event.touches[0]
		if (event.touches.length !== 1 || touch.identifier !== start.id ||
			(Math.abs(touch.clientY - start.y) > 16 && Math.abs(touch.clientY - start.y) > Math.abs(touch.clientX - start.x))) {
			drawerGesture.current = null
		}
	}

	function finishDrawerGesture(event: TouchEvent) {
		const start = drawerGesture.current
		drawerGesture.current = null
		if (!start || start.open !== drawerOpen) return
		const touch = Array.from(event.changedTouches).find(item => item.identifier === start.id)
		if (!touch) return
		const dx = touch.clientX - start.x
		const dy = touch.clientY - start.y
		if ((start.open ? -dx : dx) > Math.max(54, 1.5 * Math.abs(dy))) changeDrawer(!start.open)
	}

	return (
		<WorkspaceContext.Provider value={desktop}>
			<WorkspaceExportContext.Provider value={{ save, saving }}>
				<div className='flex h-full flex-col bg-white text-slate-900 dark:bg-neutral-950 dark:text-white'>
					<div
						className={`relative flex min-h-0 w-full flex-1 overflow-hidden ${desktop ? 'isolate' : ''}`}
						onTouchStart={startDrawerGesture}
						onTouchMove={trackDrawerGesture}
						onTouchEnd={finishDrawerGesture}
						onTouchCancel={() => { drawerGesture.current = null }}
					>
						<WorkspaceSidebar
							docked={mode === 'dock'}
							mobile={!desktop}
							drawerOpen={drawerOpen}
							onDrawerChange={changeDrawer}
						/>
						<div ref={screenRef} className={`relative flex min-w-0 flex-1 flex-col overflow-hidden ${desktop ? 'workspace-content' : 'isolate'}`} inert={drawerOpen}>
							<MobileMenuContext.Provider value={desktop ? null : { open: () => changeDrawer(true), expanded: drawerOpen }}>
								<div className={estimate ? 'hidden' : 'contents'}><Outlet /></div>
							</MobileMenuContext.Provider>
							{estimate && <EstimatePreview estimate={estimate} onClose={closePreview} />}
						</div>
					</div>
					{showTour && <Suspense fallback={null}><InteractiveTour onClosePreview={closePreview} /></Suspense>}
				</div>
				{error && (
					<Modal
						isOpen
						title={error.title}
						description={error.description}
						onClose={() => setError(null)}
						buttons={{ blue: { title: 'Ок', onClick: () => {
							setError(null)
							navigate(`${error.projectPath}/settings?focus=true`)
						} } }}
					/>
				)}
			</WorkspaceExportContext.Provider>
		</WorkspaceContext.Provider>
	)
}
