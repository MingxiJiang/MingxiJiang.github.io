import test from "node:test";
import assert from "node:assert/strict";
import { loadConfigs, validateConfigs } from "./config-validation.js";
import { parseConfig } from "../src/utils/parseConfig.js";

function findPreviewId(previews, template) {
  return Object.entries(previews).find(([, value]) => (value.template ?? value.layout) === template)?.[0];
}

test("current configuration and asset references are valid", () => {
  assert.deepEqual(validateConfigs(loadConfigs()), []);
});
test("JSONC supports comments without corrupting strings", () => {
  const source = '{ // heading\n "url": "https://example.com/*keep*/", /* note */ "value": 1 }';
  assert.equal(parseConfig(source, "theme.jsonc", true).url, "https://example.com/*keep*/");
  assert.throws(() => parseConfig(source, "content.json"), /content.json:1:/);
  assert.throws(() => parseConfig('{"value":}', "broken.json"), /broken.json:1:/);
});
test("missing required fields report their file and location", () => {
  const config = loadConfigs();
  delete config["hero.json"].primaryLinks;
  assert.match(validateConfigs(config).join("\n"), /hero.json.*primaryLinks/);
});
test("duplicate publication IDs and unknown preview IDs are rejected", () => {
  const config = loadConfigs();
  if (config["publications.json"].length < 2) {
    config["publications.json"].push({ ...config["publications.json"][0], id: "fixture-second-paper" });
    config["publication-previews.json"]["fixture-second-paper"] = { template: "basic" };
  }
  const secondId = config["publications.json"][1].id;
  config["publications.json"][1].id = config["publications.json"][0].id;
  const errors = validateConfigs(config).join("\n");
  assert.match(errors, /duplicate ID/);
  if (config["publication-previews.json"][secondId]) {
    assert.match(errors, new RegExp(`${secondId}: no publication`));
  }
});
test("publications without custom previews are valid", () => {
  const config = loadConfigs();
  config["publication-previews.json"] = {};
  assert.deepEqual(validateConfigs(config), []);
});
test("missing assets and invalid chart values are rejected", () => {
  const config = loadConfigs();
  const comparisonId = findPreviewId(config["publication-previews.json"], "comparison");
  assert.ok(comparisonId, "expected a comparison preview in config/publication-previews.json");
  config["publication-previews.json"][comparisonId].rows[0].value = "2";
  const errors = validateConfigs(config, () => false).join("\n");
  assert.match(errors, /asset not found/);
  assert.match(errors, /rows\/0\/value/);
});
test("layout-specific fields and unknown keys are checked", () => {
  const config = loadConfigs();
  let budgetId = findPreviewId(config["publication-previews.json"], "budget");
  if (!budgetId) {
    budgetId = config["publications.json"][0].id;
    config["publication-previews.json"][budgetId] = {
      template: "budget",
      takeaway: "Fixture takeaway",
      highlight: "1x",
      highlightLabel: "Fixture metric",
      highlightContext: "Fixture context",
      intro: "Fixture intro",
      headline: "Fixture headline",
      method: "Fixture method",
      figure: config["publications.json"][0].image,
      figureCaption: "Fixture figure",
      steps: [{ title: "Step 1", text: "Text" }],
      resultTitle: "Fixture results",
      resultNote: "Fixture note",
      source: config["publications.json"][0].link,
      sourceLabel: "PDF",
      openingLabel: "Opening",
      chartTitle: "Chart",
      metricTitle: "Metric",
      rows: [{ label: "50%", value: "0.50", secondary: "0.50" }],
      ablationRows: [{ label: "Base", value: "0.50", secondary: "0.50" }],
    };
  }
  delete config["publication-previews.json"][budgetId].ablationRows;
  assert.match(validateConfigs(config).join("\n"), /ablationRows: required/);
  config["education.json"].enable = true;
  assert.match(validateConfigs(config).join("\n"), /additionalProperty.*enable/);
});

test("fixed templates support minimal basic, narrative and legacy layout configs", () => {
  const config = loadConfigs();
  const comparisonId = findPreviewId(config["publication-previews.json"], "comparison");
  const original = config["publication-previews.json"][comparisonId];
  config["publication-previews.json"][comparisonId] = { template: "basic", abstractExpanded: true };
  assert.deepEqual(validateConfigs(config), []);
  config["publication-previews.json"][comparisonId] = {
    template: "narrative", takeaway: original.takeaway, intro: original.intro,
    headline: original.headline, method: original.method, figure: original.figure,
    figureCaption: original.figureCaption, steps: original.steps,
    blendFigureBackground: false, labels: { idea: "Research question" },
  };
  assert.deepEqual(validateConfigs(config), []);
  delete config["publication-previews.json"][comparisonId].figure;
  assert.match(validateConfigs(config).join("\n"), /figure: required for narrative/);
  config["publication-previews.json"][comparisonId] = { ...original, layout: original.template };
  delete config["publication-previews.json"][comparisonId].template;
  assert.deepEqual(validateConfigs(config), []);
});
