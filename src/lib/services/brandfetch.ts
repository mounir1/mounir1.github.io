/**
 * Brandfetch API Service
 * Fetch professional brand assets (logos, colors, fonts) for companies.
 *
 * The API key is a secret, so it is never bundled: the admin pastes it once
 * and it lives in that browser's localStorage only. (A key that used to be
 * hard-coded here shipped in the public Admin chunk and must be rotated.)
 * Without a key every call resolves to an empty result.
 */

const BRANDFETCH_BASE_URL = 'https://api.brandfetch.io/v2';
const KEY_STORAGE = 'brandfetch_api_key';

export function getBrandfetchApiKey(): string | null {
  try {
    return localStorage.getItem(KEY_STORAGE)?.trim() || null;
  } catch {
    return null;
  }
}

export function setBrandfetchApiKey(key: string | null): void {
  try {
    if (key?.trim()) localStorage.setItem(KEY_STORAGE, key.trim());
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    // Storage blocked: the picker simply stays disabled.
  }
}

/** Throws without a key; every caller's catch turns that into an empty result. */
function requireHeaders(): HeadersInit {
  const key = getBrandfetchApiKey();
  if (!key) throw new Error('Brandfetch API key not set');
  return { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
}

/** The subset of the Brandfetch v2 payloads this service reads. */
interface ApiLogo { href?: string; formats?: string[] }
interface ApiColor { hex: string }
interface ApiFont { name: string }
interface ApiSearchItem { domain?: string; name?: string; icon?: ApiLogo; logos?: ApiLogo[] }
interface ApiBrand { logos?: ApiLogo[]; icon?: ApiLogo; colors?: ApiColor[]; fonts?: ApiFont[] }

export interface BrandAsset {
  logo: string;
  icon: string;
  colors: {
    primary: string;
    secondary: string;
    palette: string[];
  };
  fonts: string[];
}

export interface BrandSearchResult {
  domain: string;
  name: string;
  logo: string;
  icon: string;
}

/**
 * Search for brands by domain or name
 */
export async function searchBrand(query: string): Promise<BrandSearchResult[]> {
  try {
    const response = await fetch(
      `${BRANDFETCH_BASE_URL}/search?q=${encodeURIComponent(query)}`,
      {
        headers: requireHeaders(),
      }
    );

    if (!response.ok) {
      throw new Error(`Brandfetch API error: ${response.statusText}`);
    }

    const data: ApiSearchItem[] = await response.json();
    return data.map((brand) => ({
      domain: brand.domain || '',
      name: brand.name || '',
      logo: brand.logos?.[0]?.href || brand.icon?.href || '',
      icon: brand.icon?.href || brand.logos?.[0]?.href || '',
    }));
  } catch (error) {
    console.error('Error searching brand:', error);
    return [];
  }
}

/**
 * Get detailed brand information by domain
 */
export async function getBrandByDomain(domain: string): Promise<BrandAsset | null> {
  try {
    const response = await fetch(
      `${BRANDFETCH_BASE_URL}/${encodeURIComponent(domain)}`,
      {
        headers: requireHeaders(),
      }
    );

    if (!response.ok) {
      return null;
    }

    const data: ApiBrand = await response.json();

    return {
      logo: data.logos?.find((l) => l.formats?.includes('svg'))?.href ||
            data.logos?.[0]?.href || '',
      icon: data.icon?.href || data.logos?.[0]?.href || '',
      colors: {
        primary: data.colors?.[0]?.hex || '#000000',
        secondary: data.colors?.[1]?.hex || '#666666',
        palette: data.colors?.map((c) => c.hex) || [],
      },
      fonts: data.fonts?.map((f) => f.name) || [],
    };
  } catch (error) {
    console.error('Error fetching brand:', error);
    return null;
  }
}

/**
 * Get brand logo URL by domain
 */
export async function getBrandLogo(domain: string, format: 'svg' | 'png' = 'svg'): Promise<string | null> {
  try {
    const response = await fetch(
      `${BRANDFETCH_BASE_URL}/${encodeURIComponent(domain)}/logo`,
      {
        headers: requireHeaders(),
      }
    );

    if (!response.ok) {
      return null;
    }

    const data: ApiBrand = await response.json();
    const logo = data.logos?.find((l) => l.formats?.includes(format)) || data.logos?.[0];
    return logo?.href || null;
  } catch (error) {
    console.error('Error fetching brand logo:', error);
    return null;
  }
}

/**
 * Get brand icon URL by domain
 */
export async function getBrandIcon(domain: string): Promise<string | null> {
  try {
    const response = await fetch(
      `${BRANDFETCH_BASE_URL}/${encodeURIComponent(domain)}/icon`,
      {
        headers: requireHeaders(),
      }
    );

    if (!response.ok) {
      return null;
    }

    const data: ApiBrand = await response.json();
    return data.icon?.href || null;
  } catch (error) {
    console.error('Error fetching brand icon:', error);
    return null;
  }
}

/**
 * Fetch brand colors by domain
 */
export async function getBrandColors(domain: string): Promise<string[]> {
  try {
    const response = await fetch(
      `${BRANDFETCH_BASE_URL}/${encodeURIComponent(domain)}`,
      {
        headers: requireHeaders(),
      }
    );

    if (!response.ok) {
      return [];
    }

    const data: ApiBrand = await response.json();
    return data.colors?.map((c) => c.hex) || [];
  } catch (error) {
    console.error('Error fetching brand colors:', error);
    return [];
  }
}
