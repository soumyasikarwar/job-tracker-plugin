(function () {
  function getText(selectors) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el && el.innerText && el.innerText.trim()) return el.innerText.trim();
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

  function getJobKey() {
    const url = new URL(window.location.href);
    const currentJobId = url.searchParams.get("currentJobId");
    if (currentJobId) return `linkedin-${currentJobId}`;

    const slug = url.searchParams.get("job_listing_slug");
    if (slug) return `wellfound-${slug}`;

    return `${url.hostname}${url.pathname}`.replace(/\/+$/, "");
  }

  function extractJobDetails() {
    const host = window.location.hostname;
    let role = "";
    let company = "";
    let logo = "";

    if (host.includes("linkedin.com")) {
      role = getText([
        ".job-details-jobs-unified-top-card__job-title h1",
        ".jobs-unified-top-card__job-title",
        "h1"
      ]);
      company = getText([
        ".job-details-jobs-unified-top-card__company-name a",
        ".job-details-jobs-unified-top-card__company-name",
        ".jobs-unified-top-card__company-name"
      ]);
      logo = getLogo([
        ".job-details-jobs-unified-top-card__container--two-pane img",
        ".jobs-unified-top-card img.ember-view"
      ]);
    } else if (host.includes("wellfound.com")) {
      role = getText(["h1", "[data-test='job-title']"]);
      company = getText(["h2 a", "a[href*='/company/']"]);
      logo = getLogo(["img[alt*='logo' i]", "img[src*='wellfound']", "header img"]);
    } else if (host.includes("indeed.com")) {
      role = getText([".jobsearch-JobInfoHeader-title", "h1"]);
      company = getText(["[data-company-name='true']", ".jobsearch-InlineCompanyRating div"]);
    } else if (host.includes("naukri.com")) {
      role = getText([".styles_jd-header-title__rZwM1", "h1"]);
      company = getText([".styles_jd-header-comp-name__MvqAI a", ".jd-header-comp-name"]);
    }

    if (!role) role = document.title.split("|")[0].split("-")[0].trim();
    if (!company) company = host.replace("www.", "").split(".")[0];

    return {
      id: Date.now(),
      jobKey: getJobKey(),
      role: role || "Untitled Role",
      company: company || "Unknown Company",
      logo: logo || "",
      url: window.location.href,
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

  function recordCurrentJob() {
    const job = extractJobDetails();
    chrome.storage.local.get({ jobs: [] }, (res) => {
      const exists = res.jobs.some((j) => (j.jobKey || j.url) === job.jobKey);
      if (exists) return;

      const updated = [job, ...res.jobs];
      chrome.storage.local.set({ jobs: updated }, () => {
        showToast(`Auto-saved: ${job.role} @ ${job.company}`);
      });
    });
  }

  document.addEventListener(
    "click",
    (e) => {
      const target = e.target.closest("button, a, [role='button']");
      if (!target) return;

      const label = (
        target.innerText ||
        target.getAttribute("aria-label") ||
        target.getAttribute("data-tracking-control-name") ||
        ""
      )
        .toLowerCase()
        .trim();

      if (label.includes("undo") || label.includes("save") || label.includes("share")) return;

      const isApplyClick =
        label.includes("submit application") ||
        label.includes("send application") ||
        label.includes("easy apply") ||
        label === "apply" ||
        label.includes("apply now") ||
        label.includes("apply on company site") ||
        label.includes("apply to ");

      if (!isApplyClick) return;
      setTimeout(recordCurrentJob, 600);
    },
    true
  );
})();
