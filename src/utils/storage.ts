import { EstimateSubmission, QuoteFormData, ReviewEntry, WorkEntry } from '../types';

async function apiRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return data as T;
}

// --- Owner Authentication & Password Reset ---

export async function checkOwnerSession(): Promise<boolean> {
  try {
    const data = await apiRequest<{ authenticated: boolean }>('/api/owner/session');
    return Boolean(data.authenticated);
  } catch {
    return false;
  }
}

export async function loginOwner(pin: string): Promise<boolean> {
  const data = await apiRequest<{ authenticated: boolean }>('/api/owner/login', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
  return Boolean(data.authenticated);
}

export async function logoutOwner(): Promise<void> {
  await apiRequest<{ authenticated: boolean }>('/api/owner/logout', {
    method: 'POST',
  });
}

export async function resetOwnerPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/owner/reset-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

// --- OUR WORK Gallery ---

export async function loadWorkEntries(): Promise<WorkEntry[]> {
  try {
    const data = await apiRequest<{ entries: WorkEntry[] }>('/api/work');
    return Array.isArray(data.entries) ? data.entries : [];
  } catch {
    return [];
  }
}

export async function createWorkEntry(entry: WorkEntry): Promise<WorkEntry> {
  const data = await apiRequest<{ entry: WorkEntry }>('/api/work', {
    method: 'POST',
    body: JSON.stringify(entry),
  });
  return data.entry;
}

export async function deleteWorkEntry(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/work/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// --- Customer Reviews ---

export async function loadReviewEntries(): Promise<ReviewEntry[]> {
  try {
    const data = await apiRequest<{ reviews: ReviewEntry[] }>('/api/reviews');
    return Array.isArray(data.reviews) ? data.reviews : [];
  } catch {
    return [];
  }
}

export async function createReviewEntry(review: ReviewEntry): Promise<ReviewEntry> {
  const data = await apiRequest<{ review: ReviewEntry }>('/api/reviews', {
    method: 'POST',
    body: JSON.stringify(review),
  });
  return data.review;
}

export async function toggleReviewVerifiedOnServer(
  id: string,
  forceState?: boolean
): Promise<ReviewEntry> {
  const data = await apiRequest<{ review: ReviewEntry }>(
    `/api/reviews/${encodeURIComponent(id)}/verify`,
    {
      method: 'PATCH',
      body: JSON.stringify(
        typeof forceState === 'boolean' ? { verified: forceState } : {}
      ),
    }
  );
  return data.review;
}

export async function deleteReviewEntry(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/reviews/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// --- Estimate Submissions ---

export async function loadEstimateSubmissions(): Promise<EstimateSubmission[]> {
  try {
    const data = await apiRequest<{ estimates: EstimateSubmission[] }>('/api/estimates');
    return Array.isArray(data.estimates) ? data.estimates : [];
  } catch {
    return [];
  }
}

export async function createEstimateSubmissionOnServer(
  submission: QuoteFormData & { id?: string }
): Promise<EstimateSubmission> {
  const data = await apiRequest<{ estimate: EstimateSubmission }>('/api/estimates', {
    method: 'POST',
    body: JSON.stringify(submission),
  });
  return data.estimate;
}

export async function toggleEstimateStatusOnServer(
  id: string
): Promise<EstimateSubmission> {
  const data = await apiRequest<{ estimate: EstimateSubmission }>(
    `/api/estimates/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
    }
  );
  return data.estimate;
}

export async function deleteEstimateSubmission(id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(`/api/estimates/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

// --- Backup Export / Import ---

export async function importBackupToServer(snapshot: {
  workEntries: WorkEntry[];
  reviewEntries: ReviewEntry[];
  estimateSubmissions: EstimateSubmission[];
}): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/owner/import', {
    method: 'POST',
    body: JSON.stringify(snapshot),
  });
}

/**
 * Compresses an uploaded image file client-side using HTML5 Canvas API
 * so phone and desktop photos load fast and persist cleanly in the database.
 */
export function compressImageFile(
  file: File,
  maxDimension = 1000,
  quality = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (!dataUrl) {
        reject(new Error('Failed to read image file.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#050505';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Error reading image file.'));
    reader.readAsDataURL(file);
  });
}

export function exportAllDataToJson(
  work: WorkEntry[],
  reviews: ReviewEntry[],
  estimates: EstimateSubmission[] = []
): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      business: 'ALLOY WHEEL WORKS',
      workEntries: work,
      reviewEntries: reviews,
      estimateSubmissions: estimates,
    },
    null,
    2
  );
}

export function parseImportedJson(rawJson: string): {
  workEntries: WorkEntry[];
  reviewEntries: ReviewEntry[];
  estimateSubmissions: EstimateSubmission[];
} {
  const parsed = JSON.parse(rawJson);
  const workEntries = Array.isArray(parsed.workEntries) ? parsed.workEntries : [];
  const reviewEntries = Array.isArray(parsed.reviewEntries) ? parsed.reviewEntries : [];
  const estimateSubmissions = Array.isArray(parsed.estimateSubmissions)
    ? parsed.estimateSubmissions
    : [];
  return { workEntries, reviewEntries, estimateSubmissions };
}
