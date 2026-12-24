import type { Breadcrumb, ErrorEvent } from '@sentry/react-native';

/**
 * Nothing that identifies a person leaves the device (Política de privacidad: solo el id de la
 * cuenta). Sentry's own scrubbing is not enough for us, so every event goes through here first.
 */

const EMAIL = /[^\s@"'<>()]+@[^\s@"'<>()]+\.[^\s@"'<>()]+/g;
const JWT = /eyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]*/g;
// Digits with optional +, spaces, dashes or parentheses; counted below so short numbers survive.
const PHONE = /\+?\d[\d\s().-]{6,}\d/g;

export function scrubText(text: string): string {
  return text
    .replace(JWT, '[token]')
    .replace(EMAIL, '[email]')
    .replace(PHONE, (match) => (match.replace(/\D/g, '').length >= 8 ? '[teléfono]' : match));
}

/** A URL without query string or fragment (they carry tokens, codes and search terms). */
export function scrubUrl(url: string): string {
  return scrubText(url.split(/[?#]/)[0] ?? '');
}

function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb | null {
  // What the person typed is exactly what we must not keep; console output may echo it.
  if (breadcrumb.category === 'ui.input' || breadcrumb.category === 'console') return null;
  const { data, message, ...rest } = breadcrumb;
  const safeData: Record<string, unknown> = {};
  for (const key of ['url', 'to', 'from'] as const) {
    const value = data?.[key];
    if (typeof value === 'string') safeData[key] = scrubUrl(value);
  }
  for (const key of ['method', 'status_code'] as const) {
    if (data?.[key] !== undefined) safeData[key] = data[key];
  }
  return {
    ...rest,
    ...(message === undefined ? {} : { message: scrubText(message) }),
    data: safeData,
  };
}

/** Sentry's `beforeSend`: keeps the error and where it happened, drops data about people. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  const scrubbed: ErrorEvent = { ...event };

  // The user is only an id: no email, name, username or IP.
  const id = event.user?.id;
  scrubbed.user = id === undefined ? undefined : { id: String(id) };

  if (event.request) {
    scrubbed.request = {
      ...(event.request.url ? { url: scrubUrl(event.request.url) } : {}),
      ...(event.request.method ? { method: event.request.method } : {}),
    };
  }

  if (event.message) scrubbed.message = scrubText(event.message);
  if (event.exception?.values) {
    scrubbed.exception = {
      ...event.exception,
      values: event.exception.values.map((value) => ({
        ...value,
        ...(value.value === undefined ? {} : { value: scrubText(value.value) }),
      })),
    };
  }
  scrubbed.breadcrumbs = (event.breadcrumbs ?? [])
    .map(scrubBreadcrumb)
    .filter((breadcrumb): breadcrumb is Breadcrumb => breadcrumb !== null);

  // Free-form attachments can hold anything: not used on purpose.
  delete scrubbed.extra;
  delete scrubbed.server_name;
  return scrubbed;
}
