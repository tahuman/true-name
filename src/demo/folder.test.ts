import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hasNotTextExtension, isSkipped, readsContents, scanFolder, skipsFolder } from "../input/folder-scan.js";
import { pbtParams } from "../test-support/num-runs.js";
import { readDroppedFolder, readPickedFolder } from "./folder.js";
import type { PickedFile } from "./folder.js";

// Property 11 in design.md: skipped files and files with a not-text extension are never touched,
// skipped folders are never opened, and files over 204,800 bytes are never read.
// The fakes record every call, so a call that should not happen is seen.

const FOLDER_PARTS = ["src", "lib", "node_modules", "dist", "data", "secrets", "tests", ".git", "public"];
const FILE_NAMES = [
  "index.js", "app.ts", "form.html", "README.md", "package.json", ".env", ".env.local", "server.pem", "id_rsa",
  "credentials.json", "logo.png", "font.woff2", "guide.pdf", "Dockerfile", "CLAUDE.md",
];

interface Spec {
  readonly path: string;
  readonly size: number;
  readonly text: string;
  readonly fails: boolean;
}

const specsArb = fc.uniqueArray(
  fc.record({
    path: fc
      .tuple(fc.array(fc.constantFrom(...FOLDER_PARTS), { maxLength: 3 }), fc.constantFrom(...FILE_NAMES))
      .map(([folders, name]) => [...folders, name].join("/")),
    size: fc.oneof(fc.nat({ max: 1_000 }), fc.integer({ min: 204_799, max: 204_802 })),
    text: fc.string({ maxLength: 30 }),
    fails: fc.boolean(),
  }),
  { selector: (spec) => spec.path, maxLength: 15 },
);

/** Counts of the calls made on the fake of one file. */
interface Calls {
  size: number;
  text: number;
  file: number;
}

function newCalls(): Calls {
  return { size: 0, text: 0, file: 0 };
}

function fakeFile(spec: Spec, calls: Calls, relativePath: string): PickedFile & { readonly name: string } {
  return {
    name: spec.path.split("/").pop() ?? "",
    webkitRelativePath: relativePath,
    get size() {
      calls.size += 1;
      return spec.size;
    },
    text() {
      calls.text += 1;
      return spec.fails ? Promise.reject(new Error("cannot read")) : Promise.resolve(spec.text);
    },
  };
}

/** A fake folder tree of file system entries, built from the specs. Folders record their createReader calls. */
function fakeTree(specs: readonly Spec[], calls: Map<string, Calls>, opened: string[]): FileSystemEntry {
  interface Folder {
    readonly folders: Map<string, Folder>;
    readonly files: Map<string, Spec>;
  }
  const root: Folder = { folders: new Map(), files: new Map() };
  for (const spec of specs) {
    const parts = spec.path.split("/");
    let folder = root;
    for (const part of parts.slice(0, -1)) {
      const next = folder.folders.get(part) ?? { folders: new Map(), files: new Map() };
      folder.folders.set(part, next);
      folder = next;
    }
    folder.files.set(parts[parts.length - 1] ?? "", spec);
  }
  const folderEntry = (name: string, path: string, folder: Folder): FileSystemEntry => {
    const children = (): FileSystemEntry[] => [
      ...[...folder.folders].map(([child, inner]) => folderEntry(child, path === "" ? child : `${path}/${child}`, inner)),
      ...[...folder.files].map(([child, spec]) => fileEntry(child, spec)),
    ];
    return {
      name,
      isDirectory: true,
      isFile: false,
      createReader() {
        opened.push(path);
        const all = children();
        let given = 0;
        return {
          // Batches of 2, then an empty batch, as browsers give batches until the folder is done.
          readEntries(success: (entries: FileSystemEntry[]) => void) {
            const batch = all.slice(given, given + 2);
            given += batch.length;
            queueMicrotask(() => success(batch));
          },
        };
      },
    } as unknown as FileSystemEntry;
  };
  const fileEntry = (name: string, spec: Spec): FileSystemEntry => {
    const record = calls.get(spec.path) ?? newCalls();
    calls.set(spec.path, record);
    return {
      name,
      isDirectory: false,
      isFile: true,
      file(success: (file: PickedFile) => void, failure: (error: Error) => void) {
        record.file += 1;
        queueMicrotask(() => (spec.fails && spec.size % 2 === 0 ? failure(new Error("gone")) : success(fakeFile(spec, record, ""))));
      },
    } as unknown as FileSystemEntry;
  };
  return folderEntry("app", "", root);
}

