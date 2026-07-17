import { LocalDiskStorage } from "./local";

/**
 * Storage abstraction so uploaded files can move from local disk (dev) to S3
 * or similar later without touching call sites. Keys are opaque strings owned
 * by the provider; callers persist the key on the `document` row.
 */
export interface StorageProvider {
  /** Store bytes and return an opaque storage key. */
  put(params: {
    userId: string;
    fileName: string;
    contentType: string;
    bytes: Buffer;
  }): Promise<{ key: string }>;
  /** Read bytes back for a stored key. */
  get(key: string): Promise<Buffer>;
  /** Delete a stored object. Missing objects are a no-op. */
  delete(key: string): Promise<void>;
}

let instance: StorageProvider | undefined;

export function getStorage(): StorageProvider {
  instance ??= new LocalDiskStorage();
  return instance;
}
