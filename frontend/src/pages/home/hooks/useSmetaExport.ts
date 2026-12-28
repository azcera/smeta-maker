import { exportPayload } from '../../../utils/estimate'
import { useRef, useState } from 'react'
import { generateSmeta, type GeneratedSmeta } from '../../../api/smetaApi'
import { useSmetaStore } from '../../../store/smetaStore'
import type { ModalMessageType } from '../../../types'

export function useSmetaExport() {
	const [saving, setSaving] = useState(false)
	const inFlight = useRef(false)

	const handleSave = async (
		onSuccess: (estimate: GeneratedSmeta) => void,
		onError: (msg: ModalMessageType) => void
	) => {
		if (inFlight.current) return
		const project = useSmetaStore.getState()
		const { objectName, places } = project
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

			const generated = await generateSmeta(exportPayload(project))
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
