function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch (_) {}
  return "#";
}

function formatDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString();
}

function render(jobs) {
  const list = Array.isArray(jobs) ? jobs : [];
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  document.getElementById("cWeek").innerText = list.filter(
    (j) => new Date(j.date).getTime() >= weekAgo
  ).length;
  document.getElementById("cTotal").innerText = list.length;
  document.getElementById("cInt").innerText = list.filter(
    (j) => j.status === "Interview" || j.status === "Offer"
  ).length;
  document.getElementById("cRej").innerText = list.filter(
    (j) => j.status === "Rejected"
  ).length;

  const tbody = document.getElementById("rows");
  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center;color:#6b7280;padding:28px;">
          No jobs recorded yet. Click Apply on LinkedIn, Wellfound, Indeed, or Naukri to auto-save!
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = list
    .map((j) => {
      const logoUrl = j.logo ? safeUrl(j.logo) : "";
      const jobUrl = safeUrl(j.url);
      return `
        <tr>
          <td>
            <div class="co">
              ${logoUrl && logoUrl !== "#" ? `<img src="${escapeHtml(logoUrl)}" alt="" />` : ""}
              <div>
                <a href="${escapeHtml(jobUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(j.role || "Untitled Role")}</a><br/>
                <span style="color:#6b7280;font-size:12px;">${escapeHtml(j.company || "Unknown Company")}</span>
              </div>
            </div>
          </td>
          <td>${escapeHtml(formatDate(j.date))}</td>
          <td>
            <select data-id="${j.id}" data-field="chance">
              ${["Strong", "Good", "Stretch"]
                .map((o) => `<option value="${o}" ${j.chance === o ? "selected" : ""}>${o}</option>`)
                .join("")}
            </select>
          </td>
          <td>
            <select data-id="${j.id}" data-field="status">
              ${["Applied", "Heard back", "Interview", "Offer", "Rejected"]
                .map((o) => `<option value="${o}" ${j.status === o ? "selected" : ""}>${o}</option>`)
                .join("")}
            </select>
          </td>
          <td><input size="8" placeholder="12 LPA" value="${escapeHtml(j.ctc || "")}" data-id="${j.id}" data-field="ctc" /></td>
          <td><input size="16" placeholder="hr@co.com" value="${escapeHtml(j.email || "")}" data-id="${j.id}" data-field="email" /></td>
          <td><button class="del" data-del="${j.id}" title="Delete">✕</button></td>
        </tr>
      `;
    })
    .join("");

  tbody.querySelectorAll("[data-field]").forEach((el) => {
    el.addEventListener("change", () => {
      const id = Number(el.dataset.id);
      const field = el.dataset.field;
      const next = list.map((j) => (j.id === id ? { ...j, [field]: el.value } : j));
      chrome.storage.local.set({ jobs: next }, () => render(next));
    });
  });

  tbody.querySelectorAll("[data-del]").forEach((el) => {
    el.addEventListener("click", () => {
      const id = Number(el.dataset.del);
      const next = list.filter((j) => j.id !== id);
      chrome.storage.local.set({ jobs: next }, () => render(next));
    });
  });
}

function loadJobs() {
  chrome.storage.local.get({ jobs: [] }, ({ jobs }) => render(jobs));
}

document.addEventListener("DOMContentLoaded", loadJobs);

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes.jobs) {
    render(changes.jobs.newValue || []);
  }
});
