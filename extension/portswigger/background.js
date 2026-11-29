function isSupportedPageUrl(value) {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443")
    ) {
      return false;
    }
    const host = url.hostname.toLowerCase();
    return (
      (host === "portswigger.net" &&
        /^\/web-security\/all-labs(?:\/|$)/i.test(url.pathname)) ||
      host === "web-security-academy.net" ||
      host.endsWith(".web-security-academy.net")
    );
  } catch {
    return false;
  }
}

function isExtensionPage(sender) {
  return (
    typeof sender.url === "string" &&
    sender.url.startsWith(`chrome-extension://${chrome.runtime.id}/`)
  );
}

function decodePngDataUrl(value) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match || match[1].length > 6_000_000) {
    throw new Error("The screenshot is invalid or too large.");
  }
  const binary = atob(match[1]);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: "image/png" });
}

async function submitClaim(message) {
  if (!isSupportedPageUrl(message.activePageUrl)) {
    throw new Error("The active tab is not a supported PortSwigger page.");
  }
  if (!isSupportedPageUrl(message.claim?.pageUrl)) {
    throw new Error("The detected page URL is not supported.");
  }
  const activeUrl = new URL(message.activePageUrl);
  const claimUrl = new URL(message.claim.pageUrl);
  if (
    activeUrl.hostname !== claimUrl.hostname ||
    activeUrl.pathname !== claimUrl.pathname
  ) {
    throw new Error("The active page does not match the detected lab page.");
  }

  const { apiBaseUrl, sessionToken, pendingClaim } =
    await chrome.storage.local.get(["apiBaseUrl", "sessionToken", "pendingClaim"]);
  if (!apiBaseUrl || !sessionToken) {
    throw new Error("Set your app URL and Clerk session token first.");
  }
  if (
    !pendingClaim ||
    pendingClaim.pageUrl !== message.claim.pageUrl
  ) {
    throw new Error("The detected claim changed. Reopen the extension and try again.");
  }
  const labName = String(message.claim.labName || "").trim();
  if (labName.length < 3 || labName.length > 200) {
    throw new Error("Enter a lab title between 3 and 200 characters.");
  }

  const appUrl = new URL(apiBaseUrl);
  const apiOrigin = appUrl.origin;
  const permissionPattern = `${appUrl.protocol}//${appUrl.hostname}/*`;
  const permitted = await chrome.permissions.contains({
    origins: [permissionPattern],
  });
  if (!permitted) {
    throw new Error("Grant the extension permission to contact your configured app.");
  }

  const formData = new FormData();
  formData.append("labName", labName);
  formData.append("pageUrl", message.claim.pageUrl);
  formData.append(
    "screenshot",
    decodePngDataUrl(message.screenshotDataUrl),
    "portswigger-lab.png",
  );

  const response = await fetch(
    `${apiOrigin}/api/extensions/portswigger/claim`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${sessionToken}` },
      body: formData,
    },
  );
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      body?.error?.message ||
        (response.status === 401
          ? "Session token expired. Copy a fresh token from your app."
          : "The app rejected this lab report."),
    );
  }

  await chrome.storage.local.remove("pendingClaim");
  return body.data;
}

chrome.storage.local
  .setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" })
  .catch((error) => console.error("Could not restrict extension storage access.", error));

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "candidateDetected") {
    const senderUrl = sender.url || sender.tab?.url || "";
    if (!isSupportedPageUrl(senderUrl)) {
      sendResponse({ ok: false, error: "Unsupported page." });
      return false;
    }
    const labName =
      typeof message.claim?.labName === "string"
        ? message.claim.labName.trim().slice(0, 200)
        : "";
    const pageUrl =
      typeof message.claim?.pageUrl === "string" ? message.claim.pageUrl : "";
    if (labName.length < 3 || !isSupportedPageUrl(pageUrl)) {
      sendResponse({ ok: false, error: "Could not identify a supported lab." });
      return false;
    }
    const senderPage = new URL(senderUrl);
    const reportedPage = new URL(pageUrl);
    if (
      senderPage.origin !== reportedPage.origin ||
      senderPage.pathname !== reportedPage.pathname
    ) {
      sendResponse({ ok: false, error: "The report must match the current page." });
      return false;
    }

    const claim = {
      labName,
      pageUrl: new URL(pageUrl).toString(),
      detectedAt: new Date().toISOString(),
    };
    chrome.storage.local
      .set({ pendingClaim: claim })
      .then(() => {
        sendResponse({ ok: true });
      })
      .catch(() => sendResponse({ ok: false, error: "Could not save the detected lab." }));
    return true;
  }

  if (message?.type === "submitClaim" && isExtensionPage(sender)) {
    submitClaim(message)
      .then((data) => sendResponse({ ok: true, data }))
      .catch((error) =>
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : "Submission failed.",
        }),
      );
    return true;
  }

  return false;
});
