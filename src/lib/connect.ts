// KLUTCH Connect: the sports newsletter the school sees first (src/modules/Connect.tsx).
// One edition at a time. The copy is KLUTCH's, word for word from the newsletter
// copy document (December 2026); change it here.
//
// Before an edition is published, KLUTCH confirms (the copy document's own
// checklist):
//   - the photographs are authentic and approved, and so is any feedback quoted;
//   - the advisor's appointment and honorary role;
//   - the founders' credentials;
//   - the assessment status and the athletics date.
// No invented testimonials or unverified figures. Until `published` is true,
// only the admin view shows the edition, marked as a draft.
//
// Photographs: put each in public/connect/ and set its `photo` (`position` keeps
// the people in frame when a box crops it). A story without one shows the brand
// artwork drawn for it.

import type { IconName } from "@/components/icons";
import type { ModuleKey } from "./nav";

export type StoryArt = "pet" | "advisor" | "track" | "houses" | "academy" | "founders" | "team" | "signage" | "stage" | "voice";

export interface Photo {
  src: string;
  alt: string;
  /** CSS object-position, e.g. "50% 52%"; centred when left out. */
  position?: string;
  /** A landscape photo: in a gallery it takes two columns. */
  wide?: boolean;
}

export interface Story {
  id: string;
  /** The small tag above the headline. */
  kicker: string;
  title: string;
  summary: string;
  /** A full article, opened with "Read story". */
  article?: { paragraphs: string[]; closing?: string; gallery?: Photo[] };
  /** Or a link to one of the dashboard's pages. */
  link?: { page: ModuleKey; label: string };
  photo: Photo | null;
  /** Or several portraits side by side in place of one photo (the founders). */
  portraits?: Photo[];
  art: StoryArt;
  icon?: IconName;
}

export interface Founder {
  name: string;
  bio: string;
}

export interface Quote {
  text: string;
  by: string; // "Class 9 student", "JGS management"
}

