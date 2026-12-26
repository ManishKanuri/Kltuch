"use client";

// The KLUTCH portal's front door: the frame around the start screen, sign-in
// and request-access pages. The night court and what the portal does on the
// left, a white card on the right.

import Image from "next/image";
import { Figtree } from "next/font/google";
import { useState } from "react";
import { Icon, type IconName } from "./icons";

// A geometric sans for these pages only; the dashboard keeps its own type.
const portalSans = Figtree({ subsets: ["latin"], display: "swap" });

const SUPPORT_PHONE = { href: "tel:+918008789473", label: "+91 80087 89473" };
const SUPPORT_SITE = { href: "https://www.klutchsportsedu.com", label: "klutchsportsedu.com" };

const FEATURES: { icon: IconName; label: [string, string] }[] = [
  { icon: "calendar-grid", label: ["Programme", "Delivery"] },
  { icon: "analytics", label: ["Tracking &", "Analytics"] },
  { icon: "trophy", label: ["Tournaments", "& Results"] },
  { icon: "users", label: ["Coach", "Management"] },
];

const ASSURANCES: { icon: IconName; label: [string, string] }[] = [
  { icon: "shield-check", label: ["Secure & Role-based", "Access"] },
  { icon: "cloud-up", label: ["Real-time", "Updates"] },
  { icon: "laptop", label: ["Optimised for", "Web & Mobile"] },
];

