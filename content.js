(function () {
  const NOISE_TEXT = new Set([
    "jobs",
    "search for jobs",
    "promoted",
    "easy apply",
    "apply",
    "apply now",
    "submit application",
    "linkedin",
    "wellfound",
    "indeed",
    "naukri",
    "instahyre",
    "follow",
    "save"
  ]);

  function cleanText(raw) {
    return (raw || "").replace(/\s+/g, " ").trim();
  }

  function isValidValue(raw) {
    const t = cleanText(raw);
    if (!t || t.length < 2) return false;
    if (NOISE_TEXT.has(t.toLowerCase())) return false;
    if (/^\(\d+\)\s*jobs$/i.test(t)) return false;
    return true;
  }

  function getText(selectors, root = document) {
    if (!root) return "";
    for (const sel of selectors) {
      const els = root.querySelectorAll(sel);
      for (const el of els) {
        const text = cleanText(el.innerText);
        if (isValidValue(text)) return text;
      }
    }
    return "";
  }

  function getLogo(selectors, root = document) {
    if (!root) return "";
    for (const sel of selectors) {
      const img = root.querySelector(sel);
      if (img && img.src && !img.src.startsWith("data:image/svg")) return img.src;
    }
    return "";
  }

  function parseApplyAriaLabel(btn) {
    if (!btn) return { role: "", company: "" };
    const aria = cleanText(btn.getAttribute("aria-label") || "");
    // Matches: "Easy Apply to Product Manager at Acme" or "Apply to Product Manager at Acme"
    const match = aria.match(/(?:easy\s+)?apply(?:\s+now)?\s+to\s+(.+?)\s+at\s+(.+?)(?:\s+on\s+.*)?$/i);
    if (match) {
      return {
        role: isValidValue(match[1]) ? cleanText(match[1]) : "",
        company: isValidValue(match[2]) ? cleanText(match[2]) : ""
      };
    }
    return { role: "", company: "" };
  }

  function getJobKey(rawUrl = window.location.href) {
    const url = new URL(rawUrl);
    const currentJobId = url.searchParams.get("currentJobId");
    if (currentJobId) return `linkedin-${currentJobId}`;

    const viewMatch = url.pathname.match(/\/jobs\/view\/(\d+)/);
    if (url.hostname.includes("linkedin.com") && viewMatch) {
      return `linkedin-${viewMatch[1]}`;
    }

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

  function extractJobDetails(btn) {
    const host = window.location.hostname;
    let role = "", company = "", logo = "";
    const fromAria = parseApplyAriaLabel(btn);

    if (host.includes("linkedin.com")) {
      const detailPane =
        document.querySelector(
          ".jobs-search__job-details, .scaffold-layout__detail, .jobs-details__main-content, [data-view-name='job-detail']"
        ) || document;

      role =
        getText(
          [
            ".job-details-jobs-unified-top-card__job-title h1",
            ".job-details-jobs-unified-top-card__job-title a",
            ".job-details-jobs-unified-top-card__job-title",
            ".jobs-unified-top-card__job-title",
            "h1.t-24",
            "h1",
            "a[href*='/jobs/view/']"
          ],
          detailPane
        ) ||
        getText([
          ".job-details-jobs-unified-top-card__job-title",
          ".jobs-unified-top-card__job-title",
          "h1"
        ]) ||
        fromAria.role;

      company =
        getText(
          [
            ".job-details-jobs-unified-top-card__company-name a",
            ".job-details-jobs-unified-top-card__company-name",
            ".jobs-unified-top-card__company-name a",
            ".jobs-unified-top-card__company-name",
            "a[href*='/company/']"
          ],
          detailPane
        ) || fromAria.company;

      // Easy Apply modal header often reads "Apply to <Company>"
      if (!company) {
        const modal = btn && btn.closest("[role='dialog'], .artdeco-modal, .jobs-easy-apply-modal");
        if (modal) {
          const heading = getText(["h2", "h1", ".artdeco-modal__header"], modal);
          const m = heading.match(/^apply\s+to\s+(.+)$/i);
          if (m && isValidValue(m[1])) company = cleanText(m[1]);
        }
      }

      logo = getLogo(
        [
          ".job-details-jobs-unified-top-card__container--two-pane img",
          ".jobs-unified-top-card img.ember-view",
          ".artdeco-entity-lockup__image img",
          "a[href*='/company/'] img"
        ],
        detailPane
      );
    } else if (host.includes("wellfound.com")) {
      const container =
        (btn &&
          btn.closest(
            "[role='dialog'], [class*='JobListing'], [class*='job-detail'], [data-test='JobDetail']"
          )) ||
        document.querySelector("[role='dialog'], [class*='JobDetail'], [data-test='JobDetail']") ||
        (btn && btn.closest("[class*='styles_component'], [class*='job'], article, li")) ||
        document;

      role =
        getText(
          [
            "h1",
            "h2",
            "a[href*='/jobs/']",
            "[class*='title']"
          ],
          container
        ) || fromAria.role;

      company =
        getText(
          [
            "a[href*='/company/'] span",
            "a[href*='/company/']",
            "[class*='company'] a",
            "[class*='company']"
          ],
          container
        ) || fromAria.company;

      logo = getLogo(["a[href*='/company/'] img", "img"], container);
    } else if (host.includes("indeed.com")) {
      role = getText([".jobsearch-JobInfoHeader-title", "h1"]) || fromAria.role;
      company =
        getText(["[data-company-name='true']", ".jobsearch-InlineCompanyRating div"]) ||
        fromAria.company;
    } else if (host.includes("naukri.com")) {
      role = getText([".styles_jd-header-title__rZwM1", "h1"]) || fromAria.role;
      company =
        getText([".styles_jd-header-comp-name__MvqAI a", ".jd-header-comp-name"]) ||
        fromAria.company;
    } else if (host.includes("instahyre.com")) {
      role = getText(["h1", ".job-title", "[class*='job-title']"]) || fromAria.role;
      company =
        getText([".company-name", "[class*='company-name']", "h2 a"]) ||
        fromAria.company;
      logo = getLogo([".company-logo img", "[class*='company-logo'] img"]);
    }

    if (!role) {
      const titlePart = cleanText(document.title.split("|")[0].split("-")[0]);
      if (isValidValue(titlePart)) {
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
    const label = cleanText(btn.innerText || btn.getAttribute("aria-label") || "").toLowerCase();

    const isApplyClick =
      label.includes("submit application") ||
      label.includes("easy apply") ||
      label === "apply" ||
      label.includes("apply now") ||
      label.includes("apply on company site");

    if (!isApplyClick) return;

    const job = extractJobDetails(btn);

    chrome.storage.local.get({ jobs: [] }, (res) => {
      const existingIdx = res.jobs.findIndex((j) => {
        const existingKey = j.jobKey || getJobKey(j.url);
        return existingKey === job.jobKey;
      });

      if (existingIdx !== -1) {
        const prev = res.jobs[existingIdx];
        const shouldEnrich =
          (prev.role === "Untitled Role" && job.role !== "Untitled Role") ||
          (prev.company === "linkedin" && job.company !== "linkedin") ||
          (!prev.logo && job.logo);
        if (!shouldEnrich) return;

        const enriched = {
          ...prev,
          role: prev.role === "Untitled Role" ? job.role : prev.role,
          company: prev.company === "linkedin" ? job.company : prev.company,
          logo: prev.logo || job.logo
        };
        const updated = res.jobs.map((j, idx) => (idx === existingIdx ? enriched : j));
        chrome.storage.local.set({ jobs: updated }, () => {
          showToast(`✅ Updated: ${enriched.role} @ ${enriched.company}`);
        });
        return;
      }

      const updated = [job, ...res.jobs];
      chrome.storage.local.set({ jobs: updated }, () => {
        showToast(`✅ Auto-saved: ${job.role} @ ${job.company}`);
      });
    });
  }, true);
})();
