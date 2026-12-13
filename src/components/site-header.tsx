import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 bg-dark text-white">
      <div className="mx-auto flex h-[70px] w-full max-w-[1280px] items-center justify-between px-[22px] min-[901px]:px-10">
        <Link href="/" className="font-stencil text-[27px] font-black">
          SamScout
        </Link>
        <nav className="flex items-center gap-8 text-lg font-semibold">
          <Link href="/#product" className="hidden underline-offset-4 hover:underline min-[901px]:inline">
            Product
          </Link>
          <Link href="/#how" className="hidden underline-offset-4 hover:underline min-[901px]:inline">
            How it works
          </Link>
          <Link href="/#live" className="hidden underline-offset-4 hover:underline min-[901px]:inline">
            Live leads
          </Link>
          <Link href="/#access" className="hidden underline-offset-4 hover:underline min-[901px]:inline">
            Request access
          </Link>
          <Link href="/try" className={buttonVariants({ className: "text-lg" })}>
            Try it free
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-dark text-[#dbe0d1]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-start justify-between gap-x-10 gap-y-5 px-[22px] pt-9 pb-16 min-[901px]:px-10">
        <a href="https://712federalsupply.com" target="_blank" rel="noreferrer" className="rounded bg-white px-3 py-2">
          <Image src="/712-logo.png" alt="712 Federal Supply" width={82} height={34} />
        </a>
        <div className="max-w-2xl space-y-2">
          <p>
            Contract data from SAM.gov. Not affiliated with the U.S. government.{" "}
            <Link href="/admin" className="underline underline-offset-4">
              Owner
            </Link>
          </p>
          <details>
            <summary className="cursor-pointer">Photo credits</summary>
            <p className="mt-2">
              Photos and video: U.S. Air Force, U.S. Army, U.S. Marine Corps and NASA, public domain, via Wikimedia
              Commons. The appearance of U.S. Department of Defense (DoD) visual information does not imply or
              constitute DoD endorsement.
            </p>
          </details>
        </div>
      </div>
    </footer>
  );
}
