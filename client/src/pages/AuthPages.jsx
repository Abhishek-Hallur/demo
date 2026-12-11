import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Bell, Bus, CheckCircle2, Lock, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { api, applyApiErrorsToForm, getApiErrorMessage } from '../api/client.js';
import { Button } from '../components/Button.jsx';
import { Input, Select } from '../components/FormFields.jsx';
import { getHomeRouteForRole } from '../components/ProtectedRoute.jsx';
import { ErrorState, SuccessBanner } from '../components/StateBlocks.jsx';
import { ThemeToggle } from '../components/ThemeToggle.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required')
});

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().trim().regex(/^(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}$/, 'Enter a 10-digit Indian mobile number'),
  applicantType: z.enum(['school_parent', 'college_student']),
  studentCode: z.string().trim().min(2, 'Enter the school or college-issued ID').max(24),
  relationshipToStudent: z.string().trim().optional(),
  consent: z.literal(true, { errorMap: () => ({ message: 'Consent is required to continue' }) }),
  password: z
    .string()
    .min(8, 'Minimum 8 characters')
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[a-z]/, 'Include at least one lowercase letter')
    .regex(/[0-9]/, 'Include at least one number')
}).superRefine((data, ctx) => {
  if (data.applicantType === 'school_parent' && (data.relationshipToStudent || '').trim().length < 2) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['relationshipToStudent'], message: 'Enter your relationship to the student' });
  }
});

const DEMO_ROLES = [
  { label: 'Parent', email: 'claire.parent@saferoad.edu', dotColor: '#0f766e' },
  { label: 'Driver', email: 'marcus.driver@saferoad.edu', dotColor: '#c2410c' },
  { label: 'Admin', email: 'admin@saferoad.edu', dotColor: '#1e40af' }
];

