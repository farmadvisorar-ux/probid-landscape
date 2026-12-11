"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Calculator,
  Home,
  MapPin,
  PlusCircle,
  Trees,
} from "lucide-react";

interface AppShellProps {
  children: React.ReactNode;
  onNewBid?: () => void;
}

export function AppShell({ children, onNewBid }: AppShellProps) {
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Home", icon: Home },
    { href: "/calculators", label: "Calculators", icon: Calculator },
    { href: "/suppliers", label: "Supply Yards", icon: MapPin },
    { href: "/settings", label: "Set-Price Book", icon: BookOpen },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="no-print sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-15 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2.5 shrink-0 group"
              title="Go to Home Dashboard"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-sm group-hover:bg-emerald-500 transition-colors">
                <Trees className="w-5 h-5" />
              </div>
              <div className="hidden sm:block">
                <div className="font-bold text-sm tracking-tight leading-none">
                  Harrison Landscape Pro
                </div>
                <div className="text-[11px] text-slate-400 font-medium mt-0.5">
                  Commercial Contract Estimating
                </div>
              </div>
            </Link>

            {pathname !== "/" && (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 transition-colors"
              >
                <Home className="w-3.5 h-3.5 text-emerald-400" />
                <span>Home</span>
              </Link>
            )}
          </div>

          <nav className="flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                    active
                      ? "bg-emerald-600 text-white"
                      : "text-slate-300 hover:text-white hover:bg-slate-800"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className={item.href === "/" ? "inline" : "hidden md:inline"}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {onNewBid ? (
              <button
                onClick={onNewBid}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-lg transition-colors shadow-sm"
              >
                <PlusCircle className="w-4 h-4" />
                <span>New Estimate</span>
              </button>
            ) : (
              <Link
                href="/?create=1"
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-lg transition-colors shadow-sm"
              >
                <PlusCircle className="w-4 h-4" />
                <span>New Estimate</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}
