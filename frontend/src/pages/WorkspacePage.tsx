import { useParams } from 'react-router-dom';
import ServerWorkspace from '@/components/workspace/ServerWorkspace';

const DEFAULT_SERVER_ID = '00000000-0000-0000-0000-000000000225';

export default function WorkspacePage() {
  const { serverId = DEFAULT_SERVER_ID } = useParams();

  return (
    <div className="w-full h-screen p-4" style={{ background: '#080808' }}>
      <ServerWorkspace serverId={serverId} serverName={serverId} rootPath="/opt" />
    </div>
  );
}
