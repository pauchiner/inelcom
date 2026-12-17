import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle
} from '@inelcom/ui';
import type {ReactNode} from 'react';

export function LabCard({
	icon,
	title,
	description,
	children
}: {
	icon: ReactNode;
	title: string;
	description: string;
	children: ReactNode;
}) {
	return (
		<Card className="relative h-full transition-[background-color,border-color,transform] duration-[250ms] after:absolute after:inset-x-0 after:top-0 after:h-px after:origin-left after:scale-x-0 after:bg-foreground/60 after:transition-transform after:duration-[250ms] hover:-translate-y-0.5 hover:bg-muted/40 hover:border-foreground/30 hover:after:scale-x-100">
			<CardHeader>
				<CardTitle className="flex flex-row items-center gap-2 text-base font-bold [&>svg]:size-5">
					{icon}
					{title}
				</CardTitle>
			<CardDescription className="font-sans leading-relaxed">{description}</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-3">{children}</CardContent>
		</Card>
	);
}
