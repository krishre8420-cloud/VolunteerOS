import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeftRight, Minus, Plus } from 'lucide-react';
import { ResourceCategory, ResourceItem, SupplyDepot } from '../types';
import { RESOURCE_META } from '../data/seedData';
import type { ActionResult } from '../hooks/useVolunteerOSStore';
import { Modal } from './Modal';

interface ResourcesViewProps {
  resources: ResourceItem[];
  depots: SupplyDepot[];
  onAdjustStock: (resourceId: string, delta: number, reason?: string) => void;
  onTransfer: (input: {
    category: ResourceCategory;
    fromDepotId: string;
    toDepotId: string;
    quantity: number;
  }) => ActionResult;
}

const CATEGORIES: ResourceCategory[] = ['food', 'water', 'blankets', 'transport'];

export function ResourcesView({
  resources,
  depots,
  onAdjustStock,
  onTransfer,
}: ResourcesViewProps) {
  const [catFilter, setCatFilter] = useState<'all' | ResourceCategory>('all');
  const [depotFilter, setDepotFilter] = useState<'all' | string>('all');
  const [showRestock, setShowRestock] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);

  // Restock modal state
  const [restockId, setRestockId] = useState(resources[0]?.id ?? '');
  const [restockQty, setRestockQty] = useState(25);
  const [restockNote, setRestockNote] = useState('');

  // Transfer modal state
  const [transferCat, setTransferCat] = useState<ResourceCategory>('blankets');
  const [fromDepot, setFromDepot] = useState(depots[1]?.id ?? depots[0]?.id ?? '');
  const [toDepot, setToDepot] = useState(depots[3]?.id ?? depots[0]?.id ?? '');
  const [transferQty, setTransferQty] = useState(10);
  const [transferError, setTransferError] = useState('');

  const depotById = useMemo(
    () => Object.fromEntries(depots.map((d) => [d.id, d])),
    [depots]
  );

  useEffect(() => {
    if (resources.length > 0 && !resources.some((r) => r.id === restockId)) {
      setRestockId(resources[0].id);
    }
  }, [resources, restockId]);

  const sourceTransferItem = useMemo(
    () => resources.find((r) => r.depotId === fromDepot && r.category === transferCat),
    [resources, fromDepot, transferCat]
  );
  const sourceTransferAvailable = sourceTransferItem
    ? Math.max(0, sourceTransferItem.stock - sourceTransferItem.reserved)
    : 0;

  const summaryByCat = useMemo(
    () =>
      CATEGORIES.map((cat) => {
        const items = resources.filter((i) => i.category === cat);
        const total = items.reduce((s, i) => s + i.stock, 0);
        const reserved = items.reduce((s, i) => s + i.reserved, 0);
        const lowCount = items.filter((i) => i.stock <= i.reorderThreshold).length;
        return {
          cat,
          total,
          reserved,
          available: Math.max(0, total - reserved),
          lowCount,
        };
      }),
    [resources]
  );

  const filteredItems = useMemo(
    () =>
      resources.filter((item) => {
        if (catFilter !== 'all' && item.category !== catFilter) return false;
        if (depotFilter !== 'all' && item.depotId !== depotFilter) return false;
        return true;
      }),
    [resources, catFilter, depotFilter]
  );

  const handleRestockSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!restockId || restockQty <= 0) return;
    onAdjustStock(restockId, restockQty, restockNote.trim() || 'Logged incoming supply shipment');
    setRestockNote('');
    setRestockQty(25);
    setShowRestock(false);
  };

  const handleTransferSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (fromDepot === toDepot) {
      setTransferError('Select two different depots to transfer supplies.');
      return;
    }
    if (transferQty <= 0) {
      setTransferError('Quantity must be greater than zero.');
      return;
    }
    const sourceItem = resources.find(
      (r) => r.depotId === fromDepot && r.category === transferCat
    );
    if (!sourceItem) {
      setTransferError('The source depot does not hold that supply category.');
      return;
    }
    const avail = sourceItem.stock - sourceItem.reserved;
    if (transferQty > avail) {
      setTransferError(
        `Only ${avail} unreserved ${sourceItem.unit} are available at ${depotById[fromDepot]?.name}.`
      );
      return;
    }
    const res = onTransfer({
      category: transferCat,
      fromDepotId: fromDepot,
      toDepotId: toDepot,
      quantity: Math.max(1, Math.floor(transferQty)),
    });
    if (!res.ok) {
      setTransferError(res.error ?? 'Unable to complete transfer. Check available quantities.');
      return;
    }
    setTransferError('');
    setShowTransfer(false);
  };

  return (
    <div className="space-y-6">
      {/* Core category summary strip */}
      <section
        aria-label="Supply category overview"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        {summaryByCat.map(({ cat, total, reserved, available, lowCount }, i) => {
          const availPct = total > 0 ? Math.round((available / total) * 100) : 0;
          const resPct = total > 0 ? Math.round((reserved / total) * 100) : 0;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(catFilter === cat ? 'all' : cat)}
              className={`text-left p-5 transition-colors hover:bg-slate-50 ${
                catFilter === cat ? 'bg-blue-50/50' : ''
              } ${i === 0 ? 'rounded-t-xl sm:rounded-tr-none sm:rounded-l-xl' : ''} ${
                i === 3 ? 'rounded-b-xl sm:rounded-bl-none sm:rounded-r-xl' : ''
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">
                  {RESOURCE_META[cat].label}
                </span>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {reserved} reserved
                </span>
              </div>
              <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                {available}
                <span className="ml-1.5 text-xs font-sans font-normal text-slate-500">
                  {RESOURCE_META[cat].unitLabel} avail
                </span>
              </p>
              <div className="mt-3 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden flex">
                <div className="h-full bg-blue-700" style={{ width: `${availPct}%` }} />
                <div className="h-full bg-amber-400" style={{ width: `${resPct}%` }} />
              </div>
              <p className="mt-2 text-xs text-slate-600 tabular-nums">
                {total} total across hubs
                {lowCount > 0 && (
                  <span className="text-red-700 font-medium"> · {lowCount} low</span>
                )}
              </p>
            </button>
          );
        })}
      </section>

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', ...CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  catFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat === 'all' ? 'All supplies' : RESOURCE_META[cat].label}
              </button>
            ))}
          </div>

          <select
            value={depotFilter}
            onChange={(e) => setDepotFilter(e.target.value)}
            aria-label="Filter by depot"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All depots</option>
            {depots.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setTransferError('');
              setShowTransfer(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
          >
            <ArrowLeftRight className="h-4 w-4" />
            Transfer Stock
          </button>
          <button
            type="button"
            onClick={() => setShowRestock(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Log Restock
          </button>
        </div>
      </div>

      {/* Inventory table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-5">Supply item</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Depot</th>
                <th className="py-3 px-4 text-right">Available</th>
                <th className="py-3 px-4 text-right">Reserved</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Quick adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredItems.map((item) => {
                const available = Math.max(0, item.stock - item.reserved);
                const isLow = item.stock <= item.reorderThreshold;
                const step = item.category === 'transport' ? 1 : 5;
                return (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {item.id} · Updated {item.lastRestocked}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                      {RESOURCE_META[item.category].label}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                      {depotById[item.depotId]?.name ?? item.depotId}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {available}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-amber-700 tabular-nums whitespace-nowrap">
                      {item.reserved}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-slate-700 tabular-nums whitespace-nowrap">
                      {item.stock} {item.unit}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                      {isLow ? (
                        <span className="font-semibold text-red-700 tabular-nums">
                          Low stock · min {item.reorderThreshold}
                        </span>
                      ) : (
                        <span className="font-medium text-green-700">In stock</span>
                      )}
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onAdjustStock(item.id, -step, 'Manual count adjustment')}
                          aria-label={`Decrease ${item.name} by ${step}`}
                          disabled={item.stock <= item.reserved}
                          title={
                            item.stock <= item.reserved
                              ? `Cannot reduce below ${item.reserved} reserved ${item.unit}`
                              : undefined
                          }
                          className="p-1.5 text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(item.id, step, 'Manual restock adjustment')}
                          aria-label={`Increase ${item.name} by ${step}`}
                          className="p-1.5 text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Restock modal */}
      <Modal
        open={showRestock}
        onClose={() => setShowRestock(false)}
        title="Log incoming restock"
        description="Add verified incoming donations or warehouse deliveries to inventory."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleRestockSubmit} className="space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-slate-700">Supply item &amp; depot</span>
            <select
              value={restockId}
              onChange={(e) => setRestockId(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} — {depotById[r.depotId]?.name} ({r.stock} {r.unit})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700">Quantity received</span>
            <input
              type="number"
              min={1}
              value={restockQty}
              onChange={(e) => setRestockQty(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-700">Source / note</span>
            <input
              type="text"
              value={restockNote}
              onChange={(e) => setRestockNote(e.target.value)}
              placeholder="e.g. Regional Food Bank morning delivery"
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowRestock(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Add to Stock
            </button>
          </div>
        </form>
      </Modal>

      {/* Transfer Stock modal */}
      <Modal
        open={showTransfer}
        onClose={() => setShowTransfer(false)}
        title="Transfer supplies between depots"
        description="Rebalance unreserved stock from a well-supplied hub to a depot facing higher demand."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          {transferError && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {transferError}
            </p>
          )}
          <label className="block">
            <span className="text-xs font-medium text-slate-700">Category</span>
            <select
              value={transferCat}
              onChange={(e) => setTransferCat(e.target.value as ResourceCategory)}
              className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {RESOURCE_META[c].label}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">From depot</span>
              <select
                value={fromDepot}
                onChange={(e) => setFromDepot(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {depots.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">To depot</span>
              <select
                value={toDepot}
                onChange={(e) => setToDepot(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {depots.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-slate-700">Quantity to transfer</span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {sourceTransferItem
                  ? `${sourceTransferAvailable} ${sourceTransferItem.unit} available`
                  : 'No stock at source'}
              </span>
            </div>
            <input
              type="number"
              min={1}
              value={transferQty}
              onChange={(e) => setTransferQty(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
              className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowTransfer(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Confirm Transfer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
