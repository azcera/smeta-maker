export const controlClass = 'ui-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-45 dark:focus-visible:outline-blue-400'
const actionClass = `${controlClass} inline-flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold`

export const primaryToneClass = 'bg-blue-600 text-white hover:bg-blue-700'
export const quietToneClass = 'text-slate-700 hover:bg-slate-200/75 dark:text-neutral-200 dark:hover:bg-neutral-800'
export const surfaceClass = 'border border-slate-200 bg-white dark:border-neutral-800 dark:bg-neutral-900'
export const surfaceHoverClass = 'hover:border-slate-300 hover:bg-slate-50 dark:hover:border-neutral-700 dark:hover:bg-neutral-800'
export const primaryActionClass = `${actionClass} ${primaryToneClass}`
export const secondaryActionClass = `${actionClass} ${surfaceClass} ${surfaceHoverClass}`
export const dangerActionClass = `${actionClass} bg-red-50 text-red-800 hover:bg-red-100 dark:bg-red-950 dark:text-red-200 dark:hover:bg-red-900`
export const destructiveActionClass = `${actionClass} bg-red-700 text-white hover:bg-red-800 dark:bg-red-400 dark:text-red-950 dark:hover:bg-red-300`
export const iconActionClass = `${controlClass} ${quietToneClass} grid size-12 shrink-0 place-items-center rounded-xl`
export const fieldClass = `${surfaceClass} min-h-12 w-full rounded-xl px-3.5 py-3 text-base outline-none placeholder:text-slate-500 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/25 disabled:opacity-50 dark:placeholder:text-neutral-400 dark:focus:border-blue-400 dark:focus:ring-blue-400/25`
