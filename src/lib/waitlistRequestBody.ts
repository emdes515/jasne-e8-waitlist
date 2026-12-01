import { WAITLIST_MAX_BODY_BYTES } from './waitlist';

/** Odczytuje ciało formularza z limitem bajtów, także bez nagłówka Content-Length. */
export async function readWaitlistRequestBody(request: Request): Promise<string | null> {
  if (Number(request.headers.get('content-length')) > WAITLIST_MAX_BODY_BYTES) return null;
  if (!request.body) return '';

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > WAITLIST_MAX_BODY_BYTES) {
        void reader.cancel().catch(() => undefined);
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    void reader.cancel().catch(() => undefined);
    return '';
  } finally {
    reader.releaseLock();
  }
}
