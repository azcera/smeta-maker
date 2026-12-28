import type { Project } from '../../store/project'

export const projectDate = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' })

export function recentProjects(projects: Record<string, Project>) {
	return Object.values(projects).sort((a, b) => b.updatedAt - a.updatedAt)
}
