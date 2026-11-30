import { useParams } from 'react-router-dom'

export function useProjectPath() {
	const { projectId } = useParams()
	return `/projects/${projectId}`
}
