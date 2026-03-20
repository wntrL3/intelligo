import katex from "katex";

/**
 * Rendert Text mit LaTeX-Unterstützung.
 * - `$$...$$` für Display-Math (eigene Zeile, zentriert)
 * - `$...$` für Inline-Math (im Fließtext)
 */
export function LatexText({ content, className }: { content: string; className?: string }) {
  const parts = parseLatex(content);

  return (
    <span className={className}>
      {parts.map((part, i) => {
        if (part.type === "text") {
          return <span key={i}>{part.value}</span>;
        }

        try {
          const html = katex.renderToString(part.value, {
            displayMode: part.type === "display",
            throwOnError: false,
            output: "html",
          });

          if (part.type === "display") {
            return (
              <span
                key={i}
                className="block my-3 text-center overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          }

          return (
            <span
              key={i}
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          // Fallback: rohen LaTeX-Code anzeigen
          return (
            <code key={i} className="text-red-500 text-xs">
              {part.type === "display" ? `$$${part.value}$$` : `$${part.value}$`}
            </code>
          );
        }
      })}
    </span>
  );
}

type Part = { type: "text" | "inline" | "display"; value: string };

function parseLatex(input: string): Part[] {
  const parts: Part[] = [];
  let remaining = input;

  while (remaining.length > 0) {
    // Display math: $$...$$
    const displayIdx = remaining.indexOf("$$");
    // Inline math: $...$  (aber nicht $$)
    const inlineIdx = findSingleDollar(remaining);

    // Kein LaTeX mehr
    if (displayIdx === -1 && inlineIdx === -1) {
      parts.push({ type: "text", value: remaining });
      break;
    }

    // Welches kommt zuerst?
    const nextIsDisplay = displayIdx !== -1 && (inlineIdx === -1 || displayIdx <= inlineIdx);

    if (nextIsDisplay) {
      // Text vor $$
      if (displayIdx > 0) {
        parts.push({ type: "text", value: remaining.slice(0, displayIdx) });
      }
      // Inhalt zwischen $$ und $$
      const endIdx = remaining.indexOf("$$", displayIdx + 2);
      if (endIdx === -1) {
        // Kein schließendes $$ — Rest als Text
        parts.push({ type: "text", value: remaining.slice(displayIdx) });
        break;
      }
      const latex = remaining.slice(displayIdx + 2, endIdx);
      if (latex.trim()) {
        parts.push({ type: "display", value: latex.trim() });
      }
      remaining = remaining.slice(endIdx + 2);
    } else {
      // Text vor $
      if (inlineIdx > 0) {
        parts.push({ type: "text", value: remaining.slice(0, inlineIdx) });
      }
      // Inhalt zwischen $ und $
      const endIdx = findSingleDollar(remaining, inlineIdx + 1);
      if (endIdx === -1) {
        // Kein schließendes $ — Rest als Text
        parts.push({ type: "text", value: remaining.slice(inlineIdx) });
        break;
      }
      const latex = remaining.slice(inlineIdx + 1, endIdx);
      if (latex.trim()) {
        parts.push({ type: "inline", value: latex.trim() });
      }
      remaining = remaining.slice(endIdx + 1);
    }
  }

  return parts;
}

/** Findet den nächsten einzelnen $ (nicht $$) ab startFrom */
function findSingleDollar(str: string, startFrom = 0): number {
  for (let i = startFrom; i < str.length; i++) {
    if (str[i] === "$") {
      // Prüfen ob es ein $$ ist
      if (i + 1 < str.length && str[i + 1] === "$") {
        i++; // $$ überspringen
        continue;
      }
      // Prüfen ob vorheriges Zeichen auch $ war (Ende von $$)
      if (i > 0 && str[i - 1] === "$") {
        continue;
      }
      return i;
    }
  }
  return -1;
}
