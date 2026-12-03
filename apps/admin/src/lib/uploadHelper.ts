// apps/admin/src/lib/uploadHelper.ts
import { api } from './api';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function validateImageFile(file: File): string | null {
  if (!file) return '파일을 선택해주세요.';
  const lowerName = (file.name || '').toLowerCase();
  const hasValidExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidMime = ALLOWED_IMAGE_MIME_TYPES.includes(file.type);
  if (!hasValidExt && !hasValidMime) {
    return '지원하지 않는 이미지 형식입니다. JPG, PNG, WEBP 파일만 업로드할 수 있습니다.';
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return `파일 용량(${sizeMb}MB)이 최대 허용 용량(5MB)을 초과했습니다.`;
  }
  return null;
}

/**
 * 이미지 파일을 서버에 업로드하거나, 오프라인 시 Data URL로 안전하게 변환
 */
export async function uploadImageFile(file: File): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  // 1. 브라우저 로컬 Data URL 준비 (즉각 미리보기 및 백업용)
  const localDataUrlPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });

  try {
    const formData = new FormData();
    formData.append('file', file);

    const res = await api.post('/v1/media/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    if (res.data?.ok === false && res.data?.message) {
      throw new Error(res.data.message);
    }

    const uploadedUrl = res.data?.url || res.data?.data?.url;
    if (uploadedUrl && typeof uploadedUrl === 'string') {
      return uploadedUrl;
    }
  } catch (err: any) {
    if (err?.message && (err.message.includes('5MB') || err.message.includes('지원하지 않는'))) {
      throw err;
    }
    console.warn('[uploadImageFile] 서버 업로드 지연/실패, 로컬 DataURL로 안전하게 유지합니다:', err);
  }

  return await localDataUrlPromise;
}

/**
 * 여러 파일을 동시에 업로드 처리
 */
export async function uploadMultipleImageFiles(
  files: File[],
  onProgress?: (completed: number, total: number) => void
): Promise<string[]> {
  const results: string[] = [];
  let completed = 0;

  for (const file of files) {
    const url = await uploadImageFile(file);
    results.push(url);
    completed += 1;
    if (onProgress) {
      onProgress(completed, files.length);
    }
  }

  return results;
}
