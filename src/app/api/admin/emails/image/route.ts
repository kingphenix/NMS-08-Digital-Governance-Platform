import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/server-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const EMAIL_IMAGES_BUCKET = 'email-images';

function detectImageType(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) {
    return { mime: 'image/gif', ext: 'gif' };
  }
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

/**
 * POST /api/admin/emails/image  (multipart form-data, field "file")
 * Uploads an image for an admin broadcast email and returns a public link.
 */
export async function POST(request: Request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ ok: false, message: 'Administrator authentication required.' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ ok: false, message: 'No image file was provided.' }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { ok: false, message: `Image is too large. Maximum size is ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB.` },
        { status: 400 }
      );
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const detected = detectImageType(fileBuffer);
    if (!detected) {
      return NextResponse.json(
        { ok: false, message: 'Invalid image file. Please upload a JPEG, PNG, WEBP or GIF image.' },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceKey) {
      const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

      const { data: buckets } = await supabase.storage.listBuckets();
      const bucketExists = buckets?.some((b) => b.name === EMAIL_IMAGES_BUCKET);
      if (!bucketExists) {
        await supabase.storage.createBucket(EMAIL_IMAGES_BUCKET, {
          public: true,
          fileSizeLimit: MAX_FILE_SIZE_BYTES,
          allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
        });
      }

      const filePath = `broadcasts/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${detected.ext}`;
      const { error: uploadError } = await supabase.storage
        .from(EMAIL_IMAGES_BUCKET)
        .upload(filePath, fileBuffer, { contentType: detected.mime, upsert: true });

      if (uploadError) {
        console.error('Email image upload error:', uploadError);
        return NextResponse.json(
          { ok: false, message: `Could not upload the image: ${uploadError.message}` },
          { status: 500 }
        );
      }

      const { data } = supabase.storage.from(EMAIL_IMAGES_BUCKET).getPublicUrl(filePath);
      return NextResponse.json({ ok: true, url: data.publicUrl });
    }

    // Fallback for local development without Supabase storage.
    return NextResponse.json({
      ok: true,
      url: `data:${detected.mime};base64,${fileBuffer.toString('base64')}`,
      notice: 'Supabase storage is not configured. The image is added as inline data (local preview only).',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Server error';
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
