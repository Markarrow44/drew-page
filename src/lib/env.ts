// Server-side settings. Read at request time so changes in Vercel apply without a rebuild.
export function env(name: string): string | undefined {
  const fromProcess = typeof process !== 'undefined' ? process.env?.[name] : undefined;
  return fromProcess || (import.meta.env as Record<string, string | undefined>)[name] || undefined;
}

export const isDev = import.meta.env.DEV;
