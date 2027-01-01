import "./roll-words.css";

/**
 * Rolling words (Javad 2026-12-31 23:53: use it wherever space is short or two or three similar things should be shown
 * in one place). Shows 2-4 labels in turn in one slot; leading words they share ("Sign" in Sign up / Sign in) stand still
 * and only the rest rolls. All labels sit in one grid cell, so the slot never changes width. Screen readers get one
 * fixed name (`label`, default all words joined by " / "); with reduced motion only the first label shows.
 */
export function RollWords({ words, label, step = 1.5 }: { words: string[]; label?: string; step?: number }) {
  const list = words.slice(0, 4);
  if (list.length < 2) return <>{list[0] ?? ""}</>;
  const split = list.map((w) => w.split(" "));
  let k = 0;
  while (split.every((s) => s.length > k + 1 && s[k] === split[0][k])) k++;
  const head = split[0].slice(0, k).join(" ");
  const n = list.length;
  return (
    <span className="rollw" role="text" aria-label={label ?? list.join(" / ")}>
      <span aria-hidden="true">
        {head && head + " "}
        <span className={`rollw-slot rollw-${n}`} style={{ ["--rollw-cycle" as string]: `${n * step}s` }}>
          {split.map((s, i) => (
            <span key={i} style={{ animationDelay: `${-i * step}s` }}>{s.slice(k).join(" ")}</span>
          ))}
        </span>
      </span>
    </span>
  );
}
