import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import {
  AssignmentTask,
  HelpRequest,
  NavSection,
  SupplyDepot,
  Volunteer,
} from '../types';
import { ZONE_BY_ID } from '../data/seedData';
import {
  computeVolunteerMatches,
  findNearestDepot,
  urgencyMeta,
} from '../utils/matching';
import { Avatar } from './Avatar';
import { CityMapSvg } from './CityMapSvg';

interface MatchingViewProps {
  requests: HelpRequest[];
  volunteers: Volunteer[];
  depots: SupplyDepot[];
  tasks: AssignmentTask[];
  initialRequestId?: string;
  onProposeAssignment: (input: {
    requestId: string;
    volunteerId: string;
    matchScore: number;
    note?: string;
  }) => void;
  onNavigate: (section: NavSection) => void;
}

export function MatchingView({
  requests,
  volunteers,
  depots,
  tasks,
  initialRequestId,
  onProposeAssignment,
  onNavigate,
}: MatchingViewProps) {
  const matchableRequests = useMemo(() => {
    const rank: Record<HelpRequest['workflowStatus'], number> = {
      open: 0,
      proposal_pending: 1,
      assigned: 2,
      in_progress: 3,
      completed: 4,
    };
    return requests
      .filter(
        (r) =>
          r.verificationStatus !== 'declined' &&
          r.workflowStatus !== 'completed'
      )
      .sort((a, b) => rank[a.workflowStatus] - rank[b.workflowStatus]);
  }, [requests]);

  const [selectedRequestId, setSelectedRequestId] = useState<string>(
    initialRequestId ||
      matchableRequests.find((r) => r.workflowStatus === 'open')?.id ||
      matchableRequests[0]?.id ||
      ''
  );
  const [proposalNote, setProposalNote] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);

  useEffect(() => {
    if (initialRequestId && matchableRequests.some((r) => r.id === initialRequestId)) {
      setSelectedRequestId(initialRequestId);
    } else if (
      matchableRequests.length > 0 &&
      !matchableRequests.some((r) => r.id === selectedRequestId)
    ) {
      setSelectedRequestId(
        matchableRequests.find((r) => r.workflowStatus === 'open')?.id ||
          matchableRequests[0].id
      );
    }
  }, [initialRequestId, matchableRequests, selectedRequestId]);

  const selectedRequest = matchableRequests.find((r) => r.id === selectedRequestId);
  const existingActiveTask = selectedRequest
    ? tasks.find(
        (t) => t.requestId === selectedRequest.id && t.status !== 'completed'
      )
    : undefined;

  const recommendations = useMemo(() => {
    if (!selectedRequest) return [];
    const ranked = computeVolunteerMatches(selectedRequest, volunteers);
    return onlyAvailable
      ? ranked.filter((m) => m.volunteer.availability === 'available')
      : ranked;
  }, [selectedRequest, volunteers, onlyAvailable]);

  const nearestDepot = selectedRequest
    ? findNearestDepot(selectedRequest, depots)
    : undefined;

  const topCandidateIds = recommendations.slice(0, 3).map((r) => r.volunteer.id);

  if (matchableRequests.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <p className="text-base font-semibold text-slate-900">
          No open requests ready for matching
        </p>
        <p className="mt-1 text-sm text-slate-500">
          Submit or reopen a help request to compare volunteer match scores.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('requests')}
          className="mt-5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
        >
          Go to Help Requests
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Selector bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex-1 min-w-0">
          <label className="block">
            <span className="text-xs font-semibold text-slate-600">
              Select help request to match
            </span>
            <select
              value={selectedRequestId}
              onChange={(e) => setSelectedRequestId(e.target.value)}
              className="mt-1.5 w-full px-3 py-2.5 text-sm font-medium bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {matchableRequests.map((req) => (
                <option key={req.id} value={req.id}>
                  {req.id} — {req.title} ({urgencyMeta(req.urgency).label})
                </option>
              ))}
            </select>
          </label>
          {selectedRequest && (
            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
              <span className={`font-semibold ${urgencyMeta(selectedRequest.urgency).textClass}`}>
                {urgencyMeta(selectedRequest.urgency).label} urgency
              </span>
              <span aria-hidden="true">·</span>
              <span>{ZONE_BY_ID[selectedRequest.zoneId]?.name}</span>
              <span aria-hidden="true">·</span>
              <span>Skills needed: {selectedRequest.requiredSkills.join(', ')}</span>
              {nearestDepot && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Nearest depot: {nearestDepot.name}</span>
                </>
              )}
            </div>
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 cursor-pointer pb-2">
          <input
            type="checkbox"
            checked={onlyAvailable}
            onChange={(e) => setOnlyAvailable(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
          />
          Show available volunteers only
        </label>
      </div>

      {/* Main split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Ranked matches */}
        <div className="xl:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Recommended volunteers
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Weighted by skills (40 pts), availability (25 pts), distance (20 pts), and workload (15 pts). Proposing sends the match to the Admin Panel for coordinator approval.
              </p>
            </div>
          </div>

          {selectedRequest?.verificationStatus === 'pending' && (
            <div className="px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
              This request is still pending verification. You can preview matches now, and verify it in the{' '}
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="font-semibold underline hover:text-amber-950"
              >
                Admin Panel
              </button>{' '}
              before final dispatch.
            </div>
          )}

          {existingActiveTask && (
            <div className="px-4 py-3 bg-blue-50 border border-blue-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-xs text-blue-900">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-4 w-4 text-blue-700 shrink-0" />
                {existingActiveTask.status === 'pending'
                  ? `Proposal ${existingActiveTask.id} for this request is awaiting coordinator approval.`
                  : `Task ${existingActiveTask.id} is already active for this request (${existingActiveTask.status.replace('_', ' ')}).`}
              </span>
              <button
                type="button"
                onClick={() =>
                  onNavigate(existingActiveTask.status === 'pending' ? 'admin' : 'tasks')
                }
                className="inline-flex items-center gap-1 font-semibold underline hover:text-blue-950 whitespace-nowrap"
              >
                {existingActiveTask.status === 'pending' ? 'Review in Admin' : 'View in Tasks'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {recommendations.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No volunteers match the current availability filter. Uncheck “Show available volunteers only” to view all responders.
              </div>
            ) : (
              recommendations.map((match, idx) => {
                const { volunteer } = match;
                const availText =
                  volunteer.availability === 'available'
                    ? 'Available'
                    : volunteer.availability === 'busy'
                      ? 'On Task'
                      : 'Offline';
                const availCls =
                  volunteer.availability === 'available'
                    ? 'text-green-700'
                    : volunteer.availability === 'busy'
                      ? 'text-blue-700'
                      : 'text-slate-500';
                return (
                  <div key={volunteer.id} className="p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <Avatar
                          name={volunteer.name}
                          src={volunteer.avatarUrl}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-mono text-slate-400 tabular-nums">
                              #{idx + 1}
                            </span>
                            <h3 className="text-sm font-semibold text-slate-900">
                              {volunteer.name}
                            </h3>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className={`text-xs font-semibold ${availCls}`}>
                              {availText}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-600 tabular-nums">
                            {ZONE_BY_ID[volunteer.zoneId]?.name} ·{' '}
                            {match.distanceKm.toFixed(1)} km away · Workload{' '}
                            {volunteer.activeTasks}/{volunteer.maxTasks}
                            {volunteer.hasVehicle ? ' · Own vehicle' : ''}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {volunteer.skills.join(' · ')}
                          </p>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <div className="text-right">
                          <p className="font-mono text-2xl font-bold text-slate-900 leading-none tabular-nums">
                            {match.totalScore}%
                          </p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            match score
                          </p>
                        </div>
                        {(() => {
                          const isOffline = volunteer.availability === 'offline';
                          const isFull = !match.hasCapacity;
                          const isDisabled =
                            !selectedRequest ||
                            isOffline ||
                            isFull ||
                            Boolean(existingActiveTask);
                          const label = existingActiveTask
                            ? existingActiveTask.status === 'pending'
                              ? 'Approval Pending'
                              : 'Already Assigned'
                            : isOffline
                              ? 'Offline'
                              : isFull
                                ? 'At Capacity'
                                : 'Propose Assignment';
                          const title = existingActiveTask
                            ? 'A task already exists for this request.'
                            : isOffline
                              ? 'Volunteer is offline.'
                              : isFull
                                ? 'Volunteer is at maximum concurrent task capacity.'
                                : undefined;
                          return (
                            <button
                              type="button"
                              disabled={isDisabled}
                              title={title}
                              onClick={() => {
                                if (!selectedRequest || isDisabled) return;
                                onProposeAssignment({
                                  requestId: selectedRequest.id,
                                  volunteerId: volunteer.id,
                                  matchScore: match.totalScore,
                                  note: proposalNote,
                                });
                                setProposalNote('');
                              }}
                              className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
                            >
                              {label}
                            </button>
                          );
                        })()}
                      </div>
                    </div>

                    {/* Transparent factor breakdown */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                      {(
                        [
                          ['Skills', match.skillScore, 40],
                          ['Availability', match.availabilityScore, 25],
                          ['Distance', match.distanceScore, 20],
                          ['Workload', match.workloadScore, 15],
                        ] as const
                      ).map(([label, score, max]) => (
                        <div key={label}>
                          <div className="flex items-center justify-between text-[11px] text-slate-600 tabular-nums">
                            <span>{label}</span>
                            <span className="font-mono">
                              {score}/{max}
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-700"
                              style={{ width: `${Math.round((score / max) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <p className="text-xs text-slate-600">
                      {match.reasons.join(' · ')}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right column: proposal note + proximity map */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Proximity preview
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-4">
              Dashed blue lines connect the selected request to the top three recommended volunteers.
            </p>
            <CityMapSvg
              requests={selectedRequest ? [selectedRequest] : []}
              depots={nearestDepot ? [nearestDepot] : []}
              volunteers={volunteers}
              showLinks={false}
              focusRequestId={selectedRequest?.id}
              candidateVolunteerIds={topCandidateIds}
              heightClass="h-[340px]"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Optional note for coordinator approval
            </h2>
            <p className="text-xs text-slate-500">
              Attached to the next proposal you send to the Admin Panel approval queue.
            </p>
            <textarea
              rows={3}
              value={proposalNote}
              onChange={(e) => setProposalNote(e.target.value)}
              placeholder="e.g. Confirm van loading time with depot manager before dispatch..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