function MinimalAuthShell({ title, subtitle, children }) {
  return (
    <div className="auth-minimal-screen">
      <header className="auth-experience__topbar">
        <Link to="/" className="role-brand" aria-label="SafeRoad home">
          <span className="role-brand-mark" aria-hidden="true"><Bus size={18} strokeWidth={1.8} /></span>
          <span className="font-display auth-experience__brand">SafeRoad</span>
          <span className="auth-experience__brand-note">School bus service</span>
        </Link>
        <div className="auth-experience__top-actions">
          <Link to="/" className="auth-experience__back-link">
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Back to website</span>
          </Link>
          <ThemeToggle showLabel />
        </div>
      </header>

      <main className="auth-experience__layout">
        <aside className="auth-story-panel" aria-label="SafeRoad school bus service for families">
          <div className="auth-story-panel__content">
            <div className="auth-story-panel__eyebrow">
              <ShieldCheck size={16} aria-hidden="true" />
              School bus updates for your family
            </div>
            <h2 className="font-display">Know where your child’s bus is.</h2>
            <p>
              See the bus route. Get an update when your child gets on and off the bus.
            </p>
            <div className="auth-story-panel__features">
              <div><MapPin size={17} aria-hidden="true" /><span>See the bus on the map</span></div>
              <div><CheckCircle2 size={17} aria-hidden="true" /><span>Know when your child gets on or off</span></div>
              <div><Bell size={17} aria-hidden="true" /><span>Get updates from your school</span></div>
            </div>
            <div className="auth-story-panel__note">
              <span className="auth-story-panel__note-mark"><Bus size={17} aria-hidden="true" /></span>
              <span>All your school bus updates in one place.</span>
            </div>
          </div>
        </aside>

        <section className="auth-form-region" aria-labelledby="auth-form-title">
          <div className="auth-minimal-card">
            <div className="auth-form-kicker">School bus account</div>
            <h1 id="auth-form-title" className="font-display">{title}</h1>
            <p className="auth-form-subtitle">{subtitle}</p>
            {children}
          </div>
          <p className="auth-form-footnote">
            <ShieldCheck size={14} aria-hidden="true" />
            You can only see students and bus routes linked to your account by the school.
          </p>
        </section>
      </main>

      <footer className="auth-experience__footer">
        <span>SafeRoad</span>
        <span>Bus updates from your school</span>
      </footer>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting }
  } = useForm({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values) {
    setServerError('');
    try {
      const user = await login(values);
      navigate(getHomeRouteForRole(user.role, user.approvalStatus), { replace: true });
    } catch (err) {
      applyApiErrorsToForm(err, setError);
      setServerError(getApiErrorMessage(err, 'Unable to sign in'));
    }
  }

  async function quickLogin(email) {
    setValue('email', email);
    setValue('password', 'SafeRoad123!');
    await onSubmit({ email, password: 'SafeRoad123!' });
  }

  return (
    <MinimalAuthShell title="Welcome" subtitle="Sign in to see your school bus updates.">
      {serverError ? (
        <div style={{ marginBottom: 14 }}>
          <ErrorState title="Sign-in failed" message={serverError} />
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} className="auth-form-stack">
        <Input
          label="Email"
          type="email"
          placeholder="you@saferoad.edu"
          leadingIcon={Mail}
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Password"
          type="password"
          placeholder="Enter your password"
          leadingIcon={Lock}
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" size="lg" className="btn-pill" loading={isSubmitting} style={{ width: '100%', marginTop: 4 }}>
          Sign in
        </Button>
      </form>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14, fontSize: 'var(--text-label)' }}>
        <Link to="/forgot-password" className="inline-action-link">Forgot password?</Link>
        <Link to="/register" className="inline-action-link">Create an account</Link>
      </div>

      <div className="auth-demo">
        <div className="auth-demo__label">
          Try a demo account
        </div>
        <div className="auth-demo__choices">
          {DEMO_ROLES.map((item) => (
            <button
              key={item.email}
              type="button"
              disabled={isSubmitting}
              className="auth-demo__choice"
              onClick={() => quickLogin(item.email)}
              aria-label={`Sign in with the ${item.label} demo account`}
            >
              <span className="auth-demo__dot" aria-hidden="true" style={{ '--demo-role-color': item.dotColor }} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </MinimalAuthShell>
  );
}

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { applicantType: 'school_parent', relationshipToStudent: '', consent: false }
  });
  const applicantType = watch('applicantType');
  const isCollegeStudent = applicantType === 'college_student';

  async function onSubmit(values) {
    setServerError('');
    try {
      const user = await registerAccount(values);
      navigate(getHomeRouteForRole(user.role, user.approvalStatus), { replace: true });
    } catch (err) {
      applyApiErrorsToForm(err, setError);
      setServerError(getApiErrorMessage(err, 'Registration failed'));
    }
  }

  return (
    <MinimalAuthShell title={isCollegeStudent ? 'Create a student account' : 'Create a parent account'} subtitle="Enter the student ID and mobile number saved by the school. School staff must approve your account.">
      {serverError ? (
        <div style={{ marginBottom: 14 }}>
          <ErrorState title="Could not create account" message={serverError} />
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Input label="Your full name" error={errors.name?.message} {...register('name')} />
        <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <Select label="I am registering as" error={errors.applicantType?.message} {...register('applicantType')}>
          <option value="school_parent">Parent or guardian</option>
          <option value="college_student">College student</option>
        </Select>
        <Input
          label={isCollegeStudent ? 'College student ID or roll number' : 'School student ID or roll number'}
          placeholder={isCollegeStudent ? 'Enter the ID given by your college' : 'Enter the ID given by your school'}
          autoCapitalize="characters"
          error={errors.studentCode?.message}
          {...register('studentCode')}
        />
        {!isCollegeStudent ? (
          <Input label="Relationship to student" placeholder="Parent, guardian, etc." error={errors.relationshipToStudent?.message} {...register('relationshipToStudent')} />
        ) : null}
        <Input label={isCollegeStudent ? 'Mobile number saved by the college' : 'Mobile number saved by the school'} type="tel" inputMode="tel" placeholder="98765 43210" error={errors.phone?.message} {...register('phone')} />
        <p style={{ margin: '-6px 0 0', color: 'var(--text-muted)', fontSize: 'var(--text-caption)' }}>Enter the same 10-digit mobile number you gave the {isCollegeStudent ? 'college' : 'school'} (+91).</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Input label="Password" type="password" error={errors.password?.message} {...register('password')} />
          <span style={{ fontSize: 'var(--text-caption)', color: 'var(--text-muted)', lineHeight: 1.35 }}>
            Use 8 or more characters. Include one capital letter and one number.
          </span>
        </div>
        <div>
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, color: 'var(--text-secondary)', fontSize: 'var(--text-label)', lineHeight: 1.45 }}>
            <input type="checkbox" style={{ marginTop: 3 }} aria-describedby={errors.consent ? 'consent-error' : undefined} {...register('consent')} />
            <span>{isCollegeStudent ? 'I agree that the college can check my student ID and link this account to my bus record.' : 'I am this student’s parent or guardian. I agree that the school can check the student ID and link this account to the bus record.'}</span>
          </label>
          {errors.consent ? <span id="consent-error" className="field-error" role="alert">{errors.consent.message}</span> : null}
        </div>
        <Button type="submit" size="lg" loading={isSubmitting} style={{ width: '100%' }}>
          Send request
        </Button>
        <div style={{ textAlign: 'center', fontSize: 'var(--text-label)' }}>
          <Link to="/login" className="inline-action-link">Back to sign in</Link>
        </div>
      </form>
    </MinimalAuthShell>
  );
}

