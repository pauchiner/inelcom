import {DownloadIcon, SpinnerIcon} from '@phosphor-icons/react';
import {
	Button,
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
	CodeBlock,
	CodeBlockActions,
	CodeBlockContent,
	CodeBlockCopyButton,
	CodeBlockHeader,
	CodeBlockTitle
} from '@inelcom/ui';
import {useEffect, useState} from 'react';
import type {ReactNode} from 'react';

type Props = {
	title: string;
	description: string;
	scriptName: string;
	icon: ReactNode;
};

export const ScriptCard = (props: Props) => {
	const [origin, setOrigin] = useState('');
	const [downloading, setDownloading] = useState(false);
	useEffect(() => {
		setOrigin(window.location.origin);
	}, []);
	useEffect(() => {
		if (!downloading) {
			return;
		}
		const timeout = window.setTimeout(() => setDownloading(false), 900);
		return () => window.clearTimeout(timeout);
	}, [downloading]);
	const scriptUrl = origin
		? `${origin}/data/${props.scriptName}`
		: `/data/${props.scriptName}`;

	const output = `curl -o ${props.scriptName} ${scriptUrl}
chmod +x ./${props.scriptName}
./${props.scriptName}`;

	const handleDownload = () => {
		setDownloading(true);
	};

	return (
		<Card className="h-full transition-[background-color,border-color,transform] duration-[250ms] hover:-translate-y-0.5 hover:bg-muted/40 hover:border-foreground/30">
			<CardHeader>
				<CardTitle className="flex flex-row items-center gap-2 text-base font-bold [&>svg]:size-5">
					{props.icon}
					{props.title}
				</CardTitle>
				<CardDescription className="font-sans text-sm leading-relaxed">{props.description}</CardDescription>
			</CardHeader>
			<CardContent className="mt-auto">
				<CodeBlock size="sm">
					<CodeBlockHeader>
						<CodeBlockTitle>Terminal</CodeBlockTitle>
						<CodeBlockActions>
							<CodeBlockCopyButton value={output} />
							<Button
								nativeButton={false}
								variant="ghost"
								size="icon-xs"
								render={
									<a
										aria-label={`Descargar ${props.scriptName}`}
										href={scriptUrl}
										download={props.scriptName}
										onClick={handleDownload}
									>
										{downloading ? (
											<SpinnerIcon className="animate-spin" />
										) : (
											<DownloadIcon />
										)}
									</a>
								}
							/>
						</CodeBlockActions>
					</CodeBlockHeader>
					<CodeBlockContent>{output}</CodeBlockContent>
				</CodeBlock>
			</CardContent>
		</Card>
	);
};
