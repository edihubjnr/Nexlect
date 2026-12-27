import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CheckCircle2, LoaderCircle, XCircle } from 'lucide-react';

import { apiRequest } from '@/lib/api';

type VerificationStatus = 'verifying' | 'success' | 'error';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const started = useRef(false);

  const [status, setStatus] = useState<VerificationStatus>('verifying');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('The verification link is missing its token.');
      return;
    }

    // Prevent duplicate requests when React Strict Mode re-runs effects.
    if (started.current) return;
    started.current = true;

    async function verify() {
      try {
        const result = await apiRequest<{ verified: boolean }>('/auth/verify-email', {
          method: 'POST',
          body: JSON.stringify({ token }),
        });

        setStatus('success');
        setMessage(result.message || 'Your email has been verified successfully.');
      } catch (error) {
        setStatus('error');
        setMessage(
          error instanceof Error
            ? error.message
            : 'We could not verify your email. Please try again.',
        );
      }
    }

    void verify();
  }, [token]);

  return (
    <main className="flex min-h-[calc(100vh-5rem)] items-center justify-center px-4 py-16">
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-6 flex size-16 items-center justify-center rounded-full bg-muted">
          {status === 'verifying' && <LoaderCircle className="size-8 animate-spin text-primary" />}
          {status === 'success' && <CheckCircle2 className="size-8 text-green-600" />}
          {status === 'error' && <XCircle className="size-8 text-destructive" />}
        </div>

        <h1 className="text-2xl font-bold tracking-tight">
          {status === 'verifying' && 'Verifying your email'}
          {status === 'success' && 'Email verified!'}
          {status === 'error' && 'Verification unsuccessful'}
        </h1>

        <p className="mt-3 text-sm leading-6 text-muted-foreground">{message}</p>

        {status === 'success' && (
          <Link
            to="/login"
            className="mt-8 inline-flex w-full items-center justify-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Continue to sign in
          </Link>
        )}

        {status === 'error' && (
          <div className="mt-8 flex flex-col gap-3">
            <Link
              to="/resend-verification"
              className="inline-flex w-full items-center justify-center rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Request a new verification link
            </Link>

            <Link
              to="/login"
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Back to sign in
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
