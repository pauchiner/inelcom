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
		<Card className="relative h-full transition-all duration-300 after:absolute after:inset-x-0 after:top-0 after:h-px after:origin-left after:scale-x-0 after:bg-foreground/40 after:transition-transform after:duration-500 hover:-translate-y-0.5 hover:shadow-md hover:after:scale-x-100">
			<CardHeader>
				<CardTitle className="flex flex-row items-center gap-2 text-base font-bold [&>svg]:size-5">
					{icon}
					{title}
				</CardTitle>
				<CardDescription>{description}</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-3">{children}</CardContent>
		</Card>
	);
}
