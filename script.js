const githubUsername = "R-nees";
const githubProfileUrl = `https://github.com/${githubUsername}`;
const githubRepositoriesUrl = `https://api.github.com/users/${githubUsername}/repos?per_page=100&sort=updated&type=owner`;
const projectStatusUrl = "project-status.json";
const statusTopics = new Set(["in-progress", "complete", "completed", "done", "finished"]);

const projectGrid = document.querySelector("#project-grid");
const projectCount = document.querySelector("#project-count");
const filterButtons = document.querySelectorAll(".filter-button");
const projectCarouselControls = document.querySelector("#project-carousel-controls");
const previousProjectsButton = document.querySelector("#projects-previous");
const nextProjectsButton = document.querySelector("#projects-next");
const mainNav = document.querySelector(".main-nav");
const navLinks = [...mainNav.querySelectorAll("a")];
const navIndicator = mainNav.querySelector(".nav-indicator");
const sitePreloader = document.querySelector("#site-preloader");
const siteWordmark = document.querySelector(".site-header .wordmark");
let repositories = null;
let inProgressRepositories = new Set();
const reducedMotionPreference = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const introRevealDelay = reducedMotionPreference ? 1200 : 1600;
const introDuration = reducedMotionPreference ? 1300 : 3300;
const brandFlightDuration = 1600;
document.documentElement.classList.add("is-loading");

function flyBrandElement(source, destination, className) {
  if (reducedMotionPreference || typeof Element.prototype.animate !== "function") return null;
  const sourceBounds = source.getBoundingClientRect();
  const destinationBounds = destination.getBoundingClientRect();
  const flight = source.cloneNode(true);
  flight.classList.add(className);
  Object.assign(flight.style, {
    position: "fixed",
    left: `${sourceBounds.left}px`,
    top: `${sourceBounds.top}px`,
    width: `${sourceBounds.width}px`,
    height: `${sourceBounds.height}px`,
    margin: "0",
    zIndex: "10002",
    transformOrigin: "top left",
    pointerEvents: "none",
    willChange: "transform",
  });
  document.body.append(flight);

  const scaleX = destinationBounds.width / sourceBounds.width;
  const scaleY = destinationBounds.height / sourceBounds.height;
  flight.animate([
    { transform: "translate(0, 0) scale(1)" },
    {
      transform: `translate(${destinationBounds.left - sourceBounds.left}px, ${destinationBounds.top - sourceBounds.top}px) scale(${scaleX}, ${scaleY})`,
    },
  ], {
    duration: brandFlightDuration,
    easing: "cubic-bezier(.65, 0, .35, 1)",
    fill: "forwards",
  });
  return flight;
}

const revealObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      if (
        document.documentElement.classList.contains("is-loading")
        && entry.target.matches(".hero-copy, .hero-art")
      ) return;
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.14, rootMargin: "0px 0px -32px 0px" })
  : null;

function startPortfolioIntro() {
  const root = document.documentElement;
  root.classList.add("is-intro-revealing");
  [document.querySelector(".hero-copy"), document.querySelector(".hero-art")].forEach((element) => {
    revealObserver?.unobserve(element);
    element.classList.add("is-visible");
  });

  const flights = [
    flyBrandElement(
      sitePreloader.querySelector(".preloader-mark"),
      siteWordmark.querySelector(".wordmark-mark"),
      "preloader-flight-mark",
    ),
  ].filter(Boolean);
  sitePreloader.classList.add("is-flying");
  sitePreloader.setAttribute("aria-hidden", "true");

  window.setTimeout(() => {
    flights.forEach((flight) => flight.remove());
    sitePreloader.remove();
    root.classList.remove("is-loading", "is-intro-revealing");
  }, introDuration - introRevealDelay);
}

window.setTimeout(startPortfolioIntro, introRevealDelay);

function setActiveNav(link) {
  if (!link) return;
  navLinks.forEach((item) => {
    if (item === link) {
      item.setAttribute("aria-current", "location");
    } else {
      item.removeAttribute("aria-current");
    }
  });
  navIndicator.style.width = `${link.offsetWidth}px`;
  navIndicator.style.transform = `translateX(${link.offsetLeft}px)`;
}

navLinks.forEach((link) => {
  link.addEventListener("click", () => setActiveNav(link));
});
setActiveNav(navLinks[0]);

let navUpdateScheduled = false;
const updateNavFromScroll = () => {
  if (navUpdateScheduled) return;
  navUpdateScheduled = true;
  requestAnimationFrame(() => {
    const marker = window.innerHeight * 0.35;
    const activeSections = navLinks
      .map((link) => document.querySelector(link.hash))
      .filter((section) => section && section.getBoundingClientRect().top <= marker);
    const activeSection = activeSections[activeSections.length - 1];
    setActiveNav(navLinks.find((link) => link.hash === `#${activeSection?.id}`) || navLinks[0]);
    navUpdateScheduled = false;
  });
};
window.addEventListener("scroll", updateNavFromScroll, { passive: true });
window.addEventListener("resize", updateNavFromScroll);
updateNavFromScroll();

