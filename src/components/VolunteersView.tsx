import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { AvailabilityStatus, Skill, Volunteer } from '../types';
import { ALL_SKILLS, CITY_ZONES, ZONE_BY_ID } from '../data/seedData';
import { Avatar } from './Avatar';
import { Modal } from './Modal';

interface VolunteersViewProps {
  volunteers: Volunteer[];
  onRegister: (input: {
    name: string;
    email: string;
    phone: string;
    skills: Skill[];
    zoneId: string;
    availability: AvailabilityStatus;
    hasVehicle: boolean;
    maxTasks: number;
    notes?: string;
  }) => void;
  onUpdateAvailability: (volunteerId: string, availability: AvailabilityStatus) => void;
}

const AVAIL_LABEL: Record<AvailabilityStatus, { label: string; className: string }> = {
  available: { label: 'Available', className: 'text-green-700' },
  busy: { label: 'On Task', className: 'text-blue-700' },
  offline: { label: 'Offline', className: 'text-slate-500' },
};

export function VolunteersView({
  volunteers,
  onRegister,
  onUpdateAvailability,
}: VolunteersViewProps) {
  const [search, setSearch] = useState('');
  const [availFilter, setAvailFilter] = useState<'all' | AvailabilityStatus>('all');
  const [skillFilter, setSkillFilter] = useState<'all' | Skill>('all');
  const [showRegister, setShowRegister] = useState(false);
  const [selectedVolunteerId, setSelectedVolunteerId] = useState<string | null>(null);
  const selectedVolunteer = selectedVolunteerId
    ? volunteers.find((v) => v.id === selectedVolunteerId) ?? null
    : null;

  // Registration form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [zoneId, setZoneId] = useState('downtown');
  const [availability, setAvailability] = useState<AvailabilityStatus>('available');
  const [skills, setSkills] = useState<Skill[]>(['Food Delivery']);
  const [hasVehicle, setHasVehicle] = useState(false);
  const [maxTasks, setMaxTasks] = useState(3);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return volunteers.filter((v) => {
      if (availFilter !== 'all' && v.availability !== availFilter) return false;
      if (skillFilter !== 'all' && !v.skills.includes(skillFilter)) return false;
      if (!q) return true;
      const zoneName = ZONE_BY_ID[v.zoneId]?.name ?? '';
      return (
        v.name.toLowerCase().includes(q) ||
        v.id.toLowerCase().includes(q) ||
        zoneName.toLowerCase().includes(q) ||
        v.skills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [volunteers, search, availFilter, skillFilter]);

  const toggleSkill = (s: Skill) => {
    setSkills((prev) =>
      prev.includes(s) ? prev.filter((item) => item !== s) : [...prev, s]
    );
  };

  const resetForm = () => {
    setName('');
    setEmail('');
    setPhone('');
    setZoneId('downtown');
    setAvailability('available');
    setSkills(['Food Delivery']);
    setHasVehicle(false);
    setMaxTasks(3);
    setNotes('');
    setFormError('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setFormError('Please provide the volunteer’s full name and email address.');
      return;
    }
    if (skills.length === 0) {
      setFormError('Select at least one skill so Smart Matching can recommend them.');
      return;
    }
    onRegister({
      name,
      email,
      phone: phone || '(555) 000-0100',
      skills,
      zoneId,
      availability,
      hasVehicle,
      maxTasks,
      notes,
    });
    resetForm();
    setShowRegister(false);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <div className="relative flex-1 max-w-sm">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, skill, or district..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
            />
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
            role="tablist"
            aria-label="Filter volunteers by availability"
          >
            {(['all', 'available', 'busy', 'offline'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setAvailFilter(opt)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  availFilter === opt
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt === 'all' ? 'All' : AVAIL_LABEL[opt].label}
              </button>
            ))}
          </div>

          <select
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value as 'all' | Skill)}
            aria-label="Filter by skill"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">All skills</option>
            {ALL_SKILLS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowRegister(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Register Volunteer
        </button>
      </div>

      {/* Directory table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No volunteers match your filters</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search or register a new responder.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setAvailFilter('all');
                setSkillFilter('all');
              }}
              className="mt-4 px-4 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-5">Volunteer</th>
                  <th className="py-3 px-4">Skills</th>
                  <th className="py-3 px-4">District</th>
                  <th className="py-3 px-4">Availability</th>
                  <th className="py-3 px-4 text-right">Workload</th>
                  <th className="py-3 px-4 text-right">Completed</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((vol) => {
                  const zone = ZONE_BY_ID[vol.zoneId];
                  return (
                    <tr key={vol.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <Avatar name={vol.name} src={vol.avatarUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {vol.name}
                            </p>
                            <p className="text-xs text-slate-500 font-mono truncate">
                              {vol.id}
                              {vol.hasVehicle ? ' · Vehicle' : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 max-w-[260px]">
                        {vol.skills.join(' · ')}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 whitespace-nowrap">
                        {zone?.name ?? vol.zoneId}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          value={vol.availability}
                          aria-label={`Availability for ${vol.name}`}
                          onChange={(e) =>
                            onUpdateAvailability(
                              vol.id,
                              e.target.value as AvailabilityStatus
                            )
                          }
                          className={`text-xs font-semibold bg-transparent border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-600 ${AVAIL_LABEL[vol.availability].className}`}
                        >
                          <option value="available">Available</option>
                          <option value="busy">On Task</option>
                          <option value="offline">Offline</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {vol.activeTasks} / {vol.maxTasks}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {vol.completedTasks}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedVolunteerId(vol.id)}
                          className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Registration modal */}
      <Modal
        open={showRegister}
        onClose={() => {
          setShowRegister(false);
          setFormError('');
        }}
        title="Register new volunteer"
        description="Add a volunteer’s skills, district, and availability to include them in Smart Matching and the Coordination Map."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Full name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Jordan Rivera"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Email address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.org"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Phone number</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(555) 123-4567"
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Home district</span>
              <select
                value={zoneId}
                onChange={(e) => setZoneId(e.target.value)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {CITY_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-slate-700">Availability</span>
              <select
                value={availability}
                onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="available">Available</option>
                <option value="busy">On Task</option>
                <option value="offline">Offline</option>
              </select>
            </label>
          </div>

          <div>
            <span className="text-xs font-medium text-slate-700 block mb-2">
              Skills &amp; capabilities
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ALL_SKILLS.map((s) => {
                const checked = skills.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggleSkill(s)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors ${
                      checked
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hasVehicle}
                onChange={(e) => setHasVehicle(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Has vehicle available for deliveries
            </label>
            <label className="flex items-center justify-between gap-3 text-sm text-slate-700">
              <span className="text-xs font-medium">Max concurrent tasks</span>
              <input
                type="number"
                min={1}
                max={6}
                value={maxTasks}
                onChange={(e) => setMaxTasks(Number(e.target.value) || 1)}
                className="w-20 px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-700">Notes (optional)</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Languages spoken, certifications, shift preferences..."
              className="mt-1 w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </label>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowRegister(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
            >
              Save Volunteer
            </button>
          </div>
        </form>
      </Modal>

      {/* Volunteer detail modal */}
      <Modal
        open={Boolean(selectedVolunteer)}
        onClose={() => setSelectedVolunteerId(null)}
        title={selectedVolunteer?.name ?? 'Volunteer details'}
        description={
          selectedVolunteer
            ? `${selectedVolunteer.id} · Joined ${selectedVolunteer.joinedDate}`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {selectedVolunteer && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar
                name={selectedVolunteer.name}
                src={selectedVolunteer.avatarUrl}
                size="lg"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {selectedVolunteer.name}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {selectedVolunteer.email} · {selectedVolunteer.phone}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {ZONE_BY_ID[selectedVolunteer.zoneId]?.name} ·{' '}
                  <span
                    className={`font-semibold ${
                      AVAIL_LABEL[selectedVolunteer.availability].className
                    }`}
                  >
                    {AVAIL_LABEL[selectedVolunteer.availability].label}
                  </span>
                </p>
              </div>
            </div>

            <dl className="grid grid-cols-3 gap-4 border-y border-slate-200 py-4 text-center">
              <div>
                <dt className="text-xs text-slate-500">Active tasks</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {selectedVolunteer.activeTasks} / {selectedVolunteer.maxTasks}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Completed</dt>
                <dd className="mt-1 font-mono text-lg font-semibold text-slate-900 tabular-nums">
                  {selectedVolunteer.completedTasks}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Transport</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {selectedVolunteer.hasVehicle ? 'Own vehicle' : 'On foot'}
                </dd>
              </div>
            </dl>

            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Skills</h3>
              <p className="text-sm text-slate-800">
                {selectedVolunteer.skills.join(' · ')}
              </p>
            </div>

            {selectedVolunteer.notes && (
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                  Coordinator notes
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {selectedVolunteer.notes}
                </p>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedVolunteerId(null)}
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
