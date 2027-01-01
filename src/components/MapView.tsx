import { useEffect, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import {
  AssignmentTask,
  HelpRequest,
  NavSection,
  SupplyDepot,
  Volunteer,
} from '../types';
import { ZONE_BY_ID } from '../data/seedData';
import { urgencyMeta } from '../utils/matching';
import { Avatar } from './Avatar';
import { CityMapSvg, MapPinSelection } from './CityMapSvg';

interface MapViewProps {
  requests: HelpRequest[];
  depots: SupplyDepot[];
  volunteers: Volunteer[];
  tasks: AssignmentTask[];
  initialRequestId?: string;
  onVerifyRequest: (requestId: string) => void;
  onMatchRequest: (requestId: string) => void;
  onNavigate: (section: NavSection) => void;
}

export function MapView({
  requests,
  depots,
  volunteers,
  tasks,
  initialRequestId,
  onVerifyRequest,
  onMatchRequest,
  onNavigate,
}: MapViewProps) {
  const [showRequests, setShowRequests] = useState(true);
  const [showDepots, setShowDepots] = useState(true);
  const [showVolunteers, setShowVolunteers] = useState(true);
  const [showLinks, setShowLinks] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const defaultReq =
    requests.find(
      (r) =>
        r.workflowStatus !== 'completed' &&
        r.verificationStatus !== 'declined'
    ) ?? requests[0];
  const [selectedPin, setSelectedPin] = useState<MapPinSelection | null>(
    initialRequestId
      ? { kind: 'request', id: initialRequestId }
      : defaultReq
        ? { kind: 'request', id: defaultReq.id }
        : null
  );

  useEffect(() => {
    if (initialRequestId) {
      setSelectedPin({ kind: 'request', id: initialRequestId });
      setShowRequests(true);
    }
  }, [initialRequestId]);

  const selectedRequest =
    selectedPin?.kind === 'request'
      ? requests.find((r) => r.id === selectedPin.id)
      : undefined;
  const selectedDepot =
    selectedPin?.kind === 'depot'
      ? depots.find((d) => d.id === selectedPin.id)
      : undefined;
  const selectedVolunteer =
    selectedPin?.kind === 'volunteer'
      ? volunteers.find((v) => v.id === selectedPin.id)
      : undefined;

  return (
    <div className="space-y-4">
      {/* Controls bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={showRequests}
              onChange={(e) => setShowRequests(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Help requests (
            {
              requests.filter(
                (r) =>
                  r.workflowStatus !== 'completed' &&
                  r.verificationStatus !== 'declined'
              ).length
            }
            )
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={showDepots}
              onChange={(e) => setShowDepots(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Supply depots ({depots.length})
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={showVolunteers}
              onChange={(e) => setShowVolunteers(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Volunteers ({volunteers.length})
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={showLinks}
              onChange={(e) => setShowLinks(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            Active assignment lines
          </label>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, Math.round((z - 0.2) * 100) / 100))}
            aria-label="Zoom out"
            className="p-2 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="w-12 text-center font-mono text-xs text-slate-600 tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Math.round((z + 0.2) * 100) / 100))}
            aria-label="Zoom in"
            className="p-2 text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            aria-label="Reset map view"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg ml-1 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Map + Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8">
          <CityMapSvg
            requests={requests}
            depots={depots}
            volunteers={volunteers}
            tasks={tasks}
            showRequests={showRequests}
            showDepots={showDepots}
            showVolunteers={showVolunteers}
            showLinks={showLinks}
            selectedPin={selectedPin}
            onSelectPin={setSelectedPin}
            interactivePanZoom
            zoom={zoom}
            onZoomChange={setZoom}
            pan={pan}
            onPanChange={setPan}
            heightClass="h-[460px] xl:h-[580px]"
          />
          <p className="mt-2 text-xs text-slate-500">
            Simulated Metro Harbor district map. Drag to pan, scroll or use controls to zoom, and click any marker to inspect details.
          </p>
        </div>

        {/* Side inspector */}
        <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 pb-3 border-b border-slate-200">
            Location inspector
          </h2>

          {!selectedRequest && !selectedDepot && !selectedVolunteer && (
            <p className="text-sm text-slate-500 py-8 text-center">
              Select a request, supply depot, or volunteer pin on the map to view details and actions.
            </p>
          )}

          {selectedRequest && (
            <div className="space-y-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono text-slate-700">{selectedRequest.id}</span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-semibold ${urgencyMeta(selectedRequest.urgency).textClass}`}>
                    {urgencyMeta(selectedRequest.urgency).label} urgency
                  </span>
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900">
                  {selectedRequest.title}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedRequest.addressLabel} · {ZONE_BY_ID[selectedRequest.zoneId]?.name}
                </p>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">
                {selectedRequest.description}
              </p>

              <dl className="grid grid-cols-2 gap-3 py-3 border-y border-slate-200 text-xs">
                <div>
                  <dt className="text-slate-500">Requester</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {selectedRequest.requesterName}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">People affected</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                    {selectedRequest.peopleAffected}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Food / Water</dt>
                  <dd className="mt-0.5 font-mono text-slate-800 tabular-nums">
                    {selectedRequest.resources.food} / {selectedRequest.resources.water}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Blankets / Transport</dt>
                  <dd className="mt-0.5 font-mono text-slate-800 tabular-nums">
                    {selectedRequest.resources.blankets} / {selectedRequest.resources.transport}
                  </dd>
                </div>
              </dl>

              <div>
                <p className="text-xs text-slate-500">Required skills</p>
                <p className="mt-1 text-xs font-medium text-slate-800">
                  {selectedRequest.requiredSkills.join(' · ')}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {selectedRequest.verificationStatus === 'pending' && (
                  <button
                    type="button"
                    onClick={() => onVerifyRequest(selectedRequest.id)}
                    className="flex-1 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
                  >
                    Verify Request
                  </button>
                )}
                {selectedRequest.verificationStatus === 'verified' &&
                  selectedRequest.workflowStatus !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => onMatchRequest(selectedRequest.id)}
                      className="flex-1 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap"
                    >
                      Find Volunteer Match
                    </button>
                  )}
              </div>
            </div>
          )}

          {selectedDepot && (
            <div className="space-y-4">
              <div>
                <p className="text-xs font-mono text-slate-500">{selectedDepot.id} · Supply Depot</p>
                <h3 className="mt-1 text-base font-semibold text-slate-900">
                  {selectedDepot.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedDepot.addressLabel} · {ZONE_BY_ID[selectedDepot.zoneId]?.name}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-3 py-3 border-y border-slate-200 text-xs">
                <div>
                  <dt className="text-slate-500">Food packs</dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {selectedDepot.inventory.food}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Water cases</dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {selectedDepot.inventory.water}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Blankets</dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {selectedDepot.inventory.blankets}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Transport vehicles</dt>
                  <dd className="mt-0.5 font-mono text-base font-semibold text-slate-900 tabular-nums">
                    {selectedDepot.inventory.transport}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-slate-600">
                Lead: {selectedDepot.manager} · Hours: {selectedDepot.hours}
              </p>

              <button
                type="button"
                onClick={() => onNavigate('resources')}
                className="w-full px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
              >
                Manage Depot Inventory
              </button>
            </div>
          )}

          {selectedVolunteer && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar
                  name={selectedVolunteer.name}
                  src={selectedVolunteer.avatarUrl}
                  size="md"
                />
                <div>
                  <p className="text-xs font-mono text-slate-500">{selectedVolunteer.id}</p>
                  <h3 className="text-base font-semibold text-slate-900">
                    {selectedVolunteer.name}
                  </h3>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 py-3 border-y border-slate-200 text-xs">
                <div>
                  <dt className="text-slate-500">Availability</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900 capitalize">
                    {selectedVolunteer.availability}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Workload</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                    {selectedVolunteer.activeTasks} / {selectedVolunteer.maxTasks} tasks
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">District</dt>
                  <dd className="mt-0.5 text-slate-800">
                    {ZONE_BY_ID[selectedVolunteer.zoneId]?.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Vehicle</dt>
                  <dd className="mt-0.5 text-slate-800">
                    {selectedVolunteer.hasVehicle ? 'Available' : 'None listed'}
                  </dd>
                </div>
              </dl>

              <div>
                <p className="text-xs text-slate-500">Skills</p>
                <p className="mt-1 text-xs font-medium text-slate-800">
                  {selectedVolunteer.skills.join(' · ')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('volunteers')}
                className="w-full px-3.5 py-2 text-xs font-semibold text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg"
              >
                Open Volunteer Directory
              </button>
            </div>
          )}

          {/* Quick Jump list */}
          <div className="pt-4 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-500 mb-2">
              Quick jump to active requests
            </p>
            <ul className="space-y-1 max-h-44 overflow-y-auto">
              {requests
                .filter(
                  (r) =>
                    r.workflowStatus !== 'completed' &&
                    r.verificationStatus !== 'declined'
                )
                .map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedPin({ kind: 'request', id: r.id })}
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs transition-colors flex items-center justify-between gap-2 ${
                        selectedPin?.kind === 'request' && selectedPin.id === r.id
                          ? 'bg-blue-50 text-blue-800 font-semibold'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span className="truncate">{r.title}</span>
                      <span
                        className={`shrink-0 font-medium ${urgencyMeta(r.urgency).textClass}`}
                      >
                        {urgencyMeta(r.urgency).label}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
