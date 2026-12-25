import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { csvToDataset } from "@/lib/csv";
import { DatasetInput, flatten } from "../../pipeline/lib/format";

it("ships import templates that match the format", () => {
  const json = DatasetInput.parse(JSON.parse(readFileSync("data/templates/template.json", "utf8")));
  const csv = DatasetInput.parse(csvToDataset(readFileSync("data/templates/template.csv", "utf8")));
  expect(json.entities).toHaveLength(2);
  expect(csv.entities.map((e) => e.id)).toEqual(["example-person", "example-place"]);
  expect(flatten(csv).filter((r) => r.table === "entity_states")).toHaveLength(2);
});
