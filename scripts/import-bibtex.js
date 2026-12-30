#!/usr/bin/env node
/**
 * Convert a Google Scholar exported BibTeX (.bib) file into schema-valid
 * `config/publications.json` entries for this Anleeno Academic homepage.
 *
 * Usage:
 *   npm run import:bibtex -- path/to/scholar.bib --author "Your Name" [--dry-run]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const defaultTeasers = [
  "assets/publications/routeworld-card.svg",
  "assets/publications/spectrakv-card.svg",
  "assets/publications/verifiact-card.svg",
  "assets/publications/omniwarp-card.svg",
  "assets/publications/blockssm-card.svg",
  "assets/publications/affordcheck-card.svg",
];

function parseArgs(argv) {
  const args = { file: "", author: "", dryRun: false, merge: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--author" && argv[i + 1]) {
      args.author = argv[++i];
    } else if (token === "--dry-run") {
      args.dryRun = true;
    } else if (token === "--merge") {
      args.merge = true;
    } else if (!token.startsWith("-") && !args.file) {
      args.file = token;
    }
  }
  return args;
}

function parseBibTeX(source) {
  const entries = [];
  let i = 0;
  const n = source.length;
  while (i < n) {
    const at = source.indexOf("@", i);
    if (at === -1) break;
    i = at + 1;
    const typeMatch = source.slice(i).match(/^([a-zA-Z]+)\s*[{(]/);
    if (!typeMatch) continue;
    const type = typeMatch[1].toLowerCase();
    const openChar = source[i + typeMatch[0].length - 1];
    const closeChar = openChar === "{" ? "}" : ")";
    i += typeMatch[0].length;

    let depth = 1;
    const start = i;
    while (i < n && depth > 0) {
      if (source[i] === openChar) depth += 1;
      else if (source[i] === closeChar) depth -= 1;
      i += 1;
    }
    if (["comment", "preamble", "string"].includes(type)) continue;
    const body = source.slice(start, i - 1);
    const commaIdx = body.indexOf(",");
    if (commaIdx === -1) continue;
    const citeKey = body.slice(0, commaIdx).trim();
    const fields = {};
    let pos = commaIdx + 1;
    while (pos < body.length) {
      while (pos < body.length && /[\s,]/.test(body[pos])) pos += 1;
      const keyMatch = body.slice(pos).match(/^([a-zA-Z0-9_-]+)\s*=\s*/);
      if (!keyMatch) break;
      const fieldName = keyMatch[1].toLowerCase();
      pos += keyMatch[0].length;
      let val = "";
      if (body[pos] === "{") {
        pos += 1;
        let d = 1;
        const vStart = pos;
        while (pos < body.length && d > 0) {
          if (body[pos] === "{") d += 1;
          else if (body[pos] === "}") d -= 1;
          pos += 1;
        }
        val = body.slice(vStart, pos - 1);
      } else if (body[pos] === '"') {
        pos += 1;
        const vStart = pos;
        while (pos < body.length && !(body[pos] === '"' && body[pos - 1] !== "\\")) pos += 1;
        val = body.slice(vStart, pos);
        pos += 1;
      } else {
        const vStart = pos;
        while (pos < body.length && body[pos] !== "," && body[pos] !== "\n") pos += 1;
        val = body.slice(vStart, pos).trim();
      }
      fields[fieldName] = val.replace(/\s+/g, " ").replace(/[{}]/g, "").trim();
    }
    if (fields.title) entries.push({ type, citeKey, fields });
  }
  return entries;
}

