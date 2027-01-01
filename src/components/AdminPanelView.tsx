import { useState } from 'react';
import { Check, RotateCcw, X } from 'lucide-react';
import {
  AssignmentTask,
  AuditLogEntry,
  HelpRequest,
  NavSection,
  SupplyDepot,
  UrgencyLevel,
  Volunteer,
} from '../types';
import { COORDINATOR_PROFILE, ZONE_BY_ID } from '../data/seedData';
import { formatShortDate, urgencyMeta } from '../utils/matching';
import { Avatar } from './Avatar';

interface AdminPanelViewProps {
  requests: HelpRequest[];
  tasks: AssignmentTask[];
  volunteers: Volunteer[];
  depots: SupplyDepot[];
  auditLog: AuditLogEntry[];
  onVerifyRequest: (requestId: string, note?: string) => void;
  onDeclineRequest: (requestId: string, reason: string) => void;
  onUpdateUrgency: (requestId: string, urgency: UrgencyLevel) => void;
  onApproveProposal: (taskId: string, note?: string) => void;
  onRejectProposal: (taskId: string, reason?: string) => void;
  onResetDemoData: () => void;
  onNavigate: (section: NavSection, requestId?: string) => void;
}

export function AdminPanelView({
  requests,
  tasks,
  volunteers,
  depots,
  auditLog,
  onVerifyRequest,
  onDeclineRequest,
  onUpdateUrgency,
  onApproveProposal,
  onRejectProposal,
  onResetDemoData,
  onNavigate,
}: AdminPanelViewProps) {
  const [tab, setTab] = useState<'approvals' | 'verifications' | 'audit'>('approvals');
  const [confirmReset, setConfirmReset] = useState(false);
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const pendingProposals = tasks.filter((t) => t.status === 'pending');
  const pendingRequests = requests.filter((r) => r.verificationStatus === 'pending');

  const volunteerById = Object.fromEntries(volunteers.map((v) => [v.id, v]));
  const requestById = Object.fromEntries(requests.map((r) => [r.id, r]));
  const depotById = Object.fromEntries(depots.map((d) => [d.id, d]));

  const clearNote = (id: string) =>
    setNotesById((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });

  return (
    <div className="space-y-6">
      {/* Coordinator header & tabs */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <Avatar
            name={COORDINATOR_PROFILE.name}
            src={COORDINATOR_PROFILE.avatarUrl}
            size="md"
          />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Human Coordinator Approval Desk
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Signed in as {COORDINATOR_PROFILE.name} · Assignments require explicit sign-off before supplies are reserved or volunteers dispatched.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5 text-xs">
              <span className="text-red-800 font-medium">Restore seed data?</span>
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmReset(false);
                }}
                className="font-semibold text-red-700 hover:underline"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-slate-600 hover:underline"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Section tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
        <button
          type="button"
          onClick={() => setTab('approvals')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md whitespace-nowrap tabular-nums ${
            tab === 'approvals'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Assignment Approvals ({pendingProposals.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('verifications')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md whitespace-nowrap tabular-nums ${
            tab === 'verifications'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Request Verifications ({pendingRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`px-3.5 py-2 text-xs font-medium rounded-md whitespace-nowrap tabular-nums ${
            tab === 'audit'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Audit Log ({auditLog.length})
        </button>
      </div>

      {/* Tab 1: Pending volunteer assignments */}
      {tab === 'approvals' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {pendingProposals.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-semibold text-slate-900">
                No volunteer assignments waiting for approval
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Use Smart Matching to recommend a volunteer and send a proposal here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('matching')}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
              >
                Open Smart Matching
              </button>
            </div>
          ) : (
            pendingProposals.map((task) => {
              const vol = volunteerById[task.volunteerId];
              const req = requestById[task.requestId];
              const depot = depotById[task.depotId];
              const urg = urgencyMeta(task.urgency);
              const note = notesById[task.id] ?? '';
              const needsVerification = !req || req.verificationStatus !== 'verified';
              const volOffline = !vol || vol.availability === 'offline';
              const volAtCapacity = Boolean(vol && vol.activeTasks >= vol.maxTasks);
              const canApprove = !needsVerification && !volOffline && !volAtCapacity;
              return (
                <div key={task.id} className="p-6 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono text-slate-700">{task.id}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold ${urg.textClass}`}>
                          {urg.label} urgency
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-700 tabular-nums">
                          {task.matchScore}% match · {task.distanceKm.toFixed(1)} km
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Proposed by {task.proposedBy}</span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {task.title}
                      </h3>
                      <p className="text-xs text-slate-600">
                        Request {task.requestId} · {req?.addressLabel ?? '—'} · Source depot:{' '}
                        {depot?.name ?? task.depotId}
                      </p>
                    </div>

                    {vol && (
                      <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 shrink-0">
                        <Avatar name={vol.name} src={vol.avatarUrl} size="sm" />
                        <div className="text-xs">
                          <p className="font-semibold text-slate-900">{vol.name}</p>
                          <p className="text-slate-600 tabular-nums">
                            {vol.activeTasks}/{vol.maxTasks} active ·{' '}
                            {vol.skills.slice(0, 2).join(', ')}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <p className="text-xs text-slate-700 tabular-nums">
                    Supplies to reserve: {task.allocatedResources.food} food packs ·{' '}
                    {task.allocatedResources.water} water cases ·{' '}
                    {task.allocatedResources.blankets} blankets ·{' '}
                    {task.allocatedResources.transport} transport
                  </p>

                  {!canApprove && (
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                      <span>
                        {needsVerification
                          ? req?.verificationStatus === 'pending'
                            ? `Request ${task.requestId} must be verified before approving this assignment.`
                            : `Request ${task.requestId} is not verified and cannot be dispatched.`
                          : volOffline
                            ? `${vol?.name ?? 'Assigned volunteer'} is currently offline.`
                            : `${vol?.name ?? 'Assigned volunteer'} is at maximum concurrent task capacity (${vol?.activeTasks}/${vol?.maxTasks}).`}
                      </span>
                      {req?.verificationStatus === 'pending' && (
                        <button
                          type="button"
                          onClick={() => onVerifyRequest(req.id)}
                          className="font-semibold text-amber-950 underline hover:text-blue-800 whitespace-nowrap"
                        >
                          Verify Request First
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <input
                      type="text"
                      value={note}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [task.id]: e.target.value }))
                      }
                      placeholder="Optional approval or rejection note..."
                      className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onRejectProposal(task.id, note);
                          clearNote(task.id);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg whitespace-nowrap"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={!canApprove}
                        onClick={() => {
                          if (!canApprove) return;
                          onApproveProposal(task.id, note);
                          clearNote(task.id);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed rounded-lg whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve &amp; Reserve Supplies
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Pending request verifications */}
      {tab === 'verifications' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {pendingRequests.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-semibold text-slate-900">
                All submitted help requests are verified
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Incoming help requests will appear here for review before dispatch.
              </p>
            </div>
          ) : (
            pendingRequests.map((req) => {
              const note = notesById[req.id] ?? '';
              return (
                <div key={req.id} className="p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono text-slate-700">{req.id}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ZONE_BY_ID[req.zoneId]?.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          {req.peopleAffected} people affected
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {req.title}
                      </h3>
                      <p className="text-sm text-slate-600 max-w-3xl">
                        {req.description}
                      </p>
                      <p className="text-xs text-slate-500">
                        Requester: {req.requesterName} · {req.contact} · {req.addressLabel}
                      </p>
                    </div>

                    <label className="shrink-0">
                      <span className="block text-[11px] font-medium text-slate-500 mb-1">
                        Urgency level
                      </span>
                      <select
                        value={req.urgency}
                        onChange={(e) =>
                          onUpdateUrgency(req.id, e.target.value as UrgencyLevel)
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      >
                        <option value="critical">Critical</option>
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <input
                      type="text"
                      value={note}
                      onChange={(e) =>
                        setNotesById((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="Verification note (e.g. Confirmed by phone with contact)..."
                      className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onDeclineRequest(req.id, note);
                          clearNote(req.id);
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg whitespace-nowrap"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onVerifyRequest(req.id, note);
                          clearNote(req.id);
                        }}
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
                      >
                        Verify Request
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 3: Audit log */}
      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Timestamp</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-5">Action summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {auditLog.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50">
                    <td className="py-3 px-5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatShortDate(entry.timestamp)}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 capitalize whitespace-nowrap">
                      {entry.category}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-800 whitespace-nowrap">
                      {entry.actor}
                    </td>
                    <td className="py-3 px-5 text-xs text-slate-800">
                      <p className="font-medium text-slate-900">{entry.summary}</p>
                      {entry.detail && (
                        <p className="text-slate-500 mt-0.5">{entry.detail}</p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
