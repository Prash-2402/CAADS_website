import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Student Sign In",
  description: "Sign in to the CAADS student portal.",
};

// loginAction replaces any existing session, so merely opening (or prefetching)
// this page must not sign the user out.
export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string; error?: string };
}) {
  const notice =
    searchParams.error === "confirmation_failed"
      ? "That confirmation link is invalid or has expired. Try signing in, or sign up again."
      : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-ivory">
          Student Sign In
        </h1>
        <p className="mt-1 font-body text-sm text-muted">
          Use your Christ University email to continue.
        </p>
      </div>

      <LoginForm portal="student" next={searchParams.next} notice={notice} />

      <p className="text-center font-body text-sm text-muted">
        Don&apos;t have an account?{" "}
        <Link
          href="/signup"
          className="text-gold hover:text-gold-bright transition-colors duration-150"
        >
          Sign up
        </Link>
      </p>

      <p className="text-center font-body text-xs text-muted">
        Volunteer?{" "}
        <Link
          href="/login/volunteer"
          className="text-gold hover:text-gold-bright transition-colors duration-150"
        >
          Volunteer sign in
        </Link>
        {" · "}
        <Link
          href="/login/leader"
          className="text-gold hover:text-gold-bright transition-colors duration-150"
        >
          Leader sign in
        </Link>
      </p>
    </div>
  );
}
