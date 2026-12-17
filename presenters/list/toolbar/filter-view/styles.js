/*
    Rows, search box, and chips shared by the filters panel and its views
*/
import {css} from 'lit'

export default css`
    * { box-sizing: border-box; }

    button {
        all: unset;
        box-sizing: border-box;
        cursor: pointer;
        -webkit-tap-highlight-color: transparent;
    }

    button:focus-visible {
        outline: solid 2px color-mix(in srgb, var(--theme) 60%, transparent);
        outline-offset: -2px;
    }

    [hidden] { display: none !important; }

    .search {
        display: flex;
        align-items: center;
        gap: .45rem;
        height: 2.2rem;
        padding: 0 .4rem 0 .75rem;
        border-radius: 2em;
        background: var(--theme-bgd-accent);
        color: var(--theme-text-accent);
    }

    .search:focus-within {
        box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--theme) 55%, transparent);
    }

    .search b-icon { flex-shrink: 0; }

    .search input {
        flex: 1;
        min-width: 0;
        border: none;
        outline: none;
        background: none;
        font: inherit;
        font-size: .95rem;
        color: var(--theme-text);
    }

    .search input::placeholder { color: var(--theme-text-accent); }

    .search .erase {
        flex-shrink: 0;
        display: grid;
        place-items: center;
        width: 1.6rem;
        height: 1.6rem;
        border-radius: 50%;
    }

    /* a value: [box] name / details, then "not" */
    .row {
        position: relative;
        display: flex;
        align-items: center;
        gap: .25rem;
        margin: 1px .4rem;
        border-radius: .5rem;
        min-width: 0;
    }

    .row > .main {
        flex: 1;
        min-width: 0;
        min-height: var(--filter-row, 2rem);
        display: flex;
        align-items: center;
        gap: .6rem;
        padding: .25rem .6rem;
        border-radius: .5rem;
    }

    @media (hover) {
        .row:hover { background: var(--theme-bgd-accent); }
    }

    /* the checkbox's click area: the row's full height, from its edge to the name */
    .check {
        flex-shrink: 0;
        align-self: stretch;
        display: grid;
        place-items: center;
        margin: -.25rem -.6rem;
        padding: 0 .6rem;
    }

    @media (hover) {
        .check[adds]:hover .box:not([on], [not]) {
            border-color: var(--theme);
            background: color-mix(in srgb, var(--theme) 16%, transparent);
        }
    }

    .box {
        flex-shrink: 0;
        display: grid;
        place-items: center;
        width: 1.1rem;
        height: 1.1rem;
        border-radius: 4px;
        border: solid 1.5px rgba(var(--theme-text-rgb), .35);
        color: white;
    }

    .box[radio] { border-radius: 50%; }
    .box b-icon { --size: .85rem; visibility: hidden; }

    .box[on] {
        border-color: var(--theme);
        background: var(--theme);
    }

    .box[on] b-icon { visibility: visible; }

    /* a minus: left out */
    .box[not] {
        border-color: var(--orange-700, #c2410c);
        background: var(--orange-700, #c2410c);
    }

    .box[not]::after {
        content: '';
        width: .55rem;
        height: 2px;
        border-radius: 1px;
        background: white;
    }

    .text {
        flex: 1;
        min-width: 0;
        display: grid;
        line-height: 1.3;
    }

    /* (clicks are for the row, not a link or card in its label) */
    .label, .sub {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        pointer-events: none;
    }

    .sub {
        font-size: .8rem;
        text-wrap: balance;
        color: var(--theme-text-accent);
    }

    .row > .not {
        flex-shrink: 0;
        padding: .15rem .55rem;
        margin-right: .35rem;
        border-radius: 1em;
        font-size: .8rem;
        line-height: 1.3;
        color: var(--theme-text-accent);
        box-shadow: inset 0 0 0 1px rgba(var(--theme-text-rgb), .2);
    }

    .row > .not[on] {
        background: var(--orange-700, #c2410c);
        box-shadow: none;
        color: white;
        font-weight: 600;
    }

    @media (hover) {
        /* over the end of the name, so nothing moves when it shows */
        .row > .not:not([on]) {
            --row-bgd: linear-gradient(var(--theme-bgd-accent), var(--theme-bgd-accent)), var(--theme-bgd);
            position: absolute;
            right: 0;
            top: 50%;
            transform: translateY(-50%);
            box-shadow: none;
        }

        /* (the name fades out under it) */
        .row > .not:not([on])::before {
            content: '';
            position: absolute;
            z-index: -1;
            inset: -.2rem -.35rem -.2rem -1.25rem;
            background: var(--row-bgd);
            -webkit-mask: linear-gradient(to right, transparent, black 1.1rem);
            mask: linear-gradient(to right, transparent, black 1.1rem);
            pointer-events: none;
        }

        .row > .not:not([on])::after {
            content: '';
            position: absolute;
            z-index: -1;
            inset: 0;
            border-radius: 1em;
            box-shadow: inset 0 0 0 1px rgba(var(--theme-text-rgb), .2);
        }

        .row:not(:hover):not(:has(:focus-visible)) > .not:not([on]) { opacity: 0; pointer-events: none; }
        .row > .not:not([on]):hover { color: var(--theme-text); }
        .row > .not:not([on]):hover::after { background: var(--theme-bgd-accent2); }
    }

    /* three or more ways to pick a value */
    .segments {
        display: flex;
        flex-wrap: wrap;
        gap: .25rem;
        margin: 0 1rem .4rem 2.7rem;
    }

    .segments button,
    .chip {
        padding: .2rem .65rem;
        border-radius: 1em;
        font-size: .85rem;
        line-height: 1.35;
        box-shadow: inset 0 0 0 1px rgba(var(--theme-text-rgb), .2);
    }

    .segments button[on],
    .chip[on] {
        background: color-mix(in srgb, var(--theme) 16%, transparent);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--theme) 55%, transparent);
        font-weight: 600;
    }

    @media (hover) {
        .segments button:not([on]):hover,
        .chip:not([on]):hover { background: var(--theme-bgd-accent); }
    }

    .group {
        padding: .75rem 1rem .3rem;
        font-size: .8rem;
        font-weight: 600;
        color: var(--theme-text-accent);
    }

    .group::first-letter { text-transform: uppercase; }

    .note {
        padding: .4rem 1rem;
        font-size: .85rem;
        line-height: 1.4;
        color: var(--theme-text-accent);
    }

    .line {
        height: 1px;
        margin: .35rem 1rem;
        background: var(--theme-bgd-accent);
    }

    .empty {
        padding: 1.25rem 1rem;
        text-align: center;
        color: var(--theme-text-accent);
    }

    mark {
        background: color-mix(in srgb, var(--theme) 22%, transparent);
        color: inherit;
        border-radius: 3px;
    }
`
