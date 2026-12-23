import type { UiStrings } from "./ui-strings";
import { formatMessage } from "./ui-strings";
import { checkChapters } from "./chapter-engine";

/** The checker's own sample button and the pricing page's worked example play this same list. */
export const CHAPTER_EXAMPLE = "00:00 Intro\n00:45 Gear\n00:52 The first question\n2:10 Questions\n1:30 Wrap up";

/** One run of the checker, in the page's language: the tool and the pricing page's example share it, so the example prints what the tool prints. */
export function checkChapterLines(lines: string, duration: number | null, t: UiStrings) {
  return checkChapters({ lines, duration }, {
    notZero: t.reasonNotZero, order: t.reasonOrder, short: t.reasonShort,
    unreadable: t.reasonUnreadable, beyond: t.reasonBeyond, noTitle: t.reasonNoTitle, few: t.fewMessage, none: t.noneMessage,
    lastShort: (seconds: number) => formatMessage(t.reasonLastShort, { seconds }), lastUnverified: t.reasonLastUnverified, lastUnverifiedMessage: t.lastUnverifiedMessage,
  });
}
