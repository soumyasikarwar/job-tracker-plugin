(function () {
  function cleanText(val) {
    return String(val || "").replace(/\s+/g, " ").trim();
  }

  function isJunkRole(text) {
    const t = cleanText(text).toLowerCase();
    return (
      !t ||
      t === "jobs" ||
      /^\(\d+\)\s*jobs$/.test(t) ||
      t.startsWith("search for jobs") ||
      t === "linkedin" ||
      t === "careers"
    );
  }

  function isJunkCompany(text) {
    const t = cleanText(text).toLowerCase();
    return (
      !t ||
      t === "promoted" ||
      t === "linkedin" ||
      t === "company logo" ||
      t === "apply" ||
      t === "save"
    );
  }

  function getText(selectors, validator) {
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      const txt = cleanText(el && el.innerText);
      if (txt && (!validator || !validator(txt))) return txt;
    }
    return "";
  }

  function getLogo(selectors) {
    for (const sel of selectors) {
      const img = document.querySelector(sel);
      const src = img && (img.currentSrc || img.src);
      if (src && !src.startsWith("data:")) return src;
    }
    const ogImg = document.querySelector("meta[property='og:image']");
    return (ogImg && ogImg.content) || "";
  }

  function getJsonLdJob() {
    const scripts = document.querySelectorAll("script[type='application/ld+json']");
    for (const s of scripts) {
      try {
        const data = JSON.parse(s.textContent || "{}");
        const items = Array.isArray(data) ? data : [data, ...(data["@graph"] || [])];
        for (const item of items) {
          if (!item) continue;
          const type = Array.isArray(item["@type"]) ? item["@type"] : [item["@type"]];
          if (type.includes("JobPosting")) {
            const org = item.hiringOrganization || {};
            return {
              role: cleanText(item.title),
              company: cleanText(org.name),
              logo: cleanText(org.logo && (org.logo.url || org.logo))
            };
          }
        }
      } catch (_) {}
    }
    return { role: "", company: "", logo: "" };
  }

  function getJobKey(rawUrl = window.location.href) {
    try {
      const url = new URL(rawUrl);
      const currentJobId = url.searchParams.get("currentJobId");
      if (currentJobId) return `linkedin-${currentJobId}`;

      const viewMatch = url.pathname.match(/\/jobs\/view\/(\d+)/);
      if (viewMatch) return `linkedin-${viewMatch[1]}`;

      const slug = url.searchParams.get("job_listing_slug");
      if (slug) return `wellfound-${slug}`;

      if (url.hostname.includes("indeed.com")) {
        const jk = url.searchParams.get("jk") || url.searchParams.get("vjk");
        if (jk) return `indeed-${jk}`;
      }

      if (url.hostname.includes("naukri.com")) {
        const jobIdMatch = url.pathname.match(/-(\d{6,})(?:$|\?)/) || url.href.match(/jobId=(\d+)/i);
        if (jobIdMatch) return `naukri-${jobIdMatch[1]}`;
      }

      if (url.hostname.includes("instahyre.com")) {
        const jobParam = url.searchParams.get("job") || url.searchParams.get("id");
        const pathMatch = url.pathname.match(/\/job-?[^/]*\/([^/?#]+)/i);
        const id = jobParam || (pathMatch && pathMatch[1]) || "";
        if (id) return `instahyre-${id}`;
      }

      return `${url.hostname}${url.pathname}`.replace(/\/+$/, "");
    } catch (_) {
      return rawUrl;
    }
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
    const ld = getJsonLdJob();
    let role = ld.role || "";
    let company = ld.company || "";
    let logo = ld.logo || "";

    if (host.includes("linkedin.com")) {
      role =
        getText(
          [
            ".jobs-search__job-details--container .job-details-jobs-unified-top-card__job-title h1",
            ".job-details-jobs-unified-top-card__job-title h1",
            ".job-details-jobs-unified-top-card__job-title",
            ".jobs-unified-top-card__job-title",
            ".t-24",
            "h1"
          ],
          isJunkRole
        ) || role;
      company =
        getText(
          [
            ".jobs-search__job-details--container .job-details-jobs-unified-top-card__company-name a",
            ".job-details-jobs-unified-top-card__company-name a",
            ".job-details-jobs-unified-top-card__company-name",
            ".jobs-unified-top-card__company-name a",
            ".jobs-unified-top-card__company-name"
          ],
          isJunkCompany
        ) || company;
      logo =
        getLogo([
          ".jobs-search__job-details--container .ivm-view-attr__img--centered",
          ".job-details-jobs-unified-top-card__container--two-pane img",
          ".jobs-unified-top-card img.ember-view",
          ".artdeco-entity-lockup__image img"
        ]) || logo;
    } else if (host.includes("wellfound.com")) {
      role =
        getText(
          ["h1", "[data-test='job-title']", "[class*='JobDetail'] h1"],
          isJunkRole
        ) || role;
      company =
        getText(
          ["h2 a", "a[href*='/company/'] span", "a[href*='/company/']", "header a"],
          isJunkCompany
        ) || company;
      logo = getLogo(["img[alt*='logo' i]", "header img"]) || logo;
    } else if (host.includes("indeed.com")) {
      role =
        getText(
          [".jobsearch-JobInfoHeader-title", "[data-testid='jobsearch-JobInfoHeader-title']", "h1"],
          isJunkRole
        ) || role;
      company =
        getText(
          ["[data-company-name='true']", "[data-testid='inlineHeader-companyName']", ".jobsearch-InlineCompanyRating div"],
          isJunkCompany
        ) || company;
      logo = getLogo(["[data-testid='jobsearch-CompanyAvatar'] img", ".jobsearch-CompanyAvatar img"]) || logo;
    } else if (host.includes("naukri.com")) {
      role =
        getText(
          [".styles_jd-header-title__rZwM1", "[class*='jd-header-title']", "h1"],
          isJunkRole
        ) || role;
      company =
        getText(
          [".styles_jd-header-comp-name__MvqAI a", "[class*='jd-header-comp-name'] a", "[class*='jd-header-comp-name']"],
          isJunkCompany
        ) || company;
      logo = getLogo(["[class*='comp-logo'] img", ".styles_jd-header-comp-img__K8v_6"]) || logo;
    } else if (host.includes("instahyre.com")) {
      role = getText(["h1", ".job-title", "[class*='job-title']", ".opportunity-title"], isJunkRole) || role;
      company =
        getText([".company-name a", ".company-name", "[class*='company-name']", "h2 a"], isJunkCompany) ||
        company;
      logo = getLogo([".company-logo img", "[class*='company-logo'] img"]) || logo;
    } else {
      // Official company career pages
      role = getText(["h1", "[class*='job-title']", "[class*='posting-headline'] h2"], isJunkRole) || role;
      if (!company) {
        const ogSite = document.querySelector("meta[property='og:site_name']");
        company = cleanText(ogSite && ogSite.content);
      }
      if (!company) {
        const parts = host.replace(/^www\.|careers\.|jobs\./i, "").split(".");
        company = parts[0] || "Unknown Company";
      }
      logo = getLogo(["header img", "img[alt*='logo' i]"]) || logo;
    }

    if (isJunkRole(role)) {
      const ogTitle = document.querySelector("meta[property='og:title']");
      const candidate = cleanText((ogTitle && ogTitle.content) || document.title.split("|")[0].split("-")[0]);
      role = isJunkRole(candidate) ? "Untitled Role" : candidate;
    }
    if (isJunkCompany(company)) {
      company = host.replace(/^www\./, "").split(".")[0] || "Unknown Company";
    }

    return {
      id: Date.now(),
      jobKey: getJobKey(),
      role,
      company,
      logo,
      url: getCanonicalUrl(),
      source: host.replace(/^www\./, ""),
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

  function saveJob(delays = [700, 1600, 2800], idx = 0) {
    const job = extractJobDetails();
    const stillMissingTitle = job.role === "Untitled Role" && idx < delays.length - 1;

    if (stillMissingTitle) {
      setTimeout(() => saveJob(delays, idx + 1), delays[idx + 1] - delays[idx]);
      return;
    }

    chrome.storage.local.get({ jobs: [] }, (res) => {
      const jobs = Array.isArray(res.jobs) ? res.jobs : [];
      const exists = jobs.some((j) => (j.jobKey || getJobKey(j.url)) === job.jobKey);
      if (exists) return;

      const updated = [job, ...jobs];
      chrome.storage.local.set({ jobs: updated }, () => {
        showToast(`Auto-saved: ${job.role} @ ${job.company}`);
      });
    });
  }

  function handleApplyIntent(el) {
    const label = cleanText(
      (el && (el.innerText || el.getAttribute("aria-label") || el.getAttribute("data-tracking-control-name"))) || ""
    ).toLowerCase();

    if (label.includes("save") || label.includes("undo") || label.includes("share") || label.includes("search")) {
      return false;
    }

    return (
      label.includes("submit application") ||
      label.includes("send application") ||
      label.includes("easy apply") ||
      label === "apply" ||
      label.includes("apply now") ||
      label.includes("apply on company site") ||
      label.includes("apply to ") ||
      label.includes("confirm apply") ||
      label === "interested"
    );
  }

  document.addEventListener(
    "click",
    (e) => {
      const target = e.target.closest("button, a, [role='button'], input[type='submit']");
      if (!target || !handleApplyIntent(target)) return;
      setTimeout(() => saveJob(), 700);
    },
    true
  );

  document.addEventListener(
    "submit",
    (e) => {
      const form = e.target;
      const submitBtn = form && form.querySelector("button[type='submit'], input[type='submit']");
      if (submitBtn && !handleApplyIntent(submitBtn)) return;
      setTimeout(() => saveJob(), 500);
    },
    true
  );
})();
