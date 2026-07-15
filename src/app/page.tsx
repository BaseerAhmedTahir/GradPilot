import Link from "next/link";

export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-bold tracking-tight">GradPilot</h1>
      <p className="max-w-md text-center text-muted-foreground">
        Your pipeline for Master&apos;s applications abroad: programme matching,
        gap analysis, IELTS &amp; GRE preparation, and deadline tracking.
      </p>
      <div className="flex gap-4">
        <Link
          href="/login"
          className="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent"
        >
          Log in
        </Link>
        <Link
          href="/signup"
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Sign up
        </Link>
      </div>
    </main>
  );
}
