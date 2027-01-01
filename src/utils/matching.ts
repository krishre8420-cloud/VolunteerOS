import {
  HelpRequest,
  MatchScoreBreakdown,
  SupplyDepot,
  Volunteer,
} from '../types';

/**
 * Computes simulated straight-line distance in kilometers from normalized map coordinates.
 * The 1000 x 640 map spans roughly 20 km x 12.8 km (0.02 km per unit).
 */
export function calculateDistanceKm(
  a: { x: number; y: number },
  b: { x: number; y: number }
): number {
  const dx = (a.x - b.x) * 0.02;
  const dy = (a.y - b.y) * 0.02;
  return Math.round(Math.hypot(dx, dy) * 10) / 10;
}

export function findNearestDepot(
  target: { x: number; y: number },
  depots: SupplyDepot[]
): SupplyDepot {
  let best = depots[0];
  let bestDist = Infinity;
  for (const d of depots) {
    const dist = calculateDistanceKm(target, d);
    if (dist < bestDist) {
      bestDist = dist;
      best = d;
    }
  }
  return best;
}

/**
 * Deterministic multi-factor matching algorithm:
 * - Skills match: 40 pts
 * - Availability: 25 pts
 * - Distance: 20 pts
 * - Workload capacity: 15 pts
 */
export function computeVolunteerMatches(
  request: HelpRequest,
  volunteers: Volunteer[]
): MatchScoreBreakdown[] {
  const results = volunteers.map((volunteer) => {
    const required = request.requiredSkills;
    const matchedSkills = required.filter((s) => volunteer.skills.includes(s));
    const missingSkills = required.filter((s) => !volunteer.skills.includes(s));

    const skillRatio = required.length > 0 ? matchedSkills.length / required.length : 1;
    let skillScore = Math.round(skillRatio * 40);
    // Vehicle bonus folded cleanly into cap if transport is requested
    if (request.resources.transport > 0 && volunteer.hasVehicle) {
      skillScore = Math.min(40, skillScore + 4);
    }

    const availabilityScore =
      volunteer.availability === 'available'
        ? 25
        : volunteer.availability === 'busy'
          ? 12
          : 0;

    const distanceKm = calculateDistanceKm(request, volunteer);
    // Full 20 pts within 1 km, gracefully tapering to 0 at 14 km
    const distanceScore = Math.max(0, Math.round(20 - Math.max(0, distanceKm - 0.5) * 1.6));

    const openSlots = Math.max(0, volunteer.maxTasks - volunteer.activeTasks);
    const hasCapacity = openSlots > 0 && volunteer.availability !== 'offline';
    const capacityRatio = volunteer.maxTasks > 0 ? openSlots / volunteer.maxTasks : 0;
    const workloadScore = Math.round(capacityRatio * 15);

    const totalScore = Math.min(
      100,
      Math.max(0, skillScore + availabilityScore + distanceScore + workloadScore)
    );

    const reasons: string[] = [];
    if (matchedSkills.length === required.length && required.length > 0) {
      reasons.push(`Covers all ${required.length} required skills`);
    } else if (matchedSkills.length > 0) {
      reasons.push(`Matches ${matchedSkills.length} of ${required.length} required skills`);
    } else {
      reasons.push('No direct skill overlap');
    }

    if (request.resources.transport > 0) {
      reasons.push(volunteer.hasVehicle ? 'Has own vehicle for transport' : 'No vehicle listed');
    }

    if (volunteer.availability === 'available') {
      reasons.push('Available immediately');
    } else if (volunteer.availability === 'busy') {
      reasons.push(
        openSlots > 0
          ? `On task, but ${openSlots} open slot remaining`
          : 'Currently at full task capacity'
      );
    } else {
      reasons.push('Currently offline');
    }

    reasons.push(`${distanceKm.toFixed(1)} km from request location`);

    return {
      volunteer,
      totalScore,
      skillScore,
      availabilityScore,
      distanceScore,
      workloadScore,
      matchedSkills,
      missingSkills,
      distanceKm,
      hasCapacity,
      reasons,
    };
  });

  return results.sort((a, b) => b.totalScore - a.totalScore);
}

export function formatRelativeTime(isoString: string): string {
  const then = new Date(isoString).getTime();
  // Anchor against demo timeline if timestamp is in Jan 2027
  const ref = new Date('2027-01-01T09:45:00Z').getTime();
  const diffMin = Math.round((ref - then) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.round(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  return `${diffDays}d ago`;
}

export function formatShortDate(isoString: string): string {
  const d = new Date(isoString);
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export function urgencyMeta(urgency: HelpRequest['urgency']): {
  label: string;
  textClass: string;
  dotColor: string;
  bgTint: string;
} {
  switch (urgency) {
    case 'critical':
      return {
        label: 'Critical',
        textClass: 'text-red-700',
        dotColor: '#DC2626',
        bgTint: 'bg-red-50',
      };
    case 'high':
      return {
        label: 'High',
        textClass: 'text-amber-700',
        dotColor: '#D97706',
        bgTint: 'bg-amber-50',
      };
    case 'medium':
      return {
        label: 'Medium',
        textClass: 'text-blue-700',
        dotColor: '#1D4ED8',
        bgTint: 'bg-blue-50',
      };
    case 'low':
      return {
        label: 'Low',
        textClass: 'text-slate-600',
        dotColor: '#64748B',
        bgTint: 'bg-slate-100',
      };
  }
}

export function taskStatusLabel(status: string): { label: string; textClass: string } {
  switch (status) {
    case 'pending':
      return { label: 'Pending Approval', textClass: 'text-amber-700' };
    case 'approved':
      return { label: 'Approved', textClass: 'text-blue-700' };
    case 'assigned':
      return { label: 'Assigned', textClass: 'text-indigo-700' };
    case 'in_progress':
      return { label: 'In Progress', textClass: 'text-sky-700' };
    case 'completed':
      return { label: 'Completed', textClass: 'text-green-700' };
    default:
      return { label: status, textClass: 'text-slate-600' };
  }
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}
