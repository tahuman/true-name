import {
  hasNotTextExtension,
  isSkipped,
  readsContents,
  skipsFolder,
  splitFolderPath,
} from "../input/folder-scan.js";
import type { FolderFile } from "../input/folder-scan.js";

// Lists the files of the folder the user chose, and reads only the ones the scanner may look at.
// Skipped files are decided from the path alone and never touched. Nothing is kept after the scan.

/** A file as the page sees it. Only these members are used, so tests can pass plain objects. */
export interface PickedFile {
  readonly webkitRelativePath: string;
  readonly size: number;
  text(): Promise<string>;
}

/** The chosen folder's name and its files, ready for `scanFolder`. */
export interface ChosenFolder {
  readonly name: string;
  readonly files: readonly FolderFile[];
}

/** True when this browser can choose a folder and its main pointer is fine (not a phone or tablet). */
export function canChooseFolder(): boolean {
  return "webkitdirectory" in HTMLInputElement.prototype && window.matchMedia("(pointer: fine)").matches;
}

async function readText(file: { text(): Promise<string> }): Promise<string | undefined> {
  try {
    return await file.text();
  } catch {
    return undefined;
  }
}

/** A file that is not skipped and has a text extension: its size is looked at, and its text read if small enough. */
async function openFile(path: string, file: { readonly size: number; text(): Promise<string> }): Promise<FolderFile> {
  const size = file.size;
  if (!readsContents(path, size)) {
    return { path, size };
  }
  const text = await readText(file);
  return text === undefined ? { path, size } : { path, size, text };
}

/**
 * The folder files of a folder picked with the file input.
 * Skipped files are left out without being touched; files with a not-text extension are listed by path only.
 */
export async function readPickedFolder(files: ArrayLike<PickedFile>): Promise<ChosenFolder> {
  let name = "";
  const result: FolderFile[] = [];
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const split = file === undefined ? null : splitFolderPath(file.webkitRelativePath);
    if (file === undefined || split === null) {
      continue;
    }
    if (name === "") {
      name = split.folder;
    }
    if (isSkipped(split.path)) {
      continue;
    }
    result.push(hasNotTextExtension(split.path) ? { path: split.path, size: 0 } : await openFile(split.path, file));
  }
  return { name, files: result };
}

function readBatch(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  return new Promise((resolve) => {
    reader.readEntries(resolve, () => resolve([]));
  });
}

function fileOf(entry: FileSystemFileEntry): Promise<File | undefined> {
  return new Promise((resolve) => {
    entry.file(resolve, () => resolve(undefined));
  });
}

async function walk(folder: FileSystemDirectoryEntry, prefix: string, result: FolderFile[]): Promise<void> {
  const reader = folder.createReader();
  const children: FileSystemEntry[] = [];
  // readEntries gives the entries in batches and an empty batch at the end.
  for (let batch = await readBatch(reader); batch.length > 0; batch = await readBatch(reader)) {
    children.push(...batch);
  }
  for (const child of children) {
    const path = prefix === "" ? child.name : `${prefix}/${child.name}`;
    if (child.isDirectory) {
      if (!skipsFolder(path)) {
        await walk(child as FileSystemDirectoryEntry, path, result);
      }
    } else if (child.isFile && !isSkipped(path)) {
      if (hasNotTextExtension(path)) {
        result.push({ path, size: 0 });
        continue;
      }
      const file = await fileOf(child as FileSystemFileEntry);
      // A file that cannot be opened is listed without text, so the scan counts it as not readable.
      result.push(file === undefined ? { path, size: 0 } : await openFile(path, file));
    }
  }
}

/**
 * The folder files of the first dropped folder, walking only into folders that are not skipped.
 * Null when no dropped entry is a folder.
 */
export async function readDroppedFolder(entries: readonly FileSystemEntry[]): Promise<ChosenFolder | null> {
  const root = entries.find((entry) => entry.isDirectory);
  if (root === undefined) {
    return null;
  }
  const files: FolderFile[] = [];
  await walk(root as FileSystemDirectoryEntry, "", files);
  return { name: root.name, files };
}