function slugifyId(raw, used) {
  let base = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "paper";
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${suffix++}`;
  }
  used.add(candidate);
  return candidate;
}

function normalizeAuthorName(raw) {
  const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length === 2) return `${parts[1]} ${parts[0]}`;
  return raw.trim();
}

function buildAuthorSegments(authorField, targetAuthor) {
  const names = (authorField || "Author")
    .split(/\s+and\s+/i)
    .map(normalizeAuthorName)
    .filter(Boolean);
  const targets = targetAuthor
    ? targetAuthor.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
    : [];

  const segments = [];
  names.forEach((name, idx) => {
    const isMatch = targets.some((t) => name.toLowerCase().includes(t));
    const sep = idx === 0 ? "" : idx === names.length - 1 ? ", and " : ", ";
    if (sep) segments.push({ text: sep });
    segments.push(isMatch ? { text: name, strong: true } : { text: name });
  });

  // Merge adjacent non-strong segments cleanly
  const merged = [];
  for (const seg of segments) {
    const prev = merged.at(-1);
    if (prev && !prev.strong && !seg.strong) prev.text += seg.text;
    else merged.push({ ...seg });
  }
  return merged.length ? merged : [{ text: "Unknown Author" }];
}

function inferVenue(entry) {
  const { type, fields } = entry;
  const rawVenue = fields.booktitle || fields.journal || fields.publisher || "Preprint";
  const year = fields.year || "";
  const lower = rawVenue.toLowerCase();
  let venueType = "conference";
  if (lower.includes("arxiv") || lower.includes("preprint") || lower.includes("biorxiv")) {
    venueType = "preprint";
  } else if (lower.includes("workshop")) {
    venueType = "workshop";
  } else if (type === "article" || lower.includes("journal") || lower.includes("transactions")) {
    venueType = "journal";
  }
  const shortYear = year.length === 4 ? ` '${year.slice(2)}` : year ? ` ${year}` : "";
  const shortVenue = rawVenue.length > 36 ? `${rawVenue.slice(0, 34).trim()}…` : rawVenue;
  return {
    venue: shortVenue.includes(year) || shortVenue.includes(`'${year.slice(2)}`) ? shortVenue : `${shortVenue}${shortYear}`,
    venueType,
    rawVenue,
    year,
  };
}

function inferLink(fields) {
  if (fields.url && /^https?:\/\//.test(fields.url)) return fields.url;
  if (fields.doi) return `https://doi.org/${fields.doi.replace(/^https?:\/\/doi\.org\//i, "")}`;
  if (fields.eprint && /^\d{4}\.\d{4,5}/.test(fields.eprint)) return `https://arxiv.org/pdf/${fields.eprint}`;
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(fields.title)}`;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.file) {
    console.error('Usage: npm run import:bibtex -- <path/to/scholar.bib> --author "Your Name" [--dry-run] [--merge]');
    process.exit(1);
  }
  const bibPath = path.resolve(process.cwd(), args.file);
  if (!fs.existsSync(bibPath)) {
    console.error(`BibTeX file not found: ${bibPath}`);
    process.exit(1);
  }
  const entries = parseBibTeX(fs.readFileSync(bibPath, "utf8"));
  if (!entries.length) {
    console.error("No valid BibTeX entries found.");
    process.exit(1);
  }
  entries.sort((a, b) => Number(b.fields.year || 0) - Number(a.fields.year || 0));

  const usedIds = new Set();
  const converted = entries.map((entry, index) => {
    const { venue, venueType, rawVenue, year } = inferVenue(entry);
    const authorSegments = buildAuthorSegments(entry.fields.author, args.author);
    const plainAuthors = authorSegments.map((s) => s.text).join("");
    const citation = `${plainAuthors}, “${entry.fields.title},” ${rawVenue}${year ? `, ${year}` : ""}.`;
    const item = {
      id: slugifyId(entry.citeKey || entry.fields.title, usedIds),
      image: defaultTeasers[index % defaultTeasers.length],
      title: entry.fields.title,
      authors: authorSegments,
      venue,
      venueType,
      tags: entry.fields.keywords
        ? entry.fields.keywords.split(/[,;]/).map((s) => s.trim()).filter(Boolean).slice(0, 4)
        : [venueType === "journal" ? "Journal" : venueType === "preprint" ? "Preprint" : "Research"],
      link: inferLink(entry.fields),
      citation,
    };
    if (entry.fields.abstract) item.abstract = entry.fields.abstract;
    return item;
  });

  if (args.dryRun) {
    console.log(JSON.stringify(converted, null, 2));
    console.log(`\n[dry-run] Parsed ${converted.length} publications cleanly.`);
    return;
  }

  const pubPath = path.join(root, "config/publications.json");
  const prevPath = path.join(root, "config/publication-previews.json");
  let output = converted;
  if (args.merge && fs.existsSync(pubPath)) {
    const existing = JSON.parse(fs.readFileSync(pubPath, "utf8"));
    const existingIds = new Set(existing.map((p) => p.id));
    output = [...existing, ...converted.filter((p) => !existingIds.has(p.id))];
  } else {
    // Keep preview map consistent with new publication IDs so validate:config passes.
    fs.writeFileSync(prevPath, "{}\n", "utf8");
  }
  fs.writeFileSync(pubPath, `${JSON.stringify(output, null, 2)}\n`, "utf8");
  console.log(`Imported ${converted.length} publications into config/publications.json.`);
  console.log("Run `npm run validate:config` to verify schema compliance.");
}

main();
