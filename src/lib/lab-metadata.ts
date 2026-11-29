import "server-only";

import { parseLabLink } from "./lab-link";

const maxPageBytes = 512_000;
const maxRedirects = 3;

function decodeHtml(value: string) {
  return value
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ");
}

function cleanText(value: string | undefined, maxLength: number) {
  return value
    ? decodeHtml(value.replace(/<[^>]*>/g, " "))
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, maxLength)
    : "";
}

function readMetaValues(html: string) {
  const values = new Map<string, string>();
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const attributes = new Map<string, string>();
    for (const attribute of tag.matchAll(
      /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g,
    )) {
      attributes.set(
        attribute[1].toLowerCase(),
        attribute[2] ?? attribute[3] ?? attribute[4] ?? "",
      );
    }

    const name = (
      attributes.get("property") ??
      attributes.get("name") ??
      ""
    ).toLowerCase();
    const content = attributes.get("content");
    if (name && content && !values.has(name)) {
      values.set(name, content);
    }
  }

  const titleTag = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  return {
    title:
      values.get("og:title") ??
      values.get("twitter:title") ??
      titleTag ??
      "",
    description:
      values.get("og:description") ??
      values.get("description") ??
      values.get("twitter:description") ??
      "",
  };
}

async function readLimitedHtml(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) return "";

  const decoder = new TextDecoder();
  let html = "";
  let bytesRead = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytesRead += value.byteLength;
    if (bytesRead > maxPageBytes) {
      await reader.cancel();
      return "";
    }
    html += decoder.decode(value, { stream: true });
  }
  return html + decoder.decode();
}

async function fetchPublicHtml(value: string) {
  let target = new URL(value);
  for (let attempt = 0; attempt <= maxRedirects; attempt += 1) {
    if (
      target.protocol !== "https:" ||
      (target.port && target.port !== "443") ||
      target.username ||
      target.password
    ) {
      return null;
    }

    try {
      parseLabLink(target.toString());
      const response = await fetch(target, {
        redirect: "manual",
        headers: {
          Accept: "text/html",
          "User-Agent": "SrijanSaathi-LabMetadata/1.0",
        },
        signal: AbortSignal.timeout(8_000),
        cache: "no-store",
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location || attempt === maxRedirects) return null;
        target = new URL(location, target);
        continue;
      }

      if (
        !response.ok ||
        !response.headers.get("content-type")?.toLowerCase().includes("text/html")
      ) {
        return null;
      }
      return await readLimitedHtml(response);
    } catch {
      return null;
    }
  }
  return null;
}

export async function getLabMetadata(value: string) {
  const parsed = parseLabLink(value);
  const html = await fetchPublicHtml(value);
  const metadata = html ? readMetaValues(html) : null;
  const title = cleanText(metadata?.title, 200) || parsed.title;
  const description =
    cleanText(metadata?.description, 1000) ||
    `Complete this assigned lab on ${parsed.platform}.`;
  const loadedFromProvider =
    Boolean(metadata && (cleanText(metadata.title, 200) || cleanText(metadata.description, 1000)));

  return {
    platform: parsed.platform,
    externalLabId: parsed.externalLabId,
    title,
    description,
    source: loadedFromProvider ? "provider_page" : "link",
  } as const;
}
