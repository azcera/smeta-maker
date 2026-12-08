import { useState } from 'react'
import { generateSmeta, type GeneratedSmeta } from '../../../api/smetaApi'
import { useSmetaStore } from '../../../store/smetaStore'
import type { ModalMessageType, Work } from '../../../types'

export function useSmetaExport(onError: (msg: ModalMessageType) => void) {
	const [saving, setSaving] = useState(false)
	const [estimate, setEstimate] = useState<GeneratedSmeta | null>(null)
	const {
		objectName,
		places,
		includePlaceTotals,
		isTransportCost,
		transportCost,
		isTrashCost,
		trashCost
	} = useSmetaStore()

	const handleSave = async () => {
		if (!objectName.trim()) {
			onError({
				title: 'Ошибка',
				description: 'Укажите название объекта в настройках'
			})
			return
		}

		const allWorksCount = places.reduce((sum, p) => sum + p.works.length, 0)
		if (allWorksCount === 0) {
			onError({ title: 'Ошибка', description: 'Добавьте хотя бы одну работу' })
			return
		}

		try {
			setSaving(true)

			const worksByPlace = new Map<string, Omit<Work, 'id' | 'fromDb'>[]>()
			places.forEach(place => {
				if (place.works.length > 0) {
					const works = worksByPlace.get(place.name) ?? []
					worksByPlace.set(place.name, works)
					for (const w of place.works) works.push({
						name: w.name,
						unit: w.unit,
						quantity: w.quantity,
						price: w.price
					})
				}
			})

			const generated = await generateSmeta({
				object: objectName,
				places: Object.fromEntries(worksByPlace),
				includePlaceTotals,
				transportCost:
					isTransportCost && transportCost !== 0 ? transportCost : undefined,
				trashCost: isTrashCost && trashCost !== 0 ? trashCost : undefined
			})

			setEstimate(generated)
		} catch (err) {
			onError({
				title: 'Ошибка',
				description: err instanceof Error ? err.message : 'Ошибка при создании сметы'
			})
		} finally {
			setSaving(false)
		}
	}

	return { handleSave, saving, estimate, closePreview: () => setEstimate(null) }
}
