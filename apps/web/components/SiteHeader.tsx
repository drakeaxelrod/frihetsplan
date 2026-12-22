"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";

const LINKS = [
  { href: "/plan/", label: "Bygg din plan" },
  { href: "/#raknare", label: "Räknare" },
  { href: "/uppfoljning/", label: "Uppföljning" },
  { href: "/mina-planer/", label: "Mina planer" },
  { href: "/om/", label: "Om" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  // Once the page is scrolled, the bar gets lower and quieter so that it competes less with
  // the calculation underneath.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 48);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
    };
  }, []);
  // The menu closes by itself when the page changes.
  const open = openOn === pathname;
  const current = (href: string) => (pathname === href ? ("page" as const) : undefined);
  return (
    <header className={scrolled ? "site-header scrolled" : "site-header"}>
      <a href="#innehall" className="skip-link">
        Hoppa till innehållet
      </a>
      <div className="site-header-inner">
        <Link href="/" className="brand">
          <Logo />
          Frihetsplan
        </Link>
        <nav id="site-nav" className={open ? "site-nav open" : "site-nav"} aria-label="Huvudmeny">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} aria-current={current(link.href)}>
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="header-tools">
          <ThemeToggle />
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={open}
            aria-controls="site-nav"
            onClick={() => {
              setOpenOn(open ? null : pathname);
            }}
          >
            {open ? "Stäng" : "Meny"}
          </button>
        </div>
      </div>
    </header>
  );
}
