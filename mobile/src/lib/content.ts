/**
 * About CYC content (Figma: About CYC pages). Everything in [brackets] is a
 * placeholder from the designs: CYC needs to supply the real text before
 * launch. Edit it here; no other code changes are needed.
 */

export const CYC_CONTACT = {
  email: "support@cyc.org",
  phone: "[Phone]",
};

export const ABOUT = {
  intro: "[One or two sentences on who CYC is and what it does for young people.]",
  history: {
    title: "History",
    lead: "How CYC began",
    body: "[How CYC began: the founders, the year and the first chapter.]\n\n[How it has grown since.]",
  },
  mission: "[Mission statement, in CYC’s own words.]",
  vision: "[Vision statement, in CYC’s own words.]",
  values: [
    { title: "[Value]", text: "[What this value means for members.]" },
    { title: "[Value]", text: "[What this value means for members.]" },
    { title: "[Value]", text: "[What this value means for members.]" },
    { title: "[Value]", text: "[What this value means for members.]" },
  ],
  leaders: [
    { name: "[Name]", role: "[Role]" },
    { name: "[Name]", role: "[Role]" },
    { name: "[Name]", role: "[Role]" },
    { name: "[Name]", role: "[Role]" },
  ],
  structure: [
    { title: "CYC national", text: "Leads CYC and sets direction" },
    { title: "Country", text: "CYC in each country" },
    { title: "Chapter", text: "Local groups that meet in a city" },
    { title: "Departments & interest groups", text: "Where members serve and connect" },
  ],
  constitutionUrl: null as string | null,
  privacyPolicyUrl: null as string | null,
  termsUrl: null as string | null,
};

const LIVE = "I will live, I will live, I will live for your glory, Lord";
const NEVER_FAIL = "I will never fail you, Lord, in my generation";
const CHORUS = [NEVER_FAIL, NEVER_FAIL, LIVE, LIVE, LIVE, LIVE];

export const ANTHEM = {
  title: "The CYC Anthem",
  credit: "Christ Youth Club International",
  /** The recording bundled with the app (mobile/assets/anthem.mp3). */
  audio: require("../../assets/anthem.mp3") as number,
  /** Optional online copy; used instead of the bundled file when set. */
  audioUrl: null as string | null,
  videoUrl: null as string | null,
  /** Lines in brackets are sung by the backing voices and shown in italics. */
  verses: [
    {
      label: "VERSE 1",
      lines: [
        "The blood is shed on the cross to call for souls",
        "But who will go after souls the devil stole?",
        "Every day, hell is filled with precious friends",
        "Who didn't hear the word of Christ to bow their heads",
      ],
    },
    { label: "PRE-CHORUS", lines: ["So let us keep on preaching to the ones worth reaching", "And let's boldly say each day:"] },
    { label: "CHORUS", lines: CHORUS },
    {
      label: "VERSE 2",
      lines: [
        "To everyone who has pledged to stand for Christ",
        "Let us live our lives to shine the light",
        "And when your light is shining bright, all men will see",
        "Then every man can boldly say, \"Christ in me\"",
      ],
    },
    { label: "PRE-CHORUS", lines: ["So we must keep on preaching to the ones worth reaching", "And let's boldly say each day:"] },
    { label: "CHORUS", lines: CHORUS },
    { label: "BRIDGE", lines: ["God is counting on us, why even should we give up?", "While His grace still fills our cup"] },
    {
      label: "FINAL CHORUS",
      lines: [
        NEVER_FAIL,
        "Oh, I will never fail you, Lord, in my generation",
        LIVE,
        "(I will lay down my will and live for you, Lord)",
        LIVE,
        "(Just for you and you alone)",
        LIVE,
        LIVE,
        LIVE,
      ],
    },
  ],
};

/** The About pages' view of the content above. */
export const about = {
  name: "Christ Youth Club",
  intro: ABOUT.intro,
  history: ABOUT.history,
  mission: ABOUT.mission,
  vision: ABOUT.vision,
  values: ABOUT.values.map((v) => v.title),
  valueDetails: ABOUT.values,
  nationalLeaders: ABOUT.leaders.map((l, i) => ({ ...l, tone: (["red", "amber", "green"] as const)[i % 3] })),
  structure: ABOUT.structure.map((s, i) => ({
    title: s.title,
    body: s.text,
    icon: (["globe-outline", "location-outline", "business-outline", "people-outline"] as const)[i % 4],
    tone: (["red", "amber", "green", "neutral"] as const)[i % 4],
  })),
  anthem: { title: ANTHEM.title, by: ANTHEM.credit, verses: ANTHEM.verses, audio: ANTHEM.audio, audioUrl: ANTHEM.audioUrl, videoUrl: ANTHEM.videoUrl },
};
