import { zodResolver } from '@hookform/resolvers/zod';
import { sendPasswordResetEmail } from 'firebase/auth';
import { ArrowLeft, Bell, Bus, CheckCircle2, Lock, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { applyApiErrorsToForm } from '../api/client.js';
import { Button } from '../components/Button.jsx';
import { Input, Select } from '../components/FormFields.jsx';
import { getHomeRouteForRole } from '../components/ProtectedRoute.jsx';
import { ErrorState, SuccessBanner } from '../components/StateBlocks.jsx';
import { ThemeToggle } from '../components/ThemeToggle.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { firebaseAuth, getFirebaseAuthMessage, requireFirebaseAuth } from '../firebase.js';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required')
});

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().trim().regex(/^(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}$/, 'Enter a 10-digit Indian mobile number').or(z.literal('')).optional(),
  applicantType: z.enum(['school_parent', 'college_student']),
  studentCode: z.string().trim().max(24).optional().default(''),
  relationshipToStudent: z.string().trim().optional(),
  consent: z.literal(true, { errorMap: () => ({ message: 'Consent is required to continue' }) }),
  authProvider: z.enum(['password', 'google']).default('password'),
  password: z.string().optional()
}).superRefine((data, ctx) => {
  const emailMatchedGoogleParent = data.authProvider === 'google' && data.applicantType === 'school_parent' && !data.studentCode;
  if (!emailMatchedGoogleParent && !data.studentCode) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['studentCode'], message: 'Enter the school or college-issued ID' });
  }
  if (!emailMatchedGoogleParent && !data.phone) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: 'Enter the same mobile number saved by the school' });
  }
  if (data.authProvider !== 'google') {
    if ((data.password || '').length < 8) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['password'], message: 'Minimum 8 characters' });
    else if (!/[A-Z]/.test(data.password)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['password'], message: 'Include at least one uppercase letter' });
    else if (!/[a-z]/.test(data.password)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['password'], message: 'Include at least one lowercase letter' });
    else if (!/[0-9]/.test(data.password)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['password'], message: 'Include at least one number' });
  }
  if (data.applicantType === 'school_parent' && (data.relationshipToStudent || '').trim().length < 2) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['relationshipToStudent'], message: 'Enter your relationship to the student' });
  }
});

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
  const { login, loginWithGoogle, getAuthErrorMessage } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values) {
    setServerError('');
    try {
      const user = await login(values);
      navigate(getHomeRouteForRole(user.role, user.approvalStatus), { replace: true });
    } catch (err) {
      setServerError(getAuthErrorMessage(err));
    }
  }

  async function onGoogleLogin() {
    setServerError('');
    setIsGoogleLoading(true);
    try {
      const user = await loginWithGoogle();
      navigate(getHomeRouteForRole(user.role, user.approvalStatus), { replace: true });
    } catch (err) {
      setServerError(err?.response?.status === 404
        ? 'This email is not linked yet. If the school saved it on your child’s record, choose Create an account and continue with Google. Otherwise ask the school to add your email first.'
        : getAuthErrorMessage(err));
      if (err?.code === 'auth/account-exists-with-different-credential' && err.customData?.email) {
        setValue('email', err.customData.email);
      }
    } finally {
      setIsGoogleLoading(false);
    }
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
        <Button type="submit" size="lg" className="btn-pill" loading={isSubmitting} disabled={isGoogleLoading} style={{ width: '100%', marginTop: 4 }}>
          Sign in
        </Button>
      </form>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0', color: 'var(--text-muted)', fontSize: 'var(--text-caption)' }}>
        <span aria-hidden="true" style={{ height: 1, flex: 1, background: 'var(--border-subtle)' }} />
        <span>or</span>
        <span aria-hidden="true" style={{ height: 1, flex: 1, background: 'var(--border-subtle)' }} />
      </div>
      <Button type="button" variant="secondary" size="lg" loading={isGoogleLoading} disabled={isSubmitting} onClick={onGoogleLogin} style={{ width: '100%' }}>
        <span aria-hidden="true" style={{ fontWeight: 700, fontSize: 18, marginRight: 10, color: '#4285F4' }}>G</span>
        Continue with Google
      </Button>
      <p className="auth-form-subtitle" style={{ marginTop: 10, fontSize: 'var(--text-caption)' }}>
        School admins use their approved email. Drivers use the sign-in details given by their school. Parents and students need the ID issued by their school to create an account.
      </p>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 14, fontSize: 'var(--text-label)' }}>
        <Link to="/forgot-password" className="inline-action-link">Forgot password?</Link>
        <Link to="/register" className="inline-action-link">Create an account</Link>
      </div>

    </MinimalAuthShell>
  );
}

