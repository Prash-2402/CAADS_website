"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-bg px-4 py-24">
      <div className="max-w-md w-full text-center bg-bg-secondary border border-border-gold rounded-2xl p-8 space-y-6 shadow-gold">
        <h1 className="font-display text-2xl font-bold text-ivory">Something went wrong</h1>
        <p className="font-body text-sm text-muted">
          Your last action may not have been saved. Please try again. If you were editing settings,
          check that every field is filled in correctly.
        </p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="px-5 py-2.5 rounded-xl bg-gold text-bg font-semibold text-sm hover:bg-gold-bright transition-colors"
          >
            Try again
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl border border-border-gold text-ivory text-sm font-semibold hover:bg-gold/10 transition-colors"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
