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
			className={`${controlClass} inline-flex min-h-12 items-center gap-2 rounded-xl px-3 text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950`}
		>
			<Sparkles size={22} aria-hidden='true' />
			<span className="hidden xl:inline">ИИ-помощник</span>
		</Link>
	)
}