function untouchable(path: string): boolean {
  return isSkipped(path) || hasNotTextExtension(path);
}

describe("property 11: files that must not be read are never touched (2.2, 2.3, 8.9)", () => {
  it("picked folder: no call at all on skipped or not-text files, no text() on large files, one text() otherwise", async () => {
    await fc.assert(
      fc.asyncProperty(specsArb, async (specs) => {
        const calls = new Map(specs.map((spec) => [spec.path, newCalls()]));
        const fakes = specs.map((spec) => fakeFile(spec, calls.get(spec.path) ?? newCalls(), `app/${spec.path}`));
        const chosen = await readPickedFolder(fakes);
        for (const spec of specs) {
          const record = calls.get(spec.path) ?? newCalls();
          if (untouchable(spec.path)) {
            expect(record, spec.path).toEqual(newCalls());
          } else {
            expect(record.text, spec.path).toBe(readsContents(spec.path, spec.size) ? 1 : 0);
          }
        }
        expect(chosen.name).toBe(specs.length === 0 ? "" : "app");
        expect(chosen.files.some((file) => isSkipped(file.path))).toBe(false);
      }),
      pbtParams(),
    );
  });

  it("dropped folder: skipped folders are not opened, skipped or not-text files get no file() call, large files no text()", async () => {
    await fc.assert(
      fc.asyncProperty(specsArb, async (specs) => {
        const calls = new Map<string, Calls>();
        const opened: string[] = [];
        const chosen = await readDroppedFolder([fakeTree(specs, calls, opened)]);
        expect(chosen?.name).toBe("app");
        for (const path of opened) {
          expect(path === "" || !skipsFolder(path), path).toBe(true);
        }
        for (const spec of specs) {
          const record = calls.get(spec.path) ?? newCalls();
          if (untouchable(spec.path)) {
            expect(record, spec.path).toEqual(newCalls());
          } else {
            expect(record.file, spec.path).toBe(1);
            const opens = !(spec.fails && spec.size % 2 === 0);
            expect(record.text, spec.path).toBe(opens && readsContents(spec.path, spec.size) ? 1 : 0);
          }
        }
      }),
      pbtParams(),
    );
  });

  it("picking and dropping the same folder give the same scan", async () => {
    await fc.assert(
      fc.asyncProperty(specsArb, async (specs) => {
        // Files that cannot be opened by the drop are left out here: the picker has no such step.
        const plain = specs.map((spec) => ({ ...spec, fails: spec.fails && spec.size % 2 !== 0 }));
        const picked = await readPickedFolder(plain.map((spec) => fakeFile(spec, newCalls(), `app/${spec.path}`)));
        const dropped = await readDroppedFolder([fakeTree(plain, new Map(), [])]);
        expect(dropped).not.toBeNull();
        expect(scanFolder("app", dropped?.files ?? [])).toEqual(scanFolder("app", picked.files));
      }),
      pbtParams(),
    );
  });
});

describe("examples", () => {
  it("a drop with no folder gives null", async () => {
    const file = { name: "a.js", isDirectory: false, isFile: true } as unknown as FileSystemEntry;
    expect(await readDroppedFolder([file])).toBeNull();
    expect(await readDroppedFolder([])).toBeNull();
  });

  it("a read that fails leaves the file without text, and the scan counts it", async () => {
    const calls = newCalls();
    const chosen = await readPickedFolder([fakeFile({ path: "a.js", size: 5, text: "", fails: true }, calls, "app/a.js")]);
    expect(chosen.files).toEqual([{ path: "a.js", size: 5 }]);
    expect(scanFolder(chosen.name, chosen.files).unreadableCount).toBe(1);
  });

  it(".env is never touched, even with a file that would throw on any access", async () => {
    const trap = {
      webkitRelativePath: "app/.env",
      get size(): number {
        throw new Error("size was read");
      },
      text(): Promise<string> {
        throw new Error("text was read");
      },
    };
    const chosen = await readPickedFolder([trap]);
    expect(chosen).toEqual({ name: "app", files: [] });
  });
});
