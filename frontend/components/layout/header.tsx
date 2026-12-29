"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Menu, X } from "lucide-react";
import { useState, useEffect } from "react";
import type { UserRole } from "@/types/database";

type HeaderProps = {
  userRole?: UserRole | null;
};

export function Header({ userRole }: HeaderProps) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { name: "About", href: isHome ? "#about" : "/#about" },
    { name: "History", href: isHome ? "#history" : "/#history" },
    { name: "Achievements", href: isHome ? "#achievements" : "/#achievements" },
    { name: "Office Bearers", href: isHome ? "#office-bearers" : "/#office-bearers" },
    { name: "Events", href: "/events" },
  ];

  return (
    <header
      className={cn(
        "fixed top-0 inset-x-0 z-50 transition-all duration-300 pointer-events-none",
        isScrolled
          ? "bg-bg/80 backdrop-blur-md border-b border-border-gold/50 shadow-sm py-4"
          : "bg-transparent py-6"
      )}
    >
      <div className="max-w-7xl mx-auto w-full px-6 md:px-12">
        <div className="flex items-center justify-between relative min-h-[56px]">
          
          {/* Left: Official Logo with Hover Expansion */}
          <div className="flex items-center pointer-events-auto z-10">
            <Link href="/" className="group relative inline-flex items-center min-h-[48px] py-1">
              {/* Invisible layout placeholder to ensure stable space */}
              <span className="font-display text-base md:text-lg font-bold text-transparent select-none pointer-events-none leading-snug" aria-hidden="true">
                Christite Association for Artificial<br />
                Intelligence &amp; Data Science
              </span>

              {/* Default State: Logo Image Only (Clean, transparent, original colors, glowing contrast) */}
              <div className="absolute inset-0 flex items-center transition-all duration-500 ease-out group-hover:opacity-0 group-hover:-translate-y-2 group-hover:scale-95 group-hover:blur-sm origin-left">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/caads-logo.png"
                  alt="CAADS Official Logo"
                  className="h-10 md:h-12 w-auto max-w-[200px] object-contain drop-shadow-[0_0_2px_rgba(255,255,255,0.95)] drop-shadow-[0_2px_8px_rgba(255,255,255,0.25)]"
                />
              </div>

              {/* Hover State: Full Expanded Abbreviation */}
              <span className="font-display text-sm md:text-base font-bold text-gold tracking-tight leading-snug absolute inset-0 flex items-center transition-all duration-500 ease-out opacity-0 translate-y-2 scale-105 blur-sm group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-hover:blur-0 origin-left">
                <span>
                  Christite Association for Artificial<br />
                  Intelligence &amp; Data Science
                </span>
              </span>
            </Link>
          </div>

          {/* Center: Desktop Nav (Symmetric & Mathematically Centered) */}
          <nav 
            className="hidden md:flex items-center justify-center gap-7 pointer-events-auto absolute left-1/2 -translate-x-1/2" 
            aria-label="Main navigation"
          >
            {navLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className="font-body text-sm font-medium text-ivory/90 hover:text-gold transition-colors py-1 relative after:content-[''] after:absolute after:bottom-0 after:left-0 after:w-0 after:h-0.5 after:bg-gold hover:after:w-full after:transition-all after:duration-300"
              >
                {link.name}
              </Link>
            ))}
          </nav>

          {/* Right: Dashboard / Login action button */}
          <div className="flex items-center gap-4 pointer-events-auto z-10">
            {userRole ? (
              <Link
                href="/dashboard"
                className="hidden md:inline-flex rounded-xl border border-border-gold px-4 py-2 font-body text-sm font-medium text-ivory hover:bg-gold/10 hover:text-gold transition-colors"
              >
                Dashboard
              </Link>
            ) : (
              <Link
                href="/login"
                className="hidden md:inline-flex rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 font-body text-sm font-medium text-gold hover:bg-gold hover:text-bg transition-all shadow-sm"
              >
                Portal Login
              </Link>
            )}

            <button
              className="md:hidden p-2 text-ivory pointer-events-auto"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-menu"
            >
              {mobileMenuOpen ? <X size={24} aria-hidden="true" /> : <Menu size={24} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {mobileMenuOpen && (
        <nav
          id="mobile-nav-menu"
          className="md:hidden pointer-events-auto absolute top-full left-0 right-0 bg-bg-secondary border-b border-border-gold shadow-lg py-4 px-6 flex flex-col gap-4"
          aria-label="Mobile navigation"
        >
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className="font-body text-base font-medium text-ivory py-2 border-b border-border-gold/30"
              onClick={() => setMobileMenuOpen(false)}
            >
              {link.name}
            </Link>
          ))}
          
            <div className="pt-2 pointer-events-auto">
              <Link
                href={userRole ? "/dashboard" : "/login"}
                className="inline-block w-full text-center rounded-xl border border-border-gold px-4 py-3 font-body text-base font-medium text-ivory hover:bg-gold/10 transition-colors"
                onClick={() => setMobileMenuOpen(false)}
              >
                {userRole ? "Dashboard" : "Portal Login"}
              </Link>
            </div>
        </nav>
      )}
    </header>
  );
}
