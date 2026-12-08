import { WorkbenchPage } from './pages/WorkbenchPage';
import type { LedgerService } from './services/ledgerService';

export function App({ service, initialToday }: { service?: LedgerService; initialToday?: string }) {
  return <WorkbenchPage service={service} initialToday={initialToday} />;
}

export default App;
