import { useTerminal } from '@/hooks/useTerminal';
import TerminalPane from './TerminalPane';

interface Props { serverId: string }

export default function TerminalTab({ serverId }: Props) {
  const trm = useTerminal(serverId);
  return (
    <TerminalPane
      status={trm.status} lines={trm.lines}
      onConnect={trm.connect} onSend={trm.sendInput}
      onClear={trm.clearLines} onDisconnect={trm.disconnect}
    />
  );
}
