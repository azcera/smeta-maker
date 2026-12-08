import { createContext, useContext } from 'react'

type WorkspaceExport = { save: (projectPath: string) => void; saving: boolean }

export const WorkspaceExportContext = createContext<WorkspaceExport>({ save: () => {}, saving: false })

export function useWorkspaceExport() {
	return useContext(WorkspaceExportContext)
}
