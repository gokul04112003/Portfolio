"use client";

import React from "react";
import { PROFILE } from "@/data/portfolio";

export type PortfolioView = "hero" | "portfolio" | "about" | "contacts";

interface EditorialNavProps {
  activeView: PortfolioView;
  onNavigate: (view: PortfolioView) => void;
  theme: "dark" | "cream";
}

const NAV_ITEMS: { id: Exclude<PortfolioView, "hero">; label: string }[] = [
  { id: "portfolio", label: "Portfolio" },
  { id: "about", label: "About" },
  { id: "contacts", label: "Contacts" },
];

export function EditorialNav({ activeView, onNavigate, theme }: EditorialNavProps) {
  const isCream = theme === "cream";

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 px-6 py-5 sm:px-9 sm:py-6">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate("hero")}
          className={`pointer-events-auto cursor-pointer whitespace-nowrap font-display text-sm font-medium tracking-tight transition-opacity hover:opacity-80 sm:text-base ${
            isCream
              ? "rounded-full border border-[#191715]/10 bg-[#eae4da]/85 px-3.5 py-1 text-[#191715] backdrop-blur-md"
              : "text-[#f5f1e8]"
          }`}
        >
          {PROFILE.name}
        </button>

        <nav
          aria-label="Primary navigation"
          className={`pointer-events-auto flex items-center gap-5 sm:gap-7 ${
            isCream
              ? "rounded-full border border-[#191715]/10 bg-[#eae4da]/85 px-4 py-1 backdrop-blur-md"
              : ""
          }`}
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? "page" : undefined}
                className={`cursor-pointer whitespace-nowrap font-display text-sm transition-all sm:text-[15px] ${
                  isCream
                    ? active
                      ? "font-semibold text-[#c83e2b] underline decoration-[#c83e2b]/60 underline-offset-4"
                      : "text-[#191715]/75 hover:text-[#191715]"
                    : active
                      ? "font-semibold text-[#ede26a] underline decoration-[#ede26a]/70 underline-offset-4"
                      : "text-[#f5f1e8]/80 hover:text-[#f5f1e8]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
