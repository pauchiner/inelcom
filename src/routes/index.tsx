import { EnvelopeIcon, ScanIcon } from '@phosphor-icons/react';
import { createFileRoute } from '@tanstack/react-router';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { ScriptCard } from '@/components/code-block';

export const Route = createFileRoute('/')({ component: App });

function App() {
  return (
    <div className="flex flex-col w-full min-h-svh p-6">
      <Header />
      <div className="flex flex-1 max-w-md min-w-0 flex-col pt-12 text-sm leading-loose">
        <div className="mb-4">
          <p>
            Un sitio chulísimo para recabar cosas de este querido lugar llamado
            SAI.
          </p>
        </div>
        <ScriptCard
          icon={<EnvelopeIcon className="fill-blue-400" />}
          description="Instala la aplicación Packet Tracer 9.0.0 (la versíon permitida
          actualmente en appsEdu) y aplica la EULA para todos los usuarios
          existentes y creados de forma posterior en el equipo."
          title="Cisco Packet Tracer"
          scriptName="packet-tracer.sh"
        />
        <ScriptCard
          icon={<ScanIcon className="fill-green-400" />}
          description="Una utilidad para configurar escaneres de forma rapida, añade un
          acceso directo en el escritorio a cada usuario existente."
          title="Escaner"
          scriptName="escaner.sh"
        />
      </div>
      <Footer />
    </div>
  );
}
