"use client";

// Coaches Information (deck page 16): the coaching team at JGS side by side,
// each with a photo, qualifications and achievements, in team order (one male
// and one female coach beside each other). Admins and the school see it, with
// Attendance as the next tab. Admins also see inactive coaches, after the team
// and lighter; the school never gets them.

import { useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { KLUTCH_SPORTS_COVERED, PROGRAMME, SPORT_PLAN, teachingWeek } from "@/lib/programme";
import { SPORTS, SPORT_ICON, type Coach } from "@/lib/types";
import { Icon } from "@/components/icons";
import { AVATAR_TONES, BannerTitle, Card, LinkButton, PageHeader, Pill, SPORT_HEX, StatTile, TileRow } from "@/components/ui";
import { byClass, sessionClass, takes, teamInOrder } from "./shared";

export default function CoachesInfo() {
  const { role, coaches, slots, sessions, setActive } = useStore();
  const today = todayISO();
  const week = teachingWeek(today);
  const isAdmin = role === "admin";
  const active = coaches.filter((c) => c.status === "Active");
  const inactive = isAdmin ? coaches.filter((c) => c.status !== "Active") : [];
  // The sports JGS plays, Badminton included before any coach has it as their main sport.
  const sportsAtJgs = SPORTS.filter((s) => SPORT_PLAN[s] > 0);
  // One male and one female coach beside each other (coaches.team_order).
  const team = teamInOrder(isAdmin ? coaches : active);

  return (
    <div className="space-y-6">
      <PageHeader icon="users" title="Coaches Information" sub="Meet the KLUTCH coaching team at JGS." school />

      <TileRow cols={4}>
        <StatTile label="Total coaches" value={active.length} sub={inactive.length ? `${inactive.length} inactive` : undefined} icon="users" tone="blue" />
        <StatTile label="Weekly sessions" value={slots.length} icon="calendar" tone="green" />
        <StatTile label="Sports covered by KLUTCH" value={KLUTCH_SPORTS_COVERED} sub={`At JGS: ${sportsAtJgs.join(" | ")}`} icon="layers" tone="orange" />
        <StatTile label="Programme period" value={<span className="whitespace-nowrap text-[1.125rem]">{PROGRAMME.periodLabel}</span>} icon="clipboard" tone="blue" />
      </TileRow>

      <Card className="overflow-hidden">
        <BannerTitle>Coaching Team</BannerTitle>
        {active.length === 0 ? (
          <p className="p-5 text-[15px] text-muted">No coaches yet.</p>
        ) : (
          // Side by side: the whole team in one row on a laptop, two to a row on a tablet.
          <ul className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
            {team.map((c, i) => (
              <CoachProfile
                key={c.id}
                coach={c}
                index={i}
                isAdmin={isAdmin}
                // The classes this coach takes this week (two coaches can share a sport).
                classes={[...new Set(sessions.filter((s) => takes(s, c.id) && s.teachingWeek === (week ?? 1)).map(sessionClass))].sort(byClass)}
              />
            ))}
          </ul>
        )}
      </Card>
      {role === "admin" && (
        <p className="text-[14px] text-muted">
          Details come from Coach Onboarding. <LinkButton onClick={() => setActive("onboarding")}>Edit coaches</LinkButton>
        </p>
      )}
    </div>
  );
}

function CoachProfile({ coach: c, index, isAdmin, classes }: { coach: Coach; index: number; isAdmin: boolean; classes: string[] }) {
  const color = c.sport ? SPORT_HEX[c.sport] : "#94A3B8";
  const shownName = c.fullName ?? c.name;
  // "Tholla Kannarao" is "Kanna" in the session plan; say so where it isn't obvious.
  const alias = c.fullName && !c.fullName.toLowerCase().split(/[\s.]+/).includes(c.name.toLowerCase()) ? c.name : null;
  const expertise = (c.specialisation ?? "")
    .split(/\s*[,·|]\s*/)
    .map((x) => x.trim())
    .filter(Boolean);
  const qualifications = c.qualifications.length ? c.qualifications : c.qualification ? [c.qualification] : [];
  const initials = shownName
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <li className={`relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card ${c.status === "Active" ? "" : "opacity-55"}`}>
      <div className="relative aspect-[4/3] shrink-0 overflow-hidden sm:aspect-[4/5]" style={{ background: `linear-gradient(160deg, ${color}33, ${color}0D 70%)` }}>
        {c.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- static photos sized for this card
          <img src={c.photoUrl} alt={`${shownName}, ${c.headline ?? "KLUTCH coach"}`} width={640} height={800} loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[50%_18%]" />
        ) : (
          <span aria-hidden className={`absolute inset-0 flex items-center justify-center text-[3.25rem] font-black ${AVATAR_TONES[index % AVATAR_TONES.length]}`}>
            {initials}
          </span>
        )}
        {c.sport && (
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[12.5px] font-extrabold text-[#0B2550] shadow-sm">
            <Icon name={SPORT_ICON[c.sport]} size={15} strokeWidth={2} style={{ color }} />
            {c.sport} at JGS
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col px-4 pb-5 pt-4">
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          <h3 className="text-[1.25rem] font-black leading-tight text-content">{shownName}</h3>
          {c.status !== "Active" && <Pill tone="grey">Inactive</Pill>}
        </div>
        <p className="mt-0.5 text-[14.5px] font-bold text-content/80">{c.headline ?? (c.sport ? `${c.sport} Coach` : "Sport to be set")}</p>
        {alias && <p className="text-[12.5px] text-muted">Shown as {alias} in the session plan</p>}
        {c.bio && <p className="mt-2.5 text-[14px] leading-relaxed text-content">{c.bio}</p>}

        <div className="mt-3 grid gap-3 text-[13.5px] text-content">
          {(qualifications.length > 0 || isAdmin) && (
            <Facts icon="award" title="Qualifications">
              {qualifications.length ? qualifications.map((q) => <li key={q}>{q}</li>) : <li className="text-muted">Not added yet</li>}
            </Facts>
          )}
          {c.achievements.length > 0 && (
            <Facts icon="medal" title="Achievements">
              {c.achievements.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </Facts>
          )}
        </div>
        {c.experienceYears !== null && <p className="mt-2 text-[13.5px] text-content">{c.experienceYears}+ years of coaching experience</p>}

        {expertise.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Core expertise">
            {expertise.map((x) => (
              <li key={x} className="rounded-full border border-line bg-elevated px-2.5 py-0.5 text-[12.5px] font-semibold text-content">
                {x}
              </li>
            ))}
          </ul>
        )}

        {/* At the foot of the card, level across the row. */}
        <div aria-hidden className="min-h-4 flex-1" />
        <ul className="space-y-1.5 border-t border-line pt-3 text-[13.5px] text-content">
          <Line icon="school">{classes.length ? `This week: ${classes.join(", ")}` : "No classes this week"}</Line>
          {(c.phone || isAdmin) && (
            <Line icon="phone">
              {c.phone ? (
                <a href={`tel:${c.phone}`} className="font-semibold text-accent hover:underline">
                  {c.phone}
                </a>
              ) : (
                <Missing />
              )}
            </Line>
          )}
        </ul>
      </div>
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-1.5" style={{ background: color }} />
    </li>
  );
}

function Facts({ icon, title, children }: { icon: "award" | "medal"; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h4 className="flex items-center gap-1.5 text-[13px] font-extrabold text-content">
        <Icon name={icon} size={16} className="text-klutch-orange" />
        {title}
      </h4>
      <ul className="mt-1 space-y-1 pl-[1.375rem] leading-snug [&>li]:relative [&>li]:before:absolute [&>li]:before:-left-3 [&>li]:before:top-[0.55em] [&>li]:before:h-1 [&>li]:before:w-1 [&>li]:before:rounded-full [&>li]:before:bg-faint">
        {children}
      </ul>
    </section>
  );
}

function Line({ icon, children }: { icon: "layers" | "award" | "users" | "school" | "phone"; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <Icon name={icon} size={18} className="mt-0.5 shrink-0 text-muted" />
      <span>{children}</span>
    </li>
  );
}

const Missing = () => <span className="text-muted">Not added yet</span>;
