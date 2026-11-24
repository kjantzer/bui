/*
    # Label

    > Prefer `b-badge` for new code. `b-label` maps its older attributes onto `b-badge`

    - `filled="color"` → `<b-badge color="color">`
    - `badge="color"` → `<b-badge color="color" pill>`
    - `outline="color"` → `<b-badge color="color" outline>`
    - `muted` → `soft`

    Without `filled`, `badge`, `outline`, or `dot` it renders as a plain uppercase, bold, subdued label
    (prefer `<b-text sm bold ucase muted>`). For a divider, use `b-text-divider`

    ### Style hooks
    - `--bgd`, `--color` - background and text color (set on the element)
    - `--b-label-color` - plain label text color
*/
import { html, css } from 'lit'
import Badge from './badge'

const COLOR_ALIASES = {
    'true': '',
    'purple': 'deep-purple'
}

export default class Label extends Badge {

    static get properties(){return Object.assign({}, super.properties, {
        'filled': {type: String, reflect: true},
        'badge': {type: String, reflect: true},
        'outline': {type: String, reflect: true}
    })}

    willUpdate(changed){
        super.willUpdate?.(changed)
        let color = this.filled ?? this.badge ?? this.outline
        this.color = COLOR_ALIASES[color] ?? color
    }

    static get styles(){return [super.styles, css`

        :host {
            /* only an override set on the element itself applies (blocks values inherited from ancestors) */
            --bgd: initial;
            --color: initial;
            --_color: var(--bgd, var(--b-badge-color, rgba(var(--theme-text-rgb, 0,0,0), .55)));
            color: var(--color, var(--b-badge-text, var(--theme-bgd, #fff)));
        }

        :host([xl]), :host([xxl]) { --b-badge-font-size: .875rem; }

        :host([badge]) {
            border-radius: 1em;
            padding: 0 .45em;
        }

        :host([xs][badge]) { padding: 0 .35em; }
        :host([dot][badge]) { padding: 0; border-radius: 50%; }

        :host([outline]),
        :host([muted]) {
            color: var(--color, var(--_tint-text));
        }

        :host([muted]) {
            background: color-mix(in srgb, var(--_color) 16%, transparent);
        }

        :host([dot][muted]) { background: var(--_color); }

        :host([color="orange-a700"]) { --b-badge-color: var(--orange-A700); --b-badge-text: #222; }
        :host([color="theme-gradient"]) { --b-badge-color: var(--theme); }
        :host([filled="theme-gradient"]:not([muted])),
        :host([badge="theme-gradient"]:not([muted])) { background: var(--theme-gradient); --b-badge-text: #fff; }

        :host([color="accent"]:not([outline]):not([muted])) {
            background: rgba(var(--theme-text-rgb, 0,0,0), .15);
            color: var(--theme-text, #222);
        }

        :host([color="clear"]) {
            background: transparent;
            box-shadow: none;
            color: inherit;
        }

        /* plain label */
        :host(:not([filled]):not([badge]):not([outline]):not([dot])) {
            height: auto;
            min-width: 0;
            padding: 0;
            border-radius: 0;
            background: none;
            box-shadow: none;
            font-size: 1rem;
            font-weight: bold;
            text-transform: uppercase;
            letter-spacing: normal;
            color: var(--b-label-color, rgba(var(--theme-text-rgb, 0,0,0), .33));
        }


        :host(:not([filled]):not([badge]):not([outline]):not([dot])) .text { text-box: normal; }

        :host(:not([filled]):not([badge]):not([outline]):not([dot])[xs]) { font-size: .6rem; }
        :host(:not([filled]):not([badge]):not([outline]):not([dot])[sm]) { font-size: .8rem; }
        :host(:not([filled]):not([badge]):not([outline]):not([dot])[lg]) { font-size: 1.2rem; }
        :host(:not([filled]):not([badge]):not([outline]):not([dot])[xl]) { font-size: 1.4rem; }
        :host(:not([filled]):not([badge]):not([outline]):not([dot])[xxl]) { font-size: 1.8rem; }

        :host([text]),
        :host(:not([filled]):not([badge]):not([outline]):not([dot])[text]) {
            font-weight: normal;
            text-transform: none;
        }

        ::slotted(*) {
            color: inherit;
        }
    `]}

    render(){return html`
        <span class="text"><slot>${this.renderLabel()}</slot></span>
    `}

    renderLabel(){ return '' }
}

customElements.define('b-label', Label)
