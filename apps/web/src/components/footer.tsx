import {ArrowUpIcon} from '@phosphor-icons/react';
import {Link} from '@tanstack/react-router';

export const Footer = () => {
	const year = new Date().getFullYear();

	return (
		<footer className="mt-auto w-full border-t border-border pt-5 text-xs text-muted-foreground">
			<div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
				<div className="flex items-start gap-3">
					<img
						alt=""
						className="mt-0.5 size-5 object-contain"
						height={20}
						src="/inelcom.png"
						width={20}
					/>
					<div>
						<Link
							className="font-medium tracking-tight text-foreground transition-colors hover:text-muted-foreground"
							to="/"
						>
							inelcom
						</Link>
						<p className="pt-1 text-[0.6875rem]">
							Herramientas internas para SAI.
						</p>
					</div>
				</div>
				<div className="flex items-center justify-between gap-5 sm:justify-end">
					<p className="text-[0.6875rem]">Pau García Chiner · {year}</p>
					<a
						className="group inline-flex items-center gap-1.5 text-[0.6875rem] transition-colors hover:text-foreground"
						href="#top"
					>
						Volver arriba
						<ArrowUpIcon className="size-3 transition-transform duration-200 group-hover:-translate-y-0.5" />
					</a>
				</div>
			</div>
		</footer>
	);
};