export function RegisterPage() {
  const { register: registerAccount, loginWithGoogle, getAuthErrorMessage } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');
  const [googleNotice, setGoogleNotice] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleAccount, setGoogleAccount] = useState(() => Boolean(firebaseAuth?.currentUser?.providerData.some((item) => item.providerId === 'google.com')));

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting }
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      applicantType: 'school_parent',
      relationshipToStudent: '',
      studentCode: '',
      phone: '',
      consent: false,
      authProvider: firebaseAuth?.currentUser?.providerData.some((item) => item.providerId === 'google.com') ? 'google' : 'password',
      email: firebaseAuth?.currentUser?.email || '',
      name: firebaseAuth?.currentUser?.displayName || '',
      password: ''
    }
  });
  const applicantType = watch('applicantType');
  const isCollegeStudent = applicantType === 'college_student';
  const isGoogleParentSignup = googleAccount && applicantType === 'school_parent';

  async function onSubmit(values) {
    setServerError('');
    setGoogleNotice('');
    try {
      const user = await registerAccount(values);
      navigate(getHomeRouteForRole(user.role, user.approvalStatus), { replace: true });
    } catch (err) {
      applyApiErrorsToForm(err, setError);
      setServerError(getAuthErrorMessage(err));
    }
  }

  async function onGoogleContinue() {
    setServerError('');
    setGoogleNotice('');
    setGoogleLoading(true);
    try {
      const user = await loginWithGoogle();
      navigate(getHomeRouteForRole(user.role, user.approvalStatus), { replace: true });
    } catch (err) {
      if (err?.response?.status === 404 && firebaseAuth?.currentUser) {
        const firebaseUser = firebaseAuth.currentUser;
        setGoogleAccount(true);
        setValue('authProvider', 'google');
        setValue('email', firebaseUser.email || '');
        setValue('name', firebaseUser.displayName || '');
        setGoogleNotice('Google is connected. Confirm your relationship and consent, then send your account request.');
      } else {
        setServerError(getAuthErrorMessage(err));
      }
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <MinimalAuthShell title={isCollegeStudent ? 'Create a student account' : 'Create a parent account'} subtitle="Use the Google email saved by the school, or enter the student ID and mobile number saved by the school. Staff must approve your request.">
      {serverError ? (
        <div style={{ marginBottom: 14 }}>
          <ErrorState title="Could not create account" message={serverError} />
        </div>
      ) : null}
      {googleNotice ? <SuccessBanner message={googleNotice} /> : null}

      {!googleAccount ? (
        <>
          <Button type="button" variant="secondary" size="lg" loading={googleLoading} onClick={onGoogleContinue} style={{ width: '100%', marginBottom: 14 }}>
            <span aria-hidden="true" style={{ fontWeight: 700, fontSize: 18, marginRight: 10, color: '#4285F4' }}>G</span>
            Continue with Google
          </Button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '0 0 14px', color: 'var(--text-muted)', fontSize: 'var(--text-caption)' }}>
            <span aria-hidden="true" style={{ height: 1, flex: 1, background: 'var(--border-subtle)' }} /><span>or use email</span><span aria-hidden="true" style={{ height: 1, flex: 1, background: 'var(--border-subtle)' }} />
          </div>
        </>
      ) : null}
      <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Input label="Your full name" error={errors.name?.message} {...register('name')} />
        <Input label="Email" type="email" disabled={googleAccount} error={errors.email?.message} {...register('email')} />
        <Select label="I am registering as" error={errors.applicantType?.message} {...register('applicantType')}>
          <option value="school_parent">Parent or guardian</option>
          <option value="college_student">College student</option>
        </Select>
        {isGoogleParentSignup ? (
          <div role="status" className="alert alert-info">
            The school will match this verified Google email with the parent email saved on your child’s record. You will still need school approval.
          </div>
        ) : (
          <Input
            label={isCollegeStudent ? 'College student ID or roll number' : 'School student ID or roll number'}
            placeholder={isCollegeStudent ? 'Enter the ID given by your college' : 'Enter the ID given by your school'}
            autoCapitalize="characters"
            error={errors.studentCode?.message}
            {...register('studentCode')}
          />
        )}
        {!isCollegeStudent ? (
          <Input label="Relationship to student" placeholder="Parent, guardian, etc." error={errors.relationshipToStudent?.message} {...register('relationshipToStudent')} />
        ) : null}
        {!isGoogleParentSignup ? <>
          <Input label={isCollegeStudent ? 'Mobile number saved by the college' : 'Mobile number saved by the school'} type="tel" inputMode="tel" placeholder="98765 43210" error={errors.phone?.message} {...register('phone')} />
          <p style={{ margin: '-6px 0 0', color: 'var(--text-muted)', fontSize: 'var(--text-caption)' }}>Enter the same 10-digit mobile number you gave the {isCollegeStudent ? 'college' : 'school'} (+91).</p>
        </> : null}
        {!googleAccount ? <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Input label="Password" type="password" error={errors.password?.message} {...register('password')} />
          <span style={{ fontSize: 'var(--text-caption)', color: 'var(--text-muted)', lineHeight: 1.35 }}>
            Use 8 or more characters. Include one capital letter and one number.
          </span>
        </div> : <input type="hidden" {...register('authProvider')} />}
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
      await sendPasswordResetEmail(requireFirebaseAuth(), values.email, {
        url: `${window.location.origin}/login`,
        handleCodeInApp: false
      });
      setMessage('If an account uses this email, Firebase has sent a password reset link. Check your inbox and spam folder.');
    } catch (err) {
      if (err?.code === 'auth/user-not-found') {
        setMessage('If an account uses this email, Firebase has sent a password reset link. Check your inbox and spam folder.');
      } else {
        setErrorMsg(getFirebaseAuthMessage(err));
      }
    }
  }

  return (
    <MinimalAuthShell title="Reset password" subtitle="Enter your email and we will send you a secure reset link.">
      <SuccessBanner message={message} />
      {errorMsg ? (
        <div style={{ marginBottom: 14 }}>
          <ErrorState title="Could not send reset link" message={errorMsg} />
        </div>
      ) : null}
      <form onSubmit={handleSubmit(onSubmit)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={isSubmitting}
          style={{ width: '100%' }}
        >
          Send reset link
        </Button>
        <div style={{ textAlign: 'center', fontSize: 'var(--text-label)' }}>
          <Link to="/login" className="inline-action-link">Back to sign in</Link>
        </div>
      </form>
    </MinimalAuthShell>
  );
}

export function ResetPasswordPage() {
  return (
    <MinimalAuthShell title="Check your email" subtitle="Open the password reset link from Firebase to choose a new password.">
      <div className="auth-form-stack">
        <p style={{ color: 'var(--text-secondary)', lineHeight: 1.55, margin: 0 }}>
          The secure reset page is hosted by Firebase. After you save your new password, return here and sign in again.
        </p>
        <Link to="/login" className="btn btn-primary btn-lg" style={{ width: '100%', textAlign: 'center' }}>Back to sign in</Link>
      </div>
    </MinimalAuthShell>
  );
}
