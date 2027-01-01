import { useMemo, useState } from 'react';
import { ArrowRight, LayoutGrid, List } from 'lucide-react';
import {
  AssignmentTask,
  HelpRequest,
  NavSection,
  SupplyDepot,
  TaskStatus,
  Volunteer,
} from '../types';
import { formatShortDate, taskStatusLabel, urgencyMeta } from '../utils/matching';
import { Avatar } from './Avatar';
import { Modal } from './Modal';

interface TasksViewProps {
  tasks: AssignmentTask[];
  volunteers: Volunteer[];
  requests: HelpRequest[];
  depots: SupplyDepot[];
  onTransitionStatus: (taskId: string, nextStatus: TaskStatus) => void;
  onUpdateNotes: (taskId: string, notes: string) => void;
  onNavigate: (section: NavSection) => void;
}

const STAGES: Array<{ id: TaskStatus; label: string; next?: TaskStatus; nextLabel?: string }> = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved', next: 'assigned', nextLabel: 'Dispatch' },
  { id: 'assigned', label: 'Assigned', next: 'in_progress', nextLabel: 'Start' },
  { id: 'in_progress', label: 'In Progress', next: 'completed', nextLabel: 'Complete' },
  { id: 'completed', label: 'Completed' },
];

export function TasksView({
  tasks,
  volunteers,
  requests,
  depots,
  onTransitionStatus,
  onUpdateNotes,
  onNavigate,
}: TasksViewProps) {
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board');
  const [stageFilter, setStageFilter] = useState<'all' | TaskStatus>('all');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const volunteerById = useMemo(
    () => Object.fromEntries(volunteers.map((v) => [v.id, v])),
    [volunteers]
  );
  const requestById = useMemo(
    () => Object.fromEntries(requests.map((r) => [r.id, r])),
    [requests]
  );
  const depotById = useMemo(
    () => Object.fromEntries(depots.map((d) => [d.id, d])),
    [depots]
  );

  const selectedTask = selectedTaskId
    ? tasks.find((t) => t.id === selectedTaskId) ?? null
    : null;

  const openTaskModal = (task: AssignmentTask) => {
    setSelectedTaskId(task.id);
    setNoteDraft(task.coordinatorNotes);
  };

  const filteredTasks = useMemo(
    () =>
      stageFilter === 'all' ? tasks : tasks.filter((t) => t.status === stageFilter),
    [tasks, stageFilter]
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              stageFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({tasks.length})
          </button>
          {STAGES.map((stage) => {
            const count = tasks.filter((t) => t.status === stage.id).length;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setStageFilter(stage.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap tabular-nums ${
                  stageFilter === stage.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {stage.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              viewMode === 'board'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Board
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              viewMode === 'table'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Table
          </button>
        </div>
      </div>

      {/* Board view */}
      {viewMode === 'board' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
          {STAGES.filter((s) => stageFilter === 'all' || s.id === stageFilter).map(
            (stage) => {
              const items = tasks.filter((t) => t.status === stage.id);
              return (
                <section
                  key={stage.id}
                  className="bg-slate-100/80 border border-slate-200 rounded-xl p-3 space-y-3 min-h-[260px]"
                >
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-xs font-semibold text-slate-700">
                      {stage.label}
                    </h2>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      {items.length}
                    </span>
                  </div>

                  {items.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">
                      No tasks in {stage.label.toLowerCase()}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {items.map((task) => {
                        const vol = volunteerById[task.volunteerId];
                        const urg = urgencyMeta(task.urgency);
                        return (
                          <article
                            key={task.id}
                            className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-mono text-slate-500">
                                {task.id}
                              </span>
                              <span className={`font-semibold ${urg.textClass}`}>
                                {urg.label}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => openTaskModal(task)}
                              className="block text-left text-sm font-semibold text-slate-900 hover:text-blue-700 leading-snug"
                            >
                              {task.title}
                            </button>

                            <div className="flex items-center gap-2 pt-0.5">
                              {vol && (
                                <Avatar
                                  name={vol.name}
                                  src={vol.avatarUrl}
                                  size="sm"
                                />
                              )}
                              <div className="min-w-0 text-xs">
                                <p className="font-medium text-slate-800 truncate">
                                  {vol?.name ?? 'Unassigned'}
                                </p>
                                <p className="text-slate-500 font-mono tabular-nums">
                                  {task.matchScore}% · {task.distanceKm.toFixed(1)} km
                                </p>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                              {task.status === 'pending' ? (
                                <button
                                  type="button"
                                  onClick={() => onNavigate('admin')}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 whitespace-nowrap"
                                >
                                  Approve in Admin
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              ) : stage.next ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onTransitionStatus(task.id, stage.next!)
                                  }
                                  className="w-full py-1.5 px-2.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                                >
                                  {stage.nextLabel}
                                </button>
                              ) : (
                                <span className="text-xs text-green-700 font-medium">
                                  Closed
                                </span>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            }
          )}
        </div>
      ) : (
        /* Table view */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Task</th>
                  <th className="py-3 px-4">Volunteer</th>
                  <th className="py-3 px-4">Urgency</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Match</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredTasks.map((task) => {
                  const vol = volunteerById[task.volunteerId];
                  const urg = urgencyMeta(task.urgency);
                  const st = taskStatusLabel(task.status);
                  const stageDef = STAGES.find((s) => s.id === task.status);
                  return (
                    <tr key={task.id} className="hover:bg-slate-50">
                      <td className="py-3.5 px-5 max-w-[280px]">
                        <button
                          type="button"
                          onClick={() => openTaskModal(task)}
                          className="text-left font-semibold text-slate-900 hover:text-blue-700"
                        >
                          {task.title}
                        </button>
                        <p className="text-xs font-mono text-slate-500">
                          {task.id} · {task.requestId}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {vol?.name ?? 'Unknown'}
                      </td>
                      <td className={`py-3.5 px-4 text-xs font-semibold whitespace-nowrap ${urg.textClass}`}>
                        {urg.label}
                      </td>
                      <td className={`py-3.5 px-4 text-xs font-semibold whitespace-nowrap ${st.textClass}`}>
                        {st.label}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {task.matchScore}%
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatShortDate(task.updatedAt)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        {task.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => onNavigate('admin')}
                            className="text-xs font-semibold text-amber-700 hover:underline"
                          >
                            Review in Admin
                          </button>
                        ) : stageDef?.next ? (
                          <button
                            type="button"
                            onClick={() => onTransitionStatus(task.id, stageDef.next!)}
                            className="text-xs font-semibold text-blue-700 hover:underline"
                          >
                            {stageDef.nextLabel}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openTaskModal(task)}
                            className="text-xs font-medium text-slate-600 hover:underline"
                          >
                            Details
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Task Details Modal */}
      <Modal
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTaskId(null)}
        title={selectedTask?.title ?? 'Task details'}
        description={
          selectedTask
            ? `${selectedTask.id} · Request ${selectedTask.requestId} · Depot ${depotById[selectedTask.depotId]?.name ?? selectedTask.depotId}`
            : undefined
        }
      >
        {selectedTask && (
          <div className="space-y-5">
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 py-3 border-y border-slate-200 text-xs">
              <div>
                <dt className="text-slate-500">Status</dt>
                <dd className={`mt-0.5 font-semibold ${taskStatusLabel(selectedTask.status).textClass}`}>
                  {taskStatusLabel(selectedTask.status).label}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Assigned volunteer</dt>
                <dd className="mt-0.5 font-semibold text-slate-900">
                  {volunteerById[selectedTask.volunteerId]?.name ?? 'Unknown'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Approved by</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {selectedTask.approvedBy ?? 'Awaiting human approval'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Allocated supplies</dt>
                <dd className="mt-0.5 font-mono text-slate-800 tabular-nums">
                  {selectedTask.allocatedResources.food} food ·{' '}
                  {selectedTask.allocatedResources.water} water ·{' '}
                  {selectedTask.allocatedResources.blankets} blankets ·{' '}
                  {selectedTask.allocatedResources.transport} transport
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Address</dt>
                <dd className="mt-0.5 text-slate-800">
                  {requestById[selectedTask.requestId]?.addressLabel ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Match / distance</dt>
                <dd className="mt-0.5 font-mono text-slate-800 tabular-nums">
                  {selectedTask.matchScore}% · {selectedTask.distanceKm.toFixed(1)} km
                </dd>
              </div>
            </dl>

            <div>
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">
                  Coordinator notes
                </span>
                <textarea
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>
              <button
                type="button"
                onClick={() => onUpdateNotes(selectedTask.id, noteDraft)}
                className="mt-2 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
              >
                Save Note
              </button>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-600 mb-2">
                Task timeline
              </h3>
              <ul className="space-y-2 border-l border-slate-200 pl-4 ml-1">
                {selectedTask.timeline.map((entry, idx) => (
                  <li key={idx} className="text-xs">
                    <p className="text-slate-800 font-medium">{entry.action}</p>
                    <p className="text-slate-500 font-mono tabular-nums">
                      {formatShortDate(entry.timestamp)} · {entry.actor}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              {selectedTask.status === 'pending' ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTaskId(null);
                    onNavigate('admin');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Open Coordinator Approval Queue
                </button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {(['approved', 'assigned', 'in_progress', 'completed'] as TaskStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => onTransitionStatus(selectedTask.id, st)}
                        disabled={selectedTask.status === st}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                          selectedTask.status === st
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {taskStatusLabel(st).label}
                      </button>
                    )
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelectedTaskId(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
