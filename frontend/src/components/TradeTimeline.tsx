import type { Milestone } from '@/lib/types';
import { shortHash } from '@/lib/format';

const ORDER = ['PurchaseOrderIssued','ProcurementCompleted','GoodsDispatched','GoodsDelivered','GoodsAccepted'];

export function TradeTimeline({ milestones }: { milestones: Milestone[] }) {
  const byType = new Map(milestones.map(m => [m.type, m]));
  return (
    <ol className="space-y-2">
      {ORDER.map(t => {
        const hit = byType.get(t);
        return (
          <li key={t} className="flex items-center gap-3 text-sm">
            <span className={`inline-block h-2 w-2 rounded-full ${hit ? 'bg-success' : 'bg-slate-300'}`} />
            <span className={hit ? 'font-medium' : 'text-slate-400'}>{t}</span>
            {hit && <span className="mono text-slate-500">{shortHash(hit.evidenceHash)} · {new Date(hit.at).toLocaleTimeString()}</span>}
          </li>
        );
      })}
    </ol>
  );
}
