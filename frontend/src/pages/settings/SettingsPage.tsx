import { FileSpreadsheet, Moon, Search, Sigma, Sun, Trash2, Truck } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { changeTheme } from '../../components/changeTheme'
import ClearEstimateModal from '../../components/ClearEstimateModal'
import { Header } from '../../components/layout/Header'
import { useDesktopWorkspace } from '../../components/layout/workspaceMode'
import { useProjectPath } from '../projects/useProjectPath'
import { FileImporter } from './components/FileImporter'
import Switcher from './components/Switcher'
import { useSettings } from './hooks/useSettings'

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className='space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 dark:border-neutral-800 dark:bg-neutral-900'>
			<h2 className='text-base font-semibold'>{title}</h2>
			{children}
		</section>
	)
}

export default function SettingsPage() {
	const navigate = useNavigate()
	const projectPath = useProjectPath()
	const desktop = useDesktopWorkspace()
	const [searchParams] = useSearchParams()
	const inputNameRef = useRef<HTMLInputElement>(null)
	const [clearOpen, setClearOpen] = useState(false)
	const {
		objectName, setObjectName, isDark, importedTable,
		isTransportCost, setIsTransportCost, transportCost, setTransportCost,
		isTrashCost, setIsTrashCost, trashCost, setTrashCost,
		includePlaceTotals, setIncludePlaceTotals, isSearchMethod, setIsSearchMethod,
		error, loading, fileInputRef, handleFileChange, handleCostChange, places
	} = useSettings()

	useEffect(() => {
		document.title = 'Сметовик | Настройки проекта'
	}, [])

	useEffect(() => {
		if (searchParams.get('focus') !== 'true') return
		inputNameRef.current?.focus()
	}, [searchParams])

	const canClear = Boolean(places.length || importedTable || isTransportCost || isTrashCost)

	return (
		<div className='workspace-page mx-auto flex h-full w-full max-w-md flex-col overflow-hidden'>
			<Header
				onBackClick={() => navigate(projectPath)}
				title='Настройки проекта'
				subtitle={objectName.trim() || undefined}
			/>
			<div className='app-scroll no-scrollbar min-h-0 flex-1 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] lg:px-7'>
				<div className='mx-auto grid max-w-5xl gap-4 min-[1200px]:grid-cols-2 min-[1200px]:items-start'>
					<div className='space-y-4'>
						<SettingsSection title='Данные проекта'>
							<div id='project-name-settings' className='space-y-2'>
								<label htmlFor='object-name' className='block text-sm font-medium'>Название проекта</label>
								<input
									id='object-name'
									maxLength={200}
									value={objectName}
									ref={inputNameRef}
									onChange={event => setObjectName(event.target.value)}
									onBlur={event => setObjectName(event.target.value.trim())}
									placeholder='Например, квартира на Ленина'
									className='w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-base outline-none focus:ring-2 focus:ring-blue-500 dark:border-neutral-700 dark:bg-neutral-800'
								/>
							</div>
							<FileImporter
								fileInputRef={fileInputRef}
								loading={loading}
								importedTable={importedTable}
								error={error}
								onFileChange={handleFileChange}
								isDark={isDark}
							/>
						</SettingsSection>
						<SettingsSection title='Дополнительные расходы'>
							<div className='divide-y divide-slate-200 dark:divide-neutral-800'>
								<Switcher
									icon={Truck}
									description='Добавить доставку к общей сумме сметы'
									checked={isTransportCost}
									onToggle={setIsTransportCost}
									title='Транспортные расходы'
									inputValue={transportCost.toString()}
									onInputChange={event => handleCostChange(event, setTransportCost)}
								/>
								<Switcher
									icon={Trash2}
									description='Добавить вынос мусора к общей сумме сметы'
									checked={isTrashCost}
									onToggle={setIsTrashCost}
									title='Вынос мусора'
									inputValue={trashCost.toString()}
									onInputChange={event => handleCostChange(event, setTrashCost)}
								/>
							</div>
						</SettingsSection>
					</div>
					<div className='space-y-4'>
						<SettingsSection title='Формирование сметы'>
							<Switcher
								icon={Sigma}
								description='Показывать стоимость каждого помещения в файле XLSX'
								checked={includePlaceTotals}
								onToggle={setIncludePlaceTotals}
								title='Итоги по помещениям'
							/>
						</SettingsSection>
						<SettingsSection title='Интерфейс'>
							<div className='divide-y divide-slate-200 dark:divide-neutral-800'>
								<Switcher
									icon={Search}
									description='Показывать строку поиска при добавлении работ'
									checked={isSearchMethod}
									onToggle={setIsSearchMethod}
									title='Поиск по расценкам'
								/>
								{!desktop && (
									<Switcher icon={isDark ? Moon : Sun} checked={isDark} onToggle={changeTheme} title='Тёмная тема' />
								)}
							</div>
						</SettingsSection>
						{!desktop && canClear && (
							<SettingsSection title='Очистка сметы'>
								<button type='button' onClick={() => setClearOpen(true)} className='flex w-full items-center justify-center gap-2 rounded-xl bg-red-50 px-4 text-sm font-semibold text-red-700 hover:bg-red-100 dark:bg-red-950 dark:text-red-300 dark:hover:bg-red-900'>
									<FileSpreadsheet size={18} aria-hidden='true' /> Очистить смету
								</button>
							</SettingsSection>
						)}
					</div>
				</div>
			</div>
			<ClearEstimateModal isOpen={clearOpen} onClose={() => setClearOpen(false)} />
		</div>
	)
}
