function getJobKey() {
  const url = new URL(window.location.href);
  const currentJobId = url.searchParams.get("currentJobId");
  if (currentJobId) return `linkedin-${currentJobId}`;

  const slug = url.searchParams.get("job_listing_slug");
  if (slug) return `wellfound-${slug}`;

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
