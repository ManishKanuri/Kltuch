"use client";

// The frame around the sign-in and request-access pages (deck pages 1–3):
// the athletes photo on the left, the KLUTCH masthead and a white card on the
// right, with the brand swooshes in the corners.

import Image from "next/image";
import { useState } from "react";
import { Icon, type IconName } from "./icons";

export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#F7FAFF] lg:flex-row">
      <section
        aria-hidden
        className="relative h-56 shrink-0 bg-klutch-navy sm:h-72 lg:h-auto lg:w-[46%] lg:[clip-path:polygon(0_0,100%_0,86%_100%,0_100%)]"
      >
        <Image src="/brand/login-photo.jpg" alt="" fill priority sizes="(min-width: 1024px) 46vw, 100vw" className="object-cover object-left-top" />
      </section>

      <img
        src="/brand/swoosh.svg"
        alt=""
        aria-hidden
        className="pointer-events-none absolute -right-28 -top-6 hidden w-[30rem] max-w-none rotate-[8deg] opacity-90 lg:block"
      />
      <img
        src="/brand/swoosh.svg"
        alt=""
        aria-hidden
        className="pointer-events-none absolute -bottom-10 -right-24 hidden w-[30rem] max-w-none -scale-y-100 opacity-90 lg:block"
      />

      <main className="relative flex flex-1 flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Image src="/brand/logo-k.png" alt="" width={84} height={90} className="h-20 w-auto" priority />
          <div className="mt-2 text-[2.25rem] font-black italic leading-none tracking-[-0.03em] text-klutch-navy sm:text-[2.75rem]">KLUTCH SportsEd</div>
          <div className="mt-2 flex items-center gap-3 text-[15px] font-semibold italic text-klutch-navy-3 sm:text-[17px]">
            <span aria-hidden className="h-[3px] w-8 rounded-full bg-klutch-orange" />
            School Sports Development Programme
            <span aria-hidden className="h-[3px] w-8 rounded-full bg-klutch-orange" />
          </div>
        </div>
        <div className="w-full max-w-[30rem]">{children}</div>
      </main>
    </div>
  );
}

export function AuthCard({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-line/70 bg-surface px-6 py-7 shadow-[0_20px_50px_-24px_rgba(1,24,53,0.35)] sm:px-8">
      <h1 className="text-center text-[1.75rem] font-extrabold leading-tight tracking-[-0.01em] text-klutch-navy">{title}</h1>
      <span aria-hidden className="mx-auto mt-2 block h-1 w-16 rounded-full bg-[#8BD400]" />
      {sub && <p className="mt-3 text-center text-[15.5px] font-semibold text-klutch-navy-3">{sub}</p>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

/** A field with an icon inside, as in the deck. */
export function AuthField({
  icon,
  label,
  type = "text",
  value,
  onChange,
  autoComplete,
  placeholder,
  minLength,
}: {
  icon: IconName;
  label: string;
  type?: "text" | "email" | "password";
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  placeholder?: string;
  minLength?: number;
}) {
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  return (
    <label className="relative block">
      <span className="sr-only">{label}</span>
      <Icon name={icon} size={22} strokeWidth={1.7} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-klutch-navy" />
      <input
        type={isPassword && shown ? "text" : type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        placeholder={placeholder ?? label}
        minLength={minLength}
        required
        className="h-14 w-full rounded-2xl border border-line bg-surface pl-12 pr-12 text-[16px] text-content shadow-[inset_0_1px_2px_rgba(1,24,53,0.04)] outline-none transition-colors placeholder:text-[#5B6987] focus:border-klutch-blue focus:shadow-[0_0_0_3px_rgba(0,108,246,0.16)]"
      />
      {isPassword && (
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? "Hide password" : "Show password"}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-klutch-navy hover:bg-elevated"
        >
          <Icon name={shown ? "eye" : "eye-off"} size={21} strokeWidth={1.7} />
        </button>
      )}
    </label>
  );
}

export function AuthButton({ children, busy, disabled }: { children: React.ReactNode; busy?: boolean; disabled?: boolean }) {
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#0E5BE8] to-[#0A47C2] text-[18px] font-bold text-white shadow-[0_10px_24px_-12px_rgba(0,70,200,0.9)] transition-[filter] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
    >
      {children}
      {!busy && <Icon name="arrow-right" size={20} strokeWidth={2.2} />}
    </button>
  );
}

export function AuthMessage({ tone, children }: { tone: "error" | "info"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-xl px-3 py-2.5 text-[14px] ${tone === "error" ? "bg-[#FDE8E8] text-[#8F1D1D]" : "bg-[#EAF2FF] text-[#0B3A8C]"}`}
    >
      <Icon name="info" size={17} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  );
}
