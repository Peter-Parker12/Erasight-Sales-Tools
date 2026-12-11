import {
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Readable } from "node:stream";

export type StorageConfig = {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Garage and MinIO need path-style URLs (default true). */
  forcePathStyle?: boolean;
};

/**
 * Reads the shared S3_* contract. Every Erasight app uses the same names.
 * Throws if a required value is missing, so a misconfigured app fails at startup.
 */
export function configFromEnv(env: NodeJS.ProcessEnv = process.env): StorageConfig {
  const need = (name: string) => {
    const value = env[name];
    if (!value) throw new Error(`Storage is not configured: ${name} is not set`);
    return value;
  };
  return {
    endpoint: need("S3_ENDPOINT"),
    region: env.S3_REGION || "garage",
    bucket: need("S3_BUCKET"),
    accessKeyId: need("S3_ACCESS_KEY_ID"),
    secretAccessKey: need("S3_SECRET_ACCESS_KEY"),
    forcePathStyle: env.S3_FORCE_PATH_STYLE !== "false",
  };
}

/**
 * Builds a safe object key from parts, so user-supplied file names cannot
 * escape their folder. keyOf("documents", id, "../x.pdf") -> "documents/<id>/_x.pdf".
 */
export function keyOf(...parts: string[]): string {
  return parts
    .map((part) => part.trim().replace(/[^\w.-]+/g, "_").replace(/^\.+/, ""))
    .filter(Boolean)
    .join("/");
}

export function createStorage(cfg: StorageConfig) {
  const client = new S3Client({
    endpoint: cfg.endpoint,
    region: cfg.region,
    forcePathStyle: cfg.forcePathStyle ?? true,
    credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
  });
  const Bucket = cfg.bucket;

  async function list(prefix: string): Promise<string[]> {
    const keys: string[] = [];
    let token: string | undefined;
    do {
      const page = await client.send(
        new ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken: token }),
      );
      for (const item of page.Contents ?? []) if (item.Key) keys.push(item.Key);
      token = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (token);
    return keys.sort();
  }

  return {
    bucket: Bucket,

    /** Stores bytes under a key. Returns the key to save in your database. */
    async put(key: string, body: Buffer | Uint8Array | string, contentType = "application/octet-stream") {
      await client.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
      return key;
    },

    /** Reads a whole object into memory. Fine for documents; use getStream for large files. */
    async get(key: string): Promise<Buffer> {
      const res = await client.send(new GetObjectCommand({ Bucket, Key: key }));
      if (!res.Body) throw new Error(`Empty body for ${key}`);
      return Buffer.from(await res.Body.transformToByteArray());
    },

    /** Streams an object without loading it into memory. */
    async getStream(key: string): Promise<{ body: Readable; size?: number; contentType?: string }> {
      const res = await client.send(new GetObjectCommand({ Bucket, Key: key }));
      if (!res.Body) throw new Error(`Empty body for ${key}`);
      return { body: res.Body as Readable, size: res.ContentLength, contentType: res.ContentType };
    },

    async exists(key: string): Promise<boolean> {
      try {
        await client.send(new HeadObjectCommand({ Bucket, Key: key }));
        return true;
      } catch {
        return false;
      }
    },

    async delete(key: string) {
      await client.send(new DeleteObjectCommand({ Bucket, Key: key }));
    },

    list,

    /** Deletes every object under a prefix, e.g. when a parent record is removed. Returns the count. */
    async deletePrefix(prefix: string): Promise<number> {
      const keys = await list(prefix);
      for (let i = 0; i < keys.length; i += 1000) {
        await client.send(
          new DeleteObjectsCommand({
            Bucket,
            Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })) },
          }),
        );
      }
      return keys.length;
    },

    /** Short-lived link for a private file. Give this to the browser instead of proxying bytes. */
    presignGet(key: string, expiresInSeconds = 300): Promise<string> {
      return getSignedUrl(client, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: expiresInSeconds });
    },

    /** Short-lived link that lets a browser upload directly to the bucket. */
    presignPut(key: string, contentType: string, expiresInSeconds = 300): Promise<string> {
      return getSignedUrl(client, new PutObjectCommand({ Bucket, Key: key, ContentType: contentType }), {
        expiresIn: expiresInSeconds,
      });
    },
  };
}

export type Storage = ReturnType<typeof createStorage>;

let shared: Storage | undefined;

/** The app-wide storage client, configured from env on first use. */
export function storage(): Storage {
  shared ??= createStorage(configFromEnv());
  return shared;
}
