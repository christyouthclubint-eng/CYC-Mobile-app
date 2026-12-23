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
  vision:
    "We hope to see CYC becoming a place where God will be happy to choose good and great leaders that He can trust and put in position of authority to keep, lead and minister to people in various locations of the world.",
  futureAspiration:
    "We look forward to seeing the end of the earth filled with the gospel and youths that are equipped in various aspect of live, that they might be good examples to the young ones coming up.",
  focus: {
    title: "Guiding Youths Towards Success",
    intro:
      "At Christ Youth Club (CYC), we empower young people to succeed in every area of life through mentorship, guidance, and purposeful programs. Our focus spans seven key areas, helping youths live fulfilled, Christ-centered lives:",
    areas: [
      "Spiritual growth",
      "Ministerial development",
      "Educational excellence",
      "Occupational success",
      "Financial stability",
      "Marital guidance",
      "Positive sociocultural influence",
    ],
  },
  values: [
    { title: "Christ first", text: "We put God first and grow in His Word, prayer and worship every day." },
    { title: "Faithful leadership", text: "We aim to be leaders God can trust, serving others with integrity." },
    { title: "Excellence in every area", text: "We pursue growth in spirit, education, work, finances, marriage and society." },
    { title: "Example to others", text: "We live the gospel so younger ones coming up can follow our example." },
  ],
  leaders: [
    { name: "Dr T.J Solagbade", role: "Visionaire", photo: require("../../assets/leaders/solagbade.jpg") as number | null },
    { name: "Pst. Johnson Ogbebor", role: "Chairman", photo: require("../../assets/leaders/ogbebor.jpg") as number | null },
    { name: "Mrs Johnson Ogbebor", role: "Member", photo: require("../../assets/leaders/mrs-ogbebor.jpg") as number | null },
  ],
  coordinators: [
    { name: "Success Ike", chapter: "Nigeria Chapter", photo: require("../../assets/leaders/success.jpg") as number | null },
    { name: "Jawaria Perwais", chapter: "Pakistan Chapter", photo: require("../../assets/leaders/jawaria.jpg") as number | null },
  ],
  executives: [
    { name: "Calos E. Okpe", role: "President", photo: require("../../assets/leaders/president.jpg") as number | null },
    { name: "[Name]", role: "Vice President", photo: null as number | null },
    { name: "[Name]", role: "General Secretary", photo: null as number | null },
    { name: "[Name]", role: "Treasurer", photo: null as number | null },
    { name: "Success Ike", role: "P.R.O", photo: require("../../assets/leaders/success.jpg") as number | null },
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
  vision: ABOUT.vision,
  futureAspiration: ABOUT.futureAspiration,
  focus: ABOUT.focus,
  values: ABOUT.values.map((v) => v.title),
  valueDetails: ABOUT.values,
  nationalLeaders: ABOUT.leaders.map((l, i) => ({ ...l, tone: (["red", "amber", "green"] as const)[i % 3] })),
  anthem: { title: ANTHEM.title, by: ANTHEM.credit, verses: ANTHEM.verses, audio: ANTHEM.audio, audioUrl: ANTHEM.audioUrl, videoUrl: ANTHEM.videoUrl },
};