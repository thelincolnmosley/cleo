export const KID_SAFE_LINK_DOMAINS: readonly string[] = [
  "nasa.gov",
  "pbskids.org",
  "kids.nationalgeographic.com",
  "khanacademy.org",
  "scratch.mit.edu",
  "code.org",
  "si.edu",
  "britannica.com",
  "smithsonianmag.com",
  "sciencebuddies.org",
] as const;

/**
 * Validates that a link href is a clean HTTPS URL pointing to one of Cleo's
 * curated kid-safe educational domains (exact match or subdomain).
 */
export function isAllowedKidSafeUrl(rawHref: unknown): boolean {
  if (typeof rawHref !== "string") return false;
  const trimmed = rawHref.trim();
  if (!trimmed) return false;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  if (parsed.username !== "" || parsed.password !== "") return false;

  const hostname = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  if (!hostname) return false;

  return KID_SAFE_LINK_DOMAINS.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
  );
}

const MARKDOWN_IMAGE_PATTERN =
  /!\[[^\]]*\]\(\s*(?:<[^>]+>|(?:https?:|data:|\/\/)[^)\s]+|[^)\s]+)\s*(?:"[^"]*"|'[^']*')?\s*\)/i;

/**
 * Detects Markdown image syntax (`![alt](target)`) so external or data-URI
 * image tags are blocked before reaching the client.
 */
export function containsMarkdownImage(text: string): boolean {
  return MARKDOWN_IMAGE_PATTERN.test(text);
}
