const DEFAULT_PUBLIC_API = 'https://news-ai-api.asrafulhoda789.workers.dev/api';

export function getPublicApiBase() {
  return (
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.NEXT_PUBLIC_API_BASE_URL ||
    (import.meta.env.DEV ? 'http://127.0.0.1:8787/api' : DEFAULT_PUBLIC_API)
  );
}

export function extractList(payload) {
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload)) return payload;
  return [];
}

export function extractItem(payload) {
  if (payload?.data?.item && typeof payload.data.item === 'object') return payload.data.item;
  if (payload?.item && typeof payload.item === 'object') return payload.item;
  if (payload?.data && typeof payload.data === 'object' && (payload.data.slug || payload.data.title) && !Array.isArray(payload.data)) return payload.data;
  return null;
}
