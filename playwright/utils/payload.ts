import type { Request } from '@playwright/test';

/**
 * The front-end posts to `/submit-form/` with header
 * `Content-Type: application/x-www-form-urlencoded` but a JSON body:
 *   { "values": "<url-encoded field string>", "form": "Short Form" }
 * This helper decodes both layers into a flat object for assertions.
 */
export interface SubmitPayload {
  form: string;
  fields: Record<string, string>;
}

export function parseSubmitPayload(rawBody: string | null): SubmitPayload {
  if (!rawBody) throw new Error('Submit request had an empty body');
  const body = JSON.parse(rawBody) as { values?: string; form?: string };
  return {
    form: body.form ?? '',
    fields: Object.fromEntries(new URLSearchParams(body.values ?? '')),
  };
}

export interface CapturedSubmit {
  url: string;
  method: string;
  headers: Record<string, string>;
  payload: SubmitPayload;
}

export function captureSubmit(request: Request): CapturedSubmit {
  return {
    url: request.url(),
    method: request.method(),
    headers: request.headers(),
    payload: parseSubmitPayload(request.postData()),
  };
}
