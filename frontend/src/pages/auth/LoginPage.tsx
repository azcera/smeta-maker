import { parseDigit, templateFormatter, templateParser } from 'input-format'
import { useInput } from 'input-format/react-hook'
import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { isValidPhoneNumber } from 'react-phone-number-input/input'
import { signIn } from '../../api/authApi'
import { ThemeToggle } from '../../components/ThemeToggle'
import { useEscape } from '../../utils/hooks/useEscape'

const inputClass = 'peer min-h-13 w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-11 pr-4 text-base text-slate-900 outline-none transition-colors placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 aria-invalid:border-red-500 dark:border-neutral-700 dark:bg-neutral-800 dark:text-white dark:placeholder:text-neutral-400 dark:focus:border-blue-500 dark:aria-invalid:border-red-400'
const iconClass = 'pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-slate-500 peer-focus:text-blue-600 dark:text-neutral-400 dark:peer-focus:text-blue-400'
const phoneTemplate = '(xxx) xxx-xx-xx'
const parsePhone = templateParser(phoneTemplate, parseDigit)
const formatPhone = templateFormatter(phoneTemplate)

export default function LoginPage() {
	const phoneInput = useRef<HTMLInputElement>(null)
	const passwordInput = useRef<HTMLInputElement>(null)
	const [phoneDigits, setPhoneDigits] = useState('')
	const [phoneError, setPhoneError] = useState('')
	const [passwordError, setPasswordError] = useState('')
	const [showPassword, setShowPassword] = useState(false)
	useEscape(() => setShowPassword(false), showPassword)
	const [pending, setPending] = useState(false)
	const [error, setError] = useState('')
	const phone = `+7${phoneDigits}`

	function changePhone(value?: string) {
		setPhoneDigits(value ?? '')
		setPhoneError('')
		setError('')
	}

	const phoneMask = useInput({
		ref: phoneInput,
		value: phoneDigits,
		onChange: changePhone,
		parse: parsePhone,
		format: formatPhone
	})

	function validatePhone() {
		if (!phoneDigits) return 'Введите номер телефона.'
		if (phoneDigits.length < 10) return 'Введите 10 цифр после +7.'
		return isValidPhoneNumber(phone) ? '' : 'Проверьте номер телефона.'
	}

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault()
		if (pending) return
		setError('')
		const password = passwordInput.current?.value ?? ''
		const invalidPhone = validatePhone()
		setPhoneError(invalidPhone)
		setPasswordError(password ? '' : 'Введите пароль.')
		if (invalidPhone) {
			phoneInput.current?.focus()
			return
		}
		if (!password) {
			passwordInput.current?.focus()
			return
		}

		setPending(true)
		try {
			await signIn(phone, password)
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : 'Не удалось войти.')
		} finally {
			setPending(false)
		}
	}

	return (
		<main className='h-dvh w-full overflow-y-auto bg-slate-100 text-slate-900 dark:bg-neutral-950 dark:text-white'>
			<div className='grid min-h-full place-items-center px-4 py-8'>
				<form
					onSubmit={submit}
					noValidate
					aria-labelledby='login-title'
					className='w-full max-w-105 rounded-3xl border border-slate-200 bg-white px-5 py-7 shadow-lg shadow-slate-900/8 sm:p-8 dark:border-neutral-800 dark:bg-neutral-900 dark:shadow-black/50'
				>
					<header className='mb-7'>
						<div className='mb-5 flex flex-wrap items-center justify-between gap-3'>
							<div className='flex items-center gap-3'>
								<img src='/favicon-96x96.png' alt='' width={36} height={36} className='rounded-xl bg-slate-100 p-0.5 dark:bg-neutral-800' />
								<span className='text-sm font-semibold tracking-wide text-slate-700 dark:text-neutral-300'>Сметовик</span>
							</div>
							<ThemeToggle />
						</div>
						<h1 id='login-title' className='text-balance text-3xl font-semibold tracking-tight'>Вход в аккаунт</h1>
					</header>

					<div className='space-y-5'>
						<div>
							<label htmlFor='login-phone' className='mb-2 block text-sm font-medium'>Номер телефона</label>
							<div className='relative'>
								<input
									{...phoneMask}
									id='login-phone'
									name='phone'
									type='tel'
									inputMode='tel'
									autoComplete='username'
									placeholder='(999) 123-45-67'
									onChange={event => {
										const raw = event.currentTarget.value.trim()
										const digits = raw.replace(/\D/g, '')
										const hasInternationalPrefix = raw.startsWith('+')
										if (/^[78]\d{10}$/.test(digits) && (!hasInternationalPrefix || digits.startsWith('7'))) {
											changePhone(digits.slice(1))
											return
										}
										if (hasInternationalPrefix && digits.length > 0) {
											setPhoneDigits('')
											setError('')
											setPhoneError('Введите российский номер с кодом +7.')
											return
										}
										phoneMask.onChange(event)
									}}
									onBlur={() => {
										if (phoneDigits) setPhoneError(validatePhone())
									}}
									required
									aria-invalid={Boolean(phoneError)}
									aria-describedby={phoneError ? 'login-phone-country login-phone-error' : 'login-phone-country'}
									className={`${inputClass} pl-16 tabular-nums`}
								/>
								<span
									id='login-phone-country'
									className='pointer-events-none absolute inset-y-2 left-0 grid place-items-center border-r border-slate-300 px-4 font-medium text-slate-700 tabular-nums dark:border-neutral-700 dark:text-neutral-300'
								>+7</span>
							</div>
							{phoneError && <p id='login-phone-error' role='alert' className='mt-2 text-sm text-red-700 dark:text-red-300'>{phoneError}</p>}
						</div>

						<div>
							<label htmlFor='login-password' className='mb-2 block text-sm font-medium'>Пароль</label>
							<div className='relative'>
								<input
									ref={passwordInput}
									id='login-password'
									name='password'
									type={showPassword ? 'text' : 'password'}
									autoComplete='current-password'
									maxLength={1024}
									required
									aria-invalid={Boolean(passwordError)}
									aria-describedby={passwordError ? 'login-password-hint login-password-error' : 'login-password-hint'}
									onChange={() => {
										setPasswordError('')
										setError('')
									}}
									className={`${inputClass} min-h-13 pr-14`}
								/>
								<LockKeyhole aria-hidden='true' className={iconClass} />
								<button
									type='button'
									onClick={() => setShowPassword(visible => !visible)}
									aria-label={showPassword ? 'Скрыть пароль' : 'Показать пароль'}
									aria-controls='login-password'
								className='absolute inset-y-0 right-0.5 my-auto grid size-12 place-items-center rounded-lg text-slate-500 outline-none transition-colors hover:bg-slate-200 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white'
								>
									{showPassword ? <EyeOff aria-hidden='true' size={22} /> : <Eye aria-hidden='true' size={22} />}
								</button>
							</div>
							<p id='login-password-hint' className='mt-2 text-pretty text-sm text-slate-600 dark:text-neutral-400'>Пароль для входа выдаёт администратор.</p>
							{passwordError && <p id='login-password-error' role='alert' className='mt-2 text-sm text-red-700 dark:text-red-300'>{passwordError}</p>}
						</div>
					</div>

					{error && <p role='alert' className='mt-5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200'>{error}</p>}
					<button
						type='submit'
						disabled={pending}
						className='mt-6 flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 font-semibold text-white outline-none transition-colors hover:bg-blue-700 active:bg-blue-800 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:opacity-60 dark:focus-visible:ring-offset-neutral-900'
					>
						{pending ? 'Входим…' : 'Войти'}
						{!pending && <ArrowRight aria-hidden='true' size={17} />}
					</button>
				</form>
			</div>
		</main>
	)
}