const heroArt = document.querySelector(".hero-art");
let parallaxFrame = 0;
const updateHeroParallax = () => {
  if (reducedMotionPreference || parallaxFrame) return;
  parallaxFrame = requestAnimationFrame(() => {
    parallaxFrame = 0;
    const progress = Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
    heroArt.style.setProperty("--hero-drift", `${progress * 18}px`);
  });
};
window.addEventListener("scroll", updateHeroParallax, { passive: true });
window.addEventListener("resize", updateHeroParallax);
updateHeroParallax();

function observeReveals(root = document) {
  root.querySelectorAll(".motion-reveal:not(.is-visible), .project-card:not(.is-visible)").forEach((element) => {
    if (revealObserver) {
      revealObserver.observe(element);
    } else {
      element.classList.add("is-visible");
    }
  });
}

function updateCarouselButtons() {
  const maxScroll = projectGrid.scrollWidth - projectGrid.clientWidth;
  previousProjectsButton.disabled = projectGrid.scrollLeft <= 1;
  nextProjectsButton.disabled = maxScroll <= 1 || projectGrid.scrollLeft >= maxScroll - 1;
}

function scrollProjects(direction) {
  projectGrid.scrollBy({
    left: projectGrid.clientWidth * direction,
    behavior: "smooth",
  });
}

function getProjectStatus(repository) {
  return inProgressRepositories.has(repository.name.toLowerCase()) ? "in-progress" : "complete";
}

