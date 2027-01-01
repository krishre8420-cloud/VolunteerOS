import { ArrowRight } from 'lucide-react';
import {
  NavSection,
  ResourceCategory,
  VolunteerOSState,
} from '../types';
import { RESOURCE_META, ZONE_BY_ID } from '../data/seedData';
import { formatRelativeTime, urgencyMeta } from '../utils/matching';
import { CityMapSvg } from './CityMapSvg';

interface DashboardViewProps {
  state: VolunteerOSState;
  onNavigate: (section: NavSection, requestId?: string) => void;
  onOpenNewRequest: () => void;
}

export function DashboardView({
  state,
  onNavigate,
  onOpenNewRequest,
}: DashboardViewProps) {
  const activeVolunteers = state.volunteers.filter((v) => v.availability !== 'offline').length;
  const availableVolunteers = state.volunteers.filter((v) => v.availability === 'available').length;
  const openRequests = state.requests.filter(
    (r) =>
      r.verificationStatus !== 'declined' &&
      (r.workflowStatus === 'open' || r.workflowStatus === 'proposal_pending')
  ).length;
  const criticalOpen = state.requests.filter(
    (r) =>
      r.urgency === 'critical' &&
      r.workflowStatus !== 'completed' &&
      r.verificationStatus !== 'declined'
  ).length;
  const assignedTasks = state.tasks.filter(
    (t) => t.status === 'approved' || t.status === 'assigned' || t.status === 'in_progress'
  ).length;
  const completedTasks = state.tasks.filter((t) => t.status === 'completed').length;

  const pendingApprovals = state.tasks.filter((t) => t.status === 'pending');
  const pendingVerifications = state.requests.filter(
    (r) => r.verificationStatus === 'pending'
  );

  const resourceTotals = (['food', 'water', 'blankets', 'transport'] as ResourceCategory[]).map(
    (cat) => {
      const items = state.resources.filter((i) => i.category === cat);
      const stock = items.reduce((s, i) => s + i.stock, 0);
      const reserved = items.reduce((s, i) => s + i.reserved, 0);
      const threshold = items.reduce((s, i) => s + i.reorderThreshold, 0);
      const available = Math.max(0, stock - reserved);
      const lowItemCount = items.filter((i) => i.stock <= i.reorderThreshold).length;
      return { cat, stock, reserved, available, threshold, lowItemCount };
    }
  );

  return (
    <div className="space-y-8">
      {/* KPI strip */}
      <section
        aria-label="Key coordination metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <button
          type="button"
          onClick={() => onNavigate('volunteers')}
          className="text-left p-5 hover:bg-slate-50 transition-colors rounded-t-xl sm:rounded-tr-none sm:rounded-l-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <p className="text-xs font-medium text-slate-500">Active volunteers</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
            {activeVolunteers}
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {availableVolunteers} available now · {state.volunteers.length} registered
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('requests')}
          className="text-left p-5 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <p className="text-xs font-medium text-slate-500">Open requests</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
            {openRequests}
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            <span className={criticalOpen > 0 ? 'text-red-700 font-medium' : ''}>
              {criticalOpen} critical
            </span>{' '}
            · {pendingVerifications.length} awaiting verification
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-left p-5 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <p className="text-xs font-medium text-slate-500">Assigned tasks</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
            {assignedTasks}
          </p>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            {pendingApprovals.length} waiting for coordinator approval
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('tasks')}
          className="text-left p-5 hover:bg-slate-50 transition-colors rounded-b-xl sm:rounded-bl-none sm:rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600"
        >
          <p className="text-xs font-medium text-slate-500">Completed tasks</p>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
            {completedTasks}
          </p>
          <p className="mt-1 text-xs text-green-700 font-medium">
            Supplies logged and closed
          </p>
        </button>
      </section>

      {/* Main 2-column operational canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Action queue + map preview */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl">
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Requires coordinator review
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  All volunteer assignments stay paused until approved by a human coordinator.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Open Admin Panel
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {pendingApprovals.length === 0 && pendingVerifications.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm font-medium text-slate-900">
                  All requests verified and assignments reviewed
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  New help requests or matching proposals will appear here automatically.
                </p>
                <button
                  type="button"
                  onClick={onOpenNewRequest}
                  className="mt-4 px-4 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                >
                  Submit Help Request
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-200">
                {pendingApprovals.map((task) => {
                  const vol = state.volunteers.find((v) => v.id === task.volunteerId);
                  const urg = urgencyMeta(task.urgency);
                  return (
                    <li
                      key={task.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono text-slate-700">{task.id}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-700 font-medium">
                            Assignment approval
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${urg.textClass}`}>
                            {urg.label} urgency
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                          {task.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                          Proposed: {vol?.name ?? 'Unknown'} · {task.matchScore}% match ·{' '}
                          {task.distanceKm.toFixed(1)} km away
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('admin')}
                        className="self-start sm:self-center px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Review Proposal
                      </button>
                    </li>
                  );
                })}

                {pendingVerifications.map((req) => {
                  const urg = urgencyMeta(req.urgency);
                  const zone = ZONE_BY_ID[req.zoneId];
                  return (
                    <li
                      key={req.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono text-slate-700">{req.id}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-700 font-medium">
                            Needs verification
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${urg.textClass}`}>
                            {urg.label} urgency
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-900 truncate">
                          {req.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {req.requesterName} · {zone?.name ?? req.zoneId} ·{' '}
                          <span className="tabular-nums">{req.peopleAffected} people</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('admin')}
                        className="self-start sm:self-center px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Verify Request
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Coordination map snapshot
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Metro Harbor district · Simulated requests, depots, and active responders
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Open Full Map
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <CityMapSvg
              requests={state.requests}
              depots={state.depots}
              volunteers={state.volunteers}
              tasks={state.tasks}
              heightClass="h-[290px]"
              onSelectPin={(pin) => {
                if (pin.kind === 'request') onNavigate('map', pin.id);
                else onNavigate('map');
              }}
            />
          </section>
        </div>

        {/* Right column: Resource readiness + Recent activity */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Supply readiness
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Available stock across {state.depots.length} depots
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('resources')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Manage
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {resourceTotals.map(({ cat, stock, reserved, available, lowItemCount }) => {
                const availPct = stock > 0 ? Math.round((available / stock) * 100) : 0;
                const reservedPct = stock > 0 ? Math.round((reserved / stock) * 100) : 0;
                return (
                  <div key={cat}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-900">
                        {RESOURCE_META[cat].label}
                      </span>
                      <span className="font-mono text-xs text-slate-700 tabular-nums">
                        {available} avail / {stock} {RESOURCE_META[cat].unitLabel}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full bg-slate-100 rounded-full overflow-hidden flex">
                      <div
                        className="h-full bg-blue-700"
                        style={{ width: `${availPct}%` }}
                      />
                      <div
                        className="h-full bg-amber-400"
                        style={{ width: `${reservedPct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {reserved} reserved for tasks
                      {lowItemCount > 0 && (
                        <span className="text-red-700 font-medium">
                          {' '}
                          · {lowItemCount} depot{lowItemCount > 1 ? 's' : ''} below threshold
                        </span>
                      )}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Recent activity
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
              >
                Full log
              </button>
            </div>
            <ul className="divide-y divide-slate-200">
              {state.auditLog.slice(0, 6).map((entry) => (
                <li key={entry.id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm text-slate-800 leading-snug">
                      {entry.summary}
                    </p>
                    <span className="text-xs font-mono text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
                      {formatRelativeTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {entry.actor}
                    {entry.detail ? ` · ${entry.detail}` : ''}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
