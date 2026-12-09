/**
 * How rendered Markdown looks: the docs and every release body. Their HTML comes out of the GFM
 * sanitizer, which keeps only its own short allowlist of classes (a heading link's `anchor`, an
 * alert's `markdown-alert-*`, code tokens); the build adds none. The look is given by the trusted
 * wrapper the build puts around the HTML, through descendant variants (`[&_h2]:…`), all spelled
 * here, where Tailwind reads them; none reaches an allowlisted class on its own.
 *
 * `data-prose` marks the wrapper: the browser checks hold its links, inline in running text, to
 * no touch size (WCAG 2.5.8 exempts them).
 */

/** Running text, lists, links, code, quotes and images, shared by docs and releases. */
const BODY = [
  "text-[15px] leading-relaxed text-ink/85 [overflow-wrap:anywhere] md:text-[16px] md:leading-[1.75]",
  "[&_p]:mt-4 [&_ul]:mt-3 [&_ol]:mt-3 [&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5",
  "[&_li]:mt-1.5 [&_li]:marker:text-ink-muted [&_strong]:font-semibold [&_strong]:text-ink",
  "[&_a]:text-indigo-soft [&_a]:underline [&_a]:decoration-indigo-brand/40 [&_a]:underline-offset-2",
  "[&_a:hover]:decoration-indigo-brand [&_hr]:my-8 [&_hr]:border-white/10",
  "[&_code]:rounded [&_code]:bg-white/10 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono",
  "[&_code]:text-[0.85em] [&_code]:text-ink",
  "[&_pre]:mt-5 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-white/10",
  "[&_pre]:bg-space-950 [&_pre]:p-4 [&_pre]:text-[13px] [&_pre]:leading-relaxed",
  "[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-[1em] [&_pre_span]:!text-ink",
  "[&_blockquote]:mt-6 [&_blockquote]:rounded-2xl [&_blockquote]:border",
  "[&_blockquote]:border-indigo-brand/30 [&_blockquote]:bg-indigo-brand/10 [&_blockquote]:p-5",
  "[&_blockquote>p:first-child]:mt-0",
  "[&_th]:bg-white/5 [&_th]:px-4 [&_th]:py-3 [&_th]:text-left [&_th]:font-mono [&_th]:text-[11px]",
  "[&_th]:font-medium [&_th]:uppercase [&_th]:tracking-widest [&_th]:text-ink-muted",
  "[&_td]:border-t [&_td]:border-white/10 [&_td]:px-4 [&_td]:py-3 [&_td]:align-top",
  "[&_img]:inline-block [&_img]:max-w-full [&_details]:mt-4 [&_summary]:cursor-pointer",
  "[&_summary]:font-semibold [&_summary]:text-ink [&_summary]:min-h-11",
  "[&_summary]:py-2.5 [&_summary]:leading-6",
].join(" ");

/**
 * Tables (issue #44). Running text may break anywhere, so a long URL never widens a phone's page;
 * a cell given the same would shrink below its longest word and split `/task` over lines. So a
 * cell breaks between words only, a header and a code token stay on one line, and a table wider
 * than its column scrolls sideways inside its region (`scrollableTables`), never the page. The
 * table itself stays a table, so a screen reader still reads it as one. `data-more`, set by
 * js/tables.js, fades the edge more of the table lies past; a focused region shows it all.
 */
export const BODY_TABLES = [
  "[&_[data-table-region]]:mt-5 [&_[data-table-region]]:max-w-full",
  "[&_[data-table-region]]:overflow-x-auto [&_[data-table-region]]:rounded-sm [&_table]:text-sm",
  "[&_:is(th,td)]:[overflow-wrap:normal] [&_th]:whitespace-nowrap [&_td_code]:whitespace-nowrap",
  "[&_[data-more=end]]:[mask-image:linear-gradient(to_right,#000_calc(100%-3rem),transparent)]",
  "[&_[data-more=start]]:[mask-image:linear-gradient(to_left,#000_calc(100%-3rem),transparent)]",
  "[&_[data-more=both]]:[mask-image:linear-gradient(to_right,transparent,#000_3rem,#000_calc(100%-3rem),transparent)]",
  "[&_[data-table-region]:focus-visible]:[mask-image:none]",
].join(" ");

