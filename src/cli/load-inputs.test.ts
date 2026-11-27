import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadInputs } from "./load-inputs.js";

// A fresh, empty folder outside the repository. Files named inside it do not exist.
let tempDir: string;

beforeAll(async () => {
  tempDir = await mkdtemp(join(tmpdir(), "load-inputs-test-"));
});

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("loadInputs", () => {
  it("reports file-not-found for a missing review file (6.3)", async () => {
    const commentsPath = join(tempDir, "missing-review.json");
    const answersPath = join(tempDir, "missing-answers.json");

    const result = await loadInputs(commentsPath, answersPath);

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reports[0]).toEqual({
      path: commentsPath,
      source: "comments",
      problems: [{ kind: "file-not-found" }],
    });
  });

  it("tries both files and reports the review file first when both are missing (6.3)", async () => {
    const commentsPath = join(tempDir, "missing-review.json");
    const answersPath = join(tempDir, "missing-answers.json");

    const result = await loadInputs(commentsPath, answersPath);

    expect(result).toEqual({
      ok: false,
      reports: [
        { path: commentsPath, source: "comments", problems: [{ kind: "file-not-found" }] },
        { path: answersPath, source: "answers", problems: [{ kind: "file-not-found" }] },
      ],
    });
  });

  it("reports file-unreadable when a folder is given as the review file (6.4)", async () => {
    const answersPath = join(tempDir, "missing-answers.json");

    const result = await loadInputs(tempDir, answersPath);

    expect(result).toEqual({
      ok: false,
      reports: [
        { path: tempDir, source: "comments", problems: [{ kind: "file-unreadable" }] },
        { path: answersPath, source: "answers", problems: [{ kind: "file-not-found" }] },
      ],
    });
  });
});