export function AuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${portalSans.className} relative isolate flex min-h-screen flex-col overflow-hidden bg-[#04143A] lg:flex-row lg:items-center lg:justify-center`}>
      {/* Runs past the foot of short laptop screens, so the ball clears the tiles. */}
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-full short:lg:h-[calc(100%+4.5rem)]">
        <Image src="/brand/portal-court.jpg" alt="" fill priority sizes="100vw" className="object-cover object-left-bottom" />
      </div>
      <PortalSwooshes />

      <section className="relative px-5 pb-6 pt-7 text-white sm:px-10 lg:w-[46%] lg:max-w-[40rem] lg:self-stretch lg:py-12 lg:pl-14 lg:pr-8 short:lg:py-7 xl:pl-16">
        <div className="flex items-center gap-4">
          <Image src="/brand/logo-k.png" alt="" width={70} height={75} priority className="h-14 w-auto brightness-[1.55] lg:h-[4.5rem] short:lg:h-14" />
          <span aria-hidden className="h-12 w-px bg-white/45 lg:h-14 short:lg:h-12" />
          <div>
            <div className="text-[1.45rem] font-bold leading-none tracking-[-0.01em] sm:text-[1.7rem]">KLUTCH SportsEd</div>
            <div className="mt-2 text-[11.5px] font-semibold tracking-[0.1em] sm:text-[13px]">
              SPORTS <span className="text-klutch-orange">•</span> STRUCTURE <span className="text-klutch-orange">•</span> SCIENCE
            </div>
          </div>
        </div>

        <p className="mt-7 text-[2rem] font-extrabold leading-[1.06] tracking-[-0.02em] sm:text-[2.6rem] lg:mt-10 lg:text-[3.1rem] short:lg:mt-6 short:lg:text-[2.6rem] xl:text-[3.5rem]">
          School Sports <br className="hidden lg:block" />
          Development <span className="text-[#FF8A2B] lg:block">Portal</span>
        </p>
        <span aria-hidden className="mt-4 block h-1 w-24 rounded-full bg-klutch-lime lg:mt-5" />
        <p className="mt-4 hidden max-w-[27rem] text-[1.1rem] leading-relaxed text-white/95 sm:block lg:mt-5 short:lg:text-[1rem]">
          A comprehensive, data-driven platform to plan, deliver, track and showcase the school sports programme.
        </p>

        <ul className="mt-7 hidden max-w-[33rem] grid-cols-4 gap-3 lg:grid short:lg:mt-5">
          {FEATURES.map((f) => (
            <li
              key={f.icon}
              className="flex flex-col items-center rounded-xl border border-white/15 bg-[#0E3470]/70 px-1 pb-3 pt-3.5 text-center text-[13px] font-semibold leading-tight backdrop-blur-sm"
            >
              <Icon name={f.icon} size={34} strokeWidth={1.5} className="mb-2" />
              {f.label[0]}
              <br />
              {f.label[1]}
            </li>
          ))}
        </ul>
      </section>

      <main className="relative flex w-full flex-1 items-start justify-center px-3 pb-8 sm:px-8 lg:w-auto lg:max-w-[42rem] lg:items-center lg:py-8 lg:pl-0 lg:pr-12 short:lg:py-4">
        <div className="relative w-full max-w-[38rem] rounded-[1.75rem] bg-white px-5 pb-6 pt-7 shadow-[0_30px_80px_-20px_rgba(0,8,30,0.75)] sm:px-10 short:lg:pb-4 short:lg:pt-5">
          <CardStripes />
          <header className="text-center">
            <h1>
              <span className="flex items-center justify-center gap-3 text-[13px] font-semibold tracking-[0.2em] text-[#4A5A7D] sm:text-[15px]">
                <span aria-hidden className="h-px w-8 bg-[#8493B3] sm:w-10" />
                WELCOME TO
                <span aria-hidden className="h-px w-8 bg-[#8493B3] sm:w-10" />
              </span>
              <span className="mt-1 block text-[2rem] font-extrabold leading-tight tracking-[-0.02em] text-[#08153F] sm:text-[2.6rem] short:lg:text-[2.2rem]">KLUTCH SportsEd</span>
            </h1>
            <p className="mx-auto mt-1.5 w-fit rounded-lg bg-gradient-to-r from-[#D2500C] to-[#C8470A] px-4 py-1.5 text-[12px] font-bold tracking-[0.2em] text-white sm:text-[14.5px]">
              SCHOOL SPORTS PORTAL
            </p>
          </header>

          <div className="mt-6 short:lg:mt-4">{children}</div>

          <SupportLine />
          <ul className="mt-4 grid grid-cols-3 border-t border-[#E3E9F3] pt-4 short:lg:mt-3 short:lg:pt-3">
            {ASSURANCES.map((a, i) => (
              <li
                key={a.icon}
                className={`flex flex-col items-center justify-center gap-1.5 text-center text-[11.5px] font-semibold leading-tight text-[#0D1B3E] sm:flex-row sm:gap-2.5 sm:text-left sm:text-[12px] ${i ? "border-l border-[#E3E9F3]" : ""}`}
              >
                <Icon name={a.icon} size={24} strokeWidth={1.6} className="shrink-0" />
                <span>
                  {a.label[0]}
                  <br />
                  {a.label[1]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}

/** "Contact KLUTCH Support" opens the phone number and website in place. */
function SupportLine() {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-5 border-t border-[#E3E9F3] pt-4 short:lg:mt-3 short:lg:pt-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[14px] text-[#4A5A7D]">
          <Icon name="info" size={19} strokeWidth={1.6} /> Need help with access?
        </span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="klutch-support"
          className="flex min-h-10 items-center gap-2 rounded-xl border border-[#1C62DB] px-4 text-[14px] font-bold text-[#0F54CC] transition-colors hover:bg-[#EDF4FF]"
        >
          <Icon name="headset" size={19} /> Contact KLUTCH Support
        </button>
      </div>
      <div id="klutch-support" hidden={!open}>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 rounded-xl bg-[#EDF4FF] px-4 py-3 text-[15px] font-bold text-[#0F54CC]">
          <a href={SUPPORT_PHONE.href} className="flex items-center gap-2 hover:underline">
            <Icon name="phone" size={17} /> {SUPPORT_PHONE.label}
          </a>
          <a href={SUPPORT_SITE.href} target="_blank" rel="noreferrer" className="flex items-center gap-2 hover:underline">
            <Icon name="arrow-right" size={17} /> {SUPPORT_SITE.label}
          </a>
        </div>
      </div>
    </div>
  );
}

/** The brand's bands: down from the top right, and up from the bottom left. */
function PortalSwooshes() {
  return (
    <>
      <svg aria-hidden viewBox="0 0 420 300" className="pointer-events-none absolute right-0 top-0 -z-10 w-20 sm:w-40 lg:w-[26rem]">
        <path d="M60 0H180C120 40 70 90 30 160C20 100 30 40 60 0Z" fill="#FF8A2B" />
        <path d="M190 0H310C210 40 120 120 70 230C70 130 110 50 190 0Z" fill="#1666EE" />
        <path d="M325 0H420V70C300 90 190 170 130 300C130 160 200 50 325 0Z" fill="#B3F000" />
      </svg>
      <svg aria-hidden viewBox="0 0 300 220" className="pointer-events-none absolute bottom-0 left-0 -z-10 hidden w-56 lg:block">
        <path d="M0 40C40 110 100 170 190 220H120C70 190 30 150 0 105Z" fill="#B3F000" />
        <path d="M0 112C60 165 150 205 280 220H0Z" fill="#FF8A2B" />
        <path d="M0 178C30 195 60 210 100 220H0Z" fill="#1666EE" />
      </svg>
    </>
  );
}

/** Three slanted stripes across the card's top-right corner. */
function CardStripes() {
  return (
    <svg aria-hidden viewBox="0 0 100 52" className="pointer-events-none absolute right-3 top-0 w-12 sm:right-4 sm:w-[5.5rem]">
      <path d="M26 0H44L18 52H0Z" fill="#F26A1B" />
      <path d="M53 0H71L45 52H27Z" fill="#1666EE" />
      <path d="M80 0H98L72 52H54Z" fill="#A6E22A" />
    </svg>
  );
}

/** One step inside the card: its title, a line of explanation and its form. */
export function AuthCard({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="text-[1.3rem] font-bold leading-tight text-[#08153F]">{title}</h2>
      {sub && <p className="mt-1 text-[15px] text-[#4A5A7D]">{sub}</p>}
      <div className="mt-4">{children}</div>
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
