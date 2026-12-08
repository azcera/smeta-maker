import { useRef, useState } from 'react'
import { generateSmeta, type GeneratedSmeta } from '../../../api/smetaApi'
import { useSmetaStore } from '../../../store/smetaStore'
import type { ModalMessageType, Work } from '../../../types'

export function useSmetaExport() {
	const [saving, setSaving] = useState(false)
	const inFlight = useRef(false)

	const handleSave = async (
		onSuccess: (estimate: GeneratedSmeta) => void,
		onError: (msg: ModalMessageType) => void
	) => {
		if (inFlight.current) return
		const { objectName, places, includePlaceTotals, isTransportCost, transportCost, isTrashCost, trashCost } =
			useSmetaStore.getState()
		if (!objectName.trim()) {
			onError({
				title: 'Ошибка',
				description: 'Укажите название в настройках проекта'
			})
			return
		}

		const allWorksCount = places.reduce((sum, p) => sum + p.works.length, 0)
		if (allWorksCount === 0) {
			onError({ title: 'Ошибка', description: 'Добавьте хотя бы одну работу' })
			return
		}

		try {
			inFlight.current = true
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

			onSuccess(generated)
		} catch (err) {
			onError({
				title: 'Ошибка',
				description: err instanceof Error ? err.message : 'Ошибка при создании сметы'
			})
		} finally {
			inFlight.current = false
			setSaving(false)
		}
	}

	return { handleSave, saving }
}
