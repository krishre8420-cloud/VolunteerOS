import { useCallback, useEffect, useState } from 'react';
import {
  AuditLogEntry,
  AvailabilityStatus,
  HelpRequest,
  ResourceCategory,
  ResourceNeeds,
  Skill,
  TaskStatus,
  UrgencyLevel,
  Volunteer,
  VolunteerOSState,
} from '../types';
import {
  COORDINATOR_PROFILE,
  ZONE_BY_ID,
  createSeedState,
  syncDepotInventories,
} from '../data/seedData';
import { calculateDistanceKm, findNearestDepot } from '../utils/matching';

const STORAGE_KEY = 'volunteeros_state_v2';

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: string;
}

function loadInitialState(): VolunteerOSState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as Partial<VolunteerOSState>;
    if (
      !parsed ||
      !Array.isArray(parsed.volunteers) ||
      !Array.isArray(parsed.requests) ||
      !Array.isArray(parsed.depots) ||
      !Array.isArray(parsed.resources) ||
      !Array.isArray(parsed.tasks) ||
      !Array.isArray(parsed.auditLog)
    ) {
      return createSeedState();
    }
    return {
      ...(parsed as VolunteerOSState),
      depots: syncDepotInventories(parsed.depots, parsed.resources),
    };
  } catch {
    return createSeedState();
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

function nextId(prefix: string, existingIds: string[], fallbackStart: number): string {
  let max = fallbackStart - 1;
  const re = new RegExp(`^${prefix}-(\\d+)$`);
  for (const id of existingIds) {
    const m = re.exec(id);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `${prefix}-${max + 1}`;
}

function makeLog(
  category: AuditLogEntry['category'],
  actor: string,
  summary: string,
  detail?: string
): AuditLogEntry {
  return {
    id: `LOG-${Date.now()}-${Math.floor(Math.random() * 10_000)}`,
    timestamp: nowIso(),
    actor,
    category,
    summary,
    detail,
  };
}

function applyDepotDelta(
  state: VolunteerOSState,
  depotId: string,
  resources: ResourceNeeds,
  mode: 'reserve' | 'release' | 'consume' | 'restore'
): { depots: VolunteerOSState['depots']; items: VolunteerOSState['resources'] } {
  const items = state.resources.map((item) => {
    if (item.depotId !== depotId) return item;
    const qty = resources[item.category] || 0;
    if (qty <= 0) return item;
    if (mode === 'reserve') {
      return { ...item, reserved: Math.min(item.stock, item.reserved + qty) };
    }
    if (mode === 'release') {
      return { ...item, reserved: Math.max(0, item.reserved - qty) };
    }
    if (mode === 'restore') {
      const nextStock = item.stock + qty;
      return { ...item, stock: nextStock, reserved: Math.min(nextStock, item.reserved + qty) };
    }
    // consume: deduct from both stock and reserved
    const nextStock = Math.max(0, item.stock - qty);
    const nextReserved = Math.max(0, item.reserved - qty);
    return { ...item, stock: nextStock, reserved: Math.min(nextStock, nextReserved) };
  });

  const depots = syncDepotInventories(state.depots, items);
  return { depots, items };
}

export function useVolunteerOSStore() {
  const [state, setState] = useState<VolunteerOSState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }, [state]);

  const registerVolunteer = useCallback(
    (input: {
      name: string;
      email: string;
      phone: string;
      skills: Skill[];
      zoneId: string;
      availability: AvailabilityStatus;
      hasVehicle: boolean;
      maxTasks: number;
      notes?: string;
    }) => {
      const zone = ZONE_BY_ID[input.zoneId] ?? ZONE_BY_ID.downtown;
      const jitterX = (Math.random() - 0.5) * 70;
      const jitterY = (Math.random() - 0.5) * 60;
      const newId = nextId(
        'VOL',
        state.volunteers.map((v) => v.id),
        101
      );
      const newVol: Volunteer = {
        id: newId,
        name: input.name.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        skills: input.skills,
        zoneId: zone.id,
        x: Math.max(80, Math.min(920, Math.round(zone.x + jitterX))),
        y: Math.max(70, Math.min(570, Math.round(zone.y + jitterY))),
        availability: input.availability,
        hasVehicle: input.hasVehicle,
        maxTasks: Math.max(1, Math.min(6, Math.round(input.maxTasks) || 1)),
        activeTasks: 0,
        completedTasks: 0,
        joinedDate: nowIso().slice(0, 10),
        notes: input.notes?.trim() || undefined,
      };
      setState((prev) => ({
        ...prev,
        volunteers: [newVol, ...prev.volunteers],
        auditLog: [
          makeLog(
            'volunteer',
            COORDINATOR_PROFILE.name,
            `Registered volunteer ${newVol.name}`,
            `${zone.name} · ${newVol.skills.join(', ')}`
          ),
          ...prev.auditLog,
        ],
      }));
      return newVol;
    },
    [state.volunteers]
  );

  const updateVolunteerAvailability = useCallback(
    (volunteerId: string, availability: AvailabilityStatus) => {
      setState((prev) => {
        const target = prev.volunteers.find((v) => v.id === volunteerId);
        if (!target || target.availability === availability) return prev;
        return {
          ...prev,
          volunteers: prev.volunteers.map((v) =>
            v.id === volunteerId ? { ...v, availability } : v
          ),
          auditLog: [
            makeLog(
              'volunteer',
              COORDINATOR_PROFILE.name,
              `Updated ${target.name} availability to ${availability}`
            ),
            ...prev.auditLog,
          ],
        };
      });
    },
    []
  );

  const submitHelpRequest = useCallback(
    (input: {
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
    }) => {
      const zone = ZONE_BY_ID[input.zoneId] ?? ZONE_BY_ID.downtown;
      const jitterX = (Math.random() - 0.5) * 68;
      const jitterY = (Math.random() - 0.5) * 56;
      const newId = nextId(
        'REQ',
        state.requests.map((r) => r.id),
        401
      );
      const newReq: HelpRequest = {
        id: newId,
        title: input.title.trim(),
        description: input.description.trim(),
        requesterName: input.requesterName.trim(),
        contact: input.contact.trim(),
        zoneId: zone.id,
        addressLabel: input.addressLabel.trim() || `${zone.name}`,
        x: Math.max(80, Math.min(920, Math.round(zone.x + jitterX))),
        y: Math.max(70, Math.min(570, Math.round(zone.y + jitterY))),
        urgency: input.urgency,
        requiredSkills: input.requiredSkills,
        resources: {
          food: Math.max(0, Math.round(input.resources.food) || 0),
          water: Math.max(0, Math.round(input.resources.water) || 0),
          blankets: Math.max(0, Math.round(input.resources.blankets) || 0),
          transport: Math.max(0, Math.round(input.resources.transport) || 0),
        },
        verificationStatus: 'pending',
        workflowStatus: 'open',
        createdAt: nowIso(),
        peopleAffected: Math.max(1, Math.round(input.peopleAffected) || 1),
      };
      setState((prev) => ({
        ...prev,
        requests: [newReq, ...prev.requests],
        auditLog: [
          makeLog(
            'request',
            newReq.requesterName,
            `Submitted help request ${newReq.id} in ${zone.name}`,
            `${newReq.title} · awaiting coordinator verification`
          ),
          ...prev.auditLog,
        ],
      }));
      return newReq;
    },
    [state.requests]
  );

  const verifyRequest = useCallback((requestId: string, note?: string) => {
    setState((prev) => {
      const req = prev.requests.find((r) => r.id === requestId);
      if (!req || req.verificationStatus === 'verified') return prev;
      return {
        ...prev,
        requests: prev.requests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                verificationStatus: 'verified',
                verifiedBy: COORDINATOR_PROFILE.name,
                verifiedAt: nowIso(),
                coordinatorNote: note?.trim() || r.coordinatorNote,
              }
            : r
        ),
        auditLog: [
          makeLog(
            'verification',
            COORDINATOR_PROFILE.name,
            `Verified request ${req.id}`,
            note?.trim() || req.title
          ),
          ...prev.auditLog,
        ],
      };
    });
  }, []);

  const declineRequest = useCallback((requestId: string, reason: string) => {
    setState((prev) => {
      const req = prev.requests.find((r) => r.id === requestId);
      if (!req) return prev;
      // Clean up any pending unapproved proposals linked to the declined request
      const removedPending = prev.tasks.filter(
        (t) => t.requestId === requestId && t.status === 'pending'
      );
      return {
        ...prev,
        tasks: prev.tasks.filter(
          (t) => !(t.requestId === requestId && t.status === 'pending')
        ),
        requests: prev.requests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                verificationStatus: 'declined',
                workflowStatus: 'open',
                verifiedBy: COORDINATOR_PROFILE.name,
                verifiedAt: nowIso(),
                coordinatorNote: reason.trim() || 'Declined during coordinator review.',
              }
            : r
        ),
        auditLog: [
          makeLog(
            'verification',
            COORDINATOR_PROFILE.name,
            `Declined request ${req.id}`,
            removedPending.length > 0
              ? `${reason.trim() || req.title} (removed ${removedPending.length} pending proposal)`
              : reason.trim() || req.title
          ),
          ...prev.auditLog,
        ],
      };
    });
  }, []);

  const updateRequestUrgency = useCallback((requestId: string, urgency: UrgencyLevel) => {
    setState((prev) => {
      const req = prev.requests.find((r) => r.id === requestId);
      if (!req || req.urgency === urgency) return prev;
      return {
        ...prev,
        requests: prev.requests.map((r) =>
          r.id === requestId ? { ...r, urgency } : r
        ),
        tasks: prev.tasks.map((t) =>
          t.requestId === requestId && t.status !== 'completed' ? { ...t, urgency } : t
        ),
        auditLog: [
          makeLog(
            'verification',
            COORDINATOR_PROFILE.name,
            `Changed ${req.id} urgency to ${urgency}`
          ),
          ...prev.auditLog,
        ],
      };
    });
  }, []);

  const proposeAssignment = useCallback(
    (input: {
      requestId: string;
      volunteerId: string;
      matchScore: number;
      note?: string;
    }): ActionResult => {
      const req = state.requests.find((r) => r.id === input.requestId);
      const vol = state.volunteers.find((v) => v.id === input.volunteerId);
      if (!req || !vol) {
        return { ok: false, error: 'Selected request or volunteer no longer exists.' };
      }
      if (req.verificationStatus === 'declined') {
        return { ok: false, error: 'Cannot propose an assignment for a declined request.' };
      }
      if (req.workflowStatus === 'completed') {
        return { ok: false, error: 'This request has already been completed.' };
      }
      if (vol.availability === 'offline') {
        return { ok: false, error: `${vol.name} is currently offline.` };
      }
      if (vol.activeTasks >= vol.maxTasks) {
        return { ok: false, error: `${vol.name} is at maximum concurrent task capacity.` };
      }
      const existingTask = state.tasks.find(
        (t) => t.requestId === req.id && t.status !== 'completed'
      );
      if (existingTask) {
        return {
          ok: false,
          error:
            existingTask.status === 'pending'
              ? `Proposal ${existingTask.id} is already awaiting approval for this request.`
              : `Task ${existingTask.id} is already assigned to this request.`,
        };
      }

      const taskId = nextId(
        'TSK',
        state.tasks.map((t) => t.id),
        701
      );

      setState((prev) => {
        const depot = findNearestDepot(req, prev.depots);
        const distanceKm = calculateDistanceKm(req, vol);
        const ts = nowIso();
        const newTask = {
          id: taskId,
          requestId: req.id,
          volunteerId: vol.id,
          depotId: depot.id,
          title: req.title,
          status: 'pending' as TaskStatus,
          urgency: req.urgency,
          allocatedResources: { ...req.resources },
          matchScore: input.matchScore,
          distanceKm,
          proposedBy: COORDINATOR_PROFILE.name,
          createdAt: ts,
          updatedAt: ts,
          coordinatorNotes:
            input.note?.trim() ||
            `Proposed ${vol.name} from Smart Matching. Requires human approval in Admin Panel.`,
          timeline: [
            {
              timestamp: ts,
              actor: COORDINATOR_PROFILE.name,
              action: `Queued ${vol.name} (${input.matchScore}% match, ${distanceKm.toFixed(1)} km) for approval`,
            },
          ],
        };

        return {
          ...prev,
          tasks: [newTask, ...prev.tasks],
          requests: prev.requests.map((r) =>
            r.id === req.id ? { ...r, workflowStatus: 'proposal_pending' } : r
          ),
          auditLog: [
            makeLog(
              'assignment',
              COORDINATOR_PROFILE.name,
              `Proposed assignment ${taskId} for human approval`,
              `${vol.name} matched to ${req.id} (${input.matchScore}% score)`
            ),
            ...prev.auditLog,
          ],
        };
      });

      return { ok: true, id: taskId };
    },
    [state.requests, state.volunteers, state.tasks]
  );

  const approveProposal = useCallback(
    (taskId: string, note?: string): ActionResult => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || task.status !== 'pending') {
        return { ok: false, error: 'Proposal is no longer pending approval.' };
      }
      const req = state.requests.find((r) => r.id === task.requestId);
      if (!req || req.verificationStatus !== 'verified') {
        return {
          ok: false,
          error: 'Verify the help request first before approving its volunteer assignment.',
        };
      }
      const vol = state.volunteers.find((v) => v.id === task.volunteerId);
      if (!vol || vol.availability === 'offline') {
        return { ok: false, error: 'Assigned volunteer is currently offline.' };
      }
      if (vol.activeTasks >= vol.maxTasks) {
        return {
          ok: false,
          error: `${vol.name} is already at maximum task capacity (${vol.activeTasks}/${vol.maxTasks}).`,
        };
      }
      const duplicateApproved = state.tasks.some(
        (t) =>
          t.id !== taskId &&
          t.requestId === task.requestId &&
          t.status !== 'pending' &&
          t.status !== 'completed'
      );
      if (duplicateApproved) {
        return {
          ok: false,
          error: 'Another active task is already approved for this request.',
        };
      }

      setState((prev) => {
        const currentTask = prev.tasks.find((t) => t.id === taskId);
        if (!currentTask || currentTask.status !== 'pending') return prev;
        const currentVol = prev.volunteers.find((v) => v.id === currentTask.volunteerId);
        const ts = nowIso();
        const { depots, items } = applyDepotDelta(
          prev,
          currentTask.depotId,
          currentTask.allocatedResources,
          'reserve'
        );

        return {
          ...prev,
          depots,
          resources: items,
          volunteers: prev.volunteers.map((v) => {
            if (v.id !== currentTask.volunteerId) return v;
            const nextActive = v.activeTasks + 1;
            return {
              ...v,
              activeTasks: nextActive,
              availability: nextActive >= v.maxTasks ? 'busy' : v.availability,
            };
          }),
          requests: prev.requests.map((r) =>
            r.id === currentTask.requestId ? { ...r, workflowStatus: 'assigned' } : r
          ),
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  status: 'approved',
                  approvedBy: COORDINATOR_PROFILE.name,
                  updatedAt: ts,
                  coordinatorNotes: note?.trim() || t.coordinatorNotes,
                  timeline: [
                    ...t.timeline,
                    {
                      timestamp: ts,
                      actor: COORDINATOR_PROFILE.name,
                      action: `Approved assignment for ${currentVol?.name ?? 'volunteer'} and reserved supplies`,
                    },
                  ],
                }
              : t
          ),
          auditLog: [
            makeLog(
              'assignment',
              COORDINATOR_PROFILE.name,
              `Approved assignment ${currentTask.id} for ${currentVol?.name ?? currentTask.volunteerId}`,
              `Supplies reserved from depot ${currentTask.depotId}`
            ),
            ...prev.auditLog,
          ],
        };
      });

      return { ok: true, id: taskId };
    },
    [state.tasks, state.requests, state.volunteers]
  );

  const rejectProposal = useCallback((taskId: string, reason?: string) => {
    setState((prev) => {
      const task = prev.tasks.find((t) => t.id === taskId);
      if (!task || task.status !== 'pending') return prev;
      const vol = prev.volunteers.find((v) => v.id === task.volunteerId);
      const remainingForReq = prev.tasks.some(
        (t) =>
          t.id !== taskId &&
          t.requestId === task.requestId &&
          t.status !== 'completed'
      );
      return {
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== taskId),
        requests: prev.requests.map((r) =>
          r.id === task.requestId && !remainingForReq
            ? { ...r, workflowStatus: 'open' }
            : r
        ),
        auditLog: [
          makeLog(
            'assignment',
            COORDINATOR_PROFILE.name,
            `Rejected proposal ${task.id} for ${vol?.name ?? task.volunteerId}`,
            reason?.trim() || 'Returned request to open queue for re-matching.'
          ),
          ...prev.auditLog,
        ],
      };
    });
  }, []);

  const transitionTaskStatus = useCallback(
    (taskId: string, nextStatus: TaskStatus): ActionResult => {
      const current = state.tasks.find((t) => t.id === taskId);
      if (!current) return { ok: false, error: 'Task not found.' };
      if (current.status === nextStatus) return { ok: true };
      if (current.status === 'pending') {
        return {
          ok: false,
          error: 'Approve this pending proposal in the Admin Panel before advancing its status.',
        };
      }
      if (nextStatus === 'pending') {
        return {
          ok: false,
          error: 'Approved tasks cannot be returned to Pending Approval directly.',
        };
      }

      setState((prev) => {
        const task = prev.tasks.find((t) => t.id === taskId);
        if (!task || task.status === nextStatus || task.status === 'pending') return prev;
        const ts = nowIso();
        const prevStatus = task.status;

        let depots = prev.depots;
        let resources = prev.resources;
        let volunteers = prev.volunteers;

        if (prevStatus !== 'completed' && nextStatus === 'completed') {
          const applied = applyDepotDelta(prev, task.depotId, task.allocatedResources, 'consume');
          depots = applied.depots;
          resources = applied.items;
          volunteers = prev.volunteers.map((v) => {
            if (v.id !== task.volunteerId) return v;
            const nextActive = Math.max(0, v.activeTasks - 1);
            return {
              ...v,
              activeTasks: nextActive,
              completedTasks: v.completedTasks + 1,
              availability:
                nextActive === 0 && v.availability === 'busy' ? 'available' : v.availability,
            };
          });
        } else if (prevStatus === 'completed' && nextStatus !== 'completed') {
          const applied = applyDepotDelta(prev, task.depotId, task.allocatedResources, 'restore');
          depots = applied.depots;
          resources = applied.items;
          volunteers = prev.volunteers.map((v) => {
            if (v.id !== task.volunteerId) return v;
            const nextActive = v.activeTasks + 1;
            return {
              ...v,
              activeTasks: nextActive,
              completedTasks: Math.max(0, v.completedTasks - 1),
              availability: nextActive >= v.maxTasks ? 'busy' : v.availability,
            };
          });
        }

        const workflowMap: Record<TaskStatus, HelpRequest['workflowStatus']> = {
          pending: 'proposal_pending',
          approved: 'assigned',
          assigned: 'assigned',
          in_progress: 'in_progress',
          completed: 'completed',
        };

        const labelMap: Record<TaskStatus, string> = {
          pending: 'Pending Approval',
          approved: 'Approved',
          assigned: 'Assigned',
          in_progress: 'In Progress',
          completed: 'Completed',
        };

        return {
          ...prev,
          depots,
          resources,
          volunteers,
          requests: prev.requests.map((r) =>
            r.id === task.requestId
              ? { ...r, workflowStatus: workflowMap[nextStatus] }
              : r
          ),
          tasks: prev.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  status: nextStatus,
                  updatedAt: ts,
                  timeline: [
                    ...t.timeline,
                    {
                      timestamp: ts,
                      actor: COORDINATOR_PROFILE.name,
                      action:
                        prevStatus === 'completed'
                          ? `Reopened task to ${labelMap[nextStatus]} and restored reserved supplies`
                          : `Moved task to ${labelMap[nextStatus]}`,
                    },
                  ],
                }
              : t
          ),
          auditLog: [
            makeLog(
              'task',
              COORDINATOR_PROFILE.name,
              `Updated ${task.id} to ${labelMap[nextStatus]}`,
              task.title
            ),
            ...prev.auditLog,
          ],
        };
      });

      return { ok: true, id: taskId };
    },
    [state.tasks]
  );

  const updateTaskNotes = useCallback((taskId: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, coordinatorNotes: notes, updatedAt: nowIso() } : t
      ),
    }));
  }, []);

  const adjustResourceStock = useCallback(
    (resourceId: string, delta: number, reason?: string): ActionResult => {
      const target = state.resources.find((r) => r.id === resourceId);
      if (!target) return { ok: false, error: 'Resource item not found.' };
      const minAllowed = target.reserved;
      const nextStock = target.stock + delta;
      if (nextStock < minAllowed) {
        return {
          ok: false,
          error: `Cannot reduce below ${minAllowed} reserved ${target.unit}.`,
        };
      }
      const actualDelta = Math.max(0, nextStock) - target.stock;
      if (actualDelta === 0) return { ok: true };

      setState((prev) => {
        const item = prev.resources.find((r) => r.id === resourceId);
        if (!item) return prev;
        const safeStock = Math.max(item.reserved, item.stock + delta);
        const appliedDelta = safeStock - item.stock;
        if (appliedDelta === 0) return prev;
        const ts = nowIso();
        const nextItems = prev.resources.map((r) =>
          r.id === resourceId
            ? {
                ...r,
                stock: safeStock,
                lastRestocked: appliedDelta > 0 ? ts.slice(0, 10) : r.lastRestocked,
              }
            : r
        );

        return {
          ...prev,
          resources: nextItems,
          depots: syncDepotInventories(prev.depots, nextItems),
          auditLog: [
            makeLog(
              'resource',
              COORDINATOR_PROFILE.name,
              `${appliedDelta > 0 ? 'Restocked' : 'Adjusted'} ${item.name} (${appliedDelta > 0 ? '+' : ''}${appliedDelta} ${item.unit})`,
              reason
            ),
            ...prev.auditLog,
          ],
        };
      });

      return { ok: true, id: resourceId };
    },
    [state.resources]
  );

  const transferResource = useCallback(
    (input: {
      category: ResourceCategory;
      fromDepotId: string;
      toDepotId: string;
      quantity: number;
    }): ActionResult => {
      if (input.fromDepotId === input.toDepotId || input.quantity <= 0) {
        return { ok: false, error: 'Select two different depots and a positive quantity.' };
      }
      const sourceItem = state.resources.find(
        (r) => r.depotId === input.fromDepotId && r.category === input.category
      );
      if (!sourceItem) {
        return { ok: false, error: 'Source depot does not hold that supply category.' };
      }
      const available = sourceItem.stock - sourceItem.reserved;
      if (input.quantity > available) {
        return {
          ok: false,
          error: `Only ${available} unreserved ${sourceItem.unit} are available.`,
        };
      }
      const fromDepot = state.depots.find((d) => d.id === input.fromDepotId);
      const toDepot = state.depots.find((d) => d.id === input.toDepotId);
      if (!fromDepot || !toDepot) {
        return { ok: false, error: 'Invalid depot selected.' };
      }

      setState((prev) => {
        const prevSource = prev.resources.find(
          (r) => r.depotId === input.fromDepotId && r.category === input.category
        );
        if (!prevSource || input.quantity > prevSource.stock - prevSource.reserved) {
          return prev;
        }
        const ts = nowIso();
        const destItem = prev.resources.find(
          (r) => r.depotId === input.toDepotId && r.category === input.category
        );

        const nextItems = destItem
          ? prev.resources.map((r) => {
              if (r.id === prevSource.id) return { ...r, stock: r.stock - input.quantity };
              if (r.id === destItem.id)
                return {
                  ...r,
                  stock: r.stock + input.quantity,
                  lastRestocked: ts.slice(0, 10),
                };
              return r;
            })
          : [
              ...prev.resources.map((r) =>
                r.id === prevSource.id ? { ...r, stock: r.stock - input.quantity } : r
              ),
              {
                id: nextId(
                  'RES',
                  prev.resources.map((r) => r.id),
                  50
                ),
                category: input.category,
                name: prevSource.name,
                unit: prevSource.unit,
                depotId: input.toDepotId,
                stock: input.quantity,
                reserved: 0,
                reorderThreshold: Math.max(1, Math.round(prevSource.reorderThreshold * 0.5)),
                lastRestocked: ts.slice(0, 10),
              },
            ];

        return {
          ...prev,
          resources: nextItems,
          depots: syncDepotInventories(prev.depots, nextItems),
          auditLog: [
            makeLog(
              'resource',
              COORDINATOR_PROFILE.name,
              `Transferred ${input.quantity} ${prevSource.unit} of ${input.category}`,
              `${fromDepot.name} → ${toDepot.name}`
            ),
            ...prev.auditLog,
          ],
        };
      });
      return { ok: true };
    },
    [state.resources, state.depots]
  );

  const resetDemoData = useCallback(() => {
    const fresh = createSeedState();
    setState(fresh);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  return {
    state,
    registerVolunteer,
    updateVolunteerAvailability,
    submitHelpRequest,
    verifyRequest,
    declineRequest,
    updateRequestUrgency,
    proposeAssignment,
    approveProposal,
    rejectProposal,
    transitionTaskStatus,
    updateTaskNotes,
    adjustResourceStock,
    transferResource,
    resetDemoData,
  };
}