export const CONNECT = {
  /** false: only the admin view shows this edition, as a draft. Published to the school on 7 December 2026. */
  published: true,
  edition: "JGS edition",
  month: "2026-12",
  shortMonth: "Dec 2026",

  highlights: [
    { icon: "runner", text: "CISCE 600-metre assessments underway" },
    { icon: "trophy", text: "Three inter-house tournaments supported" },
    { icon: "calendar", text: "Athletics upcoming" },
  ] satisfies { icon: IconName; text: string }[],

  cover: {
    id: "cover",
    kicker: "Cover story",
    title: "A New Chapter for Sport at JGS",
    summary:
      "Structured PET, active coaching and progressive skill development are bringing a more purposeful sporting experience to Classes 8–12.",
    article: {
      paragraphs: [
        "KLUTCH SportsEd began its journey at Johnson Grammar School, Mallapur, on 2 November 2026, with a clear purpose: to make every PET period a meaningful learning experience.",
        "Through planned sports rotations, structured drills, purposeful equipment use and active on-ground coaching, students are learning not only how to play, but also why each skill matters. Coaches have observed encouraging student engagement, teamwork and responsiveness to technical guidance.",
        "During the initial weeks, the team adapted to changing facility availability and Annual Day rehearsals while continuing to deliver planned sporting activities. The transition towards structured sports education has been encouraging.",
        "As former JGS students, the founders are committed to reinforcing the school’s values of discipline, communication and respect while working alongside management to build a stronger sporting ecosystem.",
        "The six-month programme is a foundation for meaningful participation, skill development and future sporting pathways.",
      ],
      gallery: [
        { src: "/connect/pet-game.jpg", alt: "Students in their house colours play basketball on the JGS court while a KLUTCH coach watches from the centre circle", wide: true },
        { src: "/connect/klutch-game.jpg", alt: "A KLUTCH coach in the team jacket watches students play basketball", wide: true },
      ],
    },
    photo: {
      src: "/connect/pet-drill.jpg",
      alt: "A KLUTCH coach directs a student dribbling through cones on the JGS basketball court as the others wait their turn",
      position: "50% 76%",
    },
    art: "pet",
  } satisfies Story,

  pride: {
    id: "pride",
    kicker: "KLUTCH Pride",
    title: "Congratulations to Our Honorary Sporting Advisor on Leading Team India",
    summary:
      "Anandhi Duraiswamy, a distinguished coach with three decades of experience, has been appointed Head Coach of the Indian Women’s Basketball Team.",
    article: {
      paragraphs: [
        "KLUTCH SportsEd proudly celebrates Anandhi Duraiswamy’s appointment as Head Coach of the Indian Women’s Basketball Team. Her coaching journey, which began in 1996, includes experience with Indian Railways and guiding Telangana to its historic first national championship medal.",
        "As Honorary Sporting Advisor, her experience and professional network support KLUTCH in identifying qualified coaches, strengthening coaching standards and encouraging effective teaching practices at the grassroots level.",
        "Her sporting journey has also been a profound influence on one of KLUTCH’s founders, inspiring a passion for sport that helped shape the organisation’s vision. We congratulate her on this remarkable milestone and wish her continued success.",
      ],
      closing: "National expertise. Grassroots impact. A shared vision for sporting excellence.",
    },
    photo: { src: "/connect/advisor.jpg", alt: "Anandhi Duraiswamy with members of the Indian team, in Team India blazers", position: "50% 24%" },
    art: "advisor",
  } satisfies Story,
  /** The honour, set on the advisor's card. */
  prideBadge: { name: "Anandhi Duraiswamy", honour: "Head Coach, Indian Women’s Basketball Team" },

  // The three stories after the founders and the team.
  updates: [
    {
      id: "assessments",
      kicker: "Scientific curriculum & assessments",
      title: "CISCE 600-Metre Assessments: Structured Execution at JGS",
      summary:
        "Team KLUTCH is conducting section-wise 600-metre assessments during scheduled PET periods, ensuring an organised fitness evaluation process.",
      photo: null,
      art: "track",
    },
    {
      id: "tournaments",
      kicker: "Inter-house tournaments",
      title: "Three Tournaments Supported. One More to Go.",
      summary:
        "Team KLUTCH has supported Basketball, Volleyball and Kabaddi inter-house tournaments through on-ground coordination and coaching assistance. Athletics is next.",
      link: { page: "tournaments", label: "View tournaments" },
      photo: null,
      art: "houses",
    },
    {
      id: "academy",
      kicker: "After-school basketball academy",
      title: "Visible Skill Progress. Enthusiastic Student Feedback.",
      summary:
        "Structured drills and technical coaching are helping students improve their basketball skills. Successful layups were observed within the first week, alongside encouraging student feedback.",
      photo: { src: "/connect/layup.jpg", alt: "A KLUTCH coach rises to lay the ball up on the JGS basketball court as students line up to watch", position: "50% 30%" },
      art: "academy",
    },
  ] satisfies Story[],

  founders: {
    id: "founders",
    kicker: "The founders & vision",
    title: "Three Journeys. One Vision. The Story Behind KLUTCH.",
    summary:
      "Three childhood friends from JGS, united by sport and entrepreneurship, are building a scientific approach to school sports education.",
    article: {
      paragraphs: [
        "KLUTCH began long before the company itself, in the classrooms and playgrounds of Johnson Grammar School. Three childhood friends, united by a passion for sport, followed different professional journeys before coming together with a shared purpose: to make sports education more meaningful for children.",
        "Inspired by SHAPE America’s physical education frameworks, KLUTCH has developed its own curriculum tailored to Indian schools. It integrates structured teaching, qualified coaches, progressive skills, modern equipment, assessments and competitive opportunities, complementing the school’s existing resources and values.",
        "KLUTCH SportsEd is the foundation of a larger vision: a sporting ecosystem connecting grassroots participation, education, infrastructure and professional pathways. Returning to JGS is an opportunity to give back to the institution that shaped the founders’ formative years.",
      ],
      closing: "Sport is a subject now.",
    },
    photo: null,
    // KLUTCH's collage of the three founders (7 December 2026), cut into its three panels.
    // Not matched to names: the collage doesn't say who is who.
    portraits: [
      { src: "/connect/founder-1.jpg", alt: "A KLUTCH founder dribbling a basketball in a match", position: "38% 14%" },
      { src: "/connect/founder-2.jpg", alt: "A KLUTCH founder standing on the pitch of a football stadium", position: "50% 58%" },
      { src: "/connect/founder-3.jpg", alt: "A KLUTCH founder in a suit and sunglasses", position: "35% 10%" },
    ],
    art: "founders",
  } satisfies Story,
  founderBios: [
    {
      name: "Siddharth Kashyap",
      bio: "National-level Taekwondo athlete with a BBA in Sports Management, Diploma in Science and MBA. His entrepreneurial experience through KDI Kochila Design and Infra Private Limited brings sports and healthcare infrastructure expertise to KLUTCH.",
    },
    {
      name: "Vignesh Kumar",
      bio: "Active Telangana basketball player with senior national competition and city-league experience. His competitive sporting background brings practical insight into athlete development and basketball coaching.",
    },
    {
      name: "Karthikeya Koora",
      bio: "Pharmaceutical industry entrepreneur with a deep passion for sport and a shared commitment to building a meaningful grassroots sporting ecosystem.",
    },
  ] satisfies Founder[],

  team: {
    id: "team",
    kicker: "Our team",
    title: "Expertise Behind Every PET Period",
    summary:
      "National-level athletes, qualified coaches and sporting medallists bring competitive experience and professional expertise to structured sports education at JGS.",
    link: { page: "coach-info", label: "Meet the coaches" },
    // The coaches' own photos from Coach Onboarding stand in until a team photo is added.
    photo: null,
    art: "team",
  } satisfies Story,

  // The last three stories.
  more: [
    {
      id: "culture",
      kicker: "Sports culture initiatives",
      title: "Beyond Sport: Reinforcing the Values of JGS",
      summary:
        "KLUTCH is introducing English communication signage across sporting facilities, with coaches encouraging clear communication, discipline and respect during PET sessions.",
      photo: null,
      art: "signage",
      icon: "trophy",
    },
    {
      id: "annual-day",
      kicker: "Annual Day & school partnership",
      title: "Supporting JGS Beyond the Sporting Arena",
      summary:
        "Team KLUTCH extended its support to the school’s Annual Day through event coordination and on-ground assistance, earning encouraging feedback from management.",
      photo: null,
      art: "stage",
      icon: "calendar",
    },
    {
      id: "voice",
      kicker: "Student & school voice",
      title: "Listening. Learning. Improving Together.",
      summary: "Encouraging student responses and school feedback help guide the continued improvement of the KLUTCH programme.",
      photo: null,
      art: "voice",
      icon: "message",
    },
  ] satisfies Story[],
  /** Only authentic, approved quotations. None yet. */
  quotes: [] as Quote[],

  /** The band at the foot. The date comes from the session sheet or the events page once one is set. */
  next: { title: "Inter-House Athletics", sport: "Athletics" },
};

/** Every story with a full article, by id. */
export const ARTICLES: Story[] = [CONNECT.cover, CONNECT.pride, CONNECT.founders];
