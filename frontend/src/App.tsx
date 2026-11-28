import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { InteractiveTour } from './components/InteractiveTour'
import Layout from './components/layout/Layout'
import ScrollToTop from './components/ScrollToTop'
import { ErrorPage } from './components/ui/ErrorPage'
import AiEstimatePage from './pages/ai-estimate/AiEstimatePage'
import EditWorkPage from './pages/edit-work/EditWorkPage'
import HomePage from './pages/home/HomePage'
import ProjectRoute from './pages/projects/ProjectRoute'
import ProjectsPage from './pages/projects/ProjectsPage'
import SettingsPage from './pages/settings/SettingsPage'
import { useSmetaStore } from './store/smetaStore'
import { useIsScreenTooSmall } from './utils/hooks/useIsScreenTooSmall'

function App() {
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
					<Route index element={<ProjectsPage />} />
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
								desc='Путь не найден, проверте правильность маршрута к странице сайта'
							/>
						}
					/>
				</Route>
			</Routes>
			{showTour && <InteractiveTour />}
		</BrowserRouter>
	)
}

export default App
