import { useEffect, useMemo, useRef, useState, type SubmitEvent } from 'react'
import {
	Navigate,
	createSearchParams,
	useLocation,
	useNavigate,
	useParams,
	useSearchParams
} from 'react-router-dom'
import Modal from '../../components/Modal'
import { trainingProjectId, useSmetaStore } from '../../store/smetaStore'
import type { ModalMessageType, NormalizedWork, Work } from '../../types'
import { useProjectPath } from '../projects/useProjectPath'
import { WorkFormStep } from './components/WorkFormStep'
import { WorkSearchStep } from './components/WorkSearchStep'
import { searchWorks } from './workSearch'

type NewWorkStep = {
	category: string | null
	query?: string
	useTrainingWorks?: boolean
	form?: Omit<Work, 'id'>
}

const trainingWorks: NormalizedWork[] = [
	{ id: -1, name: 'Покраска стен', unit: 'м²', price: 300, category: 'Отделочные работы' },
	{ id: -2, name: 'Шпаклёвка стен', unit: 'м²', price: 450, category: 'Отделочные работы' },
	{ id: -3, name: 'Прокладка кабеля', unit: 'м', price: 150, category: 'Электромонтажные работы' },
	{ id: -4, name: 'Установка розетки', unit: 'шт.', price: 350, category: 'Электромонтажные работы' },
	{ id: -5, name: 'Установка смесителя', unit: 'шт.', price: 1200, category: 'Сантехнические работы' },
	{ id: -6, name: 'Монтаж раковины', unit: 'шт.', price: 1800, category: 'Сантехнические работы' }
]

export default function EditWorkPage() {
	const { placeId: paramPlaceId, id } = useParams()
	const [searchParams] = useSearchParams()
	const projectPath = useProjectPath()
	const places = useSmetaStore(state => state.places)
	const location = useLocation()
	const placeId = paramPlaceId || searchParams.get('placeId')
	const currentPlace = places.find(place => place.id === placeId)
	const existing = id ? currentPlace?.works.find(work => work.id === id) : undefined
	if (!currentPlace || (id && !existing)) return <Navigate to={projectPath} replace />
	return <WorkEditor key={location.key} placeId={currentPlace.id} placeName={currentPlace.name} existing={existing} />
}

