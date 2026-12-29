const STORAGE_KEY = "soumya_applied_jobs_v1";
const STATUSES = ["Applied", "Heard back", "Interview", "Offer", "Rejected"];
const CALLBACK_CHANCES = ["Strong", "Good", "Stretch"];

const DEFAULT_JOBS = [
  {
    company: "Fleek",
    role: "Key Account Manager",
    ctc: "",
    callback: "Strong",
    status: "Applied",
    email: "",
    date: "2026-12-26",
    url: "",
    logo: "https://placehold.co/36x36/e4f4ec/1d7552?text=F"
  },
  {
    company: "Myntra",
    role: "Associate, Category Management",
    ctc: "",
    callback: "Good",
    status: "Applied",
    email: "",
    date: "2026-12-26",
    url: "",
    logo: "https://placehold.co/36x36/fce8ef/b32458?text=M"
  }
];

let currentUrl = "";
let currentLogo = "";

const $ = (id) => document.getElementById(id);

function esc(s) {
  return String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function getFallbackLogo(company) {
  const letter = (company || "J").trim().charAt(0).toUpperCase() || "J";
  return `https://placehold.co/36x36/e8eefc/2453b3?text=${encodeURIComponent(letter)}`;
}

// Reads the currently open browser tab and pulls job title, company, and logo
async function detectCurrentJob() {
  $("date").value = new Date().toISOString().slice(0, 10);
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id || !tab.url || tab.url.startsWith("chrome://")) {
      $("sourceLabel").textContent = "Manual entry mode";
      return;
    }
    currentUrl = tab.url;

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const host = location.hostname.replace(/^www\./, "");
        const text = (sel) => document.querySelector(sel)?.innerText?.trim() || "";
        const attr = (sel, a) => document.querySelector(sel)?.getAttribute(a)?.trim() || "";

        let company = "";
        let role = "";
        let logo = "";

        if (host.includes("linkedin.com")) {
          role = text("h1") || text(".job-details-jobs-unified-top-card__job-title");
          company = text(".job-details-jobs-unified-top-card__company-name") || text(".topcard__org-name-link");
          logo = attr(".job-details-jobs-unified-top-card__container--two-pane img, .ivm-view-attr__img--centered, img.artdeco-entity-image", "src");
        } else if (host.includes("wellfound.com")) {
          role = text("h1");
          company = text("a[href*='/company/'] span, a[href*='/company/']");
          logo = attr("a[href*='/company/'] img, img[alt*='logo' i]", "src");
        } else if (host.includes("indeed.")) {
          role = text("h1[data-testid='jobsearch-JobInfoHeader-title'], h1");
          company = text("[data-testid='inlineHeader-companyName'], .jobsearch-InlineCompanyRating-companyHeader");
          logo = attr("img[alt*='logo' i], [data-testid='inlineHeader-companyName'] img", "src");
        } else if (host.includes("naukri.com")) {
          role = text("h1.styles_jd-header-title__rZwM1, h1");
          company = text("a.styles_jd-header-comp-name__MvqAI, .jd-header-comp-name a");
          logo = attr("img.styles_jhc__comp-banner-img__H5y6e, img[alt*='logo' i]", "src");
        } else {
          // Generic official careers page fallback
          role = text("h1") || document.title.split("|")[0].split("-")[0].trim();
          company = attr("meta[property='og:site_name']", "content") || host.split(".")[0];
          logo = attr("link[rel*='icon']", "href") || attr("meta[property='og:image']", "content");
        }

        if (logo && !logo.startsWith("http")) {
          try { logo = new URL(logo, location.origin).href; } catch (_) {}
        }

        return { host, company, role, logo };
      }
    });

    const data = results?.[0]?.result || {};
    $("sourceLabel").textContent = data.host ? `Captured from ${data.host}` : "Ready to save";
    if (data.company) $("company").value = data.company;
    if (data.role) $("role").value = data.role;
    currentLogo = data.logo || getFallbackLogo(data.company);
    $("logoImg").src = currentLogo;
  } catch (err) {
    $("sourceLabel").textContent = "Manual entry (page restricted)";
  }
}

