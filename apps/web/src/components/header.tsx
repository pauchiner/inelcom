import {ArrowLeftIcon, MoonIcon, SunIcon} from '@phosphor-icons/react';
import {Button} from '@inelcom/ui';
import {
	Link,
	useCanGoBack,
	useRouter,
	useRouterState
} from '@tanstack/react-router';
import {useEffect, useState} from 'react';

export const Header = () => {
	const router = useRouter();
	const canGoBack = useCanGoBack();
	const [isDark, setIsDark] = useState(false);
	const pathname = useRouterState({
		select: state => state.location.pathname
	});
	const isHome = pathname === '/';
	const pathSegments = pathname.split('/').filter(Boolean);

	useEffect(() => {
		const storedTheme = window.localStorage.getItem('theme');
		const prefersDark = window.matchMedia(
			'(prefers-color-scheme: dark)'
		).matches;
		const dark = storedTheme ? storedTheme === 'dark' : prefersDark;

		setIsDark(dark);
		document.documentElement.classList.toggle('dark', dark);
	}, []);

	const goBack = () => {
		if (canGoBack) {
			router.history.back();
			return;
		}
		void router.navigate({to: '/'});
	};

	const toggleTheme = () => {
		setIsDark(current => {
			const next = !current;
			document.documentElement.classList.add('theme-transition-none');
			document.documentElement.classList.toggle('dark', next);
			window.localStorage.setItem('theme', next ? 'dark' : 'light');
			requestAnimationFrame(() => {
				requestAnimationFrame(() => {
					document.documentElement.classList.remove('theme-transition-none');
				});
			});
			return next;
		});
	};

	return (
		<header className="fixed inset-x-0 top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
			<div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-6">
				<div className="relative flex min-w-0 items-center">
					<Link
						aria-hidden={!isHome}
						className={`group flex items-center gap-2.5 transition-[opacity,transform] duration-300 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:outline-none ${isHome ? 'translate-x-0 opacity-100' : 'pointer-events-none -translate-x-3 opacity-0'}`}
						tabIndex={isHome ? 0 : -1}
						to="/"
					>
						<img
							alt=""
							className="size-6 shrink-0 object-contain transition-transform duration-300 group-hover:-rotate-3"
							height={24}
							src="/inelcom.png"
							width={24}
						/>
						<span className="truncate text-sm font-medium tracking-tight">
							<span className="text-muted-foreground">pauchiner</span>
							<span className="px-0.5 text-muted-foreground/50">/</span>
							inelcom
						</span>
					</Link>
					<div
						aria-hidden={isHome}
						className={`absolute inset-y-0 left-0 flex items-center gap-2 transition-[opacity,transform] duration-300 ${isHome ? 'pointer-events-none translate-x-3 opacity-0' : 'translate-x-0 opacity-100'}`}
					>
						<Button
							aria-label="Volver a la página anterior"
							className="group text-muted-foreground"
							onClick={goBack}
							size="icon-sm"
							tabIndex={isHome ? -1 : 0}
							variant="ghost"
						>
							<ArrowLeftIcon
								className="size-3 transition-transform duration-200 group-hover:-translate-x-0.5"
								weight="bold"
							/>
						</Button>
						<span aria-hidden="true" className="h-4 w-px bg-border" />
						<div className="flex items-center whitespace-nowrap text-sm tracking-tight">
							<span className="text-muted-foreground">inelcom</span>
							{pathSegments.map((segment, index) => (
								<span className="flex items-center" key={`${segment}-${index}`}>
									<span className="px-1 text-muted-foreground/50">/</span>
									<span className="font-medium">{segment}</span>
								</span>
							))}
						</div>
					</div>
				</div>
				<Button
					aria-label={isDark ? 'Activar modo claro' : 'Activar modo oscuro'}
					aria-pressed={isDark}
					className="text-muted-foreground"
					onClick={toggleTheme}
					size="icon-sm"
					variant="ghost"
				>
					{isDark ? <SunIcon weight="bold" /> : <MoonIcon weight="bold" />}
				</Button>
			</div>
		</header>
	);
};
