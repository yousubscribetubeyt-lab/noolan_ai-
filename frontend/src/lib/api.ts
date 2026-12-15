/** Single source of truth for backend URLs.
 *
 *  Empty base = same origin. In dev, Vite proxies /api, /upload, /pcap and
 *  /decode to the FastAPI backend; in production the backend serves the build.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${clean}`;
}
