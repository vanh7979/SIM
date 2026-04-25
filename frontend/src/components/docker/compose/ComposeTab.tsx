import DeployHistoryTable from './DeployHistoryTable';

interface Props { serverId: string }

export default function ComposeTab({ serverId }: Props) {
  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden bg-background px-4 pb-4">
      <DeployHistoryTable serverId={serverId} />
    </div>
  );
}
