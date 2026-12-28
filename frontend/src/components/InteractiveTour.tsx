import { ArrowRight, Check, CircleHelp, X } from 'lucide-react'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { trainingProjectId, useSmetaStore } from '../store/smetaStore'
import { TourPopover } from './TourPopover'
import '../tour.css'

const trainingPath = `/projects/${trainingProjectId}`
const lastStep = 8
const tourControl = 'button, a[href], input, select, textarea, summary, [role="separator"], [data-menu-backdrop]'

interface Hint {
	selector: string
	title: string
	description: string
	next?: boolean
	slot?: string
	allowed?: string
}

function currentHint(step: number, sorted: boolean): Hint {
	if (step === 7 && document.getElementById('estimate-preview-title')) {
		return {
			selector: '[aria-labelledby="estimate-preview-title"] footer button',
			title: 'Смета готова',
			description: 'Проверьте суммы в таблице. «Скачать XLSX» сохранит файл Excel. Нажмите «Далее», чтобы попробовать ИИ-помощника.',
			allowed: '[aria-labelledby="estimate-preview-title"] header button',
			next: true
		}
	}

	const mobileMenu = document.getElementById('mobile-workspace-menu')
	const menuSlot = mobileMenu?.dataset.open === 'true' ? 'menu-tour-slot' : undefined
	if ((step === 5 || step === 7) && mobileMenu && !menuSlot) return {
		selector: '#mobile-menu-button',
		title: step === 5 ? 'Найдите настройки проекта' : 'Перейдите к экспорту',
		description: 'Откройте меню слева вверху. В разделе «Проекты» под названием сметы есть настройки и экспорт.'
	}

	if (step === 2 || step === 3) {
		const fields = document.getElementById('work-form-fields')
		if (fields) {
			const name = fields.querySelector<HTMLTextAreaElement>('#work-name')
			const count = fields.querySelector('#countInput:enabled')
			return {
				selector: !name?.value ? '#work-name' : count ? '#countInput' : '#work-price',
				slot: 'work-form-tour-slot',
				title: !name?.value ? 'Введите название работы' : count ? 'Укажите количество' : 'Укажите цену за весь комплекс',
				description: !name?.value
					? 'Например, «Покраска стен». Выберите единицу измерения, укажите цену и нажмите «Добавить работу».'
					: count
						? 'Введите объём, например 10. Проверьте цену за единицу и нажмите «Добавить работу».'
						: 'Для комплекса количество равно 1. Проверьте цену и нажмите «Добавить работу».',
				allowed: '#editingPage'
			}
		}

		if (document.getElementById('work-search-tour-slot')) {
			const work = document.querySelector('[data-work]')
			const category = document.querySelector('#categoriesToSelect button')
			const search = document.getElementById('tour-work-search')
			return {
				selector: work ? '[data-work]' : category ? '#categoriesToSelect button' : search ? '#tour-work-search' : '#work-manual-button',
				slot: 'work-search-tour-slot',
				title: work ? 'Выберите работу' : category ? 'Откройте категорию' : 'Найдите работу',
				description: work
					? 'Нажмите на нужную строку. Название, единица измерения и цена подставятся автоматически.'
					: category
						? 'Нажмите на любую категорию, чтобы увидеть расценки. Для своей работы выберите «Создать вручную».'
						: 'Введите хотя бы две буквы названия. Если работы нет в списке, нажмите «Создать вручную».',
				allowed: '#categoriesToSelect, #worksToSelect, #tour-work-search, #work-manual-button, .workspace-page:has(#work-search-tour-slot) header button'
			}
		}
	}

	switch (step) {
		case 0:
			return {
				selector: '#project-name-button',
				title: 'Назовите учебный проект',
				description: 'Название попадёт в смету. Нажмите на карандаш и введите, например, «Ремонт квартиры». Чтобы оставить учебное название, нажмите «Далее».',
				next: true
			}
		case 1:
			return document.querySelector('#placeModalInput') ? {
				selector: '.place-presets-grid button[aria-label="Кухня"]',
				slot: 'place-tour-slot',
				title: 'Назовите помещение',
				description: 'Нажмите «Кухня», чтобы сразу добавить её. Или введите своё название и нажмите «Добавить».'
			} : {
				selector: '#addPlaceButton',
				title: 'Добавьте помещение',
				description: 'Составим учебную смету на две работы. Ваши проекты не изменятся. Нажмите «Добавить помещение».'
			}
		case 2:
			return {
				selector: '#addWorkButton',
				title: 'Добавьте работу',
				description: 'Нажмите «Работа» рядом с названием помещения. Вы сможете выбрать расценку или ввести её вручную.'
			}
		case 4:
			if (document.getElementById('manageWorks')) return {
				selector: '#manageWorks',
				title: 'Измените порядок работ',
				description: 'Нажмите «Править работы». Слева от каждой строки появятся точки для перетаскивания.',
				next: true
			}
			if (sorted && document.getElementById('saveReorder')) return {
				selector: '#saveReorder',
				title: 'Порядок изменён',
				description: 'Теперь работы попадут в смету в этом порядке. Нажмите «Готово».'
			}
			return {
				selector: '[data-work-drag]',
				title: 'Поменяйте работы местами',
				description: 'Вторую работу мы добавили для примера. Потяните первую за точки слева и отпустите ниже второй. Итоговая сумма не изменится.',
				next: true
			}
		case 5:
			return {
				selector: '#settingsButton',
				slot: menuSlot,
				title: 'Настройте смету',
				description: 'Откройте настройки проекта. Выберем, какие суммы увидит заказчик в файле.'
			}
		case 6:
			return document.querySelector('[role="switch"][aria-label="Итоги по помещениям"][aria-checked="true"]') ? {
				selector: '#project-settings-page header button',
				slot: 'settings-tour-slot',
				title: 'Итоги включены',
				description: 'Теперь в файле будет сумма по каждому помещению. Вернитесь к смете по стрелке вверху слева.'
			} : {
				selector: '[role="switch"][aria-label="Итоги по помещениям"]',
				slot: 'settings-tour-slot',
				title: 'Покажите стоимость по комнатам',
				description: 'Включите «Итоги по помещениям». Так заказчик увидит стоимость каждой комнаты и общий итог.'
			}
		case 7:
			return {
				selector: '#generate-estimate',
				slot: menuSlot,
				title: 'Проверьте смету перед отправкой',
				description: 'Нажмите «Экспорт», чтобы увидеть таблицу с работами, ценами и итогами. Скачивать файл необязательно.',
				next: true
			}
		default:
			return document.getElementById('ai-chat-title') ? {
				selector: '.chat-page form textarea',
				slot: 'chat-tour-slot',
				title: 'Опишите задачу своими словами',
				description: 'Например, «Добавь покраску стен, 10 м²». Перед применением проверьте черновик. «Готово» закроет учебный проект.',
				allowed: '.chat-page form, .chat-page [role="log"] button, .chat-page section, button[title="История чатов"], button[aria-label="Новый чат"]',
				next: true
			} : {
				selector: '#workspace-ai-link, .workspace-menu:not(#mobile-workspace-menu) a[aria-label="ИИ-помощник"]',
				title: 'Попробуйте ИИ-помощника',
				description: 'Работы можно добавлять и без каталога. Нажмите кнопку со звёздочками, чтобы открыть чат.'
			}
	}
}

