import { driver } from 'driver.js'
import 'driver.js/dist/driver.css'
import '../tour.css'
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { trainingProjectId, useSmetaStore } from '../store/smetaStore'

const trainingPath = `/projects/${trainingProjectId}`

const STEP_PATH: Record<number, string | RegExp> = {
	0: '/',
	1: '/',
	2: '/',
	3: '/',
	4: /^\/works/, // категории
	5: /^\/works/, // работы
	6: /^\/works/, // редактирование
	7: /^\/works/, // сохранить работу
	8: '/',
	9: '/',
	10: '/',
	11: '/',
	12: '/',
	13: '/',
	14: '/',
	15: '/settings'
}

function pathMatches(stepIndex: number, pathname: string) {
	const rule = STEP_PATH[stepIndex]
	if (rule == null) return true
	if (typeof rule === 'string') return pathname === rule
	return rule.test(pathname)
}

export function playTour(navigate: (path: string) => void) {
	const { setIsTourCompleted, setTourStep, setShowTour } =
		useSmetaStore.getState()
	setIsTourCompleted(false)
	setShowTour(true)
	setTourStep(0)

	navigate(trainingPath)
}

export function InteractiveTour() {
	const location = useLocation()
	const navigate = useNavigate()
	const driverRef = useRef<ReturnType<typeof driver> | null>(null)
	const isNavigatingRef = useRef(false)
	const enteredTrainingRef = useRef(false)

	useEffect(() => {
		const {
			isDark,
			showTour,
			isTourCompleted,
			tourStep,
			setTourStep,
			setIsTourCompleted,
			setShowTour
		} = useSmetaStore.getState()

		if (isTourCompleted || !showTour) return
		const startIndex = tourStep ?? 0
		const pathname = location.pathname
		if (pathname !== trainingPath && !pathname.startsWith(`${trainingPath}/`)) {
			if (!enteredTrainingRef.current) return
			isNavigatingRef.current = true
			driverRef.current?.destroy()
			setIsTourCompleted(true)
			setTourStep(null)
			setShowTour(false)
			return
		}
		enteredTrainingRef.current = true

		if (!pathMatches(startIndex, pathname.slice(trainingPath.length) || '/')) return

		if (driverRef.current && isNavigatingRef.current) {
			driverRef.current.destroy()
			driverRef.current = null
			isNavigatingRef.current = false
		}

		if (!driverRef.current) {
			driverRef.current = driver({
				showProgress: true,
				animate: true,
				allowClose: true,
				overlayClickBehavior: 'none',
				disableActiveInteraction: false,
				stagePadding: 6,
				nextBtnText: 'Далее →',
				prevBtnText: '← Назад',
				doneBtnText: 'Готово!',
				overlayOpacity: 0.6,
				popoverClass: isDark
					? 'smeta-tour-popover smeta-tour-popover--dark'
					: 'smeta-tour-popover',

				steps: [
					// 0. Добавить помещение
					{
						element: '#addPlaceButton',
						popover: {
							title: 'Создай первое помещение',
							description: 'Это учебный проект. Нажми на кнопку, чтобы добавить помещение.',
							side: 'bottom',
							showButtons: ['close']
						},
						onHighlightStarted: (el, _, { driver }) => {
							setTourStep(0)
							el?.addEventListener(
								'click',
								() => setTimeout(() => driver.moveNext(), 300),
								{ once: true }
							)
						}
					},
					// 1. Инпут в модалке (эффект печати)
					{
						element: '#placeModalInput',
						waitForElement: 5000,
						popover: {
							title: 'Название помещения',
							description:
								'Сейчас я автоматически заполню название. Потом просто нажми «Добавить».',
							side: 'right',
							showButtons: ['close']
						},
						onHighlighted: (element, _, { driver }) => {
							setTourStep(1)
							const input = element as HTMLInputElement
							if (!input) return

							const textToInsert = 'Первое помещение'
							const delayPerChar = 80

							const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
								window.HTMLInputElement.prototype,
								'value'
							)?.set

							nativeInputValueSetter?.call(input, '')
							input.dispatchEvent(new Event('input', { bubbles: true }))

							textToInsert.split('').forEach((char, i) => {
								setTimeout(
									() => {
										// Проверяем, что тур не закрыт во время печати
										if (!driverRef.current) return
										nativeInputValueSetter?.call(input, input.value + char)
										input.dispatchEvent(new Event('input', { bubbles: true }))
									},
									delayPerChar * (i + 1)
								)
							})

							const totalTime = delayPerChar * textToInsert.length + 1500
							setTimeout(() => {
								if (driverRef.current) driver.moveNext()
							}, totalTime)
						}
					},
					// 2. Сохранить помещение
					{
						element: '#bluePlaceModalButton',
						waitForElement: 3000,
						popover: {
							title: 'Сохрани помещение',
							description: 'Нажми «Добавить»',
							side: 'bottom',
							showButtons: ['close']
						},
						onHighlightStarted: (el, _, { driver }) => {
							setTourStep(2)
							el?.addEventListener(
								'click',
								() => setTimeout(() => driver.moveNext(), 300),
								{ once: true }
							)
						}
					},
					// 3. Добавить работу
					{
						element: '#addWorkButton',
						waitForElement: 4000,
						popover: {
							title: 'Теперь добавь работу',
							description: 'Нажми для перехода к категориям',
							side: 'bottom',
							showButtons: ['close']
						},
						onHighlightStarted: (el, _, { driver }) => {
							setTourStep(3)
							el?.addEventListener(
								'click',
								() => {
									isNavigatingRef.current = true
									setTourStep(4)
									driver.destroy()
								},
								{ once: true }
							)
						}
					},
					// 4. Категории
					{
						element: '#categoriesToSelect',
						waitForElement: 5000,
						popover: {
							title: 'Выбери категорию',
							description:
								'Нажми на любую категорию, чтобы открыть список работ',
							side: 'top',
							showButtons: ['close']
						},
						onHighlightStarted: (_e, _, { driver }) => {
							setTourStep(4)
							// Ищем родителя или вешаем на body для надежности перехвата клика
							const root =
								document.querySelector('#categoriesToSelect')?.parentElement ??
								document.body

							const handler = (e: Event) => {
								const target = e.target as HTMLElement
								// Проверяем все возможные варианты ваших классов и дата-атрибутов
								if (
									target.closest(
										'[data-category], .category-item, #categoriesToSelect'
									)
								) {
									root.removeEventListener('click', handler, true)
									setTimeout(() => {
										if (driverRef.current) driver.moveNext()
									}, 400)
								}
							}
							root.addEventListener('click', handler, true)
						}
					},
					// 5. Работы
					{
						element: '#worksToSelect',
						waitForElement: 5000,
						popover: {
							title: 'Выбери работу',
							description: 'Нажми на работу, чтобы добавить её в смету',
							side: 'top',
							showButtons: ['close']
						},
						onHighlightStarted: (_e, _, { driver }) => {
							setTourStep(5)
							const root =
								document.querySelector('#worksToSelect')?.parentElement ??
								document.body

							const handler = (e: Event) => {
								const target = e.target as HTMLElement
								if (
									target.closest('[data-work], .works-item, #worksToSelect')
								) {
									root.removeEventListener('click', handler, true)
									setTimeout(() => {
										if (driverRef.current) driver.moveNext()
									}, 400)
								}
							}
							root.addEventListener('click', handler, true)
						}
					},
					// 6. Редактирование
					{
						element: '#editingPage',
						waitForElement: 5000,
						popover: {
							title: 'Измени значения',
							description: 'Введи количество для продолжения',
							side: 'bottom',
							showButtons: ['close']
						},
						onHighlightStarted: (_, __, { driver }) => {
							setTourStep(6)
							const input = document.getElementById('countInput')
							input?.focus()
							input?.addEventListener(
								'input',
								() => {
									setTimeout(() => driver.moveNext(), 300)
								},
								{ once: true }
							)
						}
					},
					// 7. Сохранить работу
					{
						element: '#addWorkButton',
						waitForElement: 5000,
						popover: {
							title: 'Сохрани добавленную работу',
							description: 'Нажми на кнопку',
							side: 'bottom',
							showButtons: ['close']
						},
						onHighlightStarted: (el, _, { driver }) => {
							setTourStep(7)
							el?.addEventListener(
								'click',
								() => {
									const currentPlaces = useSmetaStore.getState().places
									const targetPlace = Array.isArray(currentPlaces)
										? currentPlaces[0]
										: currentPlaces
									if (targetPlace) {
										useSmetaStore.getState().addWork(targetPlace.id, {
											name: 'Сборка мебели',
											price: 5000,
											quantity: 1,
											unit: 'комплекс',
											fromDb: false
										})
									}
									isNavigatingRef.current = true
									setTourStep(8)
									driver.destroy()
								},
								{ once: true }
							)
						}
					},
					// 8. Вторая работа на главной
					{
						element: '#secondWorkItem',
						waitForElement: 5000,
						disableActiveInteraction: 'clicks',
						popover: {
							title: 'Ваша работа',
							description: 'Появилась в смете',
							side: 'bottom',
							showButtons: ['next', 'close']
						},
						onHighlightStarted: () => setTourStep(8)
					},
					// 9. Первая работа
					{
						element: '#firstWorkItem',
						waitForElement: 5000,
						disableActiveInteraction: 'clicks',
						popover: {
							title: 'Пример работы',
							description: 'Появилась для демонстрации',
							side: 'bottom',
							showButtons: ['next', 'close']
						},
						onHighlightStarted: () => setTourStep(9)
					},
					// 10. Long-press
					{
						element: '#firstWorkItem',
						popover: {
							title: 'Зажмите эту работу',
							description: 'Для изменения порядка',
							side: 'bottom',
							showButtons: ['close']
						},
						onHighlightStarted: (_, __, { driver, signal }) => {
							setTourStep(10)
							const unsubscribe = useSmetaStore.subscribe((state, previous) => {
								if (!state.isReorder || previous.isReorder) return
								unsubscribe()
								setTimeout(() => {
									if (!signal?.aborted) driver.moveNext()
								}, 300)
							})
							signal?.addEventListener('abort', unsubscribe, { once: true })
						}
					},
					// 11. Drag & drop
					{
						element: '#reorderIcon',
						allowPageInteraction: true,
						popover: {
							title: 'Потяни за кнопку',
							description: 'Перетащи работу',
							side: 'bottom',
							showButtons: ['close']
						},
						onHighlightStarted: (_, __, { driver, signal }) => {
							setTourStep(11)
							const initialOrder =
								useSmetaStore.getState().places[0]?.works.map(work => work.id).join(',')

							const unsubscribe = useSmetaStore.subscribe(state => {
								const currentOrder = state.places[0]?.works.map(work => work.id).join(',')
								if (currentOrder && currentOrder !== initialOrder) {
									unsubscribe()
									setTimeout(() => {
										if (!signal?.aborted) driver.moveNext()
									}, 300)
								}
							})
							signal?.addEventListener('abort', unsubscribe, { once: true })
						}
					},
					// 12. Сохранить порядок
					{
						element: '#saveReorder',
						waitForElement: 3000,
						popover: {
							title: 'Нажми на кнопку',
							description: 'Сохрани изменения',
							side: 'bottom',
							showButtons: ['close']
						},
						onHighlightStarted: (el, _, { driver }) => {
							setTourStep(12)
							el?.addEventListener('click', () => driver.moveNext(), {
								once: true
							})
						}
					},
					// 13. Результат
					{
						element: '#homePage',
						popover: {
							title: 'Результат',
							description: 'В рабочих проектах работы, помещения и их порядок сохраняются автоматически.',
							side: 'bottom',
							showButtons: ['next', 'close']
						},

						onHighlightStarted: () => setTourStep(13)
					},
					// 14. Кнопка настроек
					{
						element: '#settingsButton',
						waitForElement: 5000,
						popover: {
							title: 'Настройки',
							description: 'Откройте настройки для продолжения',
							side: 'top',
							showButtons: ['close']
						},

						onHighlightStarted: (el, _, { driver }) => {
							setTourStep(14)
							el?.addEventListener(
								'click',
								() => {
									isNavigatingRef.current = true
									setTourStep(15)
									driver.destroy()
								},
								{ once: true }
							)
						}
					},
					// 15. Название объекта и завершение
					{
						element: '#project-name-settings',
						waitForElement: 5000,
						popover: {
							title: 'Название объекта',
							description: 'На главном экране нажми «Новый проект» и укажи название объекта. Позже его можно изменить здесь. Последние изменённые сметы отображаются вверху списка.',
							side: 'top',
							showButtons: ['next', 'close'],
							doneBtnText: 'К проектам',
							onNextClick: (_, __, { driver }) => driver.destroy()
						}
					}
				],

				onDestroyed: () => {
					if (isNavigatingRef.current) return
					driverRef.current = null
					setIsTourCompleted(true)
					setTourStep(null)
					setShowTour(false)
					navigate('/', { replace: true })
				}
			})
		}

		const timer = setTimeout(() => {
			if (driverRef.current) {
				driverRef.current.drive(startIndex)
			}
		}, 300)

		return () => {
			clearTimeout(timer)
		}
	}, [location.pathname, navigate])

	return null
}
