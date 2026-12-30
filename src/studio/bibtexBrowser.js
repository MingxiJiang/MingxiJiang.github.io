function cleanBraces(raw) {
  return (raw || "")
    .replace(/\\&/g, "&")
    .replace(/\\_/g, "_")
    .replace(/~/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function slugifyId(input, usedIds) {
  let base = (input || "paper")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 36);
  if (!base) base = "paper";
  let candidate = base;
  let counter = 2;
  while (usedIds.has(candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

function normalizeAuthorName(raw) {
  const cleaned = cleanBraces(raw);
  if (!cleaned) return "";
  if (cleaned.includes(",")) {
    const [last, first] = cleaned.split(",").map((part) => part.trim());
    return `${first} ${last}`.trim();
  }
  return cleaned;
}

function buildAuthorSegments(authorField, highlightAuthor) {
  const names = (authorField || "")
    .split(/\s+and\s+/i)
    .map(normalizeAuthorName)
    .filter(Boolean);
  if (!names.length) return [{ text: "Unknown Author" }];

  const target = (highlightAuthor || "").trim().toLowerCase();
  const segments = [];
  names.forEach((name, idx) => {
    const isTarget = target && name.toLowerCase().includes(target);
    segments.push(isTarget ? { text: name, strong: true } : { text: name });
    if (idx < names.length - 1) {
      segments.push({ text: ", " });
    }
  });
  return segments;
}

function extractEntries(bibtex) {
  const entries = [];
  const source = bibtex || "";
  let i = 0;

  while (i < source.length) {
    const at = source.indexOf("@", i);
    if (at === -1) break;
    const openBrace = source.indexOf("{", at);
    if (openBrace === -1) break;
    const entryType = source.slice(at + 1, openBrace).trim().toLowerCase();
    let depth = 1;
    let cursor = openBrace + 1;
    while (cursor < source.length && depth > 0) {
      if (source[cursor] === "{") depth += 1;
      else if (source[cursor] === "}") depth -= 1;
      cursor += 1;
    }
    const rawEntry = source.slice(at, cursor).trim();
    const inner = source.slice(openBrace + 1, cursor - 1);
    const comma = inner.indexOf(",");
    if (comma !== -1) {
      const key = inner.slice(0, comma).trim();
      const body = inner.slice(comma + 1);
      const fields = {};
      let pos = 0;
      while (pos < body.length) {
        while (pos < body.length && /[\s,]/.test(body[pos])) pos += 1;
        const eq = body.indexOf("=", pos);
        if (eq === -1) break;
        const fieldName = body.slice(pos, eq).trim().toLowerCase();
        pos = eq + 1;
        while (pos < body.length && /\s/.test(body[pos])) pos += 1;
        if (pos >= body.length) break;
        let value = "";
        if (body[pos] === "{") {
          let d = 1;
          const start = pos + 1;
          pos += 1;
          while (pos < body.length && d > 0) {
            if (body[pos] === "{") d += 1;
            else if (body[pos] === "}") d -= 1;
            pos += 1;
          }
          value = body.slice(start, pos - 1);
        } else if (body[pos] === '"') {
          const start = pos + 1;
          pos += 1;
          while (pos < body.length && (body[pos] !== '"' || body[pos - 1] === "\\")) pos += 1;
          value = body.slice(start, pos);
          pos += 1;
        } else {
          const start = pos;
          while (pos < body.length && body[pos] !== "," && body[pos] !== "\n") pos += 1;
          value = body.slice(start, pos);
        }
        fields[fieldName] = cleanBraces(value);
      }
      entries.push({ entryType, key, fields, rawEntry });
    }
    i = cursor;
  }

  return entries;
}

export function parseBibtexBatch(bibtexText, options = {}) {
  const { highlightAuthor = "", existingIds = [], defaultImage = "assets/publications/routeworld-card.svg" } = options;
  const usedIds = new Set(existingIds);
  const rawEntries = extractEntries(bibtexText);

  return rawEntries
    .filter((entry) => entry.fields.title)
    .map((entry) => {
      const { fields, entryType, key } = entry;
      const year = fields.year || "";
      const venueRaw = fields.booktitle || fields.journal || fields.publisher || (entryType === "misc" ? "arXiv" : "Preprint");
      const venue = year && !venueRaw.includes(year) ? `${venueRaw} ${year}` : venueRaw;
      const venueType = entryType === "article"
        ? "journal"
        : /workshop/i.test(venueRaw)
          ? "workshop"
          : /arxiv|preprint|misc/i.test(`${entryType} ${venueRaw}`)
            ? "preprint"
            : "conference";

      let link = fields.url || "";
      if (!link && fields.doi) link = `https://doi.org/${fields.doi}`;
      if (!link && fields.eprint) link = `https://arxiv.org/abs/${fields.eprint}`;
      if (!link) link = "/papers/sample-paper.pdf";

      const authorList = buildAuthorSegments(fields.author, highlightAuthor);
      const plainAuthors = authorList.map((s) => s.text).join("");
      const citation = `${plainAuthors}. "${fields.title}." ${venue}.`;

      return {
        id: slugifyId(key || fields.title, usedIds),
        title: fields.title,
        image: defaultImage,
        authors: authorList,
        venue,
        venueType,
        tags: ["Research"],
        link,
        citation,
        ...(fields.abstract ? { abstract: fields.abstract } : {}),
      };
    });
}