function WorkEditor({ placeId, placeName, existing }: { placeId: string; placeName: string; existing?: Work }) {
	const location = useLocation()
	const navigate = useNavigate()
	const projectPath = useProjectPath()

	const { addWork, updateWork, isDark, dbWorks, activeProjectId } =
		useSmetaStore()

	const quantityRef = useRef<HTMLInputElement>(null)
	const nameInputRef = useRef<HTMLInputElement>(null)

	const isNew = !existing
	const newWorkStep = isNew ? (location.state as NewWorkStep | null) : null
	const openedCategory = newWorkStep?.category ?? null
	const useTrainingWorks = activeProjectId === trainingProjectId &&
		(dbWorks.length === 0 || newWorkStep?.useTrainingWorks === true)
	const catalog = useTrainingWorks ? trainingWorks : dbWorks
	const initialWork = isNew ? newWorkStep?.form : existing
	const step = isNew && !newWorkStep?.form ? 'search' : 'form'

	// Состояние формы и шагов
	const [search, setSearch] = useState({ category: openedCategory, query: newWorkStep?.query ?? '' })
	const query = search.category === openedCategory ? search.query : ''
	const [name, setName] = useState(initialWork?.name ?? '')
	const [unit, setUnit] = useState(initialWork?.unit ?? 'комплекс')
	const [quantity, setQuantity] = useState(initialWork?.quantity ?? 0)
	const [price, setPrice] = useState(initialWork?.price ?? 0)

	const [isErrorModal, setIsErrorModal] = useState(false)
	const [modalMessage, setModalMessage] = useState<ModalMessageType>({
		title: 'Ошибка',
		description: ''
	})

	// Эффекты инициализации и фокусов
	useEffect(() => {
		document.title = isNew
			? 'Сметовик | Новая работа'
			: 'Сметовик | Редактирование работы'
	}, [isNew])

	useEffect(() => {
		if (step !== 'search') return
		// только если поле реально в DOM; на iOS после navigate
		// надёжнее фокусировать по клику «Новая работа», но delay помогает
		const t = setTimeout(() => {
			nameInputRef.current?.focus({ preventScroll: true })
		}, 200)
		return () => clearTimeout(t)
	}, [step])

	useEffect(() => {
		if (step !== 'form') return
		const t = setTimeout(() => {
			const el = quantityRef.current
			if (!el) return
			el.focus({ preventScroll: true })
			// select на type=number на iOS капризный — оберни в try
			try {
				el.select()
			} catch {
				/* ignore */
			}
		}, 100)
		return () => clearTimeout(t)
	}, [step])

	const filtered = useMemo(() => {
		const works = openedCategory === null
			? catalog
			: catalog.filter(work => work.category === openedCategory)
		return searchWorks(works, query)
	}, [catalog, openedCategory, query])

	const openNewWorkStep = (state: NewWorkStep) => {
		navigate({ search: location.search, hash: location.hash }, { state: { query, ...state } })
	}

	const selectFromDb = (item: NormalizedWork) => {
		openNewWorkStep({
			category: openedCategory,
			form: {
				name: item.name,
				unit: item.unit,
				price: item.price,
				quantity: item.unit === 'комплекс' ? 1 : 0,
				fromDb: true
			}
		})
	}

	const goToManual = () => {
		openNewWorkStep({
			category: openedCategory,
			form: { name: query, unit, price, quantity: 1, fromDb: false }
		})
	}

	const handleSearchBack = () => {
		if (openedCategory !== null) {
			navigate(-1)
			return
		}

		navigate(projectPath)
	}

	// ИСПРАВЛЕНО: Раньше стоял тип React.ChangeEvent, что приводило к ошибкам типов на форме
	const handleSubmit = (e: SubmitEvent) => {
		e.preventDefault()
		if (!name.trim()) {
			setModalMessage({ title: 'Ошибка', description: 'Введите название' })
			setIsErrorModal(true)
			return
		}

		if (unit !== 'комплекс' && (!Number.isFinite(quantity) || quantity <= 0)) {
			setModalMessage({
				title: 'Ошибка',
				description: 'Количество не может быть меньше или равным 0.'
			})
			setIsErrorModal(true)
			return
		}

		const workData = { name: name.trim(), unit, quantity: unit === 'комплекс' ? 1 : quantity, price, fromDb: !!initialWork?.fromDb }

		if (isNew) {
			addWork(placeId, workData)
		} else {
			updateWork(placeId, existing.id, workData)
		}

		navigate(
			{
				pathname: projectPath,
				search: isNew ? `?${createSearchParams({ scroll: 'true' })}` : ''
			},
			{ replace: isNew }
		)
	}

	// Отрендерить нужный шаг
	return (
		<>
			{step === 'search' ? (
				<WorkSearchStep
					query={query}
					setQuery={query => setSearch({ category: openedCategory, query })}
					openedCategory={openedCategory}
					onSelectCategory={category => openNewWorkStep({ category, useTrainingWorks })}
					filteredWorks={filtered}
					isDark={isDark}
					currentPlaceName={placeName}
					onBack={handleSearchBack}
					onSelectWork={selectFromDb}
					onGoToManual={goToManual}
					nameInputRef={nameInputRef}
				/>
			) : (
				<WorkFormStep
					isNew={isNew}
					isDark={isDark}
					currentPlaceName={placeName}
					name={name}
					setName={setName}
					unit={unit}
					setUnit={setUnit}
					quantity={quantity}
					setQuantity={setQuantity}
					price={price}
					setPrice={setPrice}
					quantityRef={quantityRef}
					onBack={() => (isNew ? navigate(-1) : navigate(projectPath))}
					onSubmit={handleSubmit}
				/>
			)}

			<Modal
				buttons={{
					blue: { title: 'Ок', onClick: () => setIsErrorModal(false) }
				}}
				description={modalMessage.description}
				isOpen={isErrorModal}
				onClose={() => setIsErrorModal(false)}
				title={modalMessage.title}
			/>
		</>
	)
}
