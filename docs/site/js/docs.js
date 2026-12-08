// The docs page's own behaviour, each piece an enhancement of a page that reads the same
// without it: a copy button on every code block (copied by js/copy.js), the contents' search,
// and the contents marking the section being read.

/** Gives every code block of the article a copy button, which js/copy.js serves. */
function addCopyButtons(article) {
  article.querySelectorAll("pre").forEach((pre, i) => {
    pre.id ||= `code-${i + 1}`;
    pre.classList.add("!pr-20"); // the button's room, past the wrapper's own padding
    const frame = document.createElement("div");
    frame.className = "relative";
    pre.replaceWith(frame);
    frame.append(pre);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.copyTarget = pre.id;
    button.className =
      "absolute right-2 top-2 inline-flex min-h-[44px] items-center rounded-md bg-space-800 px-3 font-mono text-[11px] text-ink-muted no-underline transition hover:bg-white/10 hover:text-ink md:min-h-[32px]";
    button.innerHTML = '<span class="btn-label">Copy</span>';
    frame.append(button);
  });
}

/** Shows the search field, which hides every contents entry its words do not match. */
function startSearch(nav) {
  const label = nav.querySelector("[data-search]");
  const input = label?.querySelector("input");
  if (!input) return;
  label.dataset.ready = ""; // shown by its class's data-[ready] variant
  const entries = [...nav.querySelectorAll("[data-toc]")];
  input.addEventListener("input", () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    for (const link of entries) {
      const text = link.textContent.toLowerCase();
      const hit = words.every((word) => text.includes(word));
      (link.closest("li") ?? link).hidden = !hit;
    }
  });
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    const first = entries.find((link) => !(link.closest("li") ?? link).hidden);
    if (first) location.hash = first.getAttribute("href");
  });
}

/** Marks, in the contents, the section whose heading was last scrolled past. */
function startSpy(article) {
  const links = [...document.querySelectorAll("[data-toc]")];
  const mark = (id) => {
    for (const link of links) {
      if (link.getAttribute("href") === `#${id}`) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  };
  const observer = new IntersectionObserver((entries) => {
    const passed = entries.filter((e) => e.isIntersecting).map((e) => e.target.id);
    if (passed.length) mark(passed[0]);
  }, { rootMargin: "0px 0px -70% 0px" });
  article.querySelectorAll("h2[id], h3[id]").forEach((h) => observer.observe(h));
}

const article = document.querySelector("article[data-prose]");
if (article) {
  addCopyButtons(article);
  startSpy(article);
}
const nav = document.querySelector('nav[aria-label="Docs"]');
if (nav) startSearch(nav);
