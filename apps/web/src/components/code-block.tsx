import { useState, useEffect } from 'react';
import { DownloadIcon } from '@phosphor-icons/react';
import {
  Button,
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle
} from '@inelcom/ui';

interface Props {
  title: string;
  description: string;
  scriptName: string;
  icon: React.ReactNode;
}

export const ScriptCard = (props: Props) => {
  const [origin, setOrigin] = useState('');
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);
  const scriptUrl = origin
    ? `${origin}/data/${props.scriptName}`
    : `/data/${props.scriptName}`;

  const output = `curl -o ${props.scriptName} ${scriptUrl}
chmod +x ./${props.scriptName}
./${props.scriptName}`;

  return (
    <div>
      <h2 className="flex flex-row gap-2 items-center text-lg font-bold pb-2">
        {props.icon}
        {props.title}
      </h2>
      <p className="text-sm">{props.description}</p>
      <CodeBlock className="my-4">
        <CodeBlockHeader>
          <CodeBlockTitle>Terminal</CodeBlockTitle>
          <CodeBlockActions>
            <CodeBlockCopyButton value={output} />
            <Button
              nativeButton={false}
              variant="ghost"
              size="icon-xs"
              render={
                <a href={scriptUrl} download={props.scriptName}>
                  <DownloadIcon />
                </a>
              }
            />
          </CodeBlockActions>
        </CodeBlockHeader>
        <CodeBlockContent>{output}</CodeBlockContent>
      </CodeBlock>
    </div>
  );
};
