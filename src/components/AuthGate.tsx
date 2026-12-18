'use client';

import type { ReactNode } from 'react';
import Image from 'next/image';
import { AlertTriangle, LogIn, ShieldAlert } from 'lucide-react';
import { tr } from '@/i18n';
import { useAuth } from '@/lib/auth-context';

export function AuthGate({ children }: { children: ReactNode }) {
  const {
    status,
    errorMessage,
    isSigningIn,
    hasPlaceholderWhitelist,
    signInWithGoogle,
  } = useAuth();

  if (status === 'authenticated') {
    return <>{children}</>;
  }

  if (status === 'loading') {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-[#F8F7F4] px-6 text-center">
        <Image
          src="/logo.png?v=2"
          alt={tr.app.name}
          width={64}
          height={64}
          priority
          unoptimized
          className="h-16 w-16 rounded-2xl object-cover shadow-md mb-4 animate-pulse ring-2 ring-teal-700/20"
        />
        <p className="text-sm font-semibold text-slate-600">{tr.auth.loadingText}</p>
      </div>
    );
  }

  if (status === 'unconfigured') {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#F8F7F4] px-5">
        <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-sm border border-amber-200 text-center space-y-3">
          <span className="h-12 w-12 rounded-2xl bg-amber-100 text-amber-700 inline-flex items-center justify-center">
            <AlertTriangle className="h-6 w-6" />
          </span>
          <h1 className="text-lg font-bold text-slate-900">{tr.auth.unconfiguredTitle}</h1>
          <p className="text-sm text-slate-600">{tr.auth.unconfiguredMessage}</p>
        </div>
      </div>
    );
  }

  const isUnauthorized = status === 'unauthorized';

  return (
    <div className="min-h-[100dvh] flex items-center justify-center bg-[#F8F7F4] px-5 py-8">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-sm border border-slate-200/80 space-y-5">
        <div className="flex flex-col items-center text-center space-y-2.5">
          {isUnauthorized ? (
            <span className="h-14 w-14 rounded-2xl flex items-center justify-center shadow-sm bg-rose-100 text-rose-700">
              <ShieldAlert className="h-7 w-7" />
            </span>
          ) : (
            <Image
              src="/logo.png?v=2"
              alt={tr.app.name}
              width={80}
              height={80}
              priority
              unoptimized
              className="h-20 w-20 rounded-2xl object-cover shadow-md ring-2 ring-teal-700/20"
            />
          )}

          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
            {isUnauthorized ? tr.auth.unauthorizedTitle : tr.auth.title}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {isUnauthorized ? tr.auth.unauthorizedMessage : tr.auth.subtitle}
          </p>
        </div>

        {hasPlaceholderWhitelist && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 leading-relaxed">
            {tr.auth.whitelistWarning}
          </div>
        )}

        {errorMessage && (
          <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 text-center">
            {errorMessage}
          </p>
        )}

        <button
          type="button"
          disabled={isSigningIn}
          onClick={() => void signInWithGoogle()}
          className="w-full min-h-[50px] rounded-2xl bg-teal-700 text-white text-sm font-bold shadow-md shadow-teal-700/20 inline-flex items-center justify-center gap-2 hover:bg-teal-800 active:scale-[0.99] disabled:opacity-60 transition"
        >
          <LogIn className="h-4 w-4" />
          <span>
            {isSigningIn
              ? tr.auth.signingInButton
              : isUnauthorized
                ? tr.auth.tryAnotherButton
                : tr.auth.googleButton}
          </span>
        </button>
      </div>
    </div>
  );
}
