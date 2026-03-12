// supabase/functions/shared/response.ts
// Shared response helpers for standardized edge function responses.
// All responses follow the shape: { data, error: boolean, message?, code? }

interface SuccessResponse {
  data: any;
  error: false;
}

interface ErrorResponse {
  data: null;
  error: true;
  message: string;
  code: string;
}

export function successResponse(data: any, headers: Record<string, string> = {}): Response {
  const body: SuccessResponse = { data, error: false };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

export function errorResponse(
  message: string,
  code: string,
  status: number = 400,
  headers: Record<string, string> = {},
): Response {
  const body: ErrorResponse = { data: null, error: true, message, code };
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}
