/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useState } from 'react';
import { Menu, Plus } from 'lucide-react';
import { NavSection } from './types';
import { useVolunteerOSStore } from './hooks/useVolunteerOSStore';
import { Sidebar } from './components/Sidebar';
import { Toast, ToastMessage } from './components/Toast';
import { DashboardView } from './components/DashboardView';
import { VolunteersView } from './components/VolunteersView';
import { RequestsView } from './components/RequestsView';
import { MatchingView } from './components/MatchingView';
import { MapView } from './components/MapView';
import { ResourcesView } from './components/ResourcesView';
import { TasksView } from './components/TasksView';
import { AdminPanelView } from './components/AdminPanelView';

const SECTION_META: Record<NavSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'Dashboard',
    subtitle: 'Active volunteers, help requests, assigned tasks, and supply readiness',
  },
  volunteers: {
    title: 'Volunteers',
    subtitle: 'Register responders with skills, district location, and availability',
  },
  requests: {
    title: 'Help Requests',
    subtitle: 'Intake, review, and track community requests with urgency and supply needs',
  },
  matching: {
    title: 'Smart Matching',
    subtitle: 'Compare recommended volunteers by skills, availability, distance, and workload',
  },
  map: {
    title: 'Coordination Map',
    subtitle: 'Interactive Metro Harbor overview of requests, depots, and active responders',
  },
  resources: {
    title: 'Resources',
    subtitle: 'Track food, water, blankets, and transport supplies across distribution hubs',
  },
  tasks: {
    title: 'Task Tracking',
    subtitle: 'Manage pending, approved, assigned, in-progress, and completed tasks',
  },
  admin: {
    title: 'Admin Panel',
    subtitle: 'Verify incoming requests and approve volunteer assignments',
  },
};

