import { ChevronRight, Eye, Moon, Search, Sigma, Sparkles, Sun, Trash, Truck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import ClearEstimateModal from '../../components/ClearEstimateModal'
import { Header } from '../../components/layout/Header'
import Modal from '../../components/Modal'
import type { SwitcherOption } from '../../components/SelectComponent'
import type { ViewTypes } from '../../store/smetaStore'
import { useProjectPath } from '../projects/useProjectPath'
import { FileImporter } from './components/FileImporter'
import ListSwitcher from './components/ListSwitcher'
import Switcher from './components/Switcher'
import { useSettings } from './hooks/useSettings'

export default function SettingsPage() {
	const navigate = useNavigate()
	const projectPath = useProjectPath()
	const [searchParams] = useSearchParams()
	const [isModalOpen, setIsModalOpen] = useState(false)
	const inputNameRef = useRef<HTMLInputElement>(null)

	const {
		objectName,
		setObjectName,
		isDark,
		setDark,
		importedTable,
		viewType,
		setViewType,
		isTransportCost,
		setIsTransportCost,
		transportCost,
		setTransportCost,
		isTrashCost,
		setIsTrashCost,
		trashCost,
		setTrashCost,
		includePlaceTotals,
		setIncludePlaceTotals,
		error,
		loading,
		fileInputRef,
		handleFileChange,
		handleCostChange,
		isSearchMethod,
		setIsSearchMethod,
		places
	} = useSettings()

	useEffect(() => {
		if (searchParams.get('focus') !== 'true') return
		const t = setTimeout(() => {
			inputNameRef.current?.focus({ preventScroll: true })
			// при необходимости проскроллить внутри app-scroll:
			inputNameRef.current?.scrollIntoView({
				block: 'center',
				behavior: 'smooth'
			})
		}, 200)
		return () => clearTimeout(t)
	}, [searchParams])

	useEffect(() => {
		document.title = 'Сметовик | Настройки'
	}, [])

	const viewTypeOptions: SwitcherOption[] = [
		{ id: 'QUANTITY', name: 'Цена за единицу' },
		{ id: 'TOTAL', name: 'Общая стоимость' }
	]

	const [isClearAllModal, showClearAllModal] = useState(false)

	return (
		<div
			className={`max-w-md mx-auto flex flex-col h-full overflow-hidden relative w-full ${
				isDark ? 'bg-neutral-950' : 'bg-slate-100'
			}`}
		>
			{/* Хедер */}
			<Header
				onBackClick={() => navigate(projectPath)}
				title='Настройки'
				subtitle='Параметры сметы'
			/>
			<div
				className='app-scroll no-scrollbar flex flex-col w-full flex-1 space-y-5 px-4'
				style={{
					paddingTop: 'calc(56px + 1rem + env(safe-area-inset-top, 0px))',
					// НЕТ 140px — бара снизу нет
					paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))'
				}}
			>
				{/* Название объекта */}
				<div
					id='project-name-settings'
					className={`rounded-2xl p-5 space-y-3 ${isDark ? 'bg-neutral-900' : 'bg-white border border-slate-200 shadow-sm'}`}
				>
					<label
						htmlFor='object-name'
						className={`select-none  block text-sm ${isDark ? 'text-neutral-400' : 'text-slate-600'}`}
					>
						Название объекта
					</label>
					<input
						id='object-name'
						maxLength={200}
						value={objectName}
						ref={inputNameRef}
						onChange={e => setObjectName(e.target.value)}
						onBlur={e => setObjectName(e.target.value.trim())}
						placeholder='Например: Квартира ул. Ленина 15'
						className={`w-full px-4 py-3 rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors ${
							isDark
								? 'bg-neutral-800 border border-neutral-700 text-white'
								: 'bg-slate-50 border border-slate-200 text-slate-900'
						}`}
					/>
				</div>

				{/* Импорт таблицы */}
				<FileImporter
					fileInputRef={fileInputRef}
					loading={loading}
					importedTable={importedTable}
					error={error}
					onFileChange={handleFileChange}
					isDark={isDark}
				/>
				<Link
					to={`${projectPath}/settings/ai`}
					className={`flex select-none items-center gap-3 rounded-2xl p-5 transition-colors focus-visible:ring-2 focus-visible:ring-blue-500 ${
						isDark ? 'bg-neutral-900 hover:bg-neutral-800' : 'border border-slate-200 bg-white shadow-sm hover:bg-slate-50'
					}`}
				>
					<Sparkles aria-hidden='true' className={`size-5 shrink-0 ${isDark ? 'text-blue-400' : 'text-amber-500'}`} />
					<div className='min-w-0 flex-1'>
						<p className='text-sm font-medium'>Сметовик</p>
						<p className={`text-xs ${isDark ? 'text-neutral-400' : 'text-slate-500'}`}>Нейросеть для плана и правок сметы</p>
					</div>
					<ChevronRight aria-hidden='true' className={`size-4 shrink-0 ${isDark ? 'text-neutral-400' : 'text-slate-500'}`} />
				</Link>

				{/* Переключатели */}
				<Switcher
					icons={{ dark: Moon, light: Sun }}
					description={{
						enabled: 'Сейчас включена',
						disabled: 'Сейчас выключена'
					}}
					switchable={isDark}
					setSwitchable={setDark}
					title='Тёмная тема'
				/>

				<ListSwitcher
					icons={{ dark: Eye }}
					description=''
					title='Отображение'
					options={viewTypeOptions}
					setValue={v => setViewType(v as ViewTypes)}
					value={viewType}
				/>

				<Switcher
					icons={{ dark: Sigma }}
					description={{
						enabled: 'Итоги помещений показываются',
						disabled: 'Итоги помещений скрыты'
					}}
					switchable={includePlaceTotals}
					setSwitchable={setIncludePlaceTotals}
					title='Добавление итогов для помещений'
				/>

				<Switcher
					icons={{ dark: Truck }}
					description={{
						enabled: 'Сейчас учитываются',
						disabled: 'Сейчас не учитываются'
					}}
					switchable={isTransportCost}
					setSwitchable={setIsTransportCost}
					title='Транспортные расходы'
					inputValue={transportCost.toString()}
					onInputChange={e => handleCostChange(e, setTransportCost)}
				/>

				<Switcher
					icons={{ dark: Trash }}
					description={{
						enabled: 'Сейчас учитывается',
						disabled: 'Сейчас не учитывается'
					}}
					switchable={isTrashCost}
					setSwitchable={setIsTrashCost}
					title='Вынос мусора'
					inputValue={trashCost.toString()}
					onInputChange={e => handleCostChange(e, setTrashCost)}
				/>

				<Switcher
					icons={{ dark: Search }}
					description={{
						enabled: 'Поиск включен',
						disabled: 'Поиск отключен'
					}}
					switchable={isSearchMethod}
					setSwitchable={setIsSearchMethod}
					title='Отображение строки поиска'
				/>

				{places.length > 0 || importedTable || isTransportCost || isTrashCost ? (
					<div
						className={`select-none rounded-2xl p-5 ${
							isDark
								? 'bg-neutral-900'
								: 'bg-white border border-slate-200 shadow-sm'
						}`}
					>
						<div className='flex w-full flex-col  gap-3'>
							<button
								id='deleteAllButton'
								onClick={() => showClearAllModal(true)}
								className={`flex-1 h-12  p-3 rounded-2xl font-semibold text-base transition-colors cursor-pointer flex items-center justify-center gap-2 ${
									isDark
										? 'bg-red-600 text-white hover:bg-red-600/90'
										: 'bg-red-600 text-white hover:bg-red-600/90'
								} disabled:opacity-40 disabled:cursor-not-allowed`}
							>
								<Trash
									className={`w-5 h-5 ${isDark ? 'text-white' : 'text-white'}`}
								/>
								Очистить смету
							</button>
						</div>
					</div>
				) : null}

				<Modal
					title='Ошибка'
					buttons={{
						blue: { onClick: () => setIsModalOpen(false), title: 'Ок' }
					}}
					onClose={() => setIsModalOpen(false)}
					description={error as string}
					isOpen={isModalOpen}
				/>
				<ClearEstimateModal
					isOpen={isClearAllModal}
					onClose={() => showClearAllModal(false)}
				/>
			</div>
		</div>
	)
}
