import { useRef, useState, type ChangeEvent } from 'react'
import { useSmetaStore } from '../../../store/smetaStore'
import type { UploadResponse } from '../../../types'

import { accountFetch, useAuth } from '../../../api/authApi'

export function useSettings() {
	const store = useSmetaStore()
	const [error, setError] = useState<string | null>(null)
	const [loading, setLoading] = useState(false)
	const fileInputRef = useRef<HTMLInputElement>(null)

	const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
		const file = e.currentTarget.files?.[0]
		e.currentTarget.value = ''
		try {
			if (file) {
				const projectId = store.activeProjectId
				const accountId = useAuth.getState().account?.id
				setLoading(true)
				const formData = new FormData()

				setError(null)
				formData.append('excel_file', file)

				const response = await accountFetch('/import-smeta', {
					body: formData
				})

				const json: UploadResponse | null = await response.json().catch(() => null)

				if (!response.ok || !json?.data) {
					throw new Error(json?.error || 'Ошибка при загрузке файла')
				}

				if (useSmetaStore.getState().activeProjectId !== projectId || useAuth.getState().account?.id !== accountId) return
				const { object, transportCost, trashCost, places } = json.data
				store.addParsedWorks(places, {
					importedTable: file.name,
					...(object && { objectName: object }),
					isTransportCost: transportCost !== undefined,
					transportCost: transportCost ?? 0,
					isTrashCost: trashCost !== undefined,
					trashCost: trashCost ?? 0
				})
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Произошла неизвестная ошибка')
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

		if (inputValue === '' || !Number.isFinite(numericValue)) {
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
