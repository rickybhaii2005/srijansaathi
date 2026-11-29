(() => {
  const solvedMessage = "Congratulations, you solved the lab!";
  const allLabsPath = /^\/web-security\/all-labs(?:\/|$)/;
  let labCompletionDetected = false;

  function cleanTitle(value) {
    return (value || "")
      .replace(/\s+/g, " ")
      .replace(/\bSOLVED\b/gi, "")
      .trim()
      .slice(0, 200);
  }

  function sendCandidate(labName, sourceElement) {
    const title = cleanTitle(labName);
    if (title.length < 3) return;

    chrome.runtime.sendMessage(
      {
        type: "candidateDetected",
        claim: { labName: title, pageUrl: location.href },
      },
      (response) => {
        if (chrome.runtime.lastError || !response?.ok) {
          if (sourceElement?.matches("[data-srijansaathi-verify]")) {
            sourceElement.setAttribute(
              "title",
              response?.error || "Open the extension popup to submit this lab.",
            );
          }
        } else if (sourceElement?.matches("[data-srijansaathi-verify]")) {
          sourceElement.textContent = "Ready in extension";
          sourceElement.disabled = true;
        }
      },
    );
  }

  function getLabTitleFromRow(row) {
    const heading = row.querySelector("h1, h2, h3, h4");
    if (heading?.textContent?.trim()) return heading.textContent;

    const links = Array.from(row.querySelectorAll("a[href]"));
    const labLink = links.find((link) =>
      link.getAttribute("href")?.startsWith("/web-security/"),
    );
    return labLink?.textContent || links[0]?.textContent || "";
  }

  function addVerifyButtons() {
    if (!allLabsPath.test(location.pathname)) return;

    const solvedLabels = Array.from(document.querySelectorAll("body *")).filter(
      (element) =>
        element.children.length === 0 &&
        element.textContent?.trim().toUpperCase() === "SOLVED",
    );

    for (const solvedLabel of solvedLabels) {
      let row = solvedLabel.parentElement;
      for (let depth = 0; row && depth < 8; depth += 1, row = row.parentElement) {
        if (row.querySelector("a[href*='/web-security/'], h2, h3")) break;
      }
      if (!row || row.querySelector("[data-srijansaathi-verify]")) continue;

      const labName = getLabTitleFromRow(row);
      if (!cleanTitle(labName)) continue;

      const button = document.createElement("button");
      button.type = "button";
      button.dataset.srijansaathiVerify = "true";
      button.textContent = "Verify on MySite";
      button.style.cssText =
        "margin:6px;padding:6px 9px;border:1px solid #1b8c5a;border-radius:5px;background:#e8fff3;color:#075b37;font:600 12px system-ui;cursor:pointer";
      button.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        sendCandidate(labName, button);
      });
      solvedLabel.insertAdjacentElement("afterend", button);
    }
  }

  function detectSolvedLab() {
    if (location.hostname === "portswigger.net") {
      addVerifyButtons();
      return;
    }

    if (labCompletionDetected || !document.body?.innerText.includes(solvedMessage)) {
      return;
    }
    const heading = Array.from(document.querySelectorAll("h1, h2, h3"))
      .map((element) => cleanTitle(element.textContent))
      .find((value) => value.length >= 3);
    labCompletionDetected = true;
    sendCandidate(heading || cleanTitle(document.title), null);
  }

  detectSolvedLab();
  let observerTimer;
  const observer = new MutationObserver(() => {
    clearTimeout(observerTimer);
    observerTimer = setTimeout(detectSolvedLab, 300);
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
  });
})();
