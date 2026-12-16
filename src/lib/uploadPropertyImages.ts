import { compressImageFile } from './compressImage';
import { supabase, supabaseConfigured } from './supabase';

export const PROPERTY_IMAGES_BUCKET = 'property-images';
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const UPLOAD_CONCURRENCY = 4;

export async function uploadPropertyImages(files: File[]): Promise<string[]> {
  if (!supabaseConfigured) {
    throw new Error('STORAGE_NOT_CONFIGURED');
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error('NOT_AUTHENTICATED');
  }

  const urls: string[] = new Array(files.length);
  let nextIndex = 0;

  const uploadOne = async (index: number) => {
    const file = files[index];
    const compressed = await compressImageFile(file);
    const filename = `${Date.now()}-${index}-${Math.random().toString(36).slice(2, 9)}.jpg`;
    const path = `${user.id}/${filename}`;

    const { error } = await supabase.storage
      .from(PROPERTY_IMAGES_BUCKET)
      .upload(path, compressed, {
        contentType: 'image/jpeg',
        cacheControl: '31536000',
        upsert: false,
      });

    if (error) {
      if (error.message.toLowerCase().includes('bucket')) {
        throw new Error('STORAGE_BUCKET_MISSING');
      }
      throw new Error(error.message);
    }

    const { data } = supabase.storage.from(PROPERTY_IMAGES_BUCKET).getPublicUrl(path);
    urls[index] = data.publicUrl;
  };

  const workerCount = Math.min(UPLOAD_CONCURRENCY, files.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < files.length) {
        const current = nextIndex++;
        await uploadOne(current);
      }
    }),
  );

  return urls;
}

export async function uploadStaffAvatar(file: File): Promise<string> {
  if (!supabaseConfigured) {
    throw new Error('STORAGE_NOT_CONFIGURED');
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error('NOT_AUTHENTICATED');
  }

  const compressed = await compressImageFile(file, {
    maxWidth: 512,
    maxHeight: 512,
    quality: 0.85,
  });
  const filename = `avatar-${Date.now()}-${Math.random().toString(36).slice(2, 9)}.jpg`;
  const path = `${user.id}/${filename}`;

  const { error } = await supabase.storage
    .from(PROPERTY_IMAGES_BUCKET)
    .upload(path, compressed, {
      contentType: 'image/jpeg',
      cacheControl: '31536000',
      upsert: false,
    });

  if (error) {
    if (error.message.toLowerCase().includes('bucket')) {
      throw new Error('STORAGE_BUCKET_MISSING');
    }
    throw new Error(error.message);
  }

  const { data } = supabase.storage.from(PROPERTY_IMAGES_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}