export default function InteractiveTour({ onClosePreview }: { onClosePreview: () => void }) {
	const { pathname, key } = useLocation()
	const navigate = useNavigate()
	const step = useSmetaStore(state => state.tourStep ?? 0)
	const trainingOpen = useSmetaStore(state => state.activeProjectId === trainingProjectId)
	const hasPlace = useSmetaStore(state => state.places.length > 0)
	const hasWork = useSmetaStore(state => state.places.some(place => place.works.length))
	const orderedWorks = useSmetaStore(state => state.places[0]?.works)
	const order = orderedWorks?.map(work => work.id).join(',')
	const isReorder = useSmetaStore(state => state.isReorder)
	const originalOrder = useRef<string | undefined>(undefined)
	const [view, setView] = useState<{ hint: Hint; target: HTMLElement | null; slot: HTMLElement | null; paused: boolean }>()
	const titleId = useId()
	const nextButton = useRef<HTMLButtonElement>(null)
	const focusAfterNext = useRef(false)
	const enteredTraining = useRef(false)
	const previousRoute = useRef(key)
	const inTraining = pathname === trainingPath || pathname.startsWith(trainingPath + '/')

	function finish() {
		const { setTourStep, setShowTour, setIsTourCompleted, setIsReorder } = useSmetaStore.getState()
		setIsReorder(false)
		setIsTourCompleted(true)
		setTourStep(null)
		setShowTour(false)
		if (inTraining) navigate('/', { replace: true })
	}

	useLayoutEffect(() => {
		const { setTourStep, setShowTour, setIsTourCompleted, setIsReorder } = useSmetaStore.getState()
		const routeChanged = previousRoute.current !== key
		previousRoute.current = key
		if (!inTraining) {
			if (enteredTraining.current && (routeChanged || step !== 0)) {
				setIsReorder(false)
				setIsTourCompleted(true)
				setTourStep(null)
				setShowTour(false)
			}
			return
		}
		enteredTraining.current = true
		if (!trainingOpen) return
		if (step > 1 && !hasPlace) return setTourStep(1)
		if (step > 3 && !hasWork) return setTourStep(2)
		if (step === 1 && hasPlace) return setTourStep(2)
		if (step === 2 && document.getElementById('work-form-fields')) return setTourStep(3)
		if (step === 3 && !document.getElementById('work-form-fields')) return setTourStep(hasWork ? 4 : 2)
		if (step === 4) {
			originalOrder.current ??= order
			if (order !== originalOrder.current && !isReorder) return setTourStep(5)
		} else {
			originalOrder.current = undefined
		}
		if (step === 5 && pathname === trainingPath + '/settings') return setTourStep(6)
		if (step === 6 && pathname === trainingPath) return setTourStep(7)

		let target: HTMLElement | null = null
		let slot: HTMLElement | null = null
		let previousTitle: string | undefined
		let paused = false
		const blocked = new Map<Element, string | null>()
		function unlock(control: Element, tabIndex: string | null) {
			control.removeAttribute('data-tour-blocked')
			if (control.getAttribute('tabindex') !== '-1') return
			if (tabIndex === null) control.removeAttribute('tabindex')
			else control.setAttribute('tabindex', tabIndex)
		}

		function lockControls(hint: Hint) {
			const allowed = hint.allowed ? `${hint.selector}, ${hint.allowed}` : hint.selector
			const dialogs = document.querySelectorAll('.app-modal, dialog[open]')
			const dialog = dialogs[dialogs.length - 1]
			const nextBlocked = new Set(Array.from(document.querySelectorAll(tourControl)).filter(control =>
				!control.closest('.tour-card') && (dialog ? !dialog.contains(control) : !control.closest(allowed))
			))
			for (const [control, tabIndex] of blocked) {
				if (nextBlocked.has(control)) continue
				unlock(control, tabIndex)
				blocked.delete(control)
			}
			for (const control of nextBlocked) {
				if (blocked.has(control)) continue
				blocked.set(control, control.getAttribute('tabindex'))
				control.setAttribute('data-tour-blocked', '')
				control.setAttribute('tabindex', '-1')
			}
		}

		function blockAction(event: Event) {
			if (event instanceof KeyboardEvent && (event.key === 'Tab' || event.key === 'Escape' || event.ctrlKey || event.metaKey)) return
			if (!(event.target instanceof Element) || !event.target.closest('[data-tour-blocked]')) return
			event.preventDefault()
			event.stopPropagation()
		}

		function syncHint() {
			const hint = currentHint(step, order !== originalOrder.current)
			lockControls(hint)
			const nextSlot = hint.slot ? document.getElementById(hint.slot) : document.querySelector<HTMLElement>('#home-tour-slot:not(.hidden *)')
			const element = document.querySelector(hint.selector)
			const nextTarget = element instanceof HTMLElement && !element.closest('[hidden], .hidden, [inert]') ? element : null
			const nextPaused = !nextSlot?.closest('.app-modal') && Boolean(document.querySelector('.app-modal, dialog[open]'))
			if (nextTarget === target && nextSlot === slot && hint.title === previousTitle && nextPaused === paused) return

			target?.removeAttribute('data-tour-highlight')
			target = nextTarget
			slot = nextSlot
			previousTitle = hint.title
			paused = nextPaused
			if (!paused) target?.setAttribute('data-tour-highlight', slot ? 'inline' : 'popover')
			setView({ hint, target, slot, paused })
		}

		syncHint()
		const observer = new MutationObserver(syncHint)
		observer.observe(document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['hidden', 'disabled', 'class', 'data-open', 'open', 'inert', 'aria-expanded', 'aria-checked']
		})
		const events = ['click', 'auxclick', 'pointerdown', 'keydown', 'contextmenu']
		for (const event of events) document.addEventListener(event, blockAction, true)
		const workName = document.getElementById('work-name')
		workName?.addEventListener('input', syncHint)
		return () => {
			observer.disconnect()
			workName?.removeEventListener('input', syncHint)
			for (const event of events) document.removeEventListener(event, blockAction, true)
			for (const [control, tabIndex] of blocked) unlock(control, tabIndex)
			target?.removeAttribute('data-tour-highlight')
		}
	}, [hasPlace, hasWork, inTraining, key, order, pathname, isReorder, step, trainingOpen])

	useLayoutEffect(() => {
		const target = view?.target
		if (!target || view.paused) return
		if (focusAfterNext.current) {
			focusAfterNext.current = false
			if (document.activeElement === document.body || document.activeElement === nextButton.current ||
				document.activeElement?.hasAttribute('data-tour-blocked')) {
				const element = view.hint.next ? nextButton.current : target
				element?.focus({ preventScroll: true })
			}
		}
		if (document.activeElement?.matches('input, select, textarea') && document.activeElement !== target) return
		if (view.slot?.id !== 'work-search-tour-slot') {
			const scroller = target.closest('.app-scroll')
			if (scroller) {
				const visible = scroller.getBoundingClientRect()
				const bounds = target.getBoundingClientRect()
				if (bounds.top < visible.top + 8 || bounds.bottom > visible.bottom - 8) {
					target.scrollIntoView({ block: 'center', inline: 'nearest' })
				}
			}
		}
	}, [view])

	if (!view || view.paused || !inTraining) return null

	const { hint, target, slot } = view
	const canContinue = hint.next && target
	const NextIcon = canContinue && step === lastStep ? Check : ArrowRight
	const card = (
		<aside className={`tour-card${slot ? ' tour-card-inline' : ''}`} aria-labelledby={titleId}>
			<div className='tour-step'>
				<CircleHelp size={15} aria-hidden='true' />
				<span>Обучение · {step + 1} из {lastStep + 1}</span>
			</div>
			<button type='button' aria-label='Закрыть обучение' className='tour-close' onClick={finish}>
				<X size={18} aria-hidden='true' />
			</button>
			<div className='tour-copy' aria-live='polite'>
				<h2 id={titleId}>{hint.title}</h2>
				<p>{hint.description}</p>
			</div>
			{(canContinue || (!target && !slot)) && (
				<div className='tour-actions'>
					<button type='button' ref={nextButton} className='tour-next' onClick={event => {
						if (canContinue) {
							if (step === lastStep) return finish()
							if (step === 4) useSmetaStore.getState().setIsReorder(false)
							focusAfterNext.current = event.detail === 0
							if (step === 7) onClosePreview()
							useSmetaStore.getState().setTourStep(step + 1)
							return
						}
						navigate(step === 6 ? trainingPath + '/settings' : trainingPath)
					}}>
						<span>
							{!canContinue ? 'Вернуться к шагу' : step === 4 ? 'Пропустить сортировку' : hint.selector === '#generate-estimate' ? 'Пропустить экспорт' : step === lastStep ? 'Готово' : 'Далее'}
							<NextIcon size={16} aria-hidden='true' />
						</span>
					</button>
				</div>
			)}
		</aside>
	)
	return slot ? createPortal(card, slot) : <TourPopover target={target}>{card}</TourPopover>
}
