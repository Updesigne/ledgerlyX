export function PathBadge({ type }: { type: 'po_backed' | 'direct' | string }) {
  if (type === 'direct') {
    return <span className="pill border-emerald-200 bg-emerald-50 text-emerald-700">Direct invoice</span>;
  }
  return <span className="pill border-indigo-200 bg-indigo-50 text-indigo-700">PO-backed</span>;
}
