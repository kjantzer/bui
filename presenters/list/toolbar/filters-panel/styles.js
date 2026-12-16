import {css} from 'lit'

export default css`
    :host {
        display: flex;
        flex-direction: column;
        min-height: 0;
        position: relative;
        background: var(--theme-bgd);
        color: var(--theme-text);
        overflow: hidden;
    }

    /* beside the list */
    :host([mode="dock"]) {
        width: 280px;
        border-right: solid 1px var(--theme-bgd-accent);
    }

    /* over the list, under the filters btn */
    :host([mode="float"]) {
        width: min(340px, 94vw);
        --float-height: min(640px, 78vh);
    }

    /* (a page is as tall as a long list of filters, so going between them doesn't resize it. The limit is on the stack
       as the popover sets the panel's own max-height: the room there is) */
    :host([mode="float"]) .stack { max-height: calc(var(--float-height) - 2.9rem); }
    :host([mode="float"][paged]) .stack { flex-basis: calc(var(--float-height) - 2.9rem); }

    :host([mode="sheet"]) {
        height: 100%;
        --filter-row: 2.75rem;
    }

    /* the filters and a filter's own page: the page slides over (and follows a swipe back) */
    .stack {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template: minmax(0, 1fr) / minmax(0, 1fr);
        position: relative;
        overflow: hidden;
    }

    .stack > section {
        grid-area: 1 / 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
        background: var(--theme-bgd);
        transition: transform 220ms cubic-bezier(.2, .8, .2, 1);
    }

    /* (shown right away, so it can be focused; hidden once it has slid out) */
    .stack:not([paged]) > .page,
    .stack[paged] > .main {
        transition: transform 220ms cubic-bezier(.2, .8, .2, 1), visibility 0s 220ms;
    }

    /* (out of the flow, so a short list of filters isn't as tall as the last page shown) */
    .stack > .page {
        position: absolute;
        inset: 0;
        transform: translateX(100%);
        visibility: hidden;
        z-index: 2;
    }

    .stack[paged] > .page { transform: none; visibility: visible; }
    .stack[paged] > .main { transform: translateX(-20%); visibility: hidden; }
    .stack[dragging] > section:is(.page, .main) { transition: none; visibility: visible; }

    @media (prefers-reduced-motion: reduce) {
        .stack > section.page, .stack > section.main { transition: none; }
    }

    header {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: .15rem;
        min-height: 2.9rem;
        padding: .25rem .4rem .25rem 1rem;
    }

    .top { border-bottom: solid 1px rgba(var(--theme-text-rgb), .16); }


    /* (reads as one bar with the list's header beside it; see ../../header.js) */
    :host([mode="dock"]) .top {
        min-height: 43px;
        background: var(--divider-bgd, var(--theme-bgd-accent));
        border-color: var(--border-color, rgba(var(--theme-text-rgb), .1));
    }

    :host([mode="sheet"]) .top { padding-top: 1rem; } /* (room for the sheet's handle) */

    header .title { flex: 1; min-width: 0; }

    /* a filter's page: its name goes back */
    .page > header {
        min-height: 2.6rem;
        padding: .25rem .4rem;
        border-bottom: solid 1px var(--theme-bgd-accent);
    }

    .back {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: .35rem;
        min-height: var(--filter-row, 2rem);
        padding-right: .6rem;
        border-radius: .5rem;
    }

    .back b-icon { flex-shrink: 0; --size: 1.35rem; color: var(--theme-text-accent); }
    .back b-text { min-width: 0; }

    @media (hover) { .back:hover { background: var(--theme-bgd-accent); } }

    header b-btn[icon="push_pin"] { color: var(--theme-text-accent); }
    header b-btn[active] { color: var(--theme); }

    .find { margin: .6rem .75rem; flex-shrink: 0; }

    .scroll {
        flex: 1;
        min-height: 0;
        overflow: hidden auto;
        scrollbar-width: none;
        padding-bottom: .75rem;
        overscroll-behavior: contain;
    }

    .page-body {
        outline: none;
        flex: 1;
        min-height: 0;
        display: flex;
        flex-direction: column;
    }

    .page-body > * { width: 100% !important; max-width: none !important; }

    .main > .scroll:first-child { padding-top: .4rem; } /* (no search above) */

    /* saved filters (which are on), and history */
    .saved-row {
        display: flex;
        gap: .25rem;
        margin: 0 .4rem; /* (icons line up with the filters' names) */
    }

    /* (look like clear pill btns; a preset's name is cut off before History is) */
    .saved {
        flex: 0 1 auto;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: .35rem;
        min-height: var(--filter-row, 2rem);
        padding: .2rem .7rem .2rem .6rem;
        border-radius: 2em;
        font-size: .85rem;
        font-weight: 600;
    }

    .saved:last-child { flex-shrink: 0; max-width: 100%; }

    .saved .text { flex: 0 1 auto; }
    .saved > b-icon { --size: 1.05rem; }

    .saved[active], .saved[active] > b-icon { color: var(--theme); }

    .saved > b-icon, .chev { color: var(--theme-text-accent); flex-shrink: 0; }

    .changed-tag { color: var(--orange-700, #c2410c); }

    /* a group of filters: a line, then its heading (darker than the headings in a filter's values) */
    .scroll > section:not(:first-child) {
        margin-top: .6rem;
        border-top: solid 1px rgba(var(--theme-text-rgb), .16);
    }

    .scroll > section > .group {
        padding: .8rem 1rem .35rem;
        font-size: var(--font-size-xs);
        text-transform: uppercase;
        font-weight: 700;
        color: var(--theme-text);
    }

    .scroll > section > .preset:first-child { margin-top: .4rem; } /* (no heading) */

    /* a filter: its name, with what's picked under it (unless its values are showing) */
    .filter {
        margin: 1px .4rem;
        border-radius: .5rem;
    }

    .filter > .head {
        position: relative;
        display: flex;
        align-items: center;
        border-radius: .5rem;
        padding-right: .25rem;
    }

    .filter > .head > .open {
        flex: 1;
        min-width: 0;
        min-height: var(--filter-row, 2.1rem);
        display: flex;
        align-items: center;
        gap: .4rem;
        padding: .35rem .35rem .35rem .6rem;
        border-radius: .5rem;
    }

    @media (hover) {
        .filter > .head:hover { background: var(--theme-bgd-accent); }
        .saved:hover { background: var(--theme-bgd-accent); }
    }

    .filter[active] .name { font-weight: 600; }

    .filter .value {
        color: var(--theme);
        font-size: .85rem;
        line-height: 1.35;
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        overflow: hidden;
        overflow-wrap: anywhere;
    }

    .filter .value .selection[not] { color: var(--orange-700, #c2410c); font-weight: 600; }

    .filter .act {
        flex-shrink: 0;
        display: grid;
        place-items: center;
        width: 1.7rem;
        height: 1.7rem;
        border-radius: 50%;
        color: var(--theme-text-accent);
    }

    .filter .act b-icon { --size: 1rem; }
    .filter .act.pin[on] { color: var(--theme); }

    .filter .hint {
        flex-shrink: 0;
        display: grid;
        place-items: center;
        padding: 0 .25rem;
        font-size: .8rem;
        font-variant-numeric: tabular-nums;
        color: var(--theme-text-accent);
        cursor: pointer;
    }

    .filter .hint b-icon { --size: 1rem; }
    .filter .head:not(:hover):not(:has(:focus-visible)) .hint { display: none; }
    @media (hover: none) { .filter .hint { display: none; } }

    @media (hover) {
        .act:hover { background: var(--theme-bgd-accent2); color: var(--theme-text); }
        /* (not display: none, so tab can land on it) */
        .head:not(:hover):not(:has(:focus-visible)) .pin:not([on]) { position: absolute; right: 2rem; opacity: 0; pointer-events: none; }
    }

    /* touch: on the filter that's open (and any that are pinned) */
    @media (hover: none) { .filter:not([open]) .pin:not([on]) { display: none; } }

    .chev { --size: 1.15rem; transition: transform 160ms; }
    .filter[open] .chev { transform: rotate(90deg); }

    /* open in place: its name is tinted and stays at the top while its values scroll by; nothing in the row moves */
    .filter[open] > .head {
        position: sticky;
        top: 0;
        z-index: 1;
        border-radius: 0;
        background: var(--theme-bgd); /* (values don't show in its corners) */
    }

    .filter[open] > .head::before {
        content: '';
        position: absolute;
        inset: 0;
        z-index: -1;
        border-radius: .5rem;
        background: var(--theme-bgd-accent);
    }

    .filter > .inline { padding: .25rem 0 .6rem; }

    /* changed, not applied yet */
    .dot {
        flex-shrink: 0;
        display: inline-block;
        width: .45rem;
        height: .45rem;
        border-radius: 50%;
        background: var(--orange, #f59e0b);
    }

    /* (phones; elsewhere the header has Cancel and Apply) */
    footer {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: .5rem;
        padding: .6rem .75rem;
        padding-bottom: calc(.6rem + env(safe-area-inset-bottom, 0px));
        border-top: solid 1px var(--theme-bgd-accent);
        background: var(--theme-bgd);
    }

    footer .apply { flex: 1; }
    .top .apply { margin: 0 .35rem 0 .15rem; }
    footer b-btn { --b-btn-height: 2.75rem; }

    b-list-filters-saved { display: none; }

    /*
        Saved filters, and history
    */
    .status {
        margin: .6rem .75rem .25rem;
        padding: .6rem .75rem;
        border-radius: .6rem;
        background: var(--theme-bgd-accent);
        font-size: .9rem;
        line-height: 1.4;
    }

    .status[active] { background: color-mix(in srgb, var(--theme) 14%, transparent); }
    .status[changed] { background: color-mix(in srgb, var(--orange, #f59e0b) 14%, transparent); }
    .status .btns { display: flex; flex-wrap: wrap; gap: .3rem; margin-top: .5rem; }

    .preset {
        display: flex;
        align-items: center;
        gap: .3rem;
        margin: 1px .4rem;
        padding-right: .25rem;
        border-radius: .5rem;
        min-height: var(--filter-row, 2.2rem);
    }

    .preset > .pick { flex: 1; min-width: 0; display: flex; align-items: center; padding: .4rem 0 .4rem .6rem; border-radius: .5rem; }
    .preset[active] { background: color-mix(in srgb, var(--theme) 14%, transparent); }
    .preset[active] .name { font-weight: 600; }
    .preset .name { display: flex; align-items: center; gap: .35rem; overflow-wrap: anywhere; }
    .preset > b-icon { --size: 1rem; color: var(--theme-text-accent); flex-shrink: 0; }
    .preset { position: relative; }
    .preset .handle { position: absolute; left: -.3rem; cursor: grab; }

    /* (over the end of the row, so names get the full width) */
    .preset .acts { display: flex; align-items: center; }

    @media (hover) {
        .preset .acts {
            position: absolute;
            right: .25rem;
            border-radius: 2em;
            background: var(--theme-bgd-accent);
        }
    }
    .preset.sortable-ghost { opacity: .4; }

    @media (hover) {
        .preset:not([active]):hover { background: var(--theme-bgd-accent); }
        .preset:not(:hover):not(:has(:focus-visible)) :is(.handle, .acts) { opacity: 0; }
    }

    .history .pair { margin-right: .6em; }
    .history .pair-label { color: var(--theme-text-accent); font-size: .85em; white-space: nowrap; }
    .history .sub { overflow: visible; }
`
