import { useState, type ComponentProps } from 'react'

type Props = Omit<ComponentProps<'input'>, 'type' | 'inputMode' | 'value' | 'onChange'> & {
	value: number | string
	onValueChange: (value: string) => void
}

export function DecimalInput({ value, onValueChange, ...props }: Props) {
	// Keep the separator and trailing zeros while the user is still typing.
	const [draft, setDraft] = useState<string>()
	return (
		<input
			{...props}
			type='text'
			inputMode='decimal'
			value={draft ?? String(value).replace('.', ',')}
			onChange={event => {
				const text = event.target.value.replace('.', ',')
				if (!/^\d*(,\d*)?$/.test(text)) return
				const display = text.replace(/^,/, '0,').replace(/^0+(?=\d)/, '')
				const number = display.replace(',', '.')
				if (!Number.isFinite(Number(number))) return
				setDraft(display)
				onValueChange(number)
			}}
			onBlur={event => {
				setDraft(undefined)
				props.onBlur?.(event)
			}}
		/>
	)
}
