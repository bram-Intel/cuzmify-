import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { auth } from '@/auth';

export const runtime = 'nodejs';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25MB

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);

function sanitizeFilename(name: string, fallbackExt: string): string {
  const clean = name
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  if (!clean) return `media.${fallbackExt}`;
  return clean.includes('.') ? clean : `${clean}.${fallbackExt}`;
}

/**
 * POST /api/media/upload
 * Uploads a creator's portfolio image or short video to Vercel Blob CDN when
 * `BLOB_READ_WRITE_TOKEN` is configured. Returns `{ configured: false }` when
 * Blob storage is not yet connected so clients gracefully fall back to compressed
 * WebP data URLs with zero disruption.
 */
export async function POST(req: Request) {
  try {
    const token = (process.env.BLOB_READ_WRITE_TOKEN || '').trim();
    if (!token) {
      return NextResponse.json({ configured: false, url: null }, { status: 200 });
    }

    const session = await auth();
    const ownerFolder = (session?.user?.id || session?.user?.email || 'onboarding')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '')
      .slice(0, 32) || 'creator';

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Missing file in form data.' }, { status: 400 });
    }

    const mime = (file.type || '').toLowerCase();
    const isImage = ALLOWED_IMAGE_TYPES.has(mime);
    const isVideo = ALLOWED_VIDEO_TYPES.has(mime);

    if (!isImage && !isVideo) {
      return NextResponse.json(
        { error: 'Unsupported file type. Upload JPEG, PNG, WebP, GIF, or MP4/WebM video.' },
        { status: 400 }
      );
    }

    const maxBytes = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      return NextResponse.json(
        { error: `File too large. Maximum size is ${isVideo ? '25MB' : '10MB'}.` },
        { status: 413 }
      );
    }

    const ext = mime.split('/')[1]?.replace('jpeg', 'jpg').replace('quicktime', 'mov') || 'webp';
    const safeName = sanitizeFilename(file.name || `upload.${ext}`, ext);
    const pathname = `cuzmify-media/${ownerFolder}/${Date.now()}-${safeName}`;

    const blob = await put(pathname, file, {
      access: 'public',
      addRandomSuffix: true,
      contentType: mime,
      token,
    });

    return NextResponse.json({
      configured: true,
      provider: 'vercel-blob',
      url: blob.url,
      pathname: blob.pathname,
      contentType: mime,
      size: file.size,
    });
  } catch (err: any) {
    console.error('[POST /api/media/upload Error]:', err);
    return NextResponse.json(
      { error: err?.message || 'Cloud upload failed', configured: true },
      { status: 500 }
    );
  }
}
