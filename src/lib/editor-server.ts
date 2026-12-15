export const isDocName = (n: unknown): n is string =>
  typeof n === 'string' && /^(site|home|portfolio|projects\/[a-z0-9-]{1,60})$/.test(n);

export const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

const TYPES: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', avif: 'image/avif' };

export const EXT_FOR_TYPE: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/avif': 'avif' };

/** Image response with a type taken from the file's first bytes, never from user input */
export function imageResponse(bytes: Uint8Array) {
  const b = bytes;
  let type = 'application/octet-stream';
  if (b[0] === 0xff && b[1] === 0xd8) type = TYPES.jpg;
  else if (b[0] === 0x89 && b[1] === 0x50) type = TYPES.png;
  else if (b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) type = TYPES.webp;
  else if (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) type = TYPES.avif;
  return new Response(bytes, {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

/** All strings anywhere in a document */
export function* strings(v: unknown): Generator<string> {
  if (typeof v === 'string') yield v;
  else if (Array.isArray(v)) for (const x of v) yield* strings(x);
  else if (v && typeof v === 'object') for (const x of Object.values(v)) yield* strings(x);
}
