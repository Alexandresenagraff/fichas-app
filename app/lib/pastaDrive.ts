export function linkPastaDrive(valor?: string): string | null {
  if (!valor?.trim()) return null;
  try {
    const url = new URL(valor.trim());
    return url.protocol === "https:" && url.hostname === "drive.google.com" && !url.username && !url.password ? url.href : null;
  } catch { return null; }
}
