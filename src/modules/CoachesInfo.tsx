"use client";

// Coaches Information (deck page 16): the coaching team at JGS. Admins and
// the school see it; attendance stays with KLUTCH. Admins also see inactive
// coaches, after the team and lighter; the school never gets them.

import { useStore } from "@/lib/store";
import { todayISO } from "@/lib/dates";
import { PROGRAMME, teachingWeek } from "@/lib/programme";
import { SPORTS, SPORT_ICON } from "@/lib/types";
import { Icon } from "@/components/icons";
import { Avatar, BannerTitle, Card, LinkButton, PageHeader, Pill, SPORT_HEX, StatTile, TileRow } from "@/components/ui";
import { byClass, sessionClass, takes } from "./shared";

export default function CoachesInfo() {
  const { role, coaches, slots, sessions, setActive } = useStore();
  const today = todayISO();
  const week = teachingWeek(today);
  const isAdmin = role === "admin";
  const active = coaches.filter((c) => c.status === "Active");
  const inactive = isAdmin ? coaches.filter((c) => c.status !== "Active") : [];
  const sportsCovered = SPORTS.filter((s) => active.some((c) => c.sport === s));

  return (
    <div className="space-y-6">
      <PageHeader icon="users" title="Coaches Information" sub="Meet the KLUTCH coaching team at JGS." school />

      <TileRow cols={4}>
        <StatTile label="Total coaches" value={active.length} sub={inactive.length ? `${inactive.length} inactive` : undefined} icon="users" tone="blue" />
        <StatTile label="Weekly sessions" value={slots.length} icon="calendar" tone="green" />
        <StatTile label="Sports covered" value={sportsCovered.length} sub={sportsCovered.join(" | ")} icon="layers" tone="orange" />
        <StatTile label="Programme period" value={<span className="whitespace-nowrap text-[1.125rem]">{PROGRAMME.periodLabel}</span>} icon="clipboard" tone="blue" />
      </TileRow>

      <Card className="overflow-hidden">
        <BannerTitle>Coaching Team</BannerTitle>
        {active.length === 0 ? (
          <p className="p-5 text-[15px] text-muted">No coaches yet.</p>
        ) : (
          <ul className="grid gap-5 p-5 sm:grid-cols-2 xl:grid-cols-4">
            {[...active, ...inactive].map((c, i) => {
              // The classes this coach takes this week (two coaches can share a sport).
              const classes = [...new Set(sessions.filter((s) => takes(s, c.id) && s.teachingWeek === (week ?? 1)).map(sessionClass))].sort(byClass);
              const color = c.sport ? SPORT_HEX[c.sport] : "#94A3B8";
              return (
                <li
                  key={c.id}
                  className={`relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card ${c.status === "Active" ? "" : "opacity-55"}`}
                >
                  <div className="relative flex items-center gap-4 px-5 pb-4 pt-5" style={{ background: `linear-gradient(135deg, ${color}1F, transparent 70%)` }}>
                    <Avatar name={c.name} size={64} index={i} />
                    <div className="min-w-0">
                      <div className="text-[1.5rem] font-black leading-tight text-content">{c.name}</div>
                      <div className="text-[16px] font-bold text-content">{c.sport ? `${c.sport} Coach` : "Sport to be set"}</div>
                      {c.status !== "Active" && (
                        <span className="mt-1 inline-block">
                          <Pill tone="grey">Inactive</Pill>
                        </span>
                      )}
                    </div>
                    {c.sport && (
                      <Icon name={SPORT_ICON[c.sport]} size={44} strokeWidth={1.5} className="absolute right-4 top-4 opacity-90" style={{ color }} />
                    )}
                  </div>
                  <ul className="flex-1 space-y-2.5 border-t border-line px-5 py-4 text-[14.5px] text-content">
                    {(c.qualification || isAdmin) && <Line icon="layers">{c.qualification ?? <Missing />}</Line>}
                    {(c.experienceYears !== null || isAdmin) && (
                      <Line icon="award">{c.experienceYears !== null ? `${c.experienceYears}+ years experience` : <Missing />}</Line>
                    )}
                    {c.specialisation && <Line icon="users">Specialisation: {c.specialisation}</Line>}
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
                  <span aria-hidden className="h-1.5" style={{ background: color }} />
                </li>
              );
            })}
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

function Line({ icon, children }: { icon: "layers" | "award" | "users" | "school" | "phone"; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <Icon name={icon} size={18} className="mt-0.5 shrink-0 text-muted" />
      <span>{children}</span>
    </li>
  );
}

const Missing = () => <span className="text-muted">Not added yet</span>;
