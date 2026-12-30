const TOKEN_RE = /\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(((?:[^()\s]+|\([^()\s]*\))+)\)/g;

function normalizeHref(raw) {
  const trimmed = (raw || "").trim();
  if (/^(https?:\/\/|mailto:|\/|#)/.test(trimmed)) return trimmed;
  return "";
}

export function segmentsToMarkdown(segments) {
  if (!Array.isArray(segments)) return "";
  return segments
    .map((segment) => {
      if (!segment || typeof segment.text !== "string") return "";
      let body = segment.text;
      if (segment.href) {
        const inner = segment.strong ? `**${body}**` : segment.italic ? `*${body}*` : body;
        return `[${inner}](${segment.href})`;
      }
      if (segment.strong && segment.italic) return `***${body}***`;
      if (segment.strong) return `**${body}**`;
      if (segment.italic) return `*${body}*`;
      return body;
    })
    .join("");
}

export function markdownToSegments(input) {
  const source = typeof input === "string" ? input : "";
  if (!source) return [];

  const segments = [];
  let cursor = 0;

  for (const match of source.matchAll(TOKEN_RE)) {
    const start = match.index ?? 0;
    if (start > cursor) {
      const plain = source.slice(cursor, start);
      if (plain) segments.push({ text: plain });
    }

    const [full, boldText, italicText, linkLabel, linkHref] = match;
    if (boldText !== undefined) {
      if (boldText.startsWith("*") && boldText.endsWith("*") && boldText.length > 2) {
        segments.push({ text: boldText.slice(1, -1), strong: true, italic: true });
      } else {
        segments.push({ text: boldText, strong: true });
      }
    } else if (italicText !== undefined) {
      segments.push({ text: italicText, italic: true });
    } else if (linkLabel !== undefined) {
      const href = normalizeHref(linkHref);
      let text = linkLabel;
      let strong = false;
      let italic = false;
      if (text.startsWith("**") && text.endsWith("**") && text.length > 4) {
        text = text.slice(2, -2);
        strong = true;
      } else if (text.startsWith("*") && text.endsWith("*") && text.length > 2) {
        text = text.slice(1, -1);
        italic = true;
      }
      if (href) {
        const seg = { text, href };
        if (strong) seg.strong = true;
        if (italic) seg.italic = true;
        segments.push(seg);
      } else {
        segments.push({ text: full });
      }
    }

    cursor = start + full.length;
  }

  if (cursor < source.length) {
    const tail = source.slice(cursor);
    if (tail) segments.push({ text: tail });
  }

  const merged = [];
  for (const seg of segments) {
    if (!seg || typeof seg.text !== "string" || !seg.text.length) continue;
    const prev = merged[merged.length - 1];
    const isPlain = !seg.strong && !seg.italic && !seg.href;
    const prevPlain = prev && !prev.strong && !prev.italic && !prev.href;
    if (isPlain && prevPlain) {
      prev.text += seg.text;
    } else {
      merged.push(seg);
    }
  }
  return merged;
}

export function paragraphsToMarkdown(paragraphs) {
  if (!Array.isArray(paragraphs)) return "";
  return paragraphs.map((paragraph) => segmentsToMarkdown(paragraph)).join("\n\n");
}

export function markdownToParagraphs(markdown) {
  const source = typeof markdown === "string" ? markdown : "";
  return source
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => markdownToSegments(block))
    .filter((segs) => segs.length > 0);
}
