import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { isLocalMode } from '../lib/config';
import { Button, Field, Input } from '../components/ui';
import { Icon, Logo } from '../components/Icon';

function AuthLayout({ children }) {
  return (
    <div className="auth">
      <aside className="auth__aside">
        <Link to="/" className="auth__brand" aria-label="Love, asa ta kaon? home">
          <Logo />
        </Link>
        <div className="auth__quote">
          <h2 className="display">
            “Asa ta kaon?”
            <br />
            <em>Finally answered.</em>
          </h2>
          <p>Real places, one shared list, and a journal of every meal worth remembering.</p>
        </div>
        <div className="auth__visual">
          <img src="/images/hero-table.jpg" alt="A table set for two" />
        </div>
        <span className="auth__tag">Less arguing, more eating.</span>
      </aside>
      <main className="auth__main">
        <div className="auth__card">{children}</div>
        <p className="auth__legal">
          Restaurant locations are sourced from OpenStreetMap community data. Your couple space is visible only to its two members.
        </p>
      </main>
    </div>
  );
}

export function Login() {
  const { signIn } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn({ email, password });
      toast.success('Welcome back. Let’s eat.');
      navigate(location.state?.from || '/app/discover', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      <span className="eyebrow">Welcome back</span>
      <h1 className="display auth__title">Back to the table.</h1>
      <p className="auth__sub">Log in to see your favorites, votes and food dates.</p>

      <form onSubmit={submit} className="stack">
        <Field label="Email" htmlFor="login-email">
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />
        </Field>
        <Field label="Password" htmlFor="login-password">
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Your password"
            required
          />
        </Field>

        {error ? (
          <p className="form-error" role="alert">
            <Icon name="alert" size={15} /> {error}
          </p>
        ) : null}

        <Button type="submit" block loading={busy}>
          Log in
        </Button>
      </form>

      <p className="auth__switch">
        New here? <Link to="/signup">Create an account</Link>
      </p>

      {isLocalMode ? (
        <p className="auth__note">
          <Icon name="info" size={14} />
          Local preview mode: accounts are stored in this browser only until Supabase keys are added.
        </p>
      ) : null}
    </AuthLayout>
  );
}

export function Signup() {
  const { signUp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const result = await signUp({ name, email, password });
      if (result?.needsConfirmation) {
        setNeedsConfirmation(true);
        return;
      }
      toast.success('Account created. Let’s set up your couple space.');
      navigate('/app/discover', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (needsConfirmation) {
    return (
      <AuthLayout>
        <span className="eyebrow">One more step</span>
        <h1 className="display auth__title">Check your inbox.</h1>
        <p className="auth__sub">
          We sent a confirmation link to <strong>{email}</strong>. Confirm it, then log in to create your couple space.
        </p>
        <Link to="/login" className="btn btn--primary btn--block">
          Go to login
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <span className="eyebrow">Get started</span>
      <h1 className="display auth__title">A table for two.</h1>
      <p className="auth__sub">Create your account, then invite your partner with a six-character code.</p>

      <form onSubmit={submit} className="stack">
        <Field label="Your name" htmlFor="signup-name">
          <Input
            id="signup-name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ana"
            required
          />
        </Field>
        <Field label="Email" htmlFor="signup-email">
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />
        </Field>
        <Field label="Password" htmlFor="signup-password" hint="At least 6 characters.">
          <Input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Choose a password"
            required
          />
        </Field>

        {error ? (
          <p className="form-error" role="alert">
            <Icon name="alert" size={15} /> {error}
          </p>
        ) : null}

        <Button type="submit" block loading={busy} icon="heart">
          Create account
        </Button>
      </form>

      <p className="auth__switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>

      {isLocalMode ? (
        <p className="auth__note">
          <Icon name="info" size={14} />
          Local preview mode: this account lives in this browser only until Supabase keys are added.
        </p>
      ) : null}
    </AuthLayout>
  );
}
