import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { checkSession, recordActivity, useAuth } from './api/authApi'
import Layout from './components/layout/Layout'
import { useDesktopWorkspace } from './components/layout/workspaceMode'
import ScrollToTop from './components/ScrollToTop'
import { ErrorPage } from './components/ui/ErrorPage'
import AiEstimatePage from './pages/ai-estimate/AiEstimatePage'
import EditWorkPage from './pages/edit-work/EditWorkPage'
import HomePage from './pages/home/HomePage'
import ProjectRoute from './pages/projects/ProjectRoute'
import ProjectsPage from './pages/projects/ProjectsPage'
import RatesPage from './pages/rates/RatesPage'
import SettingsPage from './pages/settings/SettingsPage'
import { selectStorageAccount, syncBrowserTheme, syncSystemTheme, systemTheme, useSmetaStore } from './store/smetaStore'
import { useIsScreenTooSmall } from './utils/hooks/useIsScreenTooSmall'

const LoginPage = lazy(() => import('./pages/auth/LoginPage'))
const InteractiveTour = lazy(() => import('./components/InteractiveTour'))

function StartPage() {
	return useDesktopWorkspace() ? <HomePage draft /> : <ProjectsPage />
}

function AuthenticatedApp() {
	const { checkUpdates, showTour } = useSmetaStore()

	useEffect(() => {
		checkUpdates()
	}, [checkUpdates])

	const isTooSmall = useIsScreenTooSmall(300)

	if (isTooSmall) {
		return (
			<ErrorPage
				title='Экран слишком мал'
				desc='Пожалуйста, сделайте окно браузера шире или поверните устройство горизонтально.'
			/>
		)
	}

	return (
		<BrowserRouter>
			<ScrollToTop />
			<Routes>
				<Route element={<Layout />}>
					<Route index element={<StartPage />} />
					<Route path='ai' element={<AiEstimatePage />} />
					<Route path='catalog/rates' element={<RatesPage />} />
					<Route path='catalog/rates/category' element={<RatesPage />} />
					<Route path='projects/:projectId' element={<ProjectRoute />}>
						<Route index element={<HomePage />} />
						<Route path='settings' element={<SettingsPage />} />
						<Route path='settings/ai' element={<AiEstimatePage />} />
						<Route path='works/new' element={<EditWorkPage />} />
						<Route path='works/:placeId/:id' element={<EditWorkPage />} />
					</Route>
					<Route path='settings/*' element={<Navigate to='/' replace />} />
					<Route path='works/*' element={<Navigate to='/' replace />} />
					<Route
						path='*'
						element={
							<ErrorPage
								title='Ошибка 404'
								desc='Страница не найдена. Проверьте адрес.'
							/>
						}
					/>
				</Route>
			</Routes>
			{showTour && <Suspense fallback={null}><InteractiveTour /></Suspense>}
		</BrowserRouter>
	)
}

function App() {
	const accountId = useAuth(state => state.account?.id ?? null)
	const isDark = useSmetaStore(state => state.isDark)
	const [storageId, setStorageId] = useState<string | null>(null)
	const [checking, setChecking] = useState(true)
	const [error, setError] = useState('')

	const [attempt, setAttempt] = useState(0)
	useLayoutEffect(() => {
		document.documentElement.classList.toggle('dark', isDark)
		document.documentElement.classList.toggle('light', !isDark)
		document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark ? '#0a0a0a' : '#f1f5f9')
	}, [isDark])

	useEffect(() => {
		window.addEventListener('storage', syncBrowserTheme)
		systemTheme?.addEventListener('change', syncSystemTheme)
		return () => {
			window.removeEventListener('storage', syncBrowserTheme)
			systemTheme?.removeEventListener('change', syncSystemTheme)
		}
	}, [])

	useEffect(() => {
		let current = true
		void checkSession().catch(() => {
			if (current) setError('Не удалось проверить вход. Проверьте подключение.')
		}).finally(() => {
			if (current) setChecking(false)
		})
		return () => { current = false }
	}, [attempt])
	useEffect(() => {
		let current = true
		void selectStorageAccount(accountId).then(() => {
			if (current) setStorageId(accountId)
		})
		return () => { current = false }
	}, [accountId])
	useEffect(() => {
		window.addEventListener('pointerdown', recordActivity)
		window.addEventListener('keydown', recordActivity)
		window.addEventListener('scroll', recordActivity, { capture: true, passive: true })
		return () => {
			window.removeEventListener('pointerdown', recordActivity)
			window.removeEventListener('keydown', recordActivity)
			window.removeEventListener('scroll', recordActivity, true)
		}
	}, [])

	if (checking || accountId !== storageId || error) {
		return (
			<main className='grid min-h-dvh w-full place-content-center gap-3 bg-slate-100 p-4 text-center text-slate-900 dark:bg-neutral-950 dark:text-white'>
				<p role={error ? 'alert' : 'status'}>{error || 'Проверяем вход…'}</p>
				{error && <button type='button' onClick={() => {
					setChecking(true)
					setError('')
					setAttempt(value => value + 1)
				}} className='rounded-xl bg-blue-600 px-4 py-3 text-white'>Повторить</button>}
			</main>
		)
	}
	if (accountId) return <AuthenticatedApp key={accountId} />
	return (
		<Suspense fallback={<main aria-busy='true' className='h-dvh w-full bg-slate-100 dark:bg-neutral-950' />}>
			<LoginPage />
		</Suspense>
	)
}

export default App
