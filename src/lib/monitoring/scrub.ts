import type { Breadcrumb, ErrorEvent, TransactionEvent } from '@sentry/react-native';

type SpanJson = NonNullable<TransactionEvent['spans']>[number];
type SpanData = NonNullable<SpanJson['data']>;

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

// Span data is an allowlist: only the HTTP method and status survive as they are, and the
// URL-like keys survive without their query string (`http.query` and `http.fragment` are dropped).
const SAFE_SPAN_KEYS = [
  'http.method',
  'http.request.method',
  'http.response.status_code',
  'http.status_code',
];
const URL_SPAN_KEYS = ['url', 'http.url', 'http.request.url'];

function scrubSpanData(data: SpanData | undefined): SpanData {
  const safe: SpanData = {};
  for (const key of SAFE_SPAN_KEYS) {
    if (data?.[key] !== undefined) safe[key] = data[key];
  }
  for (const key of URL_SPAN_KEYS) {
    const value = data?.[key];
    if (typeof value === 'string') safe[key] = scrubUrl(value);
  }
  return safe;
}

/** A span description or transaction name: "GET https://x/rest/v1/y?email=eq.a@b.c" or a route. */
function scrubSpanText(text: string): string {
  return text
    .split(/\s+/)
    .map((word) => scrubUrl(word))
    .join(' ');
}

function scrubSpan(span: SpanJson): SpanJson {
  const { description, data, ...rest } = span;
  return {
    ...rest,
    ...(description === undefined ? {} : { description: scrubSpanText(description) }),
    data: scrubSpanData(data),
  };
}

/** Sentry's `beforeSendTransaction`: the same promise as `scrubEvent`, for performance traces. */
export function scrubTransaction(event: TransactionEvent): TransactionEvent {
  const scrubbed = scrubEvent(event as unknown as ErrorEvent) as unknown as TransactionEvent;
  if (event.transaction) scrubbed.transaction = scrubSpanText(event.transaction);
  scrubbed.spans = (event.spans ?? []).map(scrubSpan);
  // The root span lives in the trace context and can hold URLs and query strings too.
  const trace = event.contexts?.trace;
  if (trace) {
    const { data, description, ...rest } = trace;
    scrubbed.contexts = {
      ...event.contexts,
      trace: {
        ...rest,
        ...(typeof description === 'string' ? { description: scrubSpanText(description) } : {}),
        data: scrubSpanData(data),
      },
    };
  }
  return scrubbed;
}
