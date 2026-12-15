import type { ChangeEvent, RefObject } from 'react'
import { primaryActionClass } from '../../../components/ui/buttonStyles'

interface FileImporterProps {
	fileInputRef: RefObject<HTMLInputElement | null>
	loading: boolean
	importedTable: string | null
	error: string | null
	onFileChange: (e: ChangeEvent<HTMLInputElement>) => void
}

export function FileImporter({
	fileInputRef,
	loading,
	importedTable,
	error,
	onFileChange
}: FileImporterProps) {
	return (
		<div>
			<input
				ref={fileInputRef}
				type='file'
				accept='.xlsx'
				onChange={onFileChange}
				className='hidden'
			/>
			<button
				type='button'
				onClick={() => fileInputRef.current?.click()}
				disabled={loading}
				className={`${primaryActionClass} w-full py-3 wrap-anywhere`}
			>
				{loading
					? 'Загрузка...'
					: !importedTable
						? 'Импортировать таблицу'
						: `Загруженная таблица: ${importedTable}`}
			</button>
			{error && (
				<p
					role='alert'
					className='mt-2 text-sm text-red-500'
				>
					{error}
				</p>
			)}
		</div>
	)
}
