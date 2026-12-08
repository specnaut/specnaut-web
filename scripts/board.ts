/**
 * The live board, pre-rendered at build time from the same model the browser plays
 * (`docs/site/js/board_model.js`). Without a script, or under reduced motion, the board stands
 * as rendered here. The robots on its cards are figures from crew.ts; the browser takes them
 * from the `<template>` rendered beside the board, so their markup has one spelling.
 */
import {
  CARD,
  cardInner,
  COLUMNS,
  countOf,
  initialState,
  shown,
} from "../docs/site/js/board_model.js";
import { botImg, type BotName } from "./crew.ts";

const CHECK =
  '<svg viewBox="0 0 24 24" class="h-5 w-5 text-teal-brand" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>';

/** What a card in column `col` shows in its corner: the robot holding it, or a done check. */
export function holder(col: number): string {
  const who = COLUMNS[col].who as BotName | null;
  return who ? botImg(who, 28, "h-7 w-7 object-contain") : CHECK;
}

type State = ReturnType<typeof initialState>;
type Task = State["tasks"][number];

function columnHtml(s: State, col: number): string {
  const { name, tone } = COLUMNS[col];
  const cards = shown(s, col).map((t: Task) =>
    `<li data-card="${t.id}" class="${CARD}">${cardInner(t, col, holder(col))}</li>`
  );
  return `<div data-col="${col}" class="h-[20rem] w-[78%] shrink-0 snap-start rounded-2xl bg-space-900/80 p-3 sm:w-[46%] lg:w-auto">
  <p class="flex items-center gap-2 px-1 font-mono text-[11px] uppercase tracking-widest text-ink-muted">
    <span data-dot aria-hidden="true" class="h-2 w-2 rounded-full ${tone}"></span> ${name}
    <span data-count class="ml-auto tabular-nums">${countOf(s, col)}</span>
  </p>
  <ul class="mt-3 grid gap-2">${cards.join("")}</ul>
</div>`;
}

/** Each column's holder figure, for the browser to copy onto a card that moves in. */
function holders(): string {
  return COLUMNS.map((_, col) => `<template data-holder="${col}">${holder(col)}</template>`)
    .join("");
}

/**
 * The board: an onlooker's head peering over its top edge above the column that just received
 * a card, and four columns that scroll sideways on a phone, one to a swipe, and stand side by
 * side from `lg`. Its tasks are fictional: it is a picture of the product, hidden from screen
 * readers, which get one sentence instead.
 */
export function boardHtml(s: State = initialState()): string {
  return `<div data-board class="relative mt-10">
  <p class="sr-only">An example board: tasks move from Backlog through In progress and Review to Done, held by a different agent in each column.</p>
  <div aria-hidden="true" class="pointer-events-none absolute inset-x-6 bottom-full h-9 overflow-hidden md:h-11">
    <div data-onlooker data-focus="${s.focus}" class="absolute top-0 -translate-x-1/2 transition-[left] duration-700 ease-out motion-reduce:transition-none data-[focus='0']:left-[12.5%] data-[focus='1']:left-[37.5%] data-[focus='2']:left-[62.5%] data-[focus='3']:left-[87.5%]">
      <div data-peek><img src="/assets/logo/specnaut-mark.svg" alt="" width="64" height="64" class="h-14 w-14 md:h-16 md:w-16" /></div>
    </div>
  </div>
  <div aria-hidden="true" class="relative rounded-3xl border border-white/10 bg-space-800/80 p-3 backdrop-blur md:p-5">
    <div tabindex="-1" class="-mx-3 flex snap-x snap-mandatory scroll-px-3 gap-3 overflow-x-auto px-3 pb-2 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 lg:pb-0">
${COLUMNS.map((_, col) => columnHtml(s, col)).join("\n")}
    </div>
  </div>
  ${holders()}
</div>`;
}
