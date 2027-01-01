import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import {
  HelpRequest,
  ResourceNeeds,
  Skill,
  UrgencyLevel,
} from '../types';
import { ALL_SKILLS, CITY_ZONES, ZONE_BY_ID } from '../data/seedData';
import { formatRelativeTime, urgencyMeta } from '../utils/matching';
import { Modal } from './Modal';

interface RequestsViewProps {
  requests: HelpRequest[];
  showNewModal: boolean;
  onSetShowNewModal: (open: boolean) => void;
  onSubmitRequest: (input: {
    title: string;
    description: string;
    requesterName: string;
    contact: string;
    zoneId: string;
    addressLabel: string;
    urgency: UrgencyLevel;
    requiredSkills: Skill[];
    resources: ResourceNeeds;
    peopleAffected: number;
  }) => void;
  onVerifyRequest: (requestId: string) => void;
  onMatchRequest: (requestId: string) => void;
  onViewOnMap: (requestId: string) => void;
}

function summarizeResources(r: ResourceNeeds): string {
  const parts: string[] = [];
  if (r.food > 0) parts.push(`${r.food} food`);
  if (r.water > 0) parts.push(`${r.water} water`);
  if (r.blankets > 0) parts.push(`${r.blankets} blankets`);
  if (r.transport > 0) parts.push(`${r.transport} transport`);
  return parts.length ? parts.join(' · ') : 'No supply kits requested';
}

