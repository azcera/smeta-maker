import { useState } from 'react'
import slugify from 'slugify'
import { generateSmeta } from '../../../api/smetaApi'
import { useSmetaStore } from '../../../store/smetaStore'
import type { ModalMessageType, Work } from '../../../types'

export function useSmetaExport(onError: (msg: ModalMessageType) => void) {
	const [saving, setSaving] = useState(false)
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

			const blob = await generateSmeta({
				object: objectName,
				places: Object.fromEntries(worksByPlace),
				includePlaceTotals,
				transportCost:
					isTransportCost && transportCost !== 0 ? transportCost : undefined,
				trashCost: isTrashCost && trashCost !== 0 ? trashCost : undefined
			})

			const safeName = slugify(objectName, {
				lower: true,
				replacement: '_',
				locale: 'ru',
				strict: true
			}).substring(0, 40)

			const fileName = `smeta_${safeName || 'document'}.xlsx`

			// Скачиваем именно XLSX, без дополнительного File и navigator.share
			const url = URL.createObjectURL(blob)
			const a = document.createElement('a')

			a.href = url
			a.download = fileName
			a.style.display = 'none'

			document.body.appendChild(a)
			a.click()
			a.remove()

			setTimeout(() => URL.revokeObjectURL(url), 5000)
		} catch (err) {
			onError({
				title: 'Ошибка',
				description: err instanceof Error ? err.message : 'Ошибка при создании сметы'
			})
		} finally {
			setSaving(false)
		}
	}

	return { handleSave, saving }
}
