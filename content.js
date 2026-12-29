(function () {
  function getText(selectors) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.innerText.trim()) return el.innerText.trim();
    }
    return "";
  }

  function getLogo(selectors) {
    for (const sel of selectors) {
      const img = document.querySelector(sel);
      if (img && img.src) return img.src;
    }
    return "";
  }

  function getJobKey(rawUrl = window.location.href) {
    const url = new URL(rawUrl);
    const currentJobId = url.searchParams.get("currentJobId");
    if (currentJobId) return `linkedin-${currentJobId}`;

    const slug = url.searchParams.get("job_listing_slug");
    if (slug) return `wellfound-${slug}`;

    if (url.hostname.includes("indeed.com")) {
      const jk = url.searchParams.get("jk") || url.searchParams.get("vjk");
      if (jk) return `indeed-${jk}`;
    }

    if (url.hostname.includes("instahyre.com")) {
      const jobParam = url.searchParams.get("job") || url.searchParams.get("id");
      const pathMatch = url.pathname.match(/\/job-?[^/]*\/([^/?#]+)/i);
      const id = jobParam || (pathMatch && pathMatch[1]) || "";
      if (id) return `instahyre-${id}`;

      const roleEl = document.querySelector("h1, .job-title, [class*='job-title']");
      const compEl = document.querySelector(".company-name, [class*='company-name'], h2 a");
      const fallback = `${(roleEl && roleEl.innerText) || ""}-${(compEl && compEl.innerText) || ""}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      if (fallback) return `instahyre-${fallback}`;
    }

    return `${url.hostname}${url.pathname}`.replace(/\/+$/, "");
  }

  function getCanonicalUrl(rawUrl = window.location.href) {
    try {
      const u = new URL(rawUrl);
      if (u.hostname.includes("linkedin.com")) {
        const jobId = u.searchParams.get("currentJobId");
        if (jobId) return `https://www.linkedin.com/jobs/view/${jobId}/`;
      }
      if (u.hostname.includes("indeed.com")) {
        const jk = u.searchParams.get("jk") || u.searchParams.get("vjk");
        if (jk) return `${u.origin}/viewjob?jk=${jk}`;
      }
      return rawUrl;
    } catch (_) {
      return rawUrl;
    }
  }

  function extractJobDetails() {
    const host = window.location.hostname;
    let role = "", company = "", logo = "";

    if (host.includes("linkedin.com")) {
      role = getText([
        ".job-details-jobs-unified-top-card__job-title h1",
        ".job-details-jobs-unified-top-card__job-title",
        ".jobs-unified-top-card__job-title",
        ".t-24.job-details-jobs-unified-top-card__job-title",
        "h1"
      ]);
      company = getText([
        ".job-details-jobs-unified-top-card__company-name a",
        ".job-details-jobs-unified-top-card__company-name",
        ".jobs-unified-top-card__company-name a",
        ".jobs-unified-top-card__company-name"
      ]);
      logo = getLogo([
        ".job-details-jobs-unified-top-card__container--two-pane img",
        ".jobs-unified-top-card img.ember-view",
        ".artdeco-entity-lockup__image img"
      ]);
    } else if (host.includes("wellfound.com")) {
      role = getText(["h1"]);
      company = getText(["a[href*='/company/'] span", "header a"]);
    } else if (host.includes("indeed.com")) {
      role = getText([".jobsearch-JobInfoHeader-title", "h1"]);
      company = getText(["[data-company-name='true']", ".jobsearch-InlineCompanyRating div"]);
    } else if (host.includes("naukri.com")) {
      role = getText([".styles_jd-header-title__rZwM1", "h1"]);
      company = getText([".styles_jd-header-comp-name__MvqAI a", ".jd-header-comp-name"]);
    } else if (host.includes("instahyre.com")) {
      role = getText(["h1", ".job-title", "[class*='job-title']"]);
      company = getText([".company-name", "[class*='company-name']", "h2 a"]);
      logo = getLogo([".company-logo img", "[class*='company-logo'] img"]);
    }

    if (!role) {
      const titlePart = document.title.split("|")[0].split("-")[0].trim();
      if (titlePart && !/^\(\d+\)\s*jobs$/i.test(titlePart) && titlePart.toLowerCase() !== "jobs") {
        role = titlePart;
      }
    }
    if (!company) company = host.replace("www.", "").split(".")[0];

    return {
      id: Date.now(),
      jobKey: getJobKey(),
      role: role || "Untitled Role",
      company: company || "Unknown Company",
      logo: logo || "",
      url: getCanonicalUrl(),
      source: host.replace("www.", ""),
      date: new Date().toISOString(),
      status: "Applied",
      chance: "Good",
      ctc: "",
      email: ""
    };
  }

  function showToast(msg) {
    const toast = document.createElement("div");
    toast.innerText = msg;
    Object.assign(toast.style, {
      position: "fixed",
      bottom: "24px",
      right: "24px",
      background: "#111827",
      color: "#fff",
      padding: "12px 18px",
      borderRadius: "10px",
      fontSize: "13px",
      fontFamily: "system-ui, sans-serif",
      zIndex: "999999",
      boxShadow: "0 8px 24px rgba(0,0,0,0.25)"
    });
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("button, a");
    if (!btn) return;
    const label = (btn.innerText || btn.getAttribute("aria-label") || "").trim().toLowerCase();

    const isApplyClick =
      label.includes("submit application") ||
      label.includes("easy apply") ||
      label === "apply" ||
      label.includes("apply now") ||
      label.includes("apply on company site");

    if (!isApplyClick) return;

    const job = extractJobDetails();

    chrome.storage.local.get({ jobs: [] }, (res) => {
      const exists = res.jobs.some((j) => {
        const existingKey = j.jobKey || getJobKey(j.url);
        return existingKey === job.jobKey;
      });
      if (exists) return;

      const updated = [job, ...res.jobs];
      chrome.storage.local.set({ jobs: updated }, () => {
        showToast(`✅ Auto-saved: ${job.role} @ ${job.company}`);
      });
    });
  }, true);
})();
