import { trainingProjectId, useSmetaStore } from '../store/smetaStore'

export function playTour(navigate: (path: string) => void) {
	const { setIsTourCompleted, setTourStep, setShowTour } =
		useSmetaStore.getState()
	setIsTourCompleted(false)
	setShowTour(true)
	setTourStep(0)

	navigate('/projects/' + trainingProjectId)
}
