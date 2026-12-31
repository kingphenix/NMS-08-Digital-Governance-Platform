import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/server-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const EMAIL_ATTACHMENTS_BUCKET = 'email-attachments';

const ALLOWED_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  csv: 'text/csv',
  txt: 'text/plain',
  zip: 'application/zip',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

function cleanFilename(name: string): string {
  return String(name || '')
    .replace(/[\\/:*?"<>|\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 120);
}

function extensionOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

/**
 * POST /api/admin/emails/attachment  (multipart form-data, field "file")
 * Uploads a document for an admin broadcast email and returns its link.
 */
export async function POST(request: Request) {
  if (!requireAdmin(request)) {
    return NextResponse.json({ ok: false, message: 'Administrator authentication required.' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!file || typeof file === 'string') {
      return NextResponse.json({ ok: false, message: 'No document file was provided.' }, { status: 400 });
    }

    const filename = cleanFilename(file.name);
    const ext = extensionOf(filename);
    const mime = ALLOWED_TYPES[ext];
    if (!filename || !mime) {
      return NextResponse.json(
        {
          ok: false,
          message: 'This file type is not allowed. Use PDF, Word, Excel, PowerPoint, CSV, TXT, ZIP or an image.',
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { ok: false, message: `"${filename}" is too large. Maximum size is ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB.` },
        { status: 400 }
      );
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    if (fileBuffer.length === 0) {
      return NextResponse.json({ ok: false, message: 'The file is empty.' }, { status: 400 });
    }
    if (fileBuffer.length > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { ok: false, message: `"${filename}" is too large. Maximum size is ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB.` },
        { status: 400 }
      );
    }

    const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (supabaseUrl && serviceKey) {
      const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

      const { data: buckets } = await supabase.storage.listBuckets();
      const bucketExists = buckets?.some((b) => b.name === EMAIL_ATTACHMENTS_BUCKET);
      if (!bucketExists) {
        await supabase.storage.createBucket(EMAIL_ATTACHMENTS_BUCKET, {
          public: true,
          fileSizeLimit: MAX_FILE_SIZE_BYTES,
          allowedMimeTypes: Object.values(ALLOWED_TYPES),
        });
      }

      const filePath = `attachments/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(EMAIL_ATTACHMENTS_BUCKET)
        .upload(filePath, fileBuffer, { contentType: mime, upsert: true });

      if (uploadError) {
        console.error('Email attachment upload error:', uploadError);
        return NextResponse.json(
          { ok: false, message: `Could not upload "${filename}": ${uploadError.message}` },
          { status: 500 }
        );
      }

      const { data } = supabase.storage.from(EMAIL_ATTACHMENTS_BUCKET).getPublicUrl(filePath);
      return NextResponse.json({
        ok: true,
        attachment: { url: data.publicUrl, filename, size: fileBuffer.length },
      });
    }

    // Fallback for local development without Supabase storage.
    return NextResponse.json({
      ok: true,
      attachment: {
        url: `data:${mime};base64,${fileBuffer.toString('base64')}`,
        filename,
        size: fileBuffer.length,
      },
      notice: 'Supabase storage is not configured. The document is added as inline data (local preview only).',
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Server error';
    return NextResponse.json({ ok: false, message }, { status: 500 });
  }
}
