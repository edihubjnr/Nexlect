import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ArrowRight, Eye, EyeOff, Loader2, LockKeyhole, Mail } from 'lucide-react';

import { ApiError, apiRequest, getOAuthUrl } from '../lib/api';

interface LoginResponse {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role: 'STUDENT' | 'ADMIN';
  };
}

function LoginPage() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await apiRequest<LoginResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen bg-background">
      <section className="relative hidden flex-1 flex-col justify-between overflow-hidden bg-primary p-12 text-primary-foreground lg:flex">
        <Link to="/" className="flex items-center gap-3">
          <img
            src="/brand/nexlect-logo.png"
            alt="Nexlect"
            className="h-12 w-12 rounded-xl object-cover"
          />
          <span className="text-2xl font-bold">Nexlect</span>
        </Link>

        <div className="relative z-10 max-w-lg">
          <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] opacity-70">
            Connecting Minds. Building Knowledge.
          </p>

          <h1 className="text-5xl font-bold leading-tight">Your academic journey starts here.</h1>

          <p className="mt-6 text-lg leading-relaxed opacity-80">
            Connect with classmates, share knowledge, and make learning a collaborative experience.
          </p>
        </div>

        <p className="text-sm opacity-60">
          © {new Date().getFullYear()} Nexlect. All rights reserved.
        </p>

        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full border border-primary-foreground/10" />
        <div className="absolute -bottom-20 -right-20 h-72 w-72 rounded-full border border-primary-foreground/10" />
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-12 flex items-center gap-3 lg:hidden">
            <img
              src="/brand/nexlect-logo.png"
              alt="Nexlect"
              className="h-10 w-10 rounded-lg object-cover"
            />
            <span className="text-xl font-bold">Nexlect</span>
          </Link>

          <div>
            <p className="text-sm font-medium text-muted-foreground">Welcome back</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">Sign in to Nexlect</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Enter your account details to continue.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-6 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-medium">
                Email address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="h-12 w-full rounded-lg border border-input bg-background pl-10 pr-4 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="password" className="text-sm font-medium">
                  Password
                </label>
              </div>

              <div className="relative">
                <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="h-12 w-full rounded-lg border border-input bg-background pl-10 pr-12 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4 cursor-pointer" />
                  ) : (
                    <Eye className="h-4 w-4 cursor-pointer" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <Link
                to="/resend-verification"
                className="text-sm font-medium text-primary hover:underline"
              >
                Need a new verification email?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground cursor-pointer transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="my-7 flex items-center gap-4">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs text-muted-foreground">OR CONTINUE WITH</span>
            <div className="h-px flex-1 bg-border" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => window.location.assign(getOAuthUrl('google'))}
              className="flex h-11 items-center justify-center cursor-pointer gap-2 rounded-lg border border-input text-sm font-medium transition-colors hover:bg-muted"
            >
              <span className="font-bold text-base">G</span>
              Google
            </button>

            <button
              type="button"
              onClick={() => window.location.assign(getOAuthUrl('microsoft'))}
              className="flex h-11 items-center justify-center cursor-pointer gap-2 rounded-lg border border-input text-sm font-medium transition-colors hover:bg-muted"
            >
              <span className="font-bold text-base">⊞</span>
              Microsoft
            </button>
          </div>

          <p className="mt-8 text-center text-sm text-muted-foreground">
            Don't have an account?{' '}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default LoginPage;
