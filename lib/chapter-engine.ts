// The chapter checker's engine: pure, in the browser, no network.
// One canonical parse and one set of YouTube's rules feed every derived view:
// the per-line verdicts, the summary count, the chapter bar and the corrected list.

export type ParsedLine = {
  raw: string;
  seconds: number | null; // null when the time cannot be read
  title: string;
};

export type LineVerdict = {
  raw: string;
  /** The line as it should read after the fix; null when it is left out of the fixed list. */
  fixed: string | null;
  ok: boolean;
  reasons: string[];
};

export type CheckInput = { lines: string; duration: number | null };
export type CheckResult = {
  /** "error" when the list cannot make chapters at all (fewer than three readable timestamps). */
  state: "result" | "error";
  summary: string;
  message: string | null;
  verdicts: LineVerdict[];
  corrected: string[];
  /** One segment per fixed chapter, its length in seconds; the last one runs to the video length or the next line. */
  segments: { seconds: number; ok: boolean }[];
};

export const MIN_CHAPTER_SECONDS = 10;
export const MIN_CHAPTERS = 3;

const TIME = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/;
/** A timestamp token inside a line: at its start or after a space, followed by a space or the end. */
const TOKEN = /(^|\s)(\d{1,2}:\d{2}(?::\d{2})?)(?=\s|$)/g;

export function parseTimestamp(token: string): number | null {
  const match = TIME.exec(token.trim());
  if (!match) return null;
  const a = Number(match[1]);
  const b = Number(match[2]);
  const c = match[3] === undefined ? null : Number(match[3]);
  let hours = 0;
  let minutes = a;
  let seconds = b;
  if (c !== null) {
    hours = a;
    minutes = b;
    seconds = c;
  }
  if (minutes > 59 || seconds > 59 || hours > 23) return null;
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatTimestamp(total: number): string {
  const s = Math.max(0, Math.round(total));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${two(m)}:${two(sec)}` : `${two(m)}:${two(sec)}`;
}

/** Each pasted line becomes one entry per timestamp it holds; text that starts no timestamp is an unreadable entry. */
export function parseLines(text: string): ParsedLine[] {
  const out: ParsedLine[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const cuts: { index: number; length: number; token: string }[] = [];
    for (const match of line.matchAll(TOKEN)) cuts.push({ index: match.index! + match[1].length, length: match[2].length, token: match[2] });
    if (!cuts.length) {
      out.push({ raw: line.trim(), seconds: null, title: "" });
      continue;
    }
    if (cuts[0].index > 0) out.push({ raw: line.slice(0, cuts[0].index).trim(), seconds: null, title: "" });
    cuts.forEach((cut, i) => {
      const end = i + 1 < cuts.length ? cuts[i + 1].index : line.length;
      out.push({ raw: line.slice(cut.index, end).trim(), seconds: parseTimestamp(cut.token), title: line.slice(cut.index + cut.length, end).trim() });
    });
  }
  return out;
}

const allPass = (count: number, total: number) => `${count} of ${total} lines pass`;

export function checkChapters(input: CheckInput, words: {
  notZero: string; order: string; short: string; unreadable: string; beyond: string; noTitle: string; few: string; none: string;
  lastShort: (seconds: number) => string; lastUnverified: string; lastUnverifiedMessage: string;
}): CheckResult {
  const parsed = parseLines(input.lines ?? "");
  const duration = input.duration && input.duration > 0 ? input.duration : null;
  const verdicts: LineVerdict[] = [];
  const corrected: string[] = [];
  let previous: number | null = null;
  let lastTime: number | null = null;
  let outOfOrder = false;

  for (const line of parsed) {
    const reasons: string[] = [];
    let fixed: string | null = null;
    if (line.seconds === null) {
      reasons.push(words.unreadable);
    } else {
      let t = line.seconds;
      if (previous === null && t !== 0) {
        reasons.push(words.notZero);
        t = 0;
      }
      if (previous !== null && t < previous) {
        reasons.push(words.order);
        outOfOrder = true;
      } else if (outOfOrder) {
        // a line after one that stepped backwards cannot be judged in order
        reasons.push(words.order);
      } else if (previous !== null && t - previous < MIN_CHAPTER_SECONDS) {
        reasons.push(words.short);
        t = previous + MIN_CHAPTER_SECONDS;
      }
      if (duration !== null && t > duration) reasons.push(words.beyond);
      if (!line.title) reasons.push(words.noTitle);
      const ok = reasons.length === 0;
      if (reasons.every((r) => r === words.notZero || r === words.short) && !(duration !== null && t > duration)) {
        fixed = `${formatTimestamp(t)}${line.title ? ` ${line.title}` : ""}`;
      }
      if (ok || fixed) {
        previous = t;
        corrected.push(ok ? `${formatTimestamp(t)}${line.title ? ` ${line.title}` : ""}` : fixed!);
        lastTime = t;
      }
    }
    verdicts.push({ raw: line.raw, fixed, ok: reasons.length === 0, reasons });
  }

  // The last chapter runs from its start to the end of the video, so only the
  // video length can prove it reaches the 10-second minimum. It is never moved to pass.
  const last = [...verdicts].reverse().find((v) => v.fixed !== null);
  let unverified = false;
  if (last) {
    const start = parseTimestamp(last.fixed!.split(" ")[0]) ?? 0;
    if (duration !== null && duration <= start) {
      last.reasons.push(words.beyond);
      last.fixed = null;
    } else if (duration !== null && duration - start < MIN_CHAPTER_SECONDS) {
      last.reasons.push(words.lastShort(duration - start));
      last.fixed = null;
    } else if (duration === null) {
      last.reasons.push(words.lastUnverified);
      unverified = true;
    }
    last.ok = last.reasons.length === 0;
  }
  const correctedNow = verdicts.filter((v) => v.fixed !== null).map((v) => v.fixed!);
  corrected.splice(0, corrected.length, ...correctedNow);

  const pass = verdicts.filter((v) => v.ok).length;
  const total = verdicts.length;
  const readable = parsed.filter((p) => p.seconds !== null).length;
  const segments: { seconds: number; ok: boolean }[] = [];
  verdicts.forEach((v, i) => {
    if (v.fixed === null) return;
    const next = verdicts.slice(i + 1).find((n) => n.fixed !== null);
    const start = parseTimestamp(v.fixed.split(" ")[0]) ?? 0;
    const end = next?.fixed ? parseTimestamp(next.fixed.split(" ")[0]) ?? start : duration ?? start;
    segments.push({ seconds: Math.max(0, end - start), ok: v.ok });
  });

  if (readable === 0) {
    // prose with no chapter lines is a finding, not a tool failure: the check ran on every line
    return { state: "result", summary: allPass(pass, total), message: words.none, verdicts, corrected, segments };
  }
  if (readable < MIN_CHAPTERS) {
    return { state: "error", summary: allPass(pass, total), message: words.few, verdicts, corrected, segments };
  }
  return { state: "result", summary: allPass(pass, total), message: unverified ? words.lastUnverifiedMessage : null, verdicts, corrected, segments };
}
