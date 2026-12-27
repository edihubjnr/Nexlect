const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000'
).replace(/\/+$/, '');

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data?: T;
  errors?: Array<{
    field: string;
    message: string;
  }>;
}

export class ApiError extends Error {
  status: number;
  errors?: ApiResponse<unknown>['errors'];

  constructor(
    message: string,
    status: number,
    errors?: ApiResponse<unknown>['errors'],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}/api/v1${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
  } catch {
    throw new ApiError(
      'Unable to connect to Nexlect. Please check your connection.',
      0,
    );
  }

  const result = (await response.json().catch(() => null)) as
    | ApiResponse<T>
    | null;

  if (!response.ok || !result?.success) {
    throw new ApiError(
      result?.message || 'Something went wrong. Please try again.',
      response.status,
      result?.errors,
    );
  }

  return result;
}

export function getOAuthUrl(provider: 'google' | 'microsoft') {
  return `${API_BASE_URL}/api/v1/auth/${provider}`;
}