export function ForgotPasswordPage() {
  const [message, setMessage] = useState('');
  const [devToken, setDevToken] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(z.object({ email: z.string().email('Enter a valid email') }))
  });

  async function onSubmit(values) {
    setErrorMsg('');
    try {
      const res = await api.post('/auth/forgot-password', values);
      setMessage(res.data.data.message);
      setDevToken(res.data.data.devResetToken || '');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    }
  }

  return (
    <MinimalAuthShell title="Reset password" subtitle="Enter your email to get a password reset code">
      <SuccessBanner message={message} />
      {devToken ? (
        <div style={{ marginBottom: 14, padding: 12, borderRadius: 8, backgroundColor: 'var(--bg-low)', border: 'var(--border-hairline)' }}>
          <div style={{ fontSize: 'var(--text-caption)', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>
            Demo reset code:
          </div>
          <code className="mono" style={{ display: 'block', wordBreak: 'break-all', fontSize: 'var(--text-label)' }}>{devToken}</code>
          <div style={{ marginTop: 10 }}>
            <Link to={`/reset-password?token=${encodeURIComponent(devToken)}`} className="btn btn-primary btn-sm">
              Use code to reset password
            </Link>
          </div>
        </div>
      ) : null}
      {errorMsg ? (
        <div style={{ marginBottom: 14 }}>
          <ErrorState title="Could not send reset code" message={errorMsg} />
        </div>
      ) : null}
      <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <Button
          type="submit"
          variant={devToken ? 'secondary' : 'primary'}
          size="lg"
          loading={isSubmitting}
          style={{ width: '100%' }}
        >
          Send reset code
        </Button>
        <div style={{ textAlign: 'center', fontSize: 'var(--text-label)' }}>
          <Link to="/login" className="inline-action-link">Back to sign in</Link>
        </div>
      </form>
    </MinimalAuthShell>
  );
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [errorMsg, setErrorMsg] = useState('');
  const [doneMsg, setDoneMsg] = useState('');
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting }
  } = useForm({
    defaultValues: { token: searchParams.get('token') || '', newPassword: '' },
    resolver: zodResolver(
      z.object({
        token: z.string().min(10, 'Enter the reset code from your email (10+ characters)'),
        newPassword: z
          .string()
          .min(8, 'Minimum 8 characters')
          .regex(/[A-Z]/, 'Include at least one uppercase letter')
          .regex(/[a-z]/, 'Include at least one lowercase letter')
          .regex(/[0-9]/, 'Include at least one number')
      })
    )
  });

  async function onSubmit(values) {
    setErrorMsg('');
    try {
      const res = await api.post('/auth/reset-password', values);
      setDoneMsg(res.data.data.message);
      redirectTimerRef.current = setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      applyApiErrorsToForm(err, setError);
      setErrorMsg(getApiErrorMessage(err));
    }
  }

  return (
    <MinimalAuthShell title="Set new password" subtitle="Enter your reset code and choose a strong password">
      <SuccessBanner message={doneMsg} />
      {errorMsg ? (
        <div style={{ marginBottom: 14 }}>
          <ErrorState title="Could not update password" message={errorMsg} />
        </div>
      ) : null}
      <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Input label="Reset code" placeholder="Paste your reset code" error={errors.token?.message} {...register('token')} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Input label="New password" type="password" error={errors.newPassword?.message} {...register('newPassword')} />
          <span style={{ fontSize: 'var(--text-caption)', color: 'var(--text-muted)', lineHeight: 1.35 }}>
            Use 8+ characters with uppercase, lowercase, and a number.
          </span>
        </div>
        <Button type="submit" size="lg" loading={isSubmitting} style={{ width: '100%' }}>
          Update password
        </Button>
        <div style={{ textAlign: 'center', fontSize: 'var(--text-label)' }}>
          <Link to="/login" className="inline-action-link">Back to sign in</Link>
        </div>
      </form>
    </MinimalAuthShell>
  );
}
