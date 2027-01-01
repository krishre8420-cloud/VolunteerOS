import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  AssignmentTask,
  HelpRequest,
  SupplyDepot,
  Volunteer,
} from '../types';
import { CITY_ZONES } from '../data/seedData';
import { urgencyMeta } from '../utils/matching';

export type MapPinSelection =
  | { kind: 'request'; id: string }
  | { kind: 'depot'; id: string }
  | { kind: 'volunteer'; id: string };

interface CityMapSvgProps {
  requests: HelpRequest[];
  depots: SupplyDepot[];
  volunteers: Volunteer[];
  tasks?: AssignmentTask[];
  showRequests?: boolean;
  showDepots?: boolean;
  showVolunteers?: boolean;
  showLinks?: boolean;
  selectedPin?: MapPinSelection | null;
  onSelectPin?: (pin: MapPinSelection) => void;
  focusRequestId?: string;
  candidateVolunteerIds?: string[];
  interactivePanZoom?: boolean;
  heightClass?: string;
  zoom?: number;
  onZoomChange?: (z: number) => void;
  pan?: { x: number; y: number };
  onPanChange?: (p: { x: number; y: number }) => void;
}

export function CityMapSvg({
  requests,
  depots,
  volunteers,
  tasks = [],
  showRequests = true,
  showDepots = true,
  showVolunteers = true,
  showLinks = true,
  selectedPin,
  onSelectPin,
  focusRequestId,
  candidateVolunteerIds = [],
  interactivePanZoom = false,
  heightClass = 'h-[520px]',
  zoom: controlledZoom,
  onZoomChange,
  pan: controlledPan,
  onPanChange,
}: CityMapSvgProps) {
  const [internalZoom, setInternalZoom] = useState(1);
  const [internalPan, setInternalPan] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const zoom = controlledZoom ?? internalZoom;
  const pan = controlledPan ?? internalPan;
  const setPan = onPanChange ?? setInternalPan;

  useEffect(() => {
    const el = svgRef.current;
    if (!el || !interactivePanZoom) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.15 : -0.15;
      if (onZoomChange) {
        onZoomChange(Math.max(0.8, Math.min(2.4, Math.round((zoom + delta) * 100) / 100)));
      } else {
        setInternalZoom((z) => Math.max(0.8, Math.min(2.4, Math.round((z + delta) * 100) / 100)));
      }
    };
    el.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => el.removeEventListener('wheel', onNativeWheel);
  }, [interactivePanZoom, zoom, onZoomChange]);

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (!interactivePanZoom || e.button !== 0) return;
    if ((e.target as Element).closest('[data-map-pin="true"]')) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, ox: pan.x, oy: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: Math.max(-360, Math.min(360, dragStartRef.current.ox + dx)),
      y: Math.max(-240, Math.min(240, dragStartRef.current.oy + dy)),
    });
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
    setIsDragging(false);
  };

  const focusRequest = focusRequestId
    ? requests.find((r) => r.id === focusRequestId)
    : undefined;

  const activeTasks = tasks.filter((t) => t.status !== 'completed');

  return (
    <div
      className={`relative w-full ${heightClass} bg-[#eef4fb] rounded-xl border border-slate-200 overflow-hidden select-none`}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 1000 640"
        className={`w-full h-full ${
          interactivePanZoom ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="img"
        aria-label="Simulated coordination map of Metro Harbor displaying help requests, supply depots, and volunteers"
      >
        <defs>
          <pattern id="minorGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="#dbe5f2"
              strokeWidth="0.8"
            />
          </pattern>
        </defs>

        <g
          transform={`translate(${500 + pan.x}, ${320 + pan.y}) scale(${zoom}) translate(-500, -320)`}
          style={{ transition: isDragging ? 'none' : 'transform 160ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        >
          {/* Base city land canvas */}
          <rect x="-250" y="-180" width="1500" height="1000" fill="#f1f5f9" />
          <rect x="0" y="0" width="1000" height="640" fill="url(#minorGrid)" />

          {/* Civic parks & greenbelts */}
          <path
            d="M 95 75 Q 190 55 245 120 L 210 185 Q 130 195 85 135 Z"
            fill="#e2efe7"
          />
          <path
            d="M 560 405 Q 645 385 710 420 L 675 555 Q 585 570 535 510 Z"
            fill="#e2efe7"
          />
          <ellipse cx="472" cy="118" rx="48" ry="30" fill="#e2efe7" />

          {/* Harbor channel & river */}
          <path
            d="M 1030 110 C 905 125, 865 205, 848 280 C 830 355, 765 375, 650 385 C 515 398, 420 380, 320 420 C 215 462, 130 530, -40 575 L -40 660 L 130 660 C 235 575, 315 515, 425 468 C 520 430, 625 438, 735 426 C 855 412, 912 370, 940 278 C 960 212, 995 190, 1050 180 Z"
            fill="#c7ddf5"
          />
          {/* Pier geometry on East Harbor */}
          <rect x="822" y="218" width="44" height="10" rx="2" fill="#e2e8f0" />
          <rect x="814" y="252" width="48" height="10" rx="2" fill="#e2e8f0" />
          <rect x="804" y="286" width="44" height="10" rx="2" fill="#e2e8f0" />

          {/* Secondary street grid */}
          <g stroke="#e2e8f0" strokeWidth="2.5" strokeLinecap="round">
            <line x1="60" y1="185" x2="900" y2="185" />
            <line x1="60" y1="335" x2="860" y2="335" />
            <line x1="120" y1="50" x2="120" y2="540" />
            <line x1="305" y1="45" x2="305" y2="560" />
            <line x1="610" y1="40" x2="610" y2="590" />
          </g>

          {/* Major arterial avenues & bridges */}
          <g stroke="#ffffff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M 40 268 L 835 268" />
            <path d="M 465 30 L 465 615" />
            <path d="M 195 45 L 195 520" />
            <path d="M 735 65 L 735 600" />
            <path d="M 110 120 Q 430 98 855 155" />
            <path d="M 135 495 Q 480 480 865 520" />
          </g>
          <g stroke="#cbd5e1" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray="6 7">
            <path d="M 40 268 L 835 268" />
            <path d="M 465 30 L 465 615" />
          </g>

          {/* Zone labels */}
          {CITY_ZONES.map((zone) => (
            <g key={zone.id} pointerEvents="none">
              <text
                x={zone.x}
                y={zone.y - 36}
                textAnchor="middle"
                className="fill-slate-500 font-display"
                style={{ fontSize: '12px', fontWeight: 600, letterSpacing: '0.02em' }}
              >
                {zone.name}
              </text>
            </g>
          ))}

          {/* Water label */}
          <text
            x="920"
            y="362"
            textAnchor="middle"
            className="fill-blue-700/50 font-sans"
            style={{ fontSize: '11px', fontWeight: 600, letterSpacing: '0.08em' }}
            transform="rotate(-62 920 362)"
          >
            HARBOR CHANNEL
          </text>

          {/* Active assignment link vectors */}
          {showLinks &&
            activeTasks.map((task) => {
              const req = requests.find((r) => r.id === task.requestId);
              const vol = volunteers.find((v) => v.id === task.volunteerId);
              if (!req || !vol) return null;
              return (
                <line
                  key={task.id}
                  x1={vol.x}
                  y1={vol.y}
                  x2={req.x}
                  y2={req.y}
                  stroke={task.status === 'pending' ? '#d97706' : '#1d4ed8'}
                  strokeWidth={task.status === 'pending' ? 1.8 : 2}
                  strokeDasharray={task.status === 'pending' ? '5 5' : undefined}
                  opacity="0.65"
                  pointerEvents="none"
                />
              );
            })}

          {/* Smart Matching radius & candidate lines */}
          {focusRequest && (
            <g pointerEvents="none">
              <circle
                cx={focusRequest.x}
                cy={focusRequest.y}
                r="130"
                fill="#1d4ed8"
                fillOpacity="0.06"
                stroke="#1d4ed8"
                strokeOpacity="0.3"
                strokeDasharray="6 6"
              />
              {candidateVolunteerIds.map((vid) => {
                const vol = volunteers.find((v) => v.id === vid);
                if (!vol) return null;
                return (
                  <line
                    key={`cand-${vid}`}
                    x1={focusRequest.x}
                    y1={focusRequest.y}
                    x2={vol.x}
                    y2={vol.y}
                    stroke="#1d4ed8"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    opacity="0.7"
                  />
                );
              })}
            </g>
          )}

          {/* Resource Depot markers (Squares) */}
          {showDepots &&
            depots.map((depot) => {
              const isSelected =
                selectedPin?.kind === 'depot' && selectedPin.id === depot.id;
              return (
                <g
                  key={depot.id}
                  data-map-pin="true"
                  transform={`translate(${depot.x}, ${depot.y})`}
                  onClick={() => onSelectPin?.({ kind: 'depot', id: depot.id })}
                  className={onSelectPin ? 'cursor-pointer' : ''}
                >
                  {isSelected && (
                    <rect
                      x="-18"
                      y="-18"
                      width="36"
                      height="36"
                      rx="8"
                      fill="none"
                      stroke="#0f172a"
                      strokeWidth="2.5"
                    />
                  )}
                  <rect
                    x="-12"
                    y="-12"
                    width="24"
                    height="24"
                    rx="5"
                    fill="#0f172a"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  {/* Simple warehouse roof icon */}
                  <path
                    d="M -5 4 L -5 -1 L 0 -5 L 5 -1 L 5 4 Z"
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                  <title>{`${depot.name} (Supply Depot)`}</title>
                </g>
              );
            })}

          {/* Volunteer markers (Teal/Blue Triangles) */}
          {showVolunteers &&
            volunteers.map((vol) => {
              const isSelected =
                selectedPin?.kind === 'volunteer' && selectedPin.id === vol.id;
              const isCandidate = candidateVolunteerIds.includes(vol.id);
              const fill =
                vol.availability === 'available'
                  ? '#15803d'
                  : vol.availability === 'busy'
                    ? '#1d4ed8'
                    : '#64748b';
              return (
                <g
                  key={vol.id}
                  data-map-pin="true"
                  transform={`translate(${vol.x}, ${vol.y})`}
                  onClick={() => onSelectPin?.({ kind: 'volunteer', id: vol.id })}
                  className={onSelectPin ? 'cursor-pointer' : ''}
                >
                  {(isSelected || isCandidate) && (
                    <circle
                      r={isSelected ? 17 : 15}
                      fill={isCandidate ? '#1d4ed8' : 'none'}
                      fillOpacity={isCandidate ? 0.14 : 0}
                      stroke={isSelected ? '#0f172a' : '#1d4ed8'}
                      strokeWidth="2"
                    />
                  )}
                  <polygon
                    points="0,-10 10,8 -10,8"
                    fill={fill}
                    stroke="#ffffff"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <title>{`${vol.name} (${vol.availability})`}</title>
                </g>
              );
            })}

          {/* Help Request markers (Diamond for Critical, Circle for High/Med/Low) */}
          {showRequests &&
            requests
              .filter(
                (r) =>
                  (r.workflowStatus !== 'completed' &&
                    r.verificationStatus !== 'declined') ||
                  (selectedPin?.kind === 'request' && selectedPin.id === r.id)
              )
              .map((req) => {
                const isSelected =
                  (selectedPin?.kind === 'request' && selectedPin.id === req.id) ||
                  focusRequestId === req.id;
                const meta = urgencyMeta(req.urgency);
                return (
                  <g
                    key={req.id}
                    data-map-pin="true"
                    transform={`translate(${req.x}, ${req.y})`}
                    onClick={() => onSelectPin?.({ kind: 'request', id: req.id })}
                    className={onSelectPin ? 'cursor-pointer' : ''}
                  >
                    {isSelected && (
                      <circle
                        r="19"
                        fill={meta.dotColor}
                        fillOpacity="0.16"
                        stroke={meta.dotColor}
                        strokeWidth="2"
                      />
                    )}
                    {req.urgency === 'critical' ? (
                      <polygon
                        points="0,-13 13,0 0,13 -13,0"
                        fill={meta.dotColor}
                        stroke="#ffffff"
                        strokeWidth="2.2"
                      />
                    ) : (
                      <circle
                        r="10"
                        fill={meta.dotColor}
                        stroke="#ffffff"
                        strokeWidth="2.2"
                      />
                    )}
                    <text
                      y="3.5"
                      textAnchor="middle"
                      fill="#ffffff"
                      style={{ fontSize: '9px', fontWeight: 700 }}
                      pointerEvents="none"
                    >
                      {req.urgency === 'critical' ? '!' : ''}
                    </text>
                    <title>{`${req.id}: ${req.title} (${meta.label})`}</title>
                  </g>
                );
              })}
        </g>
      </svg>

      {/* Clean legend inside bottom-left corner */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 py-2 rounded-lg bg-white/95 border border-slate-200 text-xs text-slate-700 shadow-xs">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <polygon points="6,0 12,6 6,12 0,6" fill="#DC2626" />
          </svg>
          Critical request
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
            <circle cx="5" cy="5" r="4.5" fill="#D97706" />
          </svg>
          Active request
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
            <rect x="1" y="1" width="10" height="10" rx="2" fill="#0F172A" />
          </svg>
          Supply depot
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
            <polygon points="6,1 11,10 1,10" fill="#15803D" />
          </svg>
          Volunteer
        </span>
      </div>
    </div>
  );
}
