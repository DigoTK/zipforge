export type Action = "rename" | "overwrite" | "skip";
export type ExistingPolicy = Action | "ask";
export type Decisions = { overwrite: string[]; rename: string[] };

// Keep the simple one-pass operation for uniform answers. Mixed answers use
// skip-existing first and then two literal file lists, never a folder wildcard.
export function resolveConflicts(names: string[], answers: Action[]) {
  if (!names.length || !answers.length) return { overwrite: "skip" as Action };
  const last = answers[answers.length - 1];
  if (answers.every(a => a === last)) return { overwrite: last };
  const decisions: Decisions = { overwrite: [], rename: [] };
  names.forEach((name, i) => {
    const action = answers[i] ?? last;
    if (action !== "skip") decisions[action].push(name);
  });
  return { overwrite: "skip" as Action, decisions };
}
