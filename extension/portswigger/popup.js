const appUrlInput = document.querySelector("#appUrl");
const tokenInput = document.querySelector("#token");
const labNameInput = document.querySelector("#labName");
const candidateSection = document.querySelector("#candidate");
const pageUrlLink = document.querySelector("#pageUrl");
const submitButton = document.querySelector("#submitClaim");
const notice = document.querySelector("#notice");

let pendingClaim = null;

function showNotice(message, kind = "success") {
  notice.textContent = message;
  notice.className = `notice ${kind}`;
  notice.hidden = false;
}

function parseAppOrigin(value) {
  const url = new URL(value.trim());
  const localHttp =
    url.protocol === "http:" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  if (
    (url.protocol !== "https:" && !localHttp) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error("Use an HTTPS app origin, or HTTP localhost for local development.");
  }
  return url.origin;
}

function hostPermissionPattern(origin) {
  const url = new URL(origin);
  return `${url.protocol}//${url.hostname}/*`;
}

async function loadSettings() {
  const values = await chrome.storage.local.get([
    "apiBaseUrl",
    "sessionToken",
    "pendingClaim",
  ]);
  appUrlInput.value = values.apiBaseUrl || "";
  tokenInput.value = values.sessionToken || "";
  pendingClaim = values.pendingClaim || null;
  renderClaim();
}

function renderClaim() {
  candidateSection.hidden = !pendingClaim;
  if (!pendingClaim) return;
  labNameInput.value = pendingClaim.labName || "";
  pageUrlLink.href = pendingClaim.pageUrl;
  pageUrlLink.textContent = pendingClaim.pageUrl;
}

document.querySelector("#saveSettings").addEventListener("click", async () => {
  try {
    const apiBaseUrl = parseAppOrigin(appUrlInput.value);
    const sessionToken = tokenInput.value.trim();
    if (!sessionToken) throw new Error("Paste a Clerk session token.");

    const granted = await chrome.permissions.request({
      origins: [hostPermissionPattern(apiBaseUrl)],
    });
    if (!granted) throw new Error("Permission to contact your app was not granted.");

    await chrome.storage.local.set({ apiBaseUrl, sessionToken });
    showNotice("Settings saved. Tokens expire; copy a fresh one if a request is rejected.");
  } catch (error) {
    showNotice(error instanceof Error ? error.message : "Could not save settings.", "error");
  }
});

document.querySelector("#clearToken").addEventListener("click", async () => {
  await chrome.storage.local.remove("sessionToken");
  tokenInput.value = "";
  showNotice("The extension token was cleared.");
});

document.querySelector("#clearClaim").addEventListener("click", async () => {
  await chrome.storage.local.remove("pendingClaim");
  pendingClaim = null;
  renderClaim();
  showNotice("The detected lab was cleared.");
});

labNameInput.addEventListener("input", () => {
  if (!pendingClaim) return;
  pendingClaim = { ...pendingClaim, labName: labNameInput.value };
});

submitButton.addEventListener("click", async () => {
  if (!pendingClaim || !labNameInput.value.trim()) {
    showNotice("A detected lab title is required.", "error");
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Capturing screenshot...";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined || !Number.isInteger(tab.windowId) || !tab.url) {
      throw new Error("Open the PortSwigger page you want to submit.");
    }
    const activeUrl = new URL(tab.url);
    const candidateUrl = new URL(pendingClaim.pageUrl);
    if (
      activeUrl.hostname !== candidateUrl.hostname ||
      activeUrl.pathname !== candidateUrl.pathname
    ) {
      throw new Error("Open the page where the lab was detected before submitting.");
    }

    const screenshotDataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: "png",
    });
    const response = await chrome.runtime.sendMessage({
      type: "submitClaim",
      claim: { ...pendingClaim, labName: labNameInput.value.trim() },
      screenshotDataUrl,
      activePageUrl: tab.url,
    });
    if (!response?.ok) {
      throw new Error(response?.error || "Could not submit the lab report.");
    }

    pendingClaim = null;
    renderClaim();
    showNotice(
      "Screenshot submitted for administrator review. Points are awarded only after approval.",
    );
  } catch (error) {
    showNotice(error instanceof Error ? error.message : "Could not submit the lab report.", "error");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Capture screenshot and submit";
  }
});

loadSettings().catch(() => {
  showNotice("Could not load extension settings.", "error");
});
