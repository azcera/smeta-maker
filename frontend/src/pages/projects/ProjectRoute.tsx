import { useLayoutEffect } from 'react'
import { Navigate, Outlet, useParams } from 'react-router-dom'
import { trainingProjectId, useSmetaStore } from '../../store/smetaStore'

export function useProjectPath() {
	const { projectId } = useParams()
	return `/projects/${projectId}`
}

export default function ProjectRoute() {
	const { projectId } = useParams()
	const { projects, activeProjectId, openProject, showTour } = useSmetaStore()
	const exists = projectId === trainingProjectId ? showTour : !!projectId && Object.hasOwn(projects, projectId)

	useLayoutEffect(() => {
		if (exists && projectId) openProject(projectId)
	}, [exists, projectId, openProject])

	if (!exists) return <Navigate to='/' replace />
	return activeProjectId === projectId ? <Outlet key={projectId} /> : null
}
