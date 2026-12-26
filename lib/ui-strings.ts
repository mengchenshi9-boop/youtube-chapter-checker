// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // chrome
  menuLabel: "Menu",
  // chapter checker: inputs
  toolLabel: "YouTube chapter checker",
  skipLink: "Skip to the tool",
  linesLabel: "Paste your chapter lines",
  linesPlaceholder: "00:00 Intro\n00:45 Gear\n2:10 Questions",
  durationLabel: "Video length in seconds (optional)",
  durationPlaceholder: "600",
  checkButton: "Check these lines",
  checkNotReady: "Paste your chapter lines first",
  clearButton: "Clear",
  chooseFile: "Load a text file",
  moreOptions: "More options: video length",
  durationHint: "With the length, lines that run past the end of the video are flagged.",
  checkInvalidDuration: "Fix the video length first",
  fileUnreadable: "That file could not be read. Paste its text instead.",
  exampleButton: "Try an example",
  privacyNote: "Runs in your browser. Nothing you paste is sent anywhere.",
  // verdicts (the phrases the checker reports)
  reasonNotZero: "not 00:00",
  reasonOrder: "Out of order",
  reasonShort: "less than 10 seconds",
  reasonUnreadable: "cannot read this line as a time and a title",
  reasonBeyond: "beyond the video length",
  reasonNoTitle: "no title after the time",
  reasonLastShort: "the last chapter is only {seconds} seconds; it needs at least 10",
  reasonLastUnverified: "last chapter length not checked: enter the video length to confirm it is at least 10 seconds",
  lastUnverifiedMessage: "The last chapter's length was not verified because no video length was given. Enter the video length to confirm the last chapter is at least 10 seconds.",
  fewMessage: "At least three timestamps with titles are needed before YouTube shows chapters.",
  noneMessage: "None of these lines reads as a time and a title, so there is no chapter list to check yet. Paste the list as one line per chapter, like 00:00 Intro.",
  linesPass: "{pass} of {total} lines pass",
  verdictPass: "Pass",
  verdictFix: "Fix",
  // result
  resultLabel: "Checked lines",
  barLabel: "Chapter lengths, in order. Red segments are lines that fail.",
  correctedTitle: "Corrected list",
  correctedNote: "The list as YouTube will read it. Lines that step backwards or run past the video are left out.",
  copyButton: "Copy corrected list",
  copied: "Copied",
  copyFailed: "Copy failed. Select the text and copy it by hand.",
  durationInvalid: "Enter the video length in whole seconds, or leave it empty.",
  faqTitle: "Questions",
  checkAgain: "Check your chapter lines now",
  skipToContent: "Skip to content",
  contactRetention: "Messages are kept for 12 months so they can be answered.",
  checkedOn: "Checked on",
  // pricing
  billingMonth: "Monthly",
  billingYear: "Yearly",
  billingLabel: "Billing",
  perMonth: "/mo",
  freeAction: "Use the free checker",
  freeFeature1: "Check one video's chapter lines at a time, no sign-in",
  freeFeature2: "See every error and get the corrected, ready-to-paste chapters",
  proFeature1: "Check 10 videos in one paste, on any device",
  proFeature2: "Keep your last 30 checked videos and come back to them",
  proFeature3: "Export a report of what was wrong in each video",
  studioFeature1: "Check 40 videos in one paste",
  studioFeature2: "Keep 200 checked videos with search",
  studioFeature3: "Export client-ready reports (CSV and PDF)",
  studioFeature4: "Priority email support",
  yearlyFeature1: "The same limits as the monthly plan, kept for 12 months",
  yearlyFeature2: "Billed once a year instead of every month",
  proIntroTerms: "$1 for your first month for new customers, then $9/mo",
  proTerms: "$9 a month. Cancel any time.",
  planNotOnSale: "Not purchasable yet — checkout opens when payments connect",
  buyPro: "Get Pro — $1 first month, then $9/month",
  proYearlyTerms: "$79 a year ($6.58 a month, save 27%), then $79 a year",
  buyProYearly: "Get Pro yearly — $79/year",
  studioTerms: "$19 a month. Cancel any time.",
  buyStudio: "Get Studio — $19/month",
  studioYearlyTerms: "$169 a year ($14.08 a month, save 26%), then $169 a year",
  buyStudioYearly: "Get Studio yearly — $169/year",
  sampleReplay: "Replay this video in the free checker",
  feedbackTitle: "How did your first paid check go?",
  feedbackBody: "You just used a paid plan. Tell us what worked and what did not — it shapes what we fix next.",
  feedbackAction: "Send feedback",
  // contact
  contactName: "Name",
  contactEmail: "Email for the reply",
  contactMessage: "Message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Your message was stored. You will get a reply at the email address you gave.",
  contactMissing: "Add your email address and a message.",
  contactInvalid: "Check the email address and the length of your message (up to 4,000 characters).",
  contactRateLimited: "Too many messages in an hour. Please try again later.",
  contactFailed: "Your message was not stored. Please try again later.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
