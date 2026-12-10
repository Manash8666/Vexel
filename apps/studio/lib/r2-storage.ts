/**
 * Cloudflare R2 Media Storage Client (S3-Compatible, Zero Egress)
 *
 * Uses @aws-sdk/client-s3 pointed at Cloudflare R2 when configured via
 * VEXEL_R2_* (or R2_*) env vars, falling back transparently to Supabase Storage.
 */

import 'server-only';

import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSupabaseAdmin } from '@/lib/supabase-server';
import { STORAGE_BUCKET } from '@/lib/asset-constants';

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl: string | null;
}

let cachedClient: S3Client | null = null;
let cachedConfigKey = '';

export function getR2Config(): R2Config | null {
  const accountId = process.env.VEXEL_R2_ACCOUNT_ID || process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.VEXEL_R2_ACCESS_KEY_ID || process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.VEXEL_R2_SECRET_ACCESS_KEY || process.env.R2_SECRET_ACCESS_KEY;
  const bucket = process.env.VEXEL_R2_BUCKET || process.env.R2_BUCKET || 'vexel-assets';
  const publicUrl = process.env.VEXEL_R2_PUBLIC_URL || process.env.R2_PUBLIC_URL || null;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    accountId: accountId.trim(),
    accessKeyId: accessKeyId.trim(),
    secretAccessKey: secretAccessKey.trim(),
    bucket: bucket.trim(),
    publicUrl: publicUrl ? publicUrl.trim().replace(/\/+$/, '') : null,
  };
}

export function isR2Configured(): boolean {
  return getR2Config() !== null;
}

function getR2Client(config: R2Config): S3Client {
  const key = `${config.accountId}:${config.accessKeyId}:${config.bucket}`;
  if (cachedClient && cachedConfigKey === key) {
    return cachedClient;
  }

  cachedClient = new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  cachedConfigKey = key;
  return cachedClient;
}

export function buildR2PublicUrl(config: R2Config, storagePath: string): string {
  const normalizedPath = storagePath.replace(/^\/+/, '');
  if (config.publicUrl) {
    return `${config.publicUrl}/${normalizedPath}`;
  }
  return `https://${config.bucket}.${config.accountId}.r2.dev/${normalizedPath}`;
}

export async function uploadObjectWithFallback(options: {
  storagePath: string;
  body: Buffer | Uint8Array;
  contentType: string;
  cacheControl?: string;
  upsert?: boolean;
}): Promise<{ path: string; publicUrl: string; provider: 'r2' | 'supabase' } | null> {
  const r2 = getR2Config();

  if (r2) {
    try {
      const client = getR2Client(r2);
      await client.send(
        new PutObjectCommand({
          Bucket: r2.bucket,
          Key: options.storagePath,
          Body: options.body,
          ContentType: options.contentType,
          CacheControl: options.cacheControl ? `public, max-age=${options.cacheControl}` : 'public, max-age=31536000',
        })
      );

      return {
        path: options.storagePath,
        publicUrl: buildR2PublicUrl(r2, options.storagePath),
        provider: 'r2',
      };
    } catch (error) {
      console.error('[R2 Storage] Upload failed, falling back to Supabase Storage:', error);
    }
  }

  const supabase = await getSupabaseAdmin();
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(options.storagePath, options.body, {
      cacheControl: options.cacheControl ?? '3600',
      upsert: options.upsert ?? false,
      contentType: options.contentType,
    });

  if (error || !data) {
    console.error('[Supabase Storage] Upload failed:', error);
    return null;
  }

  const { data: urlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(data.path);
  return {
    path: data.path,
    publicUrl: urlData.publicUrl,
    provider: 'supabase',
  };
}

export async function deleteObjectsWithFallback(paths: string[]): Promise<number> {
  if (paths.length === 0) return 0;

  let deletedCount = 0;
  const r2 = getR2Config();

  if (r2) {
    try {
      const client = getR2Client(r2);
      await client.send(
        new DeleteObjectsCommand({
          Bucket: r2.bucket,
          Delete: {
            Objects: paths.map((Key) => ({ Key })),
            Quiet: true,
          },
        })
      );
      deletedCount += paths.length;
    } catch (error) {
      console.error('[R2 Storage] Delete failed:', error);
    }
  }

  const supabase = await getSupabaseAdmin();
  if (supabase) {
    const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(paths);
    if (!error && deletedCount === 0) {
      deletedCount += paths.length;
    }
  }

  return deletedCount;
}

export async function fetchObjectFromR2(
  storagePath: string,
  rangeHeader?: string | null
): Promise<Response | null> {
  const r2 = getR2Config();
  if (!r2) return null;

  try {
    const client = getR2Client(r2);
    const result = await client.send(
      new GetObjectCommand({
        Bucket: r2.bucket,
        Key: storagePath,
        ...(rangeHeader ? { Range: rangeHeader } : {}),
      })
    );

    if (!result.Body) return null;
    const bytes = await result.Body.transformToByteArray();

    const headers = new Headers();
    if (result.ContentType) headers.set('Content-Type', result.ContentType);
    if (result.ContentRange) headers.set('Content-Range', result.ContentRange);
    headers.set('Content-Length', String(bytes.byteLength));
    headers.set('Accept-Ranges', 'bytes');

    return new Response(new Uint8Array(bytes), {
      status: result.ContentRange ? 206 : 200,
      headers,
    });
  } catch {
    return null;
  }
}
