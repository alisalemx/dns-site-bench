import { loadStorage, clearHost, clearAll, clearSite } from "../shared/storage";
import type { ConnectedDomain, HostStats, VisitedSite } from "../shared/types";

function formatMs(ms: number): string {
  return `${ms}ms`;
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString();
}

function getLatestUpdated(hosts: Record<string, HostStats>): number {
  return Math.max(0, ...Object.values(hosts).map((h) => h.lastUpdated));
}

function renderHostRow(host: HostStats, indent: boolean = false): string {
  const statusClass = host.latestStatus === "measured"
    ? "measured"
    : host.latestStatus === "cached"
      ? "cached"
      : "unavailable";

  return `
    <tr class="host-row">
      <td class="hostname ${indent ? "indented" : ""}">${host.hostname}</td>
      <td class="visits">${host.visits}</td>
      <td class="avg">${formatMs(host.avgMs)}</td>
      <td class="min">${formatMs(host.minMs)}</td>
      <td class="max">${formatMs(host.maxMs)}</td>
      <td class="latest"><span class="status ${statusClass}">${formatMs(host.latestMs)}</span></td>
      <td class="updated">${formatDate(host.lastUpdated)}</td>
      <td class="actions">
        <button class="btn btn-small btn-clear-host" data-hostname="${host.hostname}">Clear</button>
      </td>
    </tr>
  `;
}

function renderConnectedDomain(domain: ConnectedDomain): string {
  const hosts = Object.values(domain.hosts).sort((a, b) => b.lastUpdated - a.lastUpdated);
  let html = `<tr class="connected-domain-header"><td colspan="8" class="connected-domain-label">${domain.domain}</td></tr>`;
  for (const host of hosts) {
    html += renderHostRow(host, true);
  }
  return html;
}

function renderVisitedSite(site: VisitedSite): string {
  const mainHosts = Object.values(site.mainHosts).sort((a, b) => b.lastUpdated - a.lastUpdated);
  const connectedDomains = Object.values(site.connectedDomains).sort((a, b) => {
    return getLatestUpdated(b.hosts) - getLatestUpdated(a.hosts);
  });
  const hasConnected = connectedDomains.length > 0;

  let html = `
    <div class="domain-group" data-site="${site.domain}">
      <div class="domain-header ${hasConnected ? "expandable" : ""}">
        <h2>${hasConnected ? '<button class="expand-btn">▶</button>' : ""}${site.domain}</h2>
        <button class="btn btn-small btn-clear-site" data-site="${site.domain}">Clear Site</button>
      </div>
      <table>
        <thead>
          <tr>
            <th>Domain / Host</th>
            <th>Visits</th>
            <th>Avg</th>
            <th>Min</th>
            <th>Max</th>
            <th>Latest</th>
            <th>Last Updated</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
  `;

  for (const host of mainHosts) {
    html += renderHostRow(host);
  }

  html += `</tbody></table>`;

  if (hasConnected) {
    html += `<div class="connected-domains" style="display: none;"><table><tbody>`;
    for (const domain of connectedDomains) {
      html += renderConnectedDomain(domain);
    }
    html += `</tbody></table></div>`;
  }

  html += `</div>`;

  return html;
}

async function render(filter: string = ""): Promise<void> {
  const data = await loadStorage();
  const historyEl = document.getElementById("history")!;
  const emptyEl = document.getElementById("empty-state")!;

  const sites = Object.values(data.sites).filter((site) => {
    if (!filter) return true;
    const lowerFilter = filter.toLowerCase();
    if (site.domain.toLowerCase().includes(lowerFilter)) return true;
    if (Object.keys(site.mainHosts).some((h) => h.toLowerCase().includes(lowerFilter))) return true;
    if (Object.keys(site.connectedDomains).some((d) => d.toLowerCase().includes(lowerFilter))) return true;
    return false;
  });

  if (sites.length === 0) {
    historyEl.innerHTML = "";
    emptyEl.style.display = "block";
    return;
  }

  emptyEl.style.display = "none";
  sites.sort((a, b) => {
    const aLatest = Math.max(
      getLatestUpdated(a.mainHosts),
      ...Object.values(a.connectedDomains).map((d) => getLatestUpdated(d.hosts))
    );
    const bLatest = Math.max(
      getLatestUpdated(b.mainHosts),
      ...Object.values(b.connectedDomains).map((d) => getLatestUpdated(d.hosts))
    );
    return bLatest - aLatest;
  });

  historyEl.innerHTML = sites.map(renderVisitedSite).join("");
}

function attachEventListeners(): void {
  document.getElementById("search")?.addEventListener("input", (e) => {
    const value = (e.target as HTMLInputElement).value;
    render(value);
  });

  document.getElementById("clear-all")?.addEventListener("click", async () => {
    if (confirm("Clear all DNS history?")) {
      await clearAll();
      render();
    }
  });

  document.getElementById("history")?.addEventListener("click", async (e) => {
    const target = e.target as HTMLElement;

    if (target.classList.contains("expand-btn")) {
      const header = target.closest(".domain-header");
      const group = header?.closest(".domain-group");
      const connected = group?.querySelector(".connected-domains") as HTMLElement;
      if (connected) {
        const isHidden = connected.style.display === "none";
        connected.style.display = isHidden ? "block" : "none";
        target.textContent = isHidden ? "▼" : "▶";
      }
    }

    if (target.classList.contains("btn-clear-host")) {
      const hostname = target.dataset.hostname!;
      if (confirm(`Clear history for ${hostname}?`)) {
        await clearHost(hostname);
        render((document.getElementById("search") as HTMLInputElement).value);
      }
    }

    if (target.classList.contains("btn-clear-site")) {
      const site = target.dataset.site!;
      if (confirm(`Clear all history for site ${site}?`)) {
        await clearSite(site);
        render((document.getElementById("search") as HTMLInputElement).value);
      }
    }
  });
}

attachEventListeners();
render();