/** Escapes text for a double-quoted attribute: it is sanitized, so a `<` is already `&lt;`. */
const attribute = (text: string) => text.replaceAll('"', "&quot;");

/**
 * `html` with every table inside a region of its own: the region scrolls sideways when the table
 * is wider than its column, and is focusable, so a keyboard scrolls it too; it is named by the
 * table's header labels. Each opening and closing tag is wrapped on its own, so a nested table
 * leaves nothing unbalanced. Run on sanitized HTML; the region carries no class (see above).
 */
export function scrollableTables(html: string): string {
  return html.replace(/<table\b[^>]*>/g, (tag, at: number) => {
    const end = html.indexOf("</thead>", at), next = html.indexOf("<table", at + 1);
    const head = end !== -1 && (next === -1 || end < next) ? html.slice(at, end) : "";
    const labels = [...head.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)]
      .map(([, cell]) => cell.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
    const name = labels.length ? `Table: ${labels.join(", ")}` : "Table";
    return `<div data-table-region role="region" tabindex="0" aria-label="${
      attribute(name)
    }">${tag}`;
  }).replaceAll("</table>", "</table></div>");
}

/**
 * A heading's permalink: a `#` beside it, shown on hover or focus. Scoped to a heading's own
 * child: gfm lets a body's link carry `anchor` too, and a rule reaching `.anchor` anywhere would
 * hide that link.
 */
const ANCHORS = [
  "[&_:is(h2,h3)>.anchor]:absolute [&_:is(h2,h3)>.anchor]:-ml-6 [&_:is(h2,h3)>.anchor]:pr-2",
  "[&_:is(h2,h3)>.anchor]:opacity-0 [&_:is(h2,h3)>.anchor:focus]:opacity-100",
  "[&_:is(h2,h3):hover>.anchor]:opacity-100 [&_:is(h2,h3)>.anchor]:no-underline",
  "[&_:is(h2,h3)>.anchor>.octicon]:inline [&_:is(h2,h3)>.anchor>.octicon]:fill-indigo-brand",
].join(" ");

/** The docs page's headings: display face for its sections, plainer below. */
const DOCS_HEADINGS = [
  "[&_h1]:hidden [&_h2]:relative [&_h2]:mt-14 [&_h2]:scroll-mt-28 [&_h2]:font-display",
  "[&_h2]:text-3xl [&_h2]:font-extrabold [&_h2]:tracking-tight [&_h2]:text-ink",
  "[&_h3]:relative [&_h3]:mt-10 [&_h3]:scroll-mt-28 [&_h3]:font-display [&_h3]:text-xl",
  "[&_h3]:font-extrabold [&_h3]:text-ink [&_h4]:mt-6 [&_h4]:scroll-mt-28 [&_h4]:font-semibold",
  "[&_h4]:text-ink",
].join(" ");

/** A release body's headings (its `##` render as h3): the mockup's mono group labels. */
const RELEASE_HEADINGS = [
  "[&_h3]:mt-5 [&_h3]:flex [&_h3]:items-center [&_h3]:gap-2 [&_h3]:font-mono [&_h3]:text-[11px]",
  "[&_h3]:uppercase [&_h3]:tracking-[0.2em] [&_h3]:text-ink-muted [&_h3]:before:h-2",
  "[&_h3]:before:w-2 [&_h3]:before:rounded-full [&_h3]:before:bg-indigo-brand",
  "[&_h3]:before:content-[''] [&_h4]:mt-4 [&_h4]:font-semibold [&_h4]:text-ink",
  "[&_h5]:mt-4 [&_h5]:font-semibold [&_h5]:text-ink [&_h6]:mt-4 [&_h6]:font-semibold",
  "[&_h6]:text-ink [&>:first-child]:mt-0",
].join(" ");

export const DOCS_PROSE = `min-w-0 ${BODY} ${BODY_TABLES} ${ANCHORS} ${DOCS_HEADINGS}`;
export const RELEASE_PROSE = `min-w-0 ${BODY} ${BODY_TABLES} ${RELEASE_HEADINGS}`;
