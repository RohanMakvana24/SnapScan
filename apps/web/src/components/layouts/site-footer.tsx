import Link from 'next/link';

export function SiteFooter({ appName }: { appName: string }) {
  return (
    <footer className="border-t border-border bg-card/50">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="font-medium text-foreground">
            {appName} — One QR. Your Menu. Your Socials.
          </p>
          <p className="mt-0.5 text-xs">
            Phase 01 Foundation & Architecture. Core business features are reserved for subsequent
            phases.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <Link href="/login" className="hover:text-foreground">
            Login Placeholder
          </Link>
          <Link href="/admin" className="hover:text-foreground">
            Admin Placeholder
          </Link>
          <Link href="/dashboard" className="hover:text-foreground">
            Dashboard Placeholder
          </Link>
          <Link href="/b/demo-cafe" className="hover:text-foreground">
            Public Slug Placeholder
          </Link>
        </div>
      </div>
    </footer>
  );
}
