import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: {
    default: "CAADS",
    template: "%s | CAADS",
  },
};

/**
 * AuthLayout — centered card, no nav bar, no footer.
 * Used by /login and /signup.
 */
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-bg flex flex-col items-center justify-center px-4 py-12">
      {/* Back to home */}
      <Link
        href="/"
        className="absolute top-6 left-6 inline-flex items-center gap-1.5 text-muted hover:text-gold transition-colors font-body text-sm"
      >
        <ArrowLeft size={15} />
        Home
      </Link>

      {/* Brand mark — also links home */}
      <Link href="/" className="mb-8 text-center group">
        <span className="font-display text-2xl font-bold text-gold tracking-tight group-hover:text-gold-bright transition-colors">
          CAADS
        </span>
        <p className="font-mono text-xs text-muted mt-1 tracking-widest uppercase">
          AI Thinks &amp; Data Speaks
        </p>
      </Link>

      {/* Card */}
      <div className="w-full max-w-md bg-bg-secondary border border-border-gold rounded-2xl p-8 shadow-gold">
        {children}
      </div>

      {/* Footer */}
      <p className="mt-8 font-body text-xs text-muted text-center">
        Christ University AI &amp; Data Science Club
      </p>
    </div>
  );
}
