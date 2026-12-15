"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { IconAnalyze, IconProfiles, IconRegister } from "./icons";

/** Fired by anything that adds or changes sent bids, so the rail count refreshes. */
export const PROPOSALS_CHANGED = "proposals:changed";

const NAV = [
  {
    href: "/",
    label: "Analyze job",
    Icon: IconAnalyze,
    match: (p: string) => p === "/",
  },
  {
    href: "/crm",
    label: "Sent bids",
    Icon: IconRegister,
    match: (p: string) => p.startsWith("/crm"),
  },
  {
    href: "/profiles",
    label: "Profiles",
    Icon: IconProfiles,
    match: (p: string) => p.startsWith("/profiles"),
  },
] as const;

function useSentCount(pathname: string | null) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    const load = () =>
      fetch("/api/proposals?countsOnly=1")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.counts) {
            setCount(
              Object.values(d.counts as Record<string, number>).reduce(
                (a, b) => a + b,
                0,
              ),
            );
          }
        })
        .catch(() => {});
    load();
    window.addEventListener(PROPOSALS_CHANGED, load);
    return () => window.removeEventListener(PROPOSALS_CHANGED, load);
  }, [pathname]);
  return count;
}

type NavVariant = "rail" | "bar";

/** The nav links; `pathname` null renders them with no active item. */
function NavList({
  variant,
  pathname,
  sentCount,
}: {
  variant: NavVariant;
  pathname: string | null;
  sentCount: number | null;
}) {
  if (variant === "bar") {
    return (
      <nav
        aria-label="Main"
        className="flex gap-1 overflow-x-auto bg-form px-2 py-1.5"
      >
        {NAV.map(({ href, label, match }) => {
          const active = pathname !== null && match(pathname);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`whitespace-nowrap rounded px-3 py-1.5 text-sm font-semibold ${
                active ? "bg-paper text-form" : "text-form-on"
              }`}
            >
              {label}
              {href === "/crm" && sentCount !== null && (
                <span className="ml-1.5 font-mono text-xs tabular opacity-80">
                  {sentCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Main" className="flex flex-col gap-1 px-3 py-4">
      {NAV.map(({ href, label, Icon, match }) => {
        const active = pathname !== null && match(pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`group flex items-center gap-3 rounded-md px-3 py-2.5 text-[15px] font-semibold transition-colors focus-visible:outline-form-on ${
              active ? "bg-paper text-form" : "text-form-on hover:bg-white/10"
            }`}
          >
            <Icon
              size={19}
              className={
                active
                  ? "text-form"
                  : "text-form-muted group-hover:text-form-on"
              }
            />
            <span className="flex-1">{label}</span>
            {href === "/crm" && sentCount !== null && (
              <span
                className={`font-mono text-xs tabular ${active ? "text-form" : "text-form-muted"}`}
              >
                {sentCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * Reads the URL for the active item. With Cache Components the URL is only
 * known at request time, so this must render inside <Suspense> (see Nav).
 */
function LiveNav({ variant }: { variant: NavVariant }) {
  const pathname = usePathname();
  const sentCount = useSentCount(pathname);
  return (
    <NavList variant={variant} pathname={pathname} sentCount={sentCount} />
  );
}

function Nav({ variant }: { variant: NavVariant }) {
  return (
    <Suspense
      fallback={<NavList variant={variant} pathname={null} sentCount={null} />}
    >
      <LiveNav variant={variant} />
    </Suspense>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen lg:pl-60">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-sheet focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-lift"
      >
        Skip to content
      </a>

      {/* Desktop rail */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col bg-form lg:flex">
        <Link
          href="/"
          className="block border-b border-form-dark bg-sheet px-5 pb-4 pt-5 focus-visible:outline-offset-[-4px]"
        >
          <Image
            src="https://i.ibb.co.com/TDKh2wVk/SEGX-Logo.png"
            alt="SE growthX"
            width={2130}
            height={500}
            priority
            className="h-auto w-[150px]"
          />
        </Link>

        <Nav variant="rail" />
      </aside>

      {/* Narrow screens: letterhead bar + nav row */}
      <header className="sticky top-0 z-30 border-b border-rule bg-sheet lg:hidden">
        <div className="flex items-center gap-3 px-4 pb-2 pt-3">
          <Link href="/" aria-label="Proposal Analysis & Writing Agent, home">
            <Image
              src="/SEGX-logo.png"
              alt="SE growthX"
              width={2130}
              height={600}
              className="h-auto w-[104px]"
            />
          </Link>
          <span className="truncate text-xs font-semibold text-ink-2">
            Proposal Analysis &amp; Writing Agent
          </span>
        </div>
        <Nav variant="bar" />
      </header>

      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
    </div>
  );
}

/** Page title bar used at the top of every screen inside the shell. */
export function PageBar({
  title,
  children,
  leading,
}: {
  title: React.ReactNode;
  children?: React.ReactNode;
  leading?: React.ReactNode;
}) {
  return (
    <div className="z-20 flex min-h-16 flex-wrap items-center gap-x-4 gap-y-2 border-b border-rule bg-sheet px-4 py-3 sm:px-8 lg:sticky lg:top-0">
      {leading}
      <h1 className="min-w-0 flex-1 text-lg font-bold leading-snug text-ink [text-wrap:balance]">
        {title}
      </h1>
      {children && (
        <div className="flex flex-wrap items-center gap-2">{children}</div>
      )}
    </div>
  );
}