function formatProjectName(name) {
  return name
    .replace(/[._-]+/g, " ")
    .replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

function getProjectTags(repository) {
  const tags = (repository.topics || []).filter((topic) => !statusTopics.has(topic.toLowerCase()));
  if (repository.language) tags.unshift(repository.language);
  return tags.slice(0, 3);
}

function createExternalLink(url, label, icon) {
  if (!url) return null;
  const link = document.createElement("a");
  link.className = "project-link";
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", label);
  link.textContent = icon;
  return link;
}

function createProjectCard(repository, index, total) {
  const status = getProjectStatus(repository);
  const name = formatProjectName(repository.name);
  const card = document.createElement("article");
  card.className = "project-card";
  card.style.viewTransitionName = `project-${repository.name.replace(/[^a-z0-9_-]/gi, "-")}`;

  const visual = document.createElement("div");
  visual.className = "project-visual";
  const number = document.createElement("span");
  number.className = "project-number";
  number.textContent = `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  const statusLabel = document.createElement("span");
  statusLabel.className = `project-status${status === "complete" ? " complete" : ""}`;
  statusLabel.textContent = status === "complete" ? "COMPLETE" : "IN PROGRESS";
  const artwork = document.createElement("div");
  artwork.className = "project-art";
  const symbol = document.createElement("span");
  symbol.className = "project-art-symbol";
  symbol.setAttribute("aria-hidden", "true");
  symbol.textContent = repository.name.replace(/[^a-z0-9]/gi, "").slice(0, 2).toUpperCase();
  const artworkLabel = document.createElement("span");
  artworkLabel.className = "project-art-label";
  artworkLabel.textContent = repository.language || "PROJECT";
  artwork.append(symbol, artworkLabel);
  visual.append(number, statusLabel, artwork);

  const info = document.createElement("div");
  info.className = "project-info";
  const category = document.createElement("p");
  category.className = "project-category";
  category.textContent = `${status === "complete" ? "COMPLETE" : "IN PROGRESS"} · ${repository.language || "PROJECT"}`;
  const title = document.createElement("h3");
  title.className = "project-title";
  title.textContent = name;
  const description = document.createElement("p");
  description.className = "project-description";
  description.textContent = repository.description || "Explore the source code and development details for this project.";

  const meta = document.createElement("div");
  meta.className = "project-meta";
  const tags = document.createElement("div");
  tags.className = "project-tags";
  getProjectTags(repository).forEach((tag) => {
    const item = document.createElement("span");
    item.textContent = tag;
    tags.append(item);
  });
  meta.append(tags);
  const links = document.createElement("div");
  links.className = "project-actions";
  const websiteUrl = repository.homepage?.startsWith("http") ? repository.homepage : "";
  const websiteLink = createExternalLink(websiteUrl, `Visit ${name} website`, "↗");
  const sourceLink = createExternalLink(repository.html_url, `View ${name} on GitHub`, "GH");
  if (websiteLink) links.append(websiteLink);
  if (sourceLink) links.append(sourceLink);
  meta.append(links);

  info.append(category, title, description, meta);
  card.append(visual, info);
  return card;
}

function renderProjects(repositories, filter = "all") {
  const visibleRepositories = repositories.filter(
    (repository) => filter === "all" || getProjectStatus(repository) === filter,
  );
  projectCount.textContent = String(visibleRepositories.length).padStart(2, "0");
  projectGrid.scrollLeft = 0;

  if (!visibleRepositories.length) {
    const emptyState = document.createElement("p");
    emptyState.className = "project-empty";
    emptyState.textContent = "No projects in this category yet.";
    projectGrid.classList.add("has-message");
    projectGrid.replaceChildren(emptyState);
    projectCarouselControls.hidden = true;
    return;
  }

  projectGrid.classList.remove("has-message");
  projectCarouselControls.hidden = visibleRepositories.length < 2;
  projectGrid.replaceChildren(
    ...visibleRepositories.map((repository, index) =>
      createProjectCard(repository, index, visibleRepositories.length),
    ),
  );
  projectGrid.querySelectorAll(".project-card").forEach((card, index) => {
    card.style.setProperty("--reveal-delay", `${Math.min(index, 4) * 65}ms`);
  });
  observeReveals(projectGrid);
  updateCarouselButtons();
}

function renderProfiles() {
  const profiles = [
    { label: "GitHub", url: githubProfileUrl },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/arnes-macharia-60b8622a9" },
  ];
  const socialLinks = document.querySelector("#social-links");
  profiles.forEach((profile) => {
    const link = createExternalLink(profile.url, `Visit Arnes on ${profile.label}`, "");
    link.className = "social-link";
    link.textContent = profile.label;
    const arrow = document.createElement("span");
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";
    link.append(arrow);
    socialLinks.append(link);
  });
}

function showProjectsError() {
  const message = document.createElement("p");
  message.className = "project-empty";
  message.append("Projects couldn't load right now. ");
  const link = document.createElement("a");
  link.href = githubProfileUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = "Visit GitHub to see Arnes's repositories.";
  message.append(link);
  projectGrid.classList.add("has-message");
  projectGrid.replaceChildren(message);
  projectCount.textContent = "00";
  projectCarouselControls.hidden = true;
}

async function loadProjectRepositories() {
  try {
    const response = await fetch(githubRepositoriesUrl, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
    const repositoryList = await response.json();
    if (!Array.isArray(repositoryList)) throw new Error("GitHub returned an invalid repository list");
    return repositoryList;
  } catch (error) {
    console.error("Unable to load public GitHub repositories; using the bundled project list.", error);
  }

  const response = await fetch("projects.json");
  if (!response.ok) throw new Error(`Bundled project list returned ${response.status}`);
  const repositoryList = await response.json();
  if (
    !Array.isArray(repositoryList) ||
    !repositoryList.every((repository) =>
      repository && typeof repository.name === "string" && typeof repository.html_url === "string",
    )
  ) {
    throw new Error("Bundled project list must be an array of repositories");
  }
  return repositoryList;
}

previousProjectsButton.addEventListener("click", () => scrollProjects(-1));
nextProjectsButton.addEventListener("click", () => scrollProjects(1));
projectGrid.addEventListener("scroll", updateCarouselButtons, { passive: true });
window.addEventListener("resize", updateCarouselButtons);

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    filterButtons.forEach((item) => {
      const selected = item === button;
      item.classList.toggle("is-active", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    if (repositories) {
      const render = () => renderProjects(repositories, button.dataset.filter);
      if (document.startViewTransition) {
        document.startViewTransition(render);
      } else {
        render();
      }
    }
  });
});

renderProfiles();
document.querySelector("#year").textContent = new Date().getFullYear();
observeReveals();

Promise.all([
  loadProjectRepositories(),
  fetch(projectStatusUrl).then((response) => {
    if (!response.ok) throw new Error(`Project status list returned ${response.status}`);
    return response.json();
  }),
])
  .then(([repositoryList, projectStatus]) => {
    if (!Array.isArray(repositoryList)) throw new Error("GitHub returned an invalid repository list");
    if (!Array.isArray(projectStatus.inProgress) || !projectStatus.inProgress.every((name) => typeof name === "string")) {
      throw new Error("Project status list must contain an inProgress array of repository names");
    }
    inProgressRepositories = new Set(projectStatus.inProgress.map((name) => name.toLowerCase()));
    const projects = repositoryList.filter((repository) => !repository.fork);
    repositories = projects;
    const selectedFilter = document.querySelector(".filter-button.is-active")?.dataset.filter || "all";
    renderProjects(projects, selectedFilter);
  })
  .catch((error) => {
    console.error("Unable to load project data.", error);
    showProjectsError();
  });
