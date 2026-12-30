import test from "node:test";
import assert from "node:assert/strict";
import {
  markdownToParagraphs,
  markdownToSegments,
  paragraphsToMarkdown,
  segmentsToMarkdown,
} from "../src/studio/segmentsCodec.js";

test("segmentsCodec round-trips bold, italic, and links accurately", () => {
  const segments = [
    { text: "Designing models across " },
    { text: "space", italic: true },
    { text: " and " },
    { text: "SpectraKV", strong: true },
    { text: " (" },
    { text: "PDF", href: "/papers/sample-paper.pdf" },
    { text: ")." },
  ];
  const md = segmentsToMarkdown(segments);
  assert.equal(md, "Designing models across *space* and **SpectraKV** ([PDF](/papers/sample-paper.pdf)).");
  assert.deepEqual(markdownToSegments(md), segments);
});

test("segmentsCodec preserves bold links and rejects unsafe href protocols", () => {
  const parsed = markdownToSegments("See [**Paper**](https://example.org/p.pdf) and [Bad](javascript:alert(1)).");
  assert.deepEqual(parsed, [
    { text: "See " },
    { text: "Paper", href: "https://example.org/p.pdf", strong: true },
    { text: " and [Bad](javascript:alert(1))." },
  ]);
});

test("paragraphsToMarkdown and markdownToParagraphs preserve multi-paragraph bios", () => {
  const paragraphs = [
    [{ text: "Hello, I am " }, { text: "Mingxuan", strong: true }, { text: "." }],
    [{ text: "Previously at " }, { text: "DeepMind", href: "https://deepmind.google" }, { text: "." }],
  ];
  const md = paragraphsToMarkdown(paragraphs);
  assert.equal(md, "Hello, I am **Mingxuan**.\n\nPreviously at [DeepMind](https://deepmind.google).");
  assert.deepEqual(markdownToParagraphs(md), paragraphs);
});
