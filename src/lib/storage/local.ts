import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { StorageProvider } from "./index";

/**
 * Local-disk storage for development. Files live under `<root>/<userId>/<uuid>`.
 * The key is the path relative to the root, which keeps it portable if the root
 * moves. `uploads/` is gitignored.
 */
export class LocalDiskStorage implements StorageProvider {
  private readonly root: string;

  constructor(root = path.join(process.cwd(), "uploads")) {
    this.root = root;
  }

  private resolve(key: string): string {
    // Reject keys that try to escape the storage root.
    const full = path.resolve(this.root, key);
    if (full !== this.root && !full.startsWith(this.root + path.sep)) {
      throw new Error(`Invalid storage key: ${key}`);
    }
    return full;
  }

  async put({
    userId,
    fileName,
    bytes,
  }: {
    userId: string;
    fileName: string;
    contentType: string;
    bytes: Buffer;
  }): Promise<{ key: string }> {
    const safeName = path.basename(fileName).replace(/[^\w.\-]+/g, "_");
    const key = path.posix.join(userId, `${randomUUID()}-${safeName}`);
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, bytes);
    return { key };
  }

  async get(key: string): Promise<Buffer> {
    return readFile(this.resolve(key));
  }

  async delete(key: string): Promise<void> {
    await rm(this.resolve(key), { force: true });
  }
}
