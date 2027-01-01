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
} from '../data/seedData';
import { calculateDistanceKm, findNearestDepot } from '../utils/matching';

const STORAGE_KEY = 'volunteeros_state_v1';

function loadInitialState(): VolunteerOSState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedState();
    const parsed = JSON.parse(raw) as VolunteerOSState;
    if (!parsed || !Array.isArray(parsed.volunteers) || !Array.isArray(parsed.requests)) {
      return createSeedState();
    }
    return parsed;
  } catch {
    return createSeedState();
  }
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeLog(
  category: AuditLogEntry['category'],
  actor: string,
  summary: string,
  detail?: string
): AuditLogEntry {
  return {
    id: `LOG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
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
  mode: 'reserve' | 'release' | 'consume'
): { depots: VolunteerOSState['depots']; items: VolunteerOSState['resources'] } {
  const cats: ResourceCategory[] = ['food', 'water', 'blankets', 'transport'];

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
    // consume: deduct from both stock and reserved
    const nextStock = Math.max(0, item.stock - qty);
    const nextReserved = Math.max(0, item.reserved - qty);
    return { ...item, stock: nextStock, reserved: Math.min(nextStock, nextReserved) };
  });

  const depots = state.depots.map((depot) => {
    if (depot.id !== depotId) return depot;
    if (mode !== 'consume') return depot;
    const nextInv = { ...depot.inventory };
    for (const c of cats) {
      nextInv[c] = Math.max(0, nextInv[c] - (resources[c] || 0));
    }
    return { ...depot, inventory: nextInv };
  });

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
      const newVol: Volunteer = {
        id: `VOL-${Math.floor(110 + Math.random() * 880)}`,
        name: input.name.trim(),
        email: input.email.trim(),
        phone: input.phone.trim(),
        skills: input.skills,
        zoneId: zone.id,
        x: Math.max(80, Math.min(920, Math.round(zone.x + jitterX))),
        y: Math.max(70, Math.min(570, Math.round(zone.y + jitterY))),
        availability: input.availability,
        hasVehicle: input.hasVehicle,
        maxTasks: Math.max(1, input.maxTasks),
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
    []
  );

  const updateVolunteerAvailability = useCallback(
    (volunteerId: string, availability: AvailabilityStatus) => {
      setState((prev) => {
        const target = prev.volunteers.find((v) => v.id === volunteerId);
        if (!target) return prev;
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
      const newReq: HelpRequest = {
        id: `REQ-${Math.floor(410 + Math.random() * 580)}`,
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
        resources: input.resources,
        verificationStatus: 'pending',
        workflowStatus: 'open',
        createdAt: nowIso(),
        peopleAffected: Math.max(1, input.peopleAffected),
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
    []
  );

  const verifyRequest = useCallback((requestId: string, note?: string) => {
    setState((prev) => {
      const req = prev.requests.find((r) => r.id === requestId);
      if (!req) return prev;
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
      return {
        ...prev,
        requests: prev.requests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                verificationStatus: 'declined',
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
            reason.trim() || req.title
          ),
          ...prev.auditLog,
        ],
      };
    });
  }, []);

  const updateRequestUrgency = useCallback((requestId: string, urgency: UrgencyLevel) => {
    setState((prev) => {
      const req = prev.requests.find((r) => r.id === requestId);
      if (!req) return prev;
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
    }) => {
      setState((prev) => {
        const req = prev.requests.find((r) => r.id === input.requestId);
        const vol = prev.volunteers.find((v) => v.id === input.volunteerId);
        if (!req || !vol) return prev;
        const depot = findNearestDepot(req, prev.depots);
        const distanceKm = calculateDistanceKm(req, vol);
        const ts = nowIso();
        const taskId = `TSK-${Math.floor(710 + Math.random() * 280)}`;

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
    },
    []
  );

  const approveProposal = useCallback((taskId: string, note?: string) => {
    setState((prev) => {
      const task = prev.tasks.find((t) => t.id === taskId);
      if (!task || task.status !== 'pending') return prev;
      const vol = prev.volunteers.find((v) => v.id === task.volunteerId);
      const ts = nowIso();
      const { depots, items } = applyDepotDelta(
        prev,
        task.depotId,
        task.allocatedResources,
        'reserve'
      );

      return {
        ...prev,
        depots,
        resources: items,
        volunteers: prev.volunteers.map((v) => {
          if (v.id !== task.volunteerId) return v;
          const nextActive = v.activeTasks + 1;
          return {
            ...v,
            activeTasks: nextActive,
            availability: nextActive >= v.maxTasks ? 'busy' : v.availability,
          };
        }),
        requests: prev.requests.map((r) =>
          r.id === task.requestId ? { ...r, workflowStatus: 'assigned' } : r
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
                    action: `Approved assignment for ${vol?.name ?? 'volunteer'} and reserved supplies`,
                  },
                ],
              }
            : t
        ),
        auditLog: [
          makeLog(
            'assignment',
            COORDINATOR_PROFILE.name,
            `Approved assignment ${task.id} for ${vol?.name ?? task.volunteerId}`,
            `Supplies reserved from depot ${task.depotId}`
          ),
          ...prev.auditLog,
        ],
      };
    });
  }, []);

  const rejectProposal = useCallback((taskId: string, reason?: string) => {
    setState((prev) => {
      const task = prev.tasks.find((t) => t.id === taskId);
      if (!task || task.status !== 'pending') return prev;
      const vol = prev.volunteers.find((v) => v.id === task.volunteerId);
      const remainingForReq = prev.tasks.some(
        (t) => t.id !== taskId && t.requestId === task.requestId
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

  const transitionTaskStatus = useCallback((taskId: string, nextStatus: TaskStatus) => {
    setState((prev) => {
      const task = prev.tasks.find((t) => t.id === taskId);
      if (!task || task.status === nextStatus) return prev;
      const ts = nowIso();
      const prevStatus = task.status;

      // Require explicit approval path if moving from pending to assigned/in_progress/completed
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
            availability: nextActive === 0 && v.availability === 'busy' ? 'available' : v.availability,
          };
        });
      } else if (prevStatus === 'completed' && nextStatus !== 'completed') {
        volunteers = prev.volunteers.map((v) =>
          v.id === task.volunteerId
            ? {
                ...v,
                activeTasks: v.activeTasks + 1,
                completedTasks: Math.max(0, v.completedTasks - 1),
              }
            : v
        );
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
                approvedBy:
                  nextStatus !== 'pending' && !t.approvedBy
                    ? COORDINATOR_PROFILE.name
                    : t.approvedBy,
                updatedAt: ts,
                timeline: [
                  ...t.timeline,
                  {
                    timestamp: ts,
                    actor: COORDINATOR_PROFILE.name,
                    action: `Moved task to ${labelMap[nextStatus]}`,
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
  }, []);

  const updateTaskNotes = useCallback((taskId: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, coordinatorNotes: notes, updatedAt: nowIso() } : t
      ),
    }));
  }, []);

  const adjustResourceStock = useCallback((resourceId: string, delta: number, reason?: string) => {
    setState((prev) => {
      const item = prev.resources.find((r) => r.id === resourceId);
      if (!item) return prev;
      const nextStock = Math.max(0, item.stock + delta);
      const actualDelta = nextStock - item.stock;
      if (actualDelta === 0) return prev;
      const ts = nowIso();

      return {
        ...prev,
        resources: prev.resources.map((r) =>
          r.id === resourceId
            ? {
                ...r,
                stock: nextStock,
                reserved: Math.min(r.reserved, nextStock),
                lastRestocked: actualDelta > 0 ? ts.slice(0, 10) : r.lastRestocked,
              }
            : r
        ),
        depots: prev.depots.map((d) =>
          d.id === item.depotId
            ? {
                ...d,
                inventory: {
                  ...d.inventory,
                  [item.category]: Math.max(0, d.inventory[item.category] + actualDelta),
                },
              }
            : d
        ),
        auditLog: [
          makeLog(
            'resource',
            COORDINATOR_PROFILE.name,
            `${actualDelta > 0 ? 'Restocked' : 'Adjusted'} ${item.name} (${actualDelta > 0 ? '+' : ''}${actualDelta} ${item.unit})`,
            reason
          ),
          ...prev.auditLog,
        ],
      };
    });
  }, []);

  const transferResource = useCallback(
    (input: {
      category: ResourceCategory;
      fromDepotId: string;
      toDepotId: string;
      quantity: number;
    }) => {
      if (input.fromDepotId === input.toDepotId || input.quantity <= 0) return false;
      const sourceItem = state.resources.find(
        (r) => r.depotId === input.fromDepotId && r.category === input.category
      );
      if (!sourceItem) return false;
      const available = sourceItem.stock - sourceItem.reserved;
      if (input.quantity > available) return false;
      const fromDepot = state.depots.find((d) => d.id === input.fromDepotId);
      const toDepot = state.depots.find((d) => d.id === input.toDepotId);
      if (!fromDepot || !toDepot) return false;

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

        const nextResources = destItem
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
                id: `RES-${Math.floor(50 + Math.random() * 900)}`,
                category: input.category,
                name: prevSource.name,
                unit: prevSource.unit,
                depotId: input.toDepotId,
                stock: input.quantity,
                reserved: 0,
                reorderThreshold: Math.max(10, Math.round(prevSource.reorderThreshold * 0.5)),
                lastRestocked: ts.slice(0, 10),
              },
            ];

        return {
          ...prev,
          resources: nextResources,
          depots: prev.depots.map((d) => {
            if (d.id === fromDepot.id) {
              return {
                ...d,
                inventory: {
                  ...d.inventory,
                  [input.category]: Math.max(0, d.inventory[input.category] - input.quantity),
                },
              };
            }
            if (d.id === toDepot.id) {
              return {
                ...d,
                inventory: {
                  ...d.inventory,
                  [input.category]: d.inventory[input.category] + input.quantity,
                },
              };
            }
            return d;
          }),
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
      return true;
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