export function RequestsView({
  requests,
  showNewModal,
  onSetShowNewModal,
  onSubmitRequest,
  onVerifyRequest,
  onMatchRequest,
  onViewOnMap,
}: RequestsViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending_verify' | 'open' | 'active' | 'completed'
  >('all');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | UrgencyLevel>('all');
  const [detailReqId, setDetailReqId] = useState<string | null>(null);
  const detailReq = detailReqId
    ? requests.find((r) => r.id === detailReqId) ?? null
    : null;

  // New request form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [contact, setContact] = useState('');
  const [zoneId, setZoneId] = useState('downtown');
  const [addressLabel, setAddressLabel] = useState('');
  const [urgency, setUrgency] = useState<UrgencyLevel>('high');
  const [peopleAffected, setPeopleAffected] = useState(4);
  const [requiredSkills, setRequiredSkills] = useState<Skill[]>(['Food Delivery']);
  const [food, setFood] = useState(10);
  const [water, setWater] = useState(6);
  const [blankets, setBlankets] = useState(0);
  const [transport, setTransport] = useState(0);
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (urgencyFilter !== 'all' && r.urgency !== urgencyFilter) return false;
      if (statusFilter === 'pending_verify' && r.verificationStatus !== 'pending') return false;
      if (
        statusFilter === 'open' &&
        (r.verificationStatus !== 'verified' || r.workflowStatus !== 'open')
      )
        return false;
      if (
        statusFilter === 'active' &&
        r.workflowStatus !== 'proposal_pending' &&
        r.workflowStatus !== 'assigned' &&
        r.workflowStatus !== 'in_progress'
      )
        return false;
      if (statusFilter === 'completed' && r.workflowStatus !== 'completed') return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.id.toLowerCase().includes(q) ||
        r.requesterName.toLowerCase().includes(q) ||
        r.addressLabel.toLowerCase().includes(q)
      );
    });
  }, [requests, search, statusFilter, urgencyFilter]);

  const toggleSkill = (s: Skill) => {
    setRequiredSkills((prev) =>
      prev.includes(s) ? prev.filter((item) => item !== s) : [...prev, s]
    );
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setRequesterName('');
    setContact('');
    setZoneId('downtown');
    setAddressLabel('');
    setUrgency('high');
    setPeopleAffected(4);
    setRequiredSkills(['Food Delivery']);
    setFood(10);
    setWater(6);
    setBlankets(0);
    setTransport(0);
    setFormError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !requesterName.trim()) {
      setFormError('Please provide both a short request title and requester name.');
      return;
    }
    if (requiredSkills.length === 0) {
      setFormError('Select at least one required skill.');
      return;
    }
    onSubmitRequest({
      title,
      description: description || 'Help request submitted via VolunteerOS intake form.',
      requesterName,
      contact: contact || '(555) 000-0199',
      zoneId,
      addressLabel: addressLabel || `${ZONE_BY_ID[zoneId]?.name ?? zoneId}`,
      urgency,
      requiredSkills,
      resources: {
        food: Math.max(0, food),
        water: Math.max(0, water),
        blankets: Math.max(0, blankets),
        transport: Math.max(0, transport),
      },
      peopleAffected,
    });
    resetForm();
    onSetShowNewModal(false);
  };

  const workflowText = (req: HelpRequest) => {
    if (req.verificationStatus === 'declined') {
      return { label: 'Declined', cls: 'text-red-700' };
    }
    if (req.verificationStatus === 'pending') {
      return { label: 'Pending verification', cls: 'text-amber-700' };
    }
    switch (req.workflowStatus) {
      case 'open':
        return { label: 'Verified · Ready to match', cls: 'text-blue-700' };
      case 'proposal_pending':
        return { label: 'Proposal awaiting approval', cls: 'text-amber-700' };
      case 'assigned':
        return { label: 'Assigned', cls: 'text-indigo-700' };
      case 'in_progress':
        return { label: 'In progress', cls: 'text-sky-700' };
      case 'completed':
        return { label: 'Completed', cls: 'text-green-700' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 flex-1">
          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search requests or address..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
            role="tablist"
            aria-label="Filter requests by stage"
          >
            {(
              [
                ['all', 'All'],
                ['pending_verify', 'Unverified'],
                ['open', 'Ready to Match'],
                ['active', 'Active'],
                ['completed', 'Completed'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value as 'all' | UrgencyLevel)}
            aria-label="Filter by urgency"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All urgency levels</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => onSetShowNewModal(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start xl:self-auto"
        >
          <Plus className="h-4 w-4" />
          Submit Help Request
        </button>
      </div>

      {/* Request rows */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">
              No help requests match these filters
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Reset filters or submit a new community help request.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
                setUrgencyFilter('all');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          filtered.map((req) => {
            const urg = urgencyMeta(req.urgency);
            const wf = workflowText(req);
            const zone = ZONE_BY_ID[req.zoneId];
            return (
              <div
                key={req.id}
                className="p-5 hover:bg-slate-50/80 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono text-slate-700">{req.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-semibold ${urg.textClass}`}>
                      {urg.label} urgency
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-medium ${wf.cls}`}>{wf.label}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatRelativeTime(req.createdAt)}</span>
                  </div>

                  <h3 className="text-base font-semibold text-slate-900">
                    {req.title}
                  </h3>
                  <p className="text-sm text-slate-600 line-clamp-2 max-w-3xl">
                    {req.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs text-slate-500">
                    <span>{req.requesterName}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {req.addressLabel} ({zone?.name})
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{req.peopleAffected} people</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-700 tabular-nums">
                      {summarizeResources(req.resources)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {req.verificationStatus === 'pending' && (
                    <button
                      type="button"
                      onClick={() => onVerifyRequest(req.id)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      Verify Request
                    </button>
                  )}
                  {req.verificationStatus === 'verified' &&
                    req.workflowStatus === 'open' && (
                      <button
                        type="button"
                        onClick={() => onMatchRequest(req.id)}
                        className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                      >
                        Find Match
                      </button>
                    )}
                  <button
                    type="button"
                    onClick={() => onViewOnMap(req.id)}
                    className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Map
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailReqId(req.id)}
                    className="px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Details
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Submit Help Request Modal */}
      <Modal
        open={showNewModal}
        onClose={() => {
          onSetShowNewModal(false);
          setFormError('');
        }}
        title="Submit help request"
        description="New requests enter Pending verification so a coordinator can confirm details before volunteer matching."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Request title</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Water cases & blankets for Elm Street apartment"
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Details &amp; situation</span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe access instructions, vulnerabilities, or timing..."
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Requester / organization</span>
              <input
                type="text"
                required
                value={requesterName}
                onChange={(e) => setRequesterName(e.target.value)}
                placeholder="Name or shelter desk"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Contact phone</span>
              <input
                type="tel"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="(555) 200-1122"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">District</span>
              <select
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {CITY_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Urgency</span>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">People affected</span>
              <input
                type="number"
                min={1}
                value={peopleAffected}
                onChange={(e) => setPeopleAffected(Number(e.target.value) || 1)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Street address / landmark</span>
            <input
              type="text"
              value={addressLabel}
              onChange={(e) => setAddressLabel(e.target.value)}
              placeholder="e.g. 210 Elm St, Entrance B"
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          <div>
            <span className="text-xs font-medium text-slate-700 block mb-2">
              Required volunteer skills
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_SKILLS.map((s) => {
                const active = requiredSkills.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSkill(s)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors ${
                      active
                        ? 'bg-blue-50 border-blue-600 text-blue-800'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {s}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="text-xs font-medium text-slate-700 block mb-2">
              Required resources
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {(
                [
                  ['Food packs', food, setFood],
                  ['Water cases', water, setWater],
                  ['Blankets', blankets, setBlankets],
                  ['Transport units', transport, setTransport],
                ] as const
              ).map(([label, val, setter]) => (
                <label key={label} className="block">
                  <span className="text-xs text-slate-500">{label}</span>
                  <input
                    type="number"
                    min={0}
                    value={val}
                    onChange={(e) => setter(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => onSetShowNewModal(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Submit Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Request details modal */}
      <Modal
        open={Boolean(detailReq)}
        onClose={() => setDetailReqId(null)}
        title={detailReq?.title ?? 'Request details'}
        description={
          detailReq
            ? `${detailReq.id} · ${ZONE_BY_ID[detailReq.zoneId]?.name ?? detailReq.zoneId}`
            : undefined
        }
      >
        {detailReq && (
          <div className="space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              {detailReq.description}
            </p>
            <dl className="grid grid-cols-2 gap-4 py-3 border-y border-slate-200 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Requester</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {detailReq.requesterName}
                </dd>
                <dd className="text-xs text-slate-500">{detailReq.contact}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Address</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {detailReq.addressLabel}
                </dd>
                <dd className="text-xs text-slate-500 tabular-nums">
                  {detailReq.peopleAffected} people affected
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Required skills</dt>
                <dd className="mt-0.5 text-slate-800">
                  {detailReq.requiredSkills.join(' · ')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Supplies requested</dt>
                <dd className="mt-0.5 text-slate-800 tabular-nums">
                  {summarizeResources(detailReq.resources)}
                </dd>
              </div>
            </dl>
            {detailReq.coordinatorNote && (
              <div>
                <p className="text-xs font-medium text-slate-500">Coordinator note</p>
                <p className="mt-1 text-sm text-slate-700">
                  {detailReq.coordinatorNote}
                </p>
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  onViewOnMap(detailReq.id);
                  setDetailReqId(null);
                }}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg"
              >
                Show on Map
              </button>
              {detailReq.verificationStatus === 'verified' &&
                detailReq.workflowStatus === 'open' && (
                  <button
                    type="button"
                    onClick={() => {
                      onMatchRequest(detailReq.id);
                      setDetailReqId(null);
                    }}
                    className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                  >
                    Match Volunteers
                  </button>
                )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
