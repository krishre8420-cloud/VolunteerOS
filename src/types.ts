export type NavSection =
  | 'overview'
  | 'volunteers'
  | 'requests'
  | 'matching'
  | 'map'
  | 'resources'
  | 'tasks'
  | 'admin';

export type Skill =
  | 'Medical Aid'
  | 'First Aid'
  | 'Food Delivery'
  | 'Water Distribution'
  | 'Logistics & Driving'
  | 'Shelter Support'
  | 'Elder Care'
  | 'Translation';

export type AvailabilityStatus = 'available' | 'busy' | 'offline';

export type UrgencyLevel = 'critical' | 'high' | 'medium' | 'low';

export type RequestVerificationStatus = 'pending' | 'verified' | 'declined';

export type RequestWorkflowStatus =
  | 'open'
  | 'proposal_pending'
  | 'assigned'
  | 'in_progress'
  | 'completed';

export type TaskStatus =
  | 'pending'
  | 'approved'
  | 'assigned'
  | 'in_progress'
  | 'completed';

export type ResourceCategory = 'food' | 'water' | 'blankets' | 'transport';

export interface CityZone {
  id: string;
  name: string;
  x: number; // 0..1000 normalized map coordinate
  y: number; // 0..640 normalized map coordinate
  description: string;
}

export interface ResourceNeeds {
  food: number;
  water: number;
  blankets: number;
  transport: number;
}

export interface Volunteer {
  id: string;
  name: string;
  email: string;
  phone: string;
  skills: Skill[];
  zoneId: string;
  x: number;
  y: number;
  availability: AvailabilityStatus;
  hasVehicle: boolean;
  maxTasks: number;
  activeTasks: number;
  completedTasks: number;
  joinedDate: string;
  avatarUrl?: string;
  notes?: string;
}

export interface HelpRequest {
  id: string;
  title: string;
  description: string;
  requesterName: string;
  contact: string;
  zoneId: string;
  addressLabel: string;
  x: number;
  y: number;
  urgency: UrgencyLevel;
  requiredSkills: Skill[];
  resources: ResourceNeeds;
  verificationStatus: RequestVerificationStatus;
  workflowStatus: RequestWorkflowStatus;
  createdAt: string;
  verifiedBy?: string;
  verifiedAt?: string;
  coordinatorNote?: string;
  peopleAffected: number;
}

export interface SupplyDepot {
  id: string;
  name: string;
  zoneId: string;
  addressLabel: string;
  x: number;
  y: number;
  manager: string;
  hours: string;
  inventory: ResourceNeeds;
}

export interface ResourceItem {
  id: string;
  category: ResourceCategory;
  name: string;
  unit: string;
  depotId: string;
  stock: number;
  reserved: number;
  reorderThreshold: number;
  lastRestocked: string;
}

export interface TaskTimelineEntry {
  timestamp: string;
  actor: string;
  action: string;
}

export interface AssignmentTask {
  id: string;
  requestId: string;
  volunteerId: string;
  depotId: string;
  title: string;
  status: TaskStatus;
  urgency: UrgencyLevel;
  allocatedResources: ResourceNeeds;
  matchScore: number;
  distanceKm: number;
  proposedBy: string;
  approvedBy?: string;
  createdAt: string;
  updatedAt: string;
  coordinatorNotes: string;
  timeline: TaskTimelineEntry[];
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  category: 'verification' | 'assignment' | 'task' | 'resource' | 'volunteer' | 'request';
  summary: string;
  detail?: string;
}

export interface MatchScoreBreakdown {
  volunteer: Volunteer;
  totalScore: number;
  skillScore: number;
  availabilityScore: number;
  distanceScore: number;
  workloadScore: number;
  matchedSkills: Skill[];
  missingSkills: Skill[];
  distanceKm: number;
  hasCapacity: boolean;
  reasons: string[];
}

export interface VolunteerOSState {
  volunteers: Volunteer[];
  requests: HelpRequest[];
  depots: SupplyDepot[];
  resources: ResourceItem[];
  tasks: AssignmentTask[];
  auditLog: AuditLogEntry[];
}
