export type LabPlatform = "tryhackme" | "hackthebox" | "portswigger";

export type ParsedLabLink = {
  platform: LabPlatform;
  externalLabId: string;
  title: string;
};

export class LabLinkError extends Error {}

function isProviderHost(hostname: string, domain: string) {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

function titleFromSlug(slug: string, platform: LabPlatform) {
  let decodedSlug = slug;
  try {
    decodedSlug = decodeURIComponent(slug);
  } catch {
    decodedSlug = slug;
  }
  const cleaned = decodedSlug
    .split("/")
    .filter(Boolean)
    .pop()
    ?.replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

  if (!cleaned || /^\d+$/.test(cleaned)) {
    const names = {
      tryhackme: "TryHackMe Lab",
      hackthebox: "Hack The Box Lab",
      portswigger: "PortSwigger Lab",
    };
    return names[platform];
  }
  return cleaned.slice(0, 200);
}

export function parseLabLink(value: string): ParsedLabLink {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new LabLinkError("Enter a valid lab URL.");
  }

  if (url.protocol !== "https:") {
    throw new LabLinkError("Lab links must use HTTPS.");
  }

  const hostname = url.hostname.toLowerCase();
  const segments = url.pathname.split("/").filter(Boolean);
  let platform: LabPlatform;
  let externalLabId: string;

  if (isProviderHost(hostname, "tryhackme.com")) {
    platform = "tryhackme";
    const roomIndex = segments.findIndex((part) => part.toLowerCase() === "room");
    const roomCode = roomIndex >= 0 ? segments[roomIndex + 1] : undefined;
    if (!roomCode) {
      throw new LabLinkError("Use a TryHackMe room link containing /room/{room-code}.");
    }
    externalLabId = roomCode;
  } else if (isProviderHost(hostname, "hackthebox.com")) {
    platform = "hackthebox";
    const labIndex = segments.findIndex((part) =>
      ["machine", "machines", "challenge", "challenges", "module", "path"].includes(part.toLowerCase()),
    );
    if (labIndex < 0 || !segments[labIndex + 1]) {
      throw new LabLinkError("Use a Hack The Box machine, challenge, or Academy module link.");
    }
    externalLabId = segments.slice(labIndex).join("/");
  } else if (isProviderHost(hostname, "portswigger.net")) {
    platform = "portswigger";
    if (!url.pathname.startsWith("/web-security/")) {
      throw new LabLinkError("Use a PortSwigger Web Security Academy lab link.");
    }
    externalLabId = url.pathname.replace(/\/+$/, "");
  } else {
    throw new LabLinkError("Supported lab sites are TryHackMe, Hack The Box, and PortSwigger Academy.");
  }

  return {
    platform,
    externalLabId,
    title: titleFromSlug(url.pathname, platform),
  };
}
