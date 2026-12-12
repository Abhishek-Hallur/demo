import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, getApiErrorMessage, resolveAssetUrl } from '../api/client.js';
import { Badge, StopEtaBadge } from '../components/Badge.jsx';
import { Button } from '../components/Button.jsx';
import { Card } from '../components/Card.jsx';
import { ChangePasswordCard } from '../components/ChangePasswordCard.jsx';
import { FleetMap } from '../components/FleetMap.jsx';
import { Input, Select, Textarea } from '../components/FormFields.jsx';
import { Modal } from '../components/Modal.jsx';
import { ProfileAvatar } from '../components/ProfileAvatar.jsx';
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '../components/StateBlocks.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function DriverNavigationScreen() {
  const queryClient = useQueryClient();
  const [banner, setBanner] = useState('');
  const [actionError, setActionError] = useState('');
  const [delayModalOpen, setDelayModalOpen] = useState(false);
  const [delayMinutes, setDelayMinutes] = useState(10);
  const [delayReason, setDelayReason] = useState('');

  const trackingQuery = useQuery({
    queryKey: ['driver', 'live'],
    queryFn: async () => (await api.get('/tracking/live')).data.data,
    refetchInterval: 4000
  });

  const bus = trackingQuery.data?.buses?.[0] || null;
  const activeTrip = trackingQuery.data?.activeTrips?.[0] || null;
  const [gpsState, setGpsState] = useState({ status: 'idle', message: 'Location sharing starts when you start a route.' });
  const locationRequestInFlight = useRef(false);

  useEffect(() => {
    const isTripActive = activeTrip && ['in_progress', 'delayed'].includes(activeTrip.status);
    if (!isTripActive) {
      setGpsState({ status: 'idle', message: 'Location sharing starts when you start a route.' });
      return undefined;
    }
    if (!navigator.geolocation) {
      setGpsState({ status: 'error', message: 'This device does not support GPS location.' });
      return undefined;
    }
    if (!window.isSecureContext) {
      setGpsState({ status: 'error', message: 'GPS needs a secure website. Open SafeRoad using HTTPS.' });
      return undefined;
    }

    let mounted = true;
    setGpsState({ status: 'requesting', message: 'Allow location access to share the bus position.' });
    const sendDeviceLocation = () => {
      if (locationRequestInFlight.current) return;
      locationRequestInFlight.current = true;
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const coords = position.coords;
          try {
            await api.patch(`/trips/${activeTrip._id}/location`, {
              lat: coords.latitude,
              lng: coords.longitude,
              speedKmh: coords.speed == null ? null : Math.min(140, Math.max(0, coords.speed * 3.6)),
              heading: coords.heading == null ? null : coords.heading
            });
            if (mounted) setGpsState({ status: 'live', message: `Live location shared · ${new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` });
          } catch (error) {
            if (mounted) setGpsState({ status: 'error', message: getApiErrorMessage(error, 'Could not send GPS location. Check your internet and retry.') });
          } finally {
            locationRequestInFlight.current = false;
          }
        },
        (error) => {
          locationRequestInFlight.current = false;
          if (!mounted) return;
          const message = error.code === error.PERMISSION_DENIED
            ? 'Location permission is off. Allow location in your browser to share the bus position.'
            : error.code === error.POSITION_UNAVAILABLE
              ? 'Device GPS is not available. SafeRoad will try again.'
              : 'GPS took too long to respond. SafeRoad will try again.';
          setGpsState({ status: 'error', message });
        },
        { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
      );
    };

    sendDeviceLocation();
    const interval = window.setInterval(sendDeviceLocation, 5000);
    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [activeTrip?._id, activeTrip?.status]);

  const tripDetailQuery = useQuery({
    queryKey: ['trip', activeTrip?._id],
    enabled: Boolean(activeTrip?._id),
    queryFn: async () => (await api.get(`/trips/${activeTrip._id}`)).data.data,
    refetchInterval: 4000
  });

  const tripAction = useMutation({
    mutationFn: async (action) => api.post(`/trips/${activeTrip._id}/${action}`, {}),
    onSuccess: (_, action) => {
      setActionError('');
      queryClient.invalidateQueries({ queryKey: ['driver', 'live'] });
      queryClient.invalidateQueries({ queryKey: ['trip', activeTrip?._id] });
      if (action === 'start') setBanner('Route started.');
      if (action === 'complete') setBanner('Route completed.');
    },
    onError: (err) => setActionError(getApiErrorMessage(err, 'Could not update route'))
  });

  const delayMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      return api.patch(`/trips/${activeTrip._id}/delay`, {
        delayMinutes: Number(delayMinutes),
        delayReason
      });
    },
    onSuccess: () => {
      setActionError('');
      setDelayModalOpen(false);
      setDelayReason('');
      setBanner('Delay flagged and parents notified.');
      queryClient.invalidateQueries({ queryKey: ['driver', 'live'] });
      queryClient.invalidateQueries({ queryKey: ['trip', activeTrip?._id] });
    },
    onError: (err) => setActionError(getApiErrorMessage(err, 'Could not flag delay'))
  });

  const checkinMutation = useMutation({
    mutationFn: async ({ studentId, status }) =>
      api.patch(`/trips/${activeTrip._id}/checkins/${studentId}`, { status }),
    onSuccess: () => {
      setActionError('');
      setBanner('Student boarding status updated.');
      queryClient.invalidateQueries({ queryKey: ['trip', activeTrip?._id] });
    },
    onError: (err) => setActionError(getApiErrorMessage(err, 'Could not update check-in'))
  });

  if (trackingQuery.isLoading) return <LoadingState rows={3} label="Loading route navigation" />;
  if (trackingQuery.isError) {
    return <ErrorState message={getApiErrorMessage(trackingQuery.error)} onRetry={() => trackingQuery.refetch()} />;
  }

  const route = tripDetailQuery.data?.trip?.routeId || bus?.assignedRouteId || null;
  const stopEtas = tripDetailQuery.data?.stopEtas || [];
  const nextStop =
    stopEtas.find((s) => s.status === 'approaching') ||
    stopEtas.find((s) => s.status === 'upcoming') ||
    route?.stops?.[0] ||
    null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="screen-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="screen-title">Navigation</h1>
          <p className="screen-subtitle">
            {route ? `${route.name} (${route.code})` : 'No route assigned'}
            {bus ? ` · Bus ${bus.busNumber}` : ''}
          </p>
        </div>
        {activeTrip ? <Badge status={activeTrip.status} /> : null}
      </div>

      <SuccessBanner message={banner} onDismiss={() => setBanner('')} />
      {actionError ? <ErrorState title="Navigation error" message={actionError} /> : null}
      {tripDetailQuery.isError ? (
        <ErrorState
          title="Trip details could not be refreshed"
          message={getApiErrorMessage(tripDetailQuery.error)}
          onRetry={() => tripDetailQuery.refetch()}
        />
      ) : null}

      {!bus && !activeTrip ? (
        <EmptyState
          title="No route assigned"
          description="Ask your school transport office to assign your bus, route, and trip. You do not need a student ID."
        />
      ) : (
        <>
          <Card style={{ display: 'flex', alignItems: 'center', gap: 10 }} role="status" aria-live="polite">
            <MapPin size={18} color={gpsState.status === 'live' ? 'var(--emerald-ink)' : gpsState.status === 'error' ? 'var(--danger-ink)' : 'var(--text-muted)'} aria-hidden="true" />
            <div>
              <strong style={{ display: 'block', fontSize: '0.9rem' }}>
                {gpsState.status === 'live' ? 'GPS is sharing' : gpsState.status === 'error' ? 'GPS needs attention' : 'GPS status'}
              </strong>
              <span style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>{gpsState.message}</span>
            </div>
          </Card>
          {/* Next Stop Card */}
          <Card tone="primary" className="card-hero" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--primary-ink)' }}>Next stop</div>
                <div
                  style={{
                    fontSize: '1.5rem',
                    fontWeight: 700,
                    lineHeight: 1.2,
                    letterSpacing: '-0.02em',
                    color: 'var(--text-primary)',
                    marginTop: 4
                  }}
                >
                  {nextStop ? `#${nextStop.order} · ${nextStop.name}` : 'All stops completed'}
                </div>
                {nextStop?.address ? (
                  <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                    {nextStop.address}
                  </div>
                ) : null}
              </div>

              {nextStop?.etaMinutes !== undefined ? (
                <div
                  className="mono"
                  style={{ fontSize: '1.25rem', fontWeight: 600, lineHeight: 1.2, color: 'var(--primary-ink)', textAlign: 'right' }}
                >
                  {nextStop.etaMinutes} min ETA
                </div>
              ) : null}
            </div>

            {activeTrip ? (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {activeTrip.status === 'scheduled' ? (
                  <Button size="lg" loading={tripAction.isPending} onClick={() => tripAction.mutate('start')}>
                    Start route
                  </Button>
                ) : null}
                {['in_progress', 'delayed'].includes(activeTrip.status) ? (
                  <>
                    <Button
                      size="lg"
                      variant="secondary"
                      loading={tripAction.isPending}
                      onClick={() => tripAction.mutate('complete')}
                    >
                      Finish route
                    </Button>
                    <Button
                      size="lg"
                      variant="danger"
                      onClick={() => setDelayModalOpen(true)}
                    >
                      <Clock size={16} aria-hidden="true" />
                      <span>Flag delay</span>
                    </Button>
                  </>
                ) : null}
              </div>
            ) : null}
          </Card>

          <Card style={{ padding: 12 }}>
            <FleetMap
              buses={bus ? [{ ...bus, isDelayed: activeTrip?.status === 'delayed' }] : []}
              route={route}
              stopEtas={stopEtas}
              highlightStopIds={nextStop?.stopId ? [String(nextStop.stopId)] : []}
              height="320px"
            />
          </Card>

          {tripDetailQuery.data?.trip?.studentCheckins?.length ? (
            <Card>
              <h2 style={{ margin: '0 0 12px' }}>Student boarding manifest</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {tripDetailQuery.data.trip.studentCheckins.map((entry) => {
                  const st = entry.studentId;
                  const studentId = st?._id || entry.studentId;
                  return (
                    <div
                      key={String(studentId)}
                      style={{
                        padding: 12,
                        borderRadius: 'var(--radius-control)',
                        backgroundColor: 'var(--bg-low)',
                        border: 'var(--border-hairline)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600 }}>{st?.fullName || 'Student'}</span>
                          {st?.grade ? (
                            <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {st.grade}
                            </span>
                          ) : null}
                          <Badge status={entry.status} />
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        <Button
                          size="sm"
                          variant={entry.status === 'picked_up' ? 'primary' : 'secondary'}
                          disabled={checkinMutation.isPending}
                          onClick={() => checkinMutation.mutate({ studentId, status: 'picked_up' })}
                        >
                          Picked up
                        </Button>
                        <Button
                          size="sm"
                          variant={entry.status === 'dropped_off' ? 'primary' : 'secondary'}
                          disabled={checkinMutation.isPending}
                          onClick={() => checkinMutation.mutate({ studentId, status: 'dropped_off' })}
                        >
                          Dropped off
                        </Button>
                        <Button
                          size="sm"
                          variant={entry.status === 'absent' ? 'danger' : 'ghost'}
                          disabled={checkinMutation.isPending}
                          onClick={() => checkinMutation.mutate({ studentId, status: 'absent' })}
                        >
                          Absent
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : null}

          {route?.stops?.length ? (
            <Card>
              <h2 style={{ margin: '0 0 12px' }}>Route stops</h2>
              <div className="stop-timeline">
                {route.stops.map((stop) => {
                  const eta = stopEtas.find((s) => String(s.stopId) === String(stop._id));
                  const isNext = nextStop && String(nextStop.stopId || nextStop._id) === String(stop._id);
                  return (
                    <div key={stop._id} className={`stop-timeline-item ${isNext ? 'is-highlighted' : ''}`}>
                      <div>
                        <span className="mono" style={{ fontWeight: 600, marginRight: 8 }}>#{stop.order}</span>
                        <span style={{ fontWeight: 500 }}>{stop.name}</span>
                        {stop.address ? (
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{stop.address}</div>
                        ) : null}
                      </div>
                      {eta ? (
                        <StopEtaBadge status={eta.status} etaMinutes={eta.etaMinutes} />
                      ) : (
                        <Badge tone="soft">+{stop.scheduledOffsetMinutes}m</Badge>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ) : null}
        </>
      )}

      <Modal
        isOpen={delayModalOpen}
        title="Flag trip delay"
        subtitle="Parents on this route and school admins will be notified immediately."
        onClose={() => setDelayModalOpen(false)}
      >
        <form onSubmit={delayMutation.mutate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input
            label="Estimated delay (minutes)"
            type="number"
            min={1}
            max={180}
            required
            value={delayMinutes}
            onChange={(e) => setDelayMinutes(e.target.value)}
          />
          <Textarea
            label="Delay reason"
            placeholder="e.g. Heavy traffic near Pine & 6th Ave"
            rows={3}
            required
            value={delayReason}
            onChange={(e) => setDelayReason(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button variant="ghost" onClick={() => setDelayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={delayMutation.isPending}>
              Send delay alert
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function DriverIssuesScreen() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [severity, setSeverity] = useState('medium');
  const [category, setCategory] = useState('delay');
  const [locationLabel, setLocationLabel] = useState('');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [banner, setBanner] = useState('');
  const [formError, setFormError] = useState('');

  const incidentsQuery = useQuery({
    queryKey: ['driver', 'issues'],
    queryFn: async () => (await api.get('/incidents', { params: { limit: 20 } })).data.data
  });

  const trackingQuery = useQuery({
    queryKey: ['driver', 'live'],
    queryFn: async () => (await api.get('/tracking/live')).data.data
  });
  const busId = trackingQuery.data?.buses?.[0]?._id;

  const submitMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      setFormError('');
      setBanner('');
      const fd = new FormData();
      fd.append('title', title);
      fd.append('severity', severity);
      fd.append('category', category);
      fd.append('description', description);
      if (locationLabel) fd.append('locationLabel', locationLabel);
      if (busId) fd.append('busId', busId);
      if (attachment) fd.append('attachment', attachment);
      return api.post('/incidents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    },
    onSuccess: () => {
      setTitle('');
      setLocationLabel('');
      setDescription('');
      setAttachment(null);
      setBanner('Issue reported to the school admin.');
      queryClient.invalidateQueries({ queryKey: ['driver', 'issues'] });
    },
    onError: (err) => setFormError(getApiErrorMessage(err, 'Could not report issue'))
  });

  const issues = incidentsQuery.data || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="screen-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="screen-title">Issues</h1>
          <p className="screen-subtitle">Report a vehicle, route, or delay problem to the school admin</p>
        </div>
      </div>

      <SuccessBanner message={banner} onDismiss={() => setBanner('')} />
      {formError ? <ErrorState title="Could not send report" message={formError} /> : null}

      <Card>
        <h2 style={{ margin: '0 0 12px' }}>New issue report</h2>
        <form onSubmit={submitMutation.mutate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input
            label="Problem summary"
            placeholder="e.g. Heavy roadwork near Oak & 4th"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div className="grid-2">
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="delay">Traffic / Delay</option>
              <option value="breakdown">Mechanical / Breakdown</option>
              <option value="safety">Safety</option>
              <option value="other">Other</option>
            </Select>
            <div className="field-group">
              <Select label="Severity" value={severity} onChange={(e) => setSeverity(e.target.value)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </Select>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Choose High or Critical for safety risks or breakdowns stopping the bus.
              </span>
            </div>
          </div>
          <Input
            label="Location (optional)"
            placeholder="e.g. Oak St & 4th Ave"
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
          />
          <Textarea
            label="Details"
            placeholder="Include stop name, road conditions, or bus details"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
          <div className="field-group">
            <label htmlFor="driver-issue-photo" className="field-label">
              Photo attachment (optional)
            </label>
            <input
              id="driver-issue-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="field-control"
              onChange={(e) => setAttachment(e.target.files?.[0] || null)}
            />
          </div>
          <Button type="submit" loading={submitMutation.isPending} style={{ alignSelf: 'flex-start' }}>
            Send report
          </Button>
        </form>
      </Card>

      <Card>
        <h2 style={{ margin: '0 0 12px' }}>Reported issues</h2>
        {incidentsQuery.isLoading ? (
          <LoadingState rows={2} label="Loading reported issues" />
        ) : incidentsQuery.isError ? (
          <ErrorState
            title="Could not load reported issues"
            message={getApiErrorMessage(incidentsQuery.error)}
            onRetry={() => incidentsQuery.refetch()}
          />
        ) : issues.length === 0 ? (
          <p style={{ margin: 0, maxWidth: '65ch', color: 'var(--text-secondary)' }}>No issues reported yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {issues.map((item) => (
              <div
                key={item._id}
                style={{
                  padding: 12,
                  borderRadius: 'var(--radius-control)',
                  backgroundColor: 'var(--bg-low)',
                  border: 'var(--border-hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {item.title}
                  </h3>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {item.severity ? <Badge status={item.severity} /> : null}
                    <Badge status={item.status} />
                  </div>
                </div>
                <p style={{ margin: 0, maxWidth: '65ch', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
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
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export function DriverProfileScreen() {
  const { user, refreshProfile } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [banner, setBanner] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
  }, [user]);

  const saveMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      setErrorMsg('');
      setBanner('');
      return api.patch('/auth/me', { name, phone });
    },
    onSuccess: async () => {
      await refreshProfile();
      setBanner('Driver profile updated.');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err, 'Could not update profile'))
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="screen-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="screen-title">Profile</h1>
          <p className="screen-subtitle">View and edit your driver contact details</p>
        </div>
      </div>

      <SuccessBanner message={banner} onDismiss={() => setBanner('')} />
      {errorMsg ? <ErrorState title="Update failed" message={errorMsg} /> : null}

      <Card>
        <h2 style={{ margin: '0 0 14px' }}>Driver account</h2>
        <div style={{ paddingBottom: 16, marginBottom: 16, borderBottom: 'var(--border-hairline)' }}>
          <ProfileAvatar user={user} size="lg" editable onUpdated={refreshProfile} />
        </div>
        <form onSubmit={saveMutation.mutate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
          <div>
            <Input label="Email" value={user?.email || ''} disabled />
            <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Managed by your school admin. Contact them to change your email.
            </p>
          </div>
          <Input label="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          {user?.driverMeta?.licenseNumber ? (
            <div>
              <Input label="License number" value={user.driverMeta.licenseNumber} disabled />
              <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Managed by your school admin. Contact them if your license details change.
              </p>
            </div>
          ) : null}
          <Button type="submit" loading={saveMutation.isPending} style={{ alignSelf: 'flex-start' }}>
            Save profile
          </Button>
        </form>
      </Card>

      <ChangePasswordCard />
    </div>
  );
}
