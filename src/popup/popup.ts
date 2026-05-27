import type { DnsEntry } from "../shared/types";

function formatDns(entry: DnsEntry): string {
  if (entry.status === "unavailable") {
    return `${entry.hostname}: unavailable`;
  }
  if (entry.status === "cached") {
    return `${entry.hostname}: cached (0ms)`;
  }
  return `${entry.hostname}: ${entry.dnsMs}ms`;
}

async function getCurrentTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

async function collectCurrentSiteData(): Promise<void> {
  const tab = await getCurrentTab();
  const siteInfo = document.getElementById("site-info");
  if (!siteInfo) return;

  if (!tab?.url || tab.url.startsWith("chrome://") || tab.url.startsWith("chrome-extension://")) {
    siteInfo.innerHTML = "<p>No data available for this page.</p>";
    return;
  }

  const hostname = getHostname(tab.url);

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id! },
      func: () => {
        const navEntries = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
        const resourceEntries = performance.getEntriesByType("resource") as PerformanceResourceTiming[];

        const mainDns = navEntries.length > 0
          ? { start: navEntries[0].domainLookupStart, end: navEntries[0].domainLookupEnd }
          : null;

        const seen = new Set<string>();
        const resources: Array<{ hostname: string; start: number; end: number }> = [];

        for (const entry of resourceEntries) {
          const h = new URL(entry.name).hostname;
          if (seen.has(h)) continue;
          seen.add(h);
          resources.push({ hostname: h, start: entry.domainLookupStart, end: entry.domainLookupEnd });
        }

        return { mainDns, resources };
      },
    });

    const data = results[0]?.result;
    if (!data) {
      siteInfo.innerHTML = "<p>Unable to collect DNS data.</p>";
      return;
    }

    let html = `<h3>${hostname}</h3>`;

    if (data.mainDns) {
      const dnsMs = data.mainDns.end - data.mainDns.start;
      const status = data.mainDns.start === 0 && data.mainDns.end === 0
        ? "unavailable"
        : dnsMs === 0
          ? "cached"
          : "measured";

      html += `<div class="dns-entry"><strong>Main Page DNS:</strong> `;
      if (status === "unavailable") {
        html += `<span class="status unavailable">unavailable</span>`;
      } else if (status === "cached") {
        html += `<span class="status cached">cached (0ms)</span>`;
      } else {
        html += `<span class="status measured">${Math.round(dnsMs * 100) / 100}ms</span>`;
      }
      html += `</div>`;
    }

    if (data.resources.length > 0) {
      html += `<h4>Resources (${data.resources.length})</h4>`;
      html += `<ul class="resource-list">`;
      for (const res of data.resources) {
        const dnsMs = res.end - res.start;
        const status = res.start === 0 && res.end === 0
          ? "unavailable"
          : dnsMs === 0
            ? "cached"
            : "measured";

        html += `<li><span class="hostname">${res.hostname}</span>: `;
        if (status === "unavailable") {
          html += `<span class="status unavailable">unavailable</span>`;
        } else if (status === "cached") {
          html += `<span class="status cached">cached</span>`;
        } else {
          html += `<span class="status measured">${Math.round(dnsMs * 100) / 100}ms</span>`;
        }
        html += `</li>`;
      }
      html += `</ul>`;
    }

    siteInfo.innerHTML = html;
  } catch (err) {
    siteInfo.innerHTML = `<p>Error collecting DNS data: ${err}</p>`;
  }
}

document.getElementById("open-options")?.addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

collectCurrentSiteData();
