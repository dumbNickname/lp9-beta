import type { Look } from "~/lib/look";

// Prompt of the day (DESIGN §6c tone by kind). Same prompt for both
// partners on a day: picked by a hash of pair id + local date.
const PROMPTS: Record<Look, readonly string[]> = {
  couple: [
    "Something they did today that made your day easier",
    "A moment this week you felt looked after",
    "A small habit of theirs you secretly love",
    "Something they said that stayed with you",
    "A time they were brave lately",
    "What they did that nobody else noticed",
    "A chore they took on without asking",
    "When did they make you laugh this week?",
    "A way they showed patience with you",
    "Something about how they treat other people",
    "A plan they made that you enjoyed",
    "A tiny gesture you almost missed",
    "Something they taught you, even by accident",
    "A moment you were proud of them",
  ],
  friends: [
    "Something they did that made your week lighter",
    "A message of theirs that came at the right time",
    "A time they showed up for you",
    "Something they're good at that you admire",
    "A joke of theirs you still think about",
    "When did they listen really well?",
    "A favour they did without making it a thing",
    "Something they shared that you loved",
    "A plan they pulled together",
    "A small way they make hangouts better",
    "Advice of theirs that turned out right",
    "A moment you were glad they were there",
  ],
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// `skip` moves to the next prompt (one reroll a day in the UI).
export function promptOfDay(relId: string, date: string, look: Look, skip = 0): string {
  const list = PROMPTS[look];
  return list[(hash(`${relId}:${date}`) + skip) % list.length]!;
}

export const promptCount = (look: Look) => PROMPTS[look].length;
