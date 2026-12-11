import Image from "next/image";
import Link from "next/link";
import { Radar } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-5">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-brand-foreground">
            <Radar className="h-4 w-4" />
          </span>
          SamScout
        </Link>
        <nav className="flex items-center gap-5 text-sm text-muted">
          <Link href="/#how" className="hidden hover:text-foreground sm:inline">
            How it works
          </Link>
          <a href="https://github.com/Colerosenthal4/samscout" target="_blank" rel="noreferrer" className="hidden hover:text-foreground sm:inline">
            GitHub
          </a>
          <Link href="/scout" className="rounded-lg bg-brand px-3 py-1.5 font-semibold text-brand-foreground hover:brightness-110">
            Live leads
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <a href="https://712federalsupply.com" target="_blank" rel="noreferrer" className="flex items-center gap-3 hover:text-foreground">
          <span className="rounded-md bg-white px-2 py-1">
            <Image src="/712-logo.png" alt="712 Federal Supply" width={72} height={30} />
          </span>
          Built by Cole Rosenthal at 712 Federal Supply
        </a>
        <p>Data from SAM.gov · AI by Claude · <Link href="/admin" className="hover:text-foreground">Owner</Link></p>
      </div>
    </footer>
  );
}
