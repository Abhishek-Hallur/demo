import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api, getApiErrorMessage, resolveAssetUrl } from '../api/client.js';
import { Badge, StopEtaBadge } from '../components/Badge.jsx';
import { Button } from '../components/Button.jsx';
import { Card } from '../components/Card.jsx';
import { ChangePasswordCard } from '../components/ChangePasswordCard.jsx';
import { FleetMap } from '../components/FleetMap.jsx';
import { Input, Select, Textarea } from '../components/FormFields.jsx';
import { ProfileAvatar } from '../components/ProfileAvatar.jsx';
import { EmptyState, ErrorState, LoadingState, SuccessBanner } from '../components/StateBlocks.jsx';
import { useAuth } from '../context/AuthContext.jsx';

function getChildLocationLabel(checkinStatus) {
  if (checkinStatus === 'picked_up') {
    return { label: 'On the bus', tone: 'green', dot: 'green' };
  }
  if (checkinStatus === 'dropped_off') {
    return { label: 'At drop-off', tone: 'primary', dot: 'green' };
  }
  if (checkinStatus === 'absent') {
    return { label: 'Absent', tone: 'danger', dot: 'red' };
  }
  return { label: 'Waiting for pickup', tone: 'amber', dot: 'amber' };
}

export function ParentLocationScreen() {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const overviewQuery = useQuery({
    queryKey: ['parent', 'overview'],
    queryFn: async () => (await api.get('/parent/overview')).data.data,
    refetchInterval: 4000
  });

  if (overviewQuery.isLoading) return <LoadingState rows={3} label="Loading child location" />;
  if (overviewQuery.isError) {
    return <ErrorState message={getApiErrorMessage(overviewQuery.error)} onRetry={() => overviewQuery.refetch()} />;
  }

  const children = overviewQuery.data?.children || [];
  if (children.length === 0) {
    return (
      <EmptyState
        title="No child linked yet"
        description="Ask your school admin to link your child to your account."
      />
    );
  }

  const active = children[selectedIndex] || children[0];
  const locState = getChildLocationLabel(active.todayCheckin?.status);
  const stopIds = [String(active.student.pickupStopId || ''), String(active.student.dropoffStopId || '')].filter(Boolean);
  const etaText = active.etaToChildStop && active.etaToChildStop.etaMinutes != null
    ? active.etaToChildStop.status === 'passed'
      ? 'Stop passed'
      : `${active.etaToChildStop.etaMinutes} min ETA`
    : active.activeTrip ? 'Waiting for GPS' : 'No active trip';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="screen-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="screen-title">Live location</h1>
          <p className="screen-subtitle">{active.student.fullName} · {active.student.grade}</p>
        </div>

        {children.length > 1 ? (
          <div className="segmented-bar" role="group" aria-label="Select child">
            {children.map((item, idx) => (
              <button
                key={item.student._id}
                type="button"
                aria-pressed={idx === selectedIndex}
                className={`segmented-tab ${idx === selectedIndex ? 'active' : ''}`}
                onClick={() => setSelectedIndex(idx)}
              >
                {item.student.fullName}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Child Status Card */}
      <Card
        tone="primary"
        className="card-hero"
        style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}
      >
        <div>
          <div style={{ fontSize: '0.75rem', color: 'var(--primary-ink)', fontWeight: 600 }}>Current status</div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '1.25rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              marginTop: 4
            }}
          >
            <span aria-hidden="true" className={`status-dot status-dot-${locState.dot}`} />
            <span>{locState.label}</span>
          </div>
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginTop: 4 }}>
            {active.bus?.busNumber ? `Bus ${active.bus.busNumber}` : 'No bus assigned'}
            {active.route?.name ? ` · ${active.route.name}` : ''}
          </div>
        </div>

        <div style={{ textAlign: 'right' }}>
          <div
            className="mono"
            style={{ fontSize: '1.5rem', fontWeight: 600, lineHeight: 1.2, color: 'var(--primary-ink)' }}
          >
            {etaText}
          </div>
        </div>
      </Card>

      {/* Map */}
      <Card style={{ padding: 12 }}>
        <FleetMap
          buses={
            active.bus
              ? [
                  {
                    ...active.bus,
                    currentLocation: active.activeTrip?.currentLocation || active.bus.currentLocation,
                    isDelayed: active.activeTrip?.status === 'delayed'
                  }
                ]
              : []
          }
          route={active.route}
          stopEtas={active.stopEtas}
          highlightStopIds={stopIds}
          height="320px"
        />
      </Card>

      {/* Stops List */}
      {active.stopEtas?.length ? (
        <Card>
          <h2 style={{ margin: '0 0 12px' }}>Route stops</h2>
          <div className="stop-timeline">
            {active.stopEtas.map((stop) => {
              const isMine =
                String(stop.stopId) === String(active.student.pickupStopId) ||
                String(stop.stopId) === String(active.student.dropoffStopId);
              return (
                <div key={stop.stopId} className={`stop-timeline-item ${isMine ? 'is-highlighted' : ''}`}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="mono" style={{ fontWeight: 600 }}>#{stop.order}</span>
                    <span style={{ fontWeight: 500 }}>{stop.name}</span>
                    {isMine ? <Badge tone="primary">Your stop</Badge> : null}
                  </div>
                  <StopEtaBadge status={stop.status} etaMinutes={stop.etaMinutes} />
                </div>
              );
            })}
          </div>
        </Card>
      ) : null}
    </div>
  );
}

