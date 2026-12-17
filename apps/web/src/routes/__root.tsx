import {
	HeadContent,
	Outlet,
	Scripts,
	createRootRoute,
	useLocation
} from '@tanstack/react-router';
import {useEffect} from 'react';

import {Footer} from '../components/footer';
import {Header} from '../components/header';
import appCss from '../styles.css?url';
import {securityHeaders} from '@/lib/security-headers';

export const Route = createRootRoute({
	head: () => ({
		meta: [
			{
				charSet: 'utf-8'
			},
			{
				name: 'viewport',
				content: 'width=device-width, initial-scale=1'
			},
			{
				title: 'Pauchiner Inelcom'
			}
		],
		links: [
			{
				rel: 'stylesheet',
				href: appCss
			}
		]
	}),
	headers: () => securityHeaders(),
	component: RootLayout,
	notFoundComponent: () => (
		<main className="container mx-auto p-4 pt-16">
			<h1>404</h1>
			<p>La página solicitada no existe.</p>
		</main>
	),
	shellComponent: RootDocument
});

function RootLayout() {
	const location = useLocation();

	useEffect(() => {
		window.scrollTo(0, 0);
	}, [location.pathname]);

	return (
		<div className="flex min-h-svh w-full flex-col p-6" id="top">
			<Header />
			<div
				className="page-content flex min-w-0 flex-1 flex-col"
				key={location.pathname}
			>
				<Outlet />
			</div>
			<Footer />
		</div>
	);
}

function RootDocument({children}: {children: React.ReactNode}) {
	return (
		<html lang="es">
			<head>
				<script
					dangerouslySetInnerHTML={{
						__html: `(() => { const theme = localStorage.getItem('theme'); const dark = theme ? theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; if (dark) document.documentElement.classList.add('dark'); })()`
					}}
				/>
				<HeadContent />
			</head>
			<body>
				{children}
				<Scripts />
			</body>
		</html>
	);
}
