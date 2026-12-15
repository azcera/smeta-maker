import { Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'
import { controlClass } from './ui/buttonStyles'

export function AiChatLink({ to, onClick }: { to: string; onClick?: () => void }) {
	return (
		<Link
			id='workspace-ai-link'
			to={to}
			title='Чат с нейросетью'
			aria-label='Чат с нейросетью'
			onClick={onClick}
			className={`${controlClass} grid size-12 shrink-0 place-items-center rounded-xl bg-black text-white hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200`}
		>
			<Sparkles size={22} aria-hidden='true' />
		</Link>
	)
}
