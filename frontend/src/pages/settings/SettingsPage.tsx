import { createLucideIcon, Search, Sigma, Trash2, Truck } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import ClearEstimateModal from '../../components/ClearEstimateModal'
import { Header } from '../../components/layout/Header'
import { dangerActionClass, fieldClass, surfaceClass } from '../../components/ui/buttonStyles'
import { useProjectPath } from '../projects/useProjectPath'
import { FileImporter } from './components/FileImporter'
import Switcher from './components/Switcher'
import { useSettings } from './hooks/useSettings'

const TrashBag = createLucideIcon('trash-bag', [
	['path', { d: 'M9 7 6.5 3.5a6 6 0 0 1 4.5.2 2.5 2.5 0 0 0 2 0 6 6 0 0 1 4.5-.2L15 7', key: 'knot' }],
	['path', { d: 'M9 7c-3 2-5 5.9-5 9.5A4.5 4.5 0 0 0 8.5 21h7a4.5 4.5 0 0 0 4.5-4.5c0-3.6-2-7.5-5-9.5Z', key: 'bag' }],
	['path', { d: 'm10 11 2-4 2 4', key: 'fold' }]
])

function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className={`${surfaceClass} space-y-3 rounded-2xl p-4 sm:p-5`}>
			<h2 className='text-base font-semibold'>{title}</h2>
			{children}
		</section>
	)
}

export default function SettingsPage() {
	const navigate = useNavigate()
	const projectPath = useProjectPath()
	const [searchParams] = useSearchParams()
	const inputNameRef = useRef<HTMLInputElement>(null)
	const transportAtFocus = useRef(0)
	const [clearOpen, setClearOpen] = useState(false)
	const {
		objectName, setObjectName, importedTable,
		isTransportCost, setIsTransportCost, transportCost, setTransportCost,
		isTrashCost, setIsTrashCost, trashCost, setTrashCost,
		includePlaceTotals, setIncludePlaceTotals, isSearchMethod, setIsSearchMethod,
		error, loading, fileInputRef, handleFileChange, places, updateProject
	} = useSettings()

	useEffect(() => {
		document.title = 'Сметовик | Настройки проекта'
	}, [])

	useEffect(() => {
		if (searchParams.get('focus') !== 'true') return
		inputNameRef.current?.focus()
	}, [searchParams])

	const combined = isTransportCost && isTrashCost
	const totalCost = Number((transportCost + trashCost).toFixed(2))

	function setTotalCost(total: number) {
		const transport = Math.min(transportAtFocus.current, total)
		updateProject({ transportCost: transport, trashCost: Number((total - transport).toFixed(2)) })
	}

	const canClear = Boolean(places.length || importedTable || isTransportCost || isTrashCost)

	return (
		<div id='project-settings-page' className='workspace-page mx-auto flex h-full w-full max-w-md flex-col overflow-hidden'>
			<Header
				onBackClick={() => navigate(projectPath)}
				title='Настройки проекта'
				subtitle={objectName.trim() || undefined}
			/>
			<div id='settings-tour-slot' className='tour-slot mx-4' />
			<div className='app-scroll min-h-0 flex-1 px-4 pb-[calc(1rem+var(--app-safe-bottom))] lg:px-7'>
				<div className='mx-auto grid max-w-5xl gap-4 pt-4 min-[1200px]:grid-cols-2 min-[1200px]:items-start'>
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
									className={fieldClass}
								/>
							</div>
							<FileImporter
								fileInputRef={fileInputRef}
								loading={loading}
								importedTable={importedTable}
								error={error}
								onFileChange={handleFileChange}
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
									hideInput={combined}
									inputValue={transportCost}
									onInputChange={setTransportCost}
								/>
								<Switcher
									icon={TrashBag}
									description='Добавить вынос мусора к общей сумме сметы'
									checked={isTrashCost}
									onToggle={setIsTrashCost}
									title='Вынос мусора'
									combined={combined}
									inputValue={combined ? totalCost : trashCost}
									onInputFocus={() => { transportAtFocus.current = transportCost }}
									onInputChange={combined ? setTotalCost : setTrashCost}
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
							<Switcher
								icon={Search}
								description='Показывать строку поиска при добавлении работ'
								checked={isSearchMethod}
								onToggle={setIsSearchMethod}
								title='Поиск по расценкам'
							/>
						</SettingsSection>
						{canClear && (
							<SettingsSection title='Очистка сметы'>
								<button type='button' onClick={() => setClearOpen(true)} className={`${dangerActionClass} w-full`}>
									<Trash2 size={18} aria-hidden='true' /> Очистить смету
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