function loadJobs(cb) {
  chrome.storage.local.get([STORAGE_KEY], (res) => {
    const jobs = Array.isArray(res[STORAGE_KEY]) ? res[STORAGE_KEY] : [...DEFAULT_JOBS];
    cb(jobs);
  });
}

function saveJobs(jobs, cb) {
  chrome.storage.local.set({ [STORAGE_KEY]: jobs }, () => {
    if (cb) cb();
  });
}

function updateCounts(n) {
  $("countPill").textContent = `${n} Applied`;
  $("tabCount").textContent = n;
}

function renderList() {
  loadJobs((jobs) => {
    updateCounts(jobs.length);
    if (!jobs.length) {
      $("appliedList").innerHTML = `<div class="empty">No applied jobs yet. Open any job page and click <strong>Save to Applied Tracker</strong>!</div>`;
      return;
    }
    $("appliedList").innerHTML = jobs.map((j, i) => `
      <div class="item">
        <div class="item-top">
          <img class="item-logo" src="${esc(j.logo || getFallbackLogo(j.company))}" onerror="this.src='${esc(getFallbackLogo(j.company))}'" alt="">
          <div class="item-info">
            <div class="item-company">${esc(j.company)}</div>
            <div class="item-role">${esc(j.role)}</div>
          </div>
        </div>
        <div class="item-grid">
          <input value="${esc(j.ctc || "")}" placeholder="CTC offered" data-i="${i}" data-f="ctc">
          <select data-i="${i}" data-f="callback" title="Callback Chance">
            ${CALLBACK_CHANCES.map((c) => `<option value="${c}"${c === (j.callback || "Good") ? " selected" : ""}>${c}</option>`).join("")}
          </select>
          <select data-i="${i}" data-f="status" title="Application Status">
            ${STATUSES.map((s) => `<option value="${s}"${s === j.status ? " selected" : ""}>${s}</option>`).join("")}
          </select>
          <input type="date" value="${esc(j.date || "")}" data-i="${i}" data-f="date">
          <input value="${esc(j.email || "")}" placeholder="HR email" data-i="${i}" data-f="email" style="grid-column:span 2;">
        </div>
        <div class="item-foot">
          ${j.url ? `<a href="${esc(j.url)}" target="_blank" rel="noopener">Open job link ↗</a>` : `<span>No link saved</span>`}
          <button type="button" class="del" data-del="${i}">Remove</button>
        </div>
      </div>
    `).join("");

    document.querySelectorAll("[data-f]").forEach((el) => {
      el.addEventListener("change", () => {
        const idx = Number(el.dataset.i);
        const field = el.dataset.f;
        loadJobs((list) => {
          if (list[idx]) {
            list[idx][field] = el.value;
            saveJobs(list);
          }
        });
      });
    });

    document.querySelectorAll("[data-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.del);
        loadJobs((list) => {
          list.splice(idx, 1);
          saveJobs(list, renderList);
        });
      });
    });
  });
}

// Tab switching
$("tabAdd").addEventListener("click", () => {
  $("tabAdd").classList.add("active");
  $("tabList").classList.remove("active");
  $("viewAdd").classList.remove("hide");
  $("viewList").classList.add("hide");
});

$("tabList").addEventListener("click", () => {
  $("tabList").classList.add("active");
  $("tabAdd").classList.remove("active");
  $("viewList").classList.remove("hide");
  $("viewAdd").classList.add("hide");
  renderList();
});

// Save button
$("saveBtn").addEventListener("click", () => {
  const company = $("company").value.trim();
  const role = $("role").value.trim();
  if (!company || !role) {
    $("msg").style.color = "#a93226";
    $("msg").textContent = "Please fill in both Company and Role.";
    return;
  }
  const entry = {
    company,
    role,
    ctc: $("ctc").value.trim(),
    callback: $("callback").value,
    status: $("status").value,
    email: $("email").value.trim(),
    date: $("date").value,
    url: currentUrl,
    logo: currentLogo || getFallbackLogo(company)
  };
  loadJobs((jobs) => {
    jobs.unshift(entry);
    saveJobs(jobs, () => {
      updateCounts(jobs.length);
      $("msg").style.color = "#1d7552";
      $("msg").textContent = `Saved ${company}! Switch to "My Applied" to view it.`;
    });
  });
});

detectCurrentJob();
loadJobs((jobs) => updateCounts(jobs.length));
