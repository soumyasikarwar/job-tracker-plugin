function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get({ jobs: [] }, ({ jobs }) => {
    const now = Date.now();
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
    const thisWeek = jobs.filter((j) => new Date(j.date).getTime() >= weekAgo);

    document.getElementById("weekCount").innerText = thisWeek.length;
    document.getElementById("totalCount").innerText = jobs.length;

    const list = document.getElementById("recentList");
    if (jobs.length === 0) {
      list.innerHTML = `<span style="color:#6b7280;">No jobs yet. Click Apply on LinkedIn/Wellfound/Indeed/Naukri to auto-save!</span>`;
      return;
    }

    list.innerHTML = jobs.slice(0, 3).map((j) => `
      <div class="item">
        <b>${escapeHtml(j.role)}</b>
        <span>${escapeHtml(j.company)} • ${escapeHtml(j.status)}</span>
      </div>
    `).join("");
  });

  document.getElementById("openDash").addEventListener("click", () => {
    chrome.tabs.create({ url: chrome.runtime.getURL("dashboard.html") });
  });
});
