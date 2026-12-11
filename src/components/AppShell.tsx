"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  FileSpreadsheet,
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
    { href: "/", label: "Contract Pipeline", icon: FileSpreadsheet },
    { href: "/suppliers", label: "Rock & Mulch Yards", icon: MapPin },
    { href: "/settings", label: "Set-Price Book", icon: BookOpen },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="no-print sticky top-0 z-40 bg-brand-950 text-white border-b border-brand-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-lg bg-brand-500/20 border border-brand-500/40 flex items-center justify-center text-brand-200">
              <Trees className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-base tracking-tight leading-none">
                Harrison Landscape Pro
              </div>
              <div className="text-[11px] text-brand-200/80 font-medium mt-0.5">
                Set-Price Commercial Contracts · 100% Subcontracted
              </div>
            </div>
          </Link>

          <nav className="flex items-center gap-1 sm:gap-2">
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
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? "bg-brand-800 text-white"
                      : "text-brand-100/80 hover:text-white hover:bg-brand-900"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {onNewBid ? (
              <button
                onClick={onNewBid}
                className="inline-flex items-center gap-1.5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 rounded-lg transition-colors shadow-sm"
              >
                <PlusCircle className="w-4 h-4" />
                <span>New Contract</span>
              </button>
            ) : (
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 rounded-lg transition-colors shadow-sm"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Pipeline</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}
