'use client';

import { compressImageFileToWebP } from './image-compress';

export interface UploadedMediaResult {
  url: string;
  source: 'vercel-blob' | 'data-url';
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);base64/i);
  const mime = mimeMatch ? mimeMatch[1] : 'image/webp';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses images to lightweight WebP on the client, then uploads images or videos
 * to Vercel Blob CDN via `/api/media/upload`. If Vercel Blob is not yet connected or
 * temporarily unreachable, falls back seamlessly to the compressed data URL.
 */
export async function uploadMediaFile(
  file: File,
  opts?: { maxDimension?: number; quality?: number }
): Promise<UploadedMediaResult> {
  const isImage = file.type.startsWith('image/') && file.type !== 'image/svg+xml';
  const isVideo = file.type.startsWith('video/');

  let uploadPayload: File | Blob = file;
  let uploadFilename = file.name || (isVideo ? 'video.mp4' : 'photo.webp');
  let fallbackDataUrl: string | null = null;

  if (isImage) {
    fallbackDataUrl = await compressImageFileToWebP(
      file,
      opts?.maxDimension ?? 1280,
      opts?.quality ?? 0.82
    );
    try {
      const compressedBlob = dataUrlToBlob(fallbackDataUrl);
      const ext = compressedBlob.type === 'image/jpeg' ? 'jpg' : 'webp';
      const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '');
      uploadPayload = compressedBlob;
      uploadFilename = `${baseName}.${ext}`;
    } catch {
      uploadPayload = file;
    }
  }

  try {
    const formData = new FormData();
    formData.append('file', uploadPayload, uploadFilename);

    const res = await fetch('/api/media/upload', {
      method: 'POST',
      body: formData,
    });

    if (res.ok) {
      const data = (await res.json().catch(() => null)) as { configured?: boolean; url?: string } | null;
      if (data?.configured && typeof data.url === 'string' && data.url.startsWith('http')) {
        return { url: data.url, source: 'vercel-blob' };
      }
    }
  } catch {
    // Fall back to compressed local data URL
  }

  if (fallbackDataUrl) {
    return { url: fallbackDataUrl, source: 'data-url' };
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  return { url: rawDataUrl, source: 'data-url' };
}