export function ParentComplaintsScreen() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('safety');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [banner, setBanner] = useState('');
  const [formError, setFormError] = useState('');

  const incidentsQuery = useQuery({
    queryKey: ['parent', 'complaints'],
    queryFn: async () => (await api.get('/incidents', { params: { limit: 20 } })).data.data
  });

  const submitMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      setFormError('');
      setBanner('');
      const fd = new FormData();
      fd.append('title', title);
      fd.append('category', category);
      fd.append('severity', 'medium');
      fd.append('description', description);
      if (attachment) fd.append('attachment', attachment);
      return api.post('/incidents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
    },
    onSuccess: () => {
      setTitle('');
      setDescription('');
      setAttachment(null);
      setBanner('Complaint sent to the school admin.');
      queryClient.invalidateQueries({ queryKey: ['parent', 'complaints'] });
    },
    onError: (err) => setFormError(getApiErrorMessage(err, 'Could not send complaint'))
  });

  const complaints = incidentsQuery.data || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="screen-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="screen-title">Complaints</h1>
          <p className="screen-subtitle">Report a concern or check responses from the school admin</p>
        </div>
      </div>

      <SuccessBanner message={banner} onDismiss={() => setBanner('')} />
      {formError ? <ErrorState title="Could not send complaint" message={formError} /> : null}

      <Card>
        <h2 style={{ margin: '0 0 12px' }}>New complaint</h2>
        <form onSubmit={submitMutation.mutate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input
            label="Subject"
            placeholder="e.g. Bus arrived 15 minutes late"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="delay">Delay</option>
            <option value="safety">Safety</option>
            <option value="behavior">Driver or student behavior</option>
            <option value="other">Other</option>
          </Select>
          <Textarea
            label="Details"
            placeholder="Include the bus number, stop, and time if relevant"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
          <div className="field-group">
            <label htmlFor="parent-complaint-photo" className="field-label">
              Photo attachment (optional)
            </label>
            <input
              id="parent-complaint-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="field-control"
              onChange={(e) => setAttachment(e.target.files?.[0] || null)}
            />
          </div>
          <Button type="submit" loading={submitMutation.isPending} style={{ alignSelf: 'flex-start' }}>
            Send complaint
          </Button>
        </form>
      </Card>

      <Card>
        <h2 style={{ margin: '0 0 12px' }}>Your complaints</h2>
        {incidentsQuery.isLoading ? (
          <LoadingState rows={2} label="Loading complaints" />
        ) : incidentsQuery.isError ? (
          <ErrorState
            title="Could not load your complaints"
            message={getApiErrorMessage(incidentsQuery.error)}
            onRetry={() => incidentsQuery.refetch()}
          />
        ) : complaints.length === 0 ? (
          <p style={{ margin: 0, maxWidth: '65ch', color: 'var(--text-secondary)' }}>
            You haven&apos;t sent any complaints yet. If something comes up on a route, use the form above to let the school admin know.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {complaints.map((item) => (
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
                  <Badge status={item.status} />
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

export function ParentProfileScreen() {
  const { user, refreshProfile } = useAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [banner, setBanner] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const overviewQuery = useQuery({
    queryKey: ['parent', 'overview'],
    queryFn: async () => (await api.get('/parent/overview')).data.data
  });

  const children = overviewQuery.data?.children || [];
  const [childEdits, setChildEdits] = useState({});

  useEffect(() => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
  }, [user]);

  useEffect(() => {
    const initial = {};
    for (const c of children) {
      initial[c.student._id] = {
        fullName: c.student.fullName || '',
        grade: c.student.grade || '',
        emergencyName: c.student.emergencyContact?.name || '',
        emergencyPhone: c.student.emergencyContact?.phone || '',
        emergencyRelation: c.student.emergencyContact?.relation || 'Parent'
      };
    }
    setChildEdits(initial);
  }, [overviewQuery.data]);

  const saveParentMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      setErrorMsg('');
      setBanner('');
      return api.patch('/auth/me', { name, phone });
    },
    onSuccess: async () => {
      await refreshProfile();
      setBanner('Your profile details were updated.');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err, 'Could not update profile'))
  });

  const saveChildMutation = useMutation({
    mutationFn: async (studentId) => {
      setErrorMsg('');
      setBanner('');
      const vals = childEdits[studentId];
      return api.patch(`/parent/children/${studentId}`, {
        fullName: vals.fullName,
        grade: vals.grade,
        emergencyContact: {
          name: vals.emergencyName,
          phone: vals.emergencyPhone,
          relation: vals.emergencyRelation
        }
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['parent', 'overview'] });
      setBanner('Child details were updated.');
    },
    onError: (err) => setErrorMsg(getApiErrorMessage(err, 'Could not update child details'))
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="screen-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="screen-title">Profile</h1>
          <p className="screen-subtitle">View and edit your details and your child&apos;s basic information</p>
        </div>
      </div>

      <SuccessBanner message={banner} onDismiss={() => setBanner('')} />
      {errorMsg ? <ErrorState title="Update failed" message={errorMsg} /> : null}

      <Card>
        <h2 style={{ margin: '0 0 14px' }}>Parent account</h2>
        <div style={{ paddingBottom: 16, marginBottom: 16, borderBottom: 'var(--border-hairline)' }}>
          <ProfileAvatar user={user} size="lg" editable onUpdated={refreshProfile} />
        </div>
        <form onSubmit={saveParentMutation.mutate} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <Input label="Full name" value={name} onChange={(e) => setName(e.target.value)} required />
          <div>
            <Input label="Email" value={user?.email || ''} disabled />
            <p style={{ margin: '4px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Contact your school admin to change your account email.
            </p>
          </div>
          <Input label="Phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          <Button type="submit" loading={saveParentMutation.isPending} style={{ alignSelf: 'flex-start' }}>
            Save my details
          </Button>
        </form>
      </Card>

      {children.map(({ student }) => {
        const vals = childEdits[student._id] || {
          fullName: student.fullName || '',
          grade: student.grade || '',
          emergencyName: student.emergencyContact?.name || '',
          emergencyPhone: student.emergencyContact?.phone || '',
          emergencyRelation: student.emergencyContact?.relation || 'Parent'
        };
        const updateField = (field, value) =>
          setChildEdits((prev) => ({
            ...prev,
            [student._id]: { ...vals, [field]: value }
          }));

        return (
          <Card key={student._id}>
            <h2 style={{ margin: '0 0 12px' }}>
              Child details · ID {student.studentCode}
            </h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <Input
                label="Child's full name"
                value={vals.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
              />
              <Input
                label="Grade"
                value={vals.grade}
                onChange={(e) => updateField('grade', e.target.value)}
              />
              <div className="grid-2">
                <Input
                  label="Emergency contact name"
                  value={vals.emergencyName}
                  onChange={(e) => updateField('emergencyName', e.target.value)}
                />
                <Input
                  label="Emergency contact phone"
                  value={vals.emergencyPhone}
                  onChange={(e) => updateField('emergencyPhone', e.target.value)}
                />
              </div>
              <Button
                variant="secondary"
                loading={saveChildMutation.isPending}
                onClick={() => saveChildMutation.mutate(student._id)}
                style={{ alignSelf: 'flex-start' }}
              >
                Save child details
              </Button>
            </div>
          </Card>
        );
      })}

      <ChangePasswordCard />
    </div>
  );
}
