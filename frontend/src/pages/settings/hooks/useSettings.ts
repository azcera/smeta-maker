import { useRef, useState, type ChangeEvent } from 'react'
import { useSmetaStore } from '../../../store/smetaStore'
import type { UploadResponse } from '../../../types'

const API_URL = import.meta.env.VITE_API_URL

export function useSettings() {
	const store = useSmetaStore()
	const [error, setError] = useState<string | null>(null)
	const [loading, setLoading] = useState(false)
	const fileInputRef = useRef<HTMLInputElement>(null)

	const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
		try {
			const file = e.target.files?.[0]
			if (file) {
				const projectId = store.activeProjectId
				setLoading(true)
				const formData = new FormData()

				setError(null)
				formData.append('excel_file', file)

				const response = await fetch(`${API_URL}/import-smeta`, {
					method: 'POST',
					body: formData
				})

				const json: UploadResponse = await response.json()

				if (!response.ok) {
					throw new Error(json.error || 'Ошибка при загрузке файла')
				}

				if (useSmetaStore.getState().activeProjectId !== projectId) return
				const { object, transportCost, trashCost, places } = json.data
				store.addParsedWorks(places, {
					importedTable: file.name,
					...(object && { objectName: object }),
					...(transportCost && { isTransportCost: true, transportCost }),
					...(trashCost && { isTrashCost: true, trashCost })
				})
			}
		} catch (err: any) {
			setError(err.message || 'Произошла неизвестная ошибка')
		} finally {
			setLoading(false)
		}
	}

	const handleCostChange = (
		e: ChangeEvent<HTMLInputElement>,
		setCost: (value: number) => void
	) => {
		let inputValue = e.target.value
		if (inputValue.length > 1 && inputValue.startsWith('0')) {
			inputValue = inputValue.replace(/^0+/, '')
		}
		if (inputValue === '00') return

		let numericValue = Number(inputValue)
		if (numericValue < 0) numericValue = 0

		if (inputValue === '' || isNaN(numericValue)) {
			setCost(0)
		} else {
			setCost(numericValue)
		}
	}

	return {
		error,
		setError,
		loading,
		fileInputRef,
		handleFileChange,
		handleCostChange,
		...store
	}
}
