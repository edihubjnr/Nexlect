import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { CheckCircle2, LoaderCircle, Mail } from 'lucide-react';

import { apiRequest } from '@/lib/api';

export default function ResendVerificationPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setMessage('');
    setError('');

    try {
      const result = await apiRequest('/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim() }),
      });

      setMessage(result.message || 'If the account requires verification, an email will be sent.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to process your request. Please try again.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-[calc(100vh-5rem)] items-center justify-center px-4 py-16">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-sm">
        <div className="mb-6 flex size-14 items-center justify-center rounded-full bg-muted">
          <Mail className="size-7 text-primary" />
        </div>

        <h1 className="text-2xl font-bold tracking-tight">Resend verification email</h1>

        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Enter the email address you used to register. If your account requires verification, we'll
          send you a new verification link.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium">
              Email address
            </label>

            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-input bg-background px-4 py-3 text-sm outline-none transition focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
            />
          </div>

          {message && (
            <div
              role="status"
              className="flex gap-3 rounded-lg border border-green-600/20 bg-green-600/5 p-3 text-sm text-green-700 dark:text-green-400"
            >
              <CheckCircle2 className="mt-0.5 size-5 shrink-0" />
              <p>{message}</p>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity cursor-pointer hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading && <LoaderCircle className="size-4 animate-spin" />}
            {loading ? 'Sending...' : 'Send verification email'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already verified?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
