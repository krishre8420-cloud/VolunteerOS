import {
  LayoutDashboard,
  Users,
  HandHeart,
  GitMerge,
  MapPin,
  Package,
  ClipboardCheck,
  ShieldCheck,
  X,
} from 'lucide-react';
import { NavSection } from '../types';
import { COORDINATOR_PROFILE } from '../data/seedData';
import { Avatar } from './Avatar';

interface SidebarProps {
  active: NavSection;
  onSelect: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  pendingAdminCount: number;
  openRequestCount: number;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'volunteers', label: 'Volunteers', icon: Users },
  { id: 'requests', label: 'Help Requests', icon: HandHeart },
  { id: 'matching', label: 'Smart Matching', icon: GitMerge },
  { id: 'map', label: 'Coordination Map', icon: MapPin },
  { id: 'resources', label: 'Resources', icon: Package },
  { id: 'tasks', label: 'Task Tracking', icon: ClipboardCheck },
  { id: 'admin', label: 'Admin Panel', icon: ShieldCheck },
];

export function Sidebar({
  active,
  onSelect,
  mobileOpen,
  onCloseMobile,
  pendingAdminCount,
  openRequestCount,
}: SidebarProps) {
  const handlePick = (id: NavSection) => {
    onSelect(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[256px]">
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => handlePick('overview')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <span className="h-8 w-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 21s-7-4.5-7-10a7 7 0 0 1 14 0c0 5.5-7 10-7 10z" />
              <circle cx="12" cy="11" r="2.2" />
            </svg>
          </span>
          <span className="font-display text-[17px] font-bold tracking-tight text-slate-900">
            VolunteerOS
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id;
          const rightCount =
            id === 'admin'
              ? pendingAdminCount
              : id === 'requests'
                ? openRequestCount
                : 0;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handlePick(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{label}</span>
              </span>
              {rightCount > 0 && (
                <span
                  className={`text-xs font-mono tabular-nums shrink-0 ${
                    id === 'admin'
                      ? 'text-amber-700 font-semibold'
                      : isActive
                        ? 'text-blue-700'
                        : 'text-slate-500'
                  }`}
                >
                  {rightCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 shrink-0">
        <div className="flex items-center gap-3">
          <Avatar
            name={COORDINATOR_PROFILE.name}
            src={COORDINATOR_PROFILE.avatarUrl}
            size="md"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 truncate">
              {COORDINATOR_PROFILE.name}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {COORDINATOR_PROFILE.role}
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
