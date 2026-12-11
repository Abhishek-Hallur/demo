import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { api, getApiErrorMessage, resolveAssetUrl } from '../api/client.js';
import { Badge } from '../components/Badge.jsx';
import { Button } from '../components/Button.jsx';
import { Card, StatCard } from '../components/Card.jsx';
import { FleetMap } from '../components/FleetMap.jsx';
import { Input, Select, Textarea } from '../components/FormFields.jsx';
import { Modal } from '../components/Modal.jsx';
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '../components/StateBlocks.jsx';
import { useDebounce } from '../hooks/useDebounce.js';

export function AdminBusesScreen() {
  const [selectedBusId, setSelectedBusId] = useState(null);

  const trackingQuery = useQuery({
    queryKey: ['admin', 'buses-live'],
    queryFn: async () => (await api.get('/tracking/live')).data.data,
    refetchInterval: 8000
  });

  if (trackingQuery.isLoading) return <LoadingState rows={3} label="Loading bus locations" />;
  if (trackingQuery.isError) {
    return <ErrorState message={getApiErrorMessage(trackingQuery.error)} onRetry={() => trackingQuery.refetch()} />;
  }

  const buses = trackingQuery.data?.buses || [];
  const activeTrips = trackingQuery.data?.activeTrips || [];
  const enrichedBuses = buses.map((b) => {
    const trip = activeTrips.find((t) => String(t.busId?._id || t.busId) === String(b._id));
    return { ...b, activeTrip: trip || null, isDelayed: trip?.status === 'delayed' };
  });

  const selectedBus = enrichedBuses.find((b) => String(b._id) === String(selectedBusId)) || null;
  const routes = [];
  const seen = new Set();
  for (const b of enrichedBuses) {
    if (b.assignedRouteId?._id && !seen.has(String(b.assignedRouteId._id))) {
      seen.add(String(b.assignedRouteId._id));
      routes.push(b.assignedRouteId);
    }
  }

  const totalBuses = enrichedBuses.length;
  const activeCount = enrichedBuses.filter(
    (b) => b.activeTrip?.status === 'in_progress' || (!b.activeTrip && b.status === 'active')
  ).length;
  const delayedCount = enrichedBuses.filter((b) => b.isDelayed).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="screen-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="screen-title">Bus locations</h1>
          <p className="screen-subtitle">Real-time position of every bus across routes</p>
        </div>
        <Badge tone="primary">{totalBuses === 1 ? '1 bus' : `${totalBuses} buses`}</Badge>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
        <StatCard
          label="Total buses"
          value={totalBuses}
          hint={totalBuses === 1 ? '1 bus registered' : `${totalBuses} buses registered`}
        />
        <StatCard
          label="In transit"
          value={activeCount}
          dotTone="green"
          valueTone="green"
          hint={activeCount === 1 ? '1 bus on route' : `${activeCount} buses on route`}
        />
        <StatCard
          label="Delayed"
          value={delayedCount}
          dotTone={delayedCount > 0 ? 'red' : undefined}
          valueTone={delayedCount > 0 ? 'danger' : undefined}
          tone={delayedCount > 0 ? 'danger' : 'default'}
          hint={
            delayedCount === 0
              ? 'All routes on schedule'
              : delayedCount === 1
                ? '1 bus delayed'
                : `${delayedCount} buses delayed`
          }
        />
      </div>

      <Card style={{ padding: 12 }}>
        <FleetMap
          buses={enrichedBuses}
          route={selectedBus?.assignedRouteId || null}
          routes={routes}
          selectedBusId={selectedBusId}
          height="340px"
          onSelectBus={(bus) => setSelectedBusId(bus._id)}
        />
      </Card>

      {enrichedBuses.length === 0 ? (
        <EmptyState title="No buses found" description="No buses are registered yet." />
      ) : (
        <div className="grid-2">
          {enrichedBuses.map((bus) => {
            const isSelected = String(selectedBusId) === String(bus._id);
            const speed = Math.round((bus.activeTrip?.currentLocation || bus.currentLocation)?.speedKmh ?? 0);
            return (
              <button
                key={bus._id}
                type="button"
                onClick={() => setSelectedBusId(isSelected ? null : bus._id)}
                className={`card card-interactive ${isSelected ? 'card-primary' : ''}`}
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                  borderLeft: isSelected ? '3px solid var(--primary)' : undefined
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="mono" style={{ fontWeight: 600, fontSize: '0.95rem' }}>{bus.busNumber}</span>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)' }}>
                      {bus.assignedRouteId?.name || 'No route'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                    Driver: {bus.driverId?.name || 'Unassigned'} · {speed} km/h
                  </div>
                </div>
                <Badge status={bus.telemetryStatus || bus.status} />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function resolveStudentLocation(student, activeTrips) {
  const trip = activeTrips.find(
    (t) => String(t.routeId?._id || t.routeId) === String(student.routeId?._id || student.routeId)
  );
  const checkin = trip?.studentCheckins?.find(
    (c) => String(c.studentId?._id || c.studentId) === String(student._id)
  );
  const status = checkin?.status || 'pending';
  const busNumber = trip?.busId?.busNumber || null;

  if (status === 'picked_up') {
    return { status: 'picked_up', label: busNumber ? `On bus ${busNumber}` : 'On the bus', tone: 'green', dot: 'green' };
  }
  if (status === 'dropped_off') {
    return { status: 'dropped_off', label: 'At drop-off', tone: 'primary', dot: 'green' };
  }
  if (status === 'absent') {
    return { status: 'absent', label: 'Absent', tone: 'danger', dot: 'red' };
  }
  return { status: 'pending', label: 'Waiting for pickup', tone: 'amber', dot: 'amber' };
}

export function AdminStudentsScreen() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const studentsQuery = useQuery({
    queryKey: ['admin', 'students', debouncedSearch],
    queryFn: async () =>
      (await api.get('/students', { params: { limit: 50, search: debouncedSearch || undefined } })).data.data
  });

  const trackingQuery = useQuery({
    queryKey: ['admin', 'buses-live'],
    queryFn: async () => (await api.get('/tracking/live')).data.data,
    refetchInterval: 8000
  });

  if (studentsQuery.isLoading) return <LoadingState rows={3} label="Loading student boarding" />;
  if (studentsQuery.isError) {
    return <ErrorState message={getApiErrorMessage(studentsQuery.error)} onRetry={() => studentsQuery.refetch()} />;
  }

  const students = studentsQuery.data || [];
  const activeTrips = trackingQuery.data?.activeTrips || [];
  const studentsWithStatus = students.map((student) => ({
    student,
    loc: resolveStudentLocation(student, activeTrips)
  }));
  const filteredStudents = statusFilter
    ? studentsWithStatus.filter(({ loc }) => loc.status === statusFilter)
    : studentsWithStatus;

  const emptyTitle =
    students.length === 0 && !debouncedSearch
      ? 'No students enrolled'
      : 'No matching students';
  const emptyDescription =
    students.length === 0 && !debouncedSearch
      ? 'No students are enrolled yet.'
      : debouncedSearch && statusFilter
        ? 'Try clearing your search or choosing another boarding status.'
        : debouncedSearch
          ? 'No students match that name, code, or grade.'
          : 'No students currently have this boarding status.';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="screen-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="screen-title">Student boarding</h1>
          <p className="screen-subtitle">Current boarding status and route for every child</p>
        </div>
        <Badge tone="primary">
          {filteredStudents.length === 1 ? '1 student' : `${filteredStudents.length} students`}
        </Badge>
      </div>

      {trackingQuery.isError ? (
        <ErrorState
          title="Live boarding status is unavailable"
          message={getApiErrorMessage(trackingQuery.error)}
          onRetry={() => trackingQuery.refetch()}
        />
      ) : null}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: '1 1 260px' }}>
          <Input
            aria-label="Search students"
            leadingIcon={Search}
            placeholder="Search by student name, code, or grade"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="segmented-bar" role="group" aria-label="Filter students by boarding status">
          {[
            { value: '', label: 'All' },
            { value: 'pending', label: 'Waiting for pickup' },
            { value: 'picked_up', label: 'On bus' },
            { value: 'dropped_off', label: 'At drop-off' },
            { value: 'absent', label: 'Absent' }
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={statusFilter === tab.value}
              className={`segmented-tab ${statusFilter === tab.value ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredStudents.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filteredStudents.map(({ student, loc }) => {
            const pickupStop = student.routeId?.stops?.find(
              (s) => String(s._id) === String(student.pickupStopId)
            );
            const isAbsent = loc.status === 'absent';
            return (
              <Card
                key={student._id}
                tone={isAbsent ? 'danger' : 'default'}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                  borderLeft: isAbsent ? '3px solid var(--danger)' : undefined
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {student.fullName}
                    </h3>
                    <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {student.grade}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                    {student.routeId?.name || 'No route assigned'}
                    {pickupStop ? ` · Pickup: ${pickupStop.name}` : ''}
                  </div>
                </div>
                <Badge tone={loc.tone} dot={loc.dot}>{loc.label}</Badge>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function formatReporterRole(role) {
  if (!role) return '';
  const normalized = String(role).toLowerCase();
  if (normalized === 'admin' || normalized === 'manager') return 'Admin';
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

export function AdminIssuesScreen() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [resolveTarget, setResolveTarget] = useState(null);
  const [nextStatus, setNextStatus] = useState('resolved');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [banner, setBanner] = useState('');
  const [actionError, setActionError] = useState('');

  const incidentsQuery = useQuery({
    queryKey: ['admin', 'issues', statusFilter],
    queryFn: async () =>
      (await api.get('/incidents', { params: { limit: 30, status: statusFilter || undefined } })).data.data
  });

  const updateMutation = useMutation({
    mutationFn: async () =>
      api.patch(`/incidents/${resolveTarget._id}/status`, {
        status: nextStatus,
        resolutionNotes
      }),
    onSuccess: () => {
      setActionError('');
      setResolveTarget(null);
      setResolutionNotes('');
      setBanner('Issue status updated.');
      queryClient.invalidateQueries({ queryKey: ['admin', 'issues'] });
    },
    onError: (err) => setActionError(getApiErrorMessage(err, 'Could not update issue'))
  });

  if (incidentsQuery.isLoading) return <LoadingState rows={3} label="Loading reported issues" />;
  if (incidentsQuery.isError) {
    return <ErrorState message={getApiErrorMessage(incidentsQuery.error)} onRetry={() => incidentsQuery.refetch()} />;
  }

  const issues = incidentsQuery.data || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="screen-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="screen-title">Issues</h1>
          <p className="screen-subtitle">Review and resolve reports from parents and drivers</p>
        </div>

        <div className="segmented-bar" role="group" aria-label="Filter issues by status">
          {[
            { value: '', label: 'All' },
            { value: 'open', label: 'Open' },
            { value: 'investigating', label: 'Investigating' },
            { value: 'resolved', label: 'Resolved' }
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={statusFilter === tab.value}
              className={`segmented-tab ${statusFilter === tab.value ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <SuccessBanner message={banner} onDismiss={() => setBanner('')} />

      {issues.length === 0 ? (
        <EmptyState
          title={statusFilter ? 'No matching issues' : 'No issues reported'}
          description={
            statusFilter
              ? `There are no ${statusFilter} issues right now.`
              : 'No issues have been reported by parents or drivers yet.'
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {issues.map((item) => {
            const reporterRole = formatReporterRole(item.reportedBy?.role);
            const isUrgentOpen = item.status === 'open' && (item.severity === 'critical' || item.severity === 'high');
            return (
              <Card
                key={item._id}
                tone={isUrgentOpen ? 'danger' : 'default'}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  borderLeft: isUrgentOpen ? '3px solid var(--danger)' : undefined
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {item.title}
                    </h3>
                    <div style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                      Reported by {item.reportedBy?.name || 'User'}
                      {reporterRole ? ` (${reporterRole})` : ''}
                      {item.busId?.busNumber ? ` · Bus ${item.busId.busNumber}` : ''}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {item.severity ? <Badge status={item.severity} /> : null}
                    <Badge status={item.status} />
                  </div>
                </div>

                <p style={{ margin: 0, maxWidth: '65ch', fontSize: '0.875rem', color: 'var(--text-primary)' }}>
                  {item.description}
                </p>

                {item.attachmentUrl ? (
                  <a
                    href={resolveAssetUrl(item.attachmentUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-action-link"
                    style={{ fontSize: '0.8125rem' }}
                  >
                    View attached photo
                  </a>
                ) : null}

                {item.resolutionNotes ? (
                  <div style={{ fontSize: '0.8125rem', color: 'var(--primary-ink)', fontWeight: 500 }}>
                    Admin response: {item.resolutionNotes}
                  </div>
                ) : null}

                {item.status !== 'resolved' ? (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      paddingTop: 8,
                      borderTop: 'var(--border-hairline)'
                    }}
                  >
                    <Button
                      size="sm"
                      onClick={() => {
                        setActionError('');
                        setNextStatus('resolved');
                        setResolutionNotes(item.resolutionNotes || '');
                        setResolveTarget(item);
                      }}
                    >
                      Update issue status
                    </Button>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={Boolean(resolveTarget)}
        title="Update issue status"
        subtitle={resolveTarget?.title}
        onClose={() => setResolveTarget(null)}
      >
        {actionError ? <ErrorState title="Could not update issue" message={actionError} /> : null}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Select label="Status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
            <option value="investigating">Investigating</option>
            <option value="resolved">Resolved</option>
          </Select>
          <Textarea
            label="Resolution notes"
            placeholder="Write a note for the reporter"
            rows={3}
            value={resolutionNotes}
            onChange={(e) => setResolutionNotes(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="ghost" onClick={() => setResolveTarget(null)}>Cancel</Button>
            <Button loading={updateMutation.isPending} onClick={() => updateMutation.mutate()}>
              Save status
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