export default function App() {
  const store = useVolunteerOSStore();
  const { state } = store;

  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [focusedRequestId, setFocusedRequestId] = useState<string | undefined>(undefined);
  const [showNewRequestModal, setShowNewRequestModal] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback(
    (message: string, tone: 'success' | 'info' | 'error' = 'success') => {
      setToast({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, message, tone });
    },
    []
  );

  const dismissToast = useCallback(() => setToast(null), []);

  const navigateTo = (section: NavSection, requestId?: string) => {
    setActiveSection(section);
    setFocusedRequestId(requestId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openNewRequest = () => {
    setActiveSection('requests');
    setShowNewRequestModal(true);
  };

  const pendingAdminCount =
    state.tasks.filter((t) => t.status === 'pending').length +
    state.requests.filter((r) => r.verificationStatus === 'pending').length;

  const openRequestCount = state.requests.filter(
    (r) =>
      r.verificationStatus !== 'declined' &&
      (r.workflowStatus === 'open' || r.workflowStatus === 'proposal_pending')
  ).length;

  const meta = SECTION_META[activeSection];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        active={activeSection}
        onSelect={(s) => navigateTo(s)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        pendingAdminCount={pendingAdminCount}
        openRequestCount={openRequestCount}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual top bar */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate leading-tight">
                {meta.title}
              </h1>
              <p className="hidden md:block text-xs text-slate-500 truncate">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openNewRequest}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            New Request
          </button>
        </header>

        {/* Main workspace viewport */}
        <main className="flex-1 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeSection === 'overview' && (
            <DashboardView
              state={state}
              onNavigate={navigateTo}
              onOpenNewRequest={openNewRequest}
            />
          )}

          {activeSection === 'volunteers' && (
            <VolunteersView
              volunteers={state.volunteers}
              onRegister={(input) => {
                const vol = store.registerVolunteer(input);
                notify(`Registered ${vol.name} (${vol.id}).`);
              }}
              onUpdateAvailability={(id, avail) => {
                store.updateVolunteerAvailability(id, avail);
                notify('Volunteer availability updated.');
              }}
            />
          )}

          {activeSection === 'requests' && (
            <RequestsView
              requests={state.requests}
              showNewModal={showNewRequestModal}
              onSetShowNewModal={setShowNewRequestModal}
              onSubmitRequest={(input) => {
                const req = store.submitHelpRequest(input);
                notify(`Submitted ${req.id} for coordinator verification.`);
              }}
              onVerifyRequest={(id) => {
                store.verifyRequest(id);
                notify(`Verified request ${id}.`);
              }}
              onMatchRequest={(id) => navigateTo('matching', id)}
              onViewOnMap={(id) => navigateTo('map', id)}
            />
          )}

          {activeSection === 'matching' && (
            <MatchingView
              requests={state.requests}
              volunteers={state.volunteers}
              depots={state.depots}
              tasks={state.tasks}
              initialRequestId={focusedRequestId}
              onProposeAssignment={(input) => {
                const res = store.proposeAssignment(input);
                if (!res.ok) {
                  notify(res.error ?? 'Unable to propose assignment.', 'error');
                  return;
                }
                notify(
                  'Assignment proposal sent to Admin Panel for coordinator approval.',
                  'info'
                );
              }}
              onNavigate={(s) => navigateTo(s)}
            />
          )}

          {activeSection === 'map' && (
            <MapView
              requests={state.requests}
              depots={state.depots}
              volunteers={state.volunteers}
              tasks={state.tasks}
              initialRequestId={focusedRequestId}
              onVerifyRequest={(id) => {
                store.verifyRequest(id);
                notify(`Verified request ${id}.`);
              }}
              onMatchRequest={(id) => navigateTo('matching', id)}
              onNavigate={(s) => navigateTo(s)}
            />
          )}

          {activeSection === 'resources' && (
            <ResourcesView
              resources={state.resources}
              depots={state.depots}
              onAdjustStock={(id, delta, reason) => {
                const res = store.adjustResourceStock(id, delta, reason);
                if (!res.ok) {
                  notify(res.error ?? 'Unable to adjust stock.', 'error');
                  return;
                }
                notify(delta > 0 ? 'Stock increased.' : 'Stock adjusted.');
              }}
              onTransfer={(input) => {
                const res = store.transferResource(input);
                if (res.ok) {
                  notify(`Transferred ${input.quantity} ${input.category} units.`);
                }
                return res;
              }}
            />
          )}

          {activeSection === 'tasks' && (
            <TasksView
              tasks={state.tasks}
              volunteers={state.volunteers}
              requests={state.requests}
              depots={state.depots}
              onTransitionStatus={(id, next) => {
                const res = store.transitionTaskStatus(id, next);
                if (!res.ok) {
                  notify(res.error ?? 'Unable to update task status.', 'error');
                  return;
                }
                notify(`Task ${id} updated to ${next.replace('_', ' ')}.`);
              }}
              onUpdateNotes={(id, notes) => {
                store.updateTaskNotes(id, notes);
                notify('Coordinator note saved.');
              }}
              onNavigate={(s) => navigateTo(s)}
            />
          )}

          {activeSection === 'admin' && (
            <AdminPanelView
              requests={state.requests}
              tasks={state.tasks}
              volunteers={state.volunteers}
              depots={state.depots}
              auditLog={state.auditLog}
              onVerifyRequest={(id, note) => {
                store.verifyRequest(id, note);
                notify(`Verified request ${id}.`);
              }}
              onDeclineRequest={(id, reason) => {
                store.declineRequest(id, reason);
                notify(`Declined request ${id}.`, 'info');
              }}
              onUpdateUrgency={(id, urg) => {
                store.updateRequestUrgency(id, urg);
                notify(`Updated urgency for ${id}.`);
              }}
              onApproveProposal={(id, note) => {
                const res = store.approveProposal(id, note);
                if (!res.ok) {
                  notify(res.error ?? 'Unable to approve proposal.', 'error');
                  return;
                }
                notify(`Approved ${id} and reserved supplies from depot.`);
              }}
              onRejectProposal={(id, reason) => {
                store.rejectProposal(id, reason);
                notify(`Rejected proposal ${id}. Request returned to open queue.`, 'info');
              }}
              onResetDemoData={() => {
                store.resetDemoData();
                notify('Demo data restored to initial state.', 'info');
              }}
              onNavigate={navigateTo}
            />
          )}
        </main>
      </div>

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
