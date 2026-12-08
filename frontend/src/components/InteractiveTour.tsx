import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import '../tour.css'
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { trainingProjectId, useSmetaStore } from '../store/smetaStore'

const trainingPath = `/projects/${trainingProjectId}`
const lastStep = 8

interface Hint {
	selector: string
	title: string
	description: string
	side?: 'top' | 'right' | 'bottom'
	next?: boolean
}

function currentHint(step: number, desktop: boolean): Hint {
	if (!desktop && (step === 4 || step === 5 || step === lastStep) && document.querySelector('#mobile-workspace-menu[hidden]')) {
		return {
			selector: '#mobile-menu-button',
			title: 'Откройте меню',
			description: step === lastStep ? 'В меню находится список проектов.' :
				step === 4 ? 'Здесь находится кнопка «Сформировать смету».' : 'Здесь находятся настройки проекта.'
		}
	}

	switch (step) {
		case 0:
			return document.querySelector('#placeModalInput') ? {
				selector: '[role="dialog"]:has(#placeModalInput)',
				title: 'Назовите помещение',
				description: 'Выберите готовое название или введите своё, затем нажмите «Добавить».'
			} : {
				selector: '#addPlaceButton',
				title: 'Добавьте помещение',
				description: 'Вы в учебном проекте. Нажмите «Помещение», чтобы начать смету.',
				side: 'top'
			}
		case 1:
			if (document.querySelector('#editingPage')) return {
				selector: '#editingPage',
				title: 'Заполните данные работы',
				description: 'Укажите объём, проверьте цену и нажмите «Добавить». Для своей позиции также задайте название и единицу измерения.',
				side: 'top'
			}
			if (document.querySelector('#categoriesToSelect, #worksToSelect')) return {
				selector: '#categoriesToSelect, #worksToSelect',
				title: 'Выберите работу',
				description: 'Откройте категорию и выберите расценку. Свою позицию можно добавить через «Создать вручную».',
				side: 'top'
			}
			return {
				selector: '#addWorkButton',
				title: 'Добавьте работу',
				description: 'Нажмите синюю кнопку «Работа» в нужном помещении.'
			}
		case 2:
			return {
				selector: '#firstWorkItem',
				title: 'Работа появилась в смете',
				description: desktop
					? 'Нажмите на работу, чтобы изменить её. Чтобы поменять порядок, потяните за значок с полосками рядом с работой.'
					: 'Нажмите на работу, чтобы изменить её. Сдвиньте строку влево, чтобы открыть удаление, или зажмите её, чтобы поменять порядок.',
				next: true
			}
		case 3:
			return {
				selector: '#project-name-button',
				title: 'Название проекта',
				description: 'Нажмите на название или значок карандаша, чтобы переименовать проект прямо на странице.',
				next: true
			}
		case 4:
			return {
				selector: '#generate-estimate',
				title: 'Сформируйте смету',
				description: desktop
					? 'Кнопка откроет готовую смету в рабочей области. Из неё можно скачать XLSX или поделиться файлом.'
					: 'Кнопка в меню откроет готовую смету. Из неё можно скачать XLSX или поделиться файлом.',
				side: desktop ? 'right' : 'top',
				next: true
			}
		case 5:
			return {
				selector: '#settingsButton',
				title: 'Настройки проекта',
				description: 'Откройте настройки проекта по значку шестерёнки.',
				side: desktop ? 'right' : 'bottom'
			}
		case 6:
			return {
				selector: '#project-name-settings',
				title: 'Параметры сметы',
				description: 'Здесь тоже можно изменить название проекта. В настройках также доступны импорт XLSX, дополнительные расходы и итоги по помещениям.',
				next: true
			}
		case 7:
			return {
				selector: '#workspace-ai-link',
				title: 'Чат с нейросетью',
				description: 'На главной нейросеть может подготовить новый проект. Внутри проекта чат предлагает правки к его смете. Черновики сохраняются после вашего подтверждения.',
				side: desktop ? 'right' : 'bottom',
				next: true
			}
		default:
			return {
				selector: '#workspace-projects',
				title: 'Управление проектами',
				description: desktop
					? 'Нажмите правой кнопкой мыши на проект в списке, чтобы переименовать или удалить его. На сенсорном экране зажмите строку проекта.'
					: 'Зажмите проект в списке, чтобы открыть действия «Переименовать» и «Удалить».',
				side: desktop ? 'right' : 'bottom',
				next: true
			}
	}
}

export default function InteractiveTour() {
	const location = useLocation()
	const navigate = useNavigate()
	const step = useSmetaStore(state => state.tourStep ?? 0)
	const hasPlace = useSmetaStore(state => state.activeProjectId === trainingProjectId && state.places.length > 0)
	const hasWork = useSmetaStore(state => state.activeProjectId === trainingProjectId && state.places.some(place => place.works.length))
	const enteredTraining = useRef(false)

	useEffect(() => {
		const { setTourStep, setShowTour, setIsTourCompleted } = useSmetaStore.getState()
		const inTraining = location.pathname === trainingPath || location.pathname.startsWith(trainingPath + '/')
		const atStartPage = location.pathname === '/' && step >= 7

		function finish() {
			setIsTourCompleted(true)
			setTourStep(null)
			setShowTour(false)
			if (inTraining) navigate('/', { replace: true })
		}

		if (!inTraining && !atStartPage) {
			if (enteredTraining.current) finish()
			return
		}
		if (inTraining) enteredTraining.current = true
		if (step === 0 && hasPlace) return setTourStep(1)
		if (step === 1 && hasWork && location.pathname === trainingPath) return setTourStep(2)
		if (step === 5 && location.pathname === trainingPath + '/settings') return setTourStep(6)

		let leaving = false
		let target: Element | null = null
		const tour = driver({
			animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
			duration: 150,
			stagePadding: 5,
			stageRadius: 12,
			overlayClickBehavior: 'none',
			overlayOpacity: 0.6,
			popoverClass: 'smeta-tour-popover',
			closeBtnLabel: 'Закрыть обучение',
			onDestroyed: () => { if (!leaving) finish() }
		})

		function renderHint() {
			const hint = currentHint(step, Boolean(document.querySelector('.workspace-content')))
			const element = document.querySelector(hint.selector)
			if (!element || element === target) return
			target = element
			tour.highlight({
				element,
				disableActiveInteraction: hint.next,
				popover: {
					title: hint.title,
					description: hint.description,
					side: hint.side ?? 'bottom',
					showButtons: hint.next ? ['next', 'close'] : ['close'],
					nextBtnText: step === lastStep ? 'Готово' : 'Далее',
					onNextClick: () => {
						if (!hint.next) return
						if (step === lastStep) {
							tour.destroy()
							return
						}
						setTourStep(step + 1)
						if (step === 6) navigate('/', { replace: true })
					}
				}
			})
		}

		renderHint()
		const observer = new MutationObserver(renderHint)
		observer.observe(document.getElementById('root') ?? document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['hidden']
		})
		return () => {
			observer.disconnect()
			leaving = true
			if (tour.isActive()) tour.destroy()
		}
	}, [hasPlace, hasWork, location.key, location.pathname, navigate, step])

	return null
}
