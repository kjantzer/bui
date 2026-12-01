/*
    # Badge

    A small, colored tag for statuses, counts, and categories. Replaces `b-label` with `filled`/`badge`/`outline`

    ```html-preview
    <b-flex left wrap>
        <b-badge>Default</b-badge>
        <b-badge color="red">Late</b-badge>
        <b-badge color="green" soft>Approved</b-badge>
        <b-badge color="blue" outline>Draft</b-badge>
        <b-badge color="red" pill>3</b-badge>
        <b-badge color="orange" soft icon="warning">Needs review</b-badge>
        <b-badge color="green" dot></b-badge>
    </b-flex>
    ```

    ### Attributes
    - `color` - text (default), black, theme, gray, white, red, pink, purple, deep-purple, indigo, blue, light-blue, cyan, teal, green, light-green, lime, yellow, amber, orange, deep-orange, brown
    - `soft` - tinted background with colored text
    - `outline` - colored border, no background
    - `pill` - fully rounded (counts)
    - `dot` - small circle, no text
    - `icon` - icon before the text
    - `xs`, `sm`, `lg` - size

    ### Custom colors
    Set `--b-badge-color` (and `--b-badge-text` for solid badges) for colors not in the list

    ```html
    <b-badge style="--b-badge-color: #6b4">Custom</b-badge>
    ```
*/
import { LitElement, html, css } from 'lit'

customElements.define('b-badge', class extends LitElement{

    static get properties(){return {
        color: {type: String, reflect: true},
        icon: {type: String}
    }}

    static get styles(){return css`
        :host {
            --_color: var(--b-badge-color, var(--theme-text, #222));
            /* soft/outline text: the color pushed toward the theme text so it stays readable in light and dark */
            --_tint-text: color-mix(in srgb, var(--_color) 60%, var(--theme-text, #222));

            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: .3em;
            vertical-align: middle;
            flex-shrink: 0; /* (keeps its size beside text that clips, ex: in a flex row) */
            box-sizing: border-box;
            height: 1.6em;
            min-width: 1.6em;
            padding: 0 .5em;
            border-radius: var(--b-badge-radius, .35em);

            font-size: var(--b-badge-font-size, .75rem);
            font-weight: 600;
            line-height: 1;
            letter-spacing: .01em;
            font-feature-settings: 'ss01', 'ss02', 'ss03';
            white-space: nowrap;
            user-select: none;
            -webkit-user-select: none;

            background: var(--_color);
            color: var(--b-badge-text, var(--theme-bgd, #fff));
        }

        :host([hidden]) { display: none !important; }

        :host([xs]) { --b-badge-font-size: .5625rem; height: 1.45em; padding: 0 .4em; }
        :host([xs][pill]) { padding: 0 .35em; }
        :host([sm]) { --b-badge-font-size: .6875rem; }
        :host([lg]) { --b-badge-font-size: .875rem; }

        :host([soft]) {
            background: color-mix(in srgb, var(--_color) 16%, transparent);
            color: var(--_tint-text);
        }

        :host([outline]) {
            background: none;
            box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--_color) 55%, transparent);
            color: var(--_tint-text);
        }

        :host([pill]) {
            border-radius: 1em;
            padding: 0 .45em;
        }

        :host([dot]) {
            height: .5rem;
            width: .5rem;
            min-width: 0;
            padding: 0;
            border-radius: 50%;
        }

        :host([dot][soft]), :host([dot][outline]) { background: var(--_color); box-shadow: none; }

        b-icon { font-size: .9em; }

        /* trims the font's extra space above/below so text sits optically centered (newer browsers) */
        .text { display: block; text-box: trim-both cap alphabetic; }

        :host([dot]) .text,
        :host([dot]) b-icon { display: none; }

        /* named colors; solid text defaults to theme bgd (white in light, dark in dark) for colors that lighten in dark mode */
        :host([color="text"]), :host([color="black"]) { --b-badge-color: var(--theme-text, #222); --b-badge-text: var(--theme-bgd, #fff); }
        :host([color="theme"]) { --b-badge-color: var(--theme); }
        :host([color="gray"]) { --b-badge-color: var(--gray); --b-badge-text: #222; }
        :host([color="white"]) { --b-badge-color: var(--theme-bgd, #fff); --b-badge-text: var(--theme-text, #222); }
        :host([color="red"]) { --b-badge-color: var(--red); --b-badge-text: #fff; }
        :host([color="pink"]) { --b-badge-color: var(--pink); --b-badge-text: #fff; }
        :host([color="purple"]) { --b-badge-color: var(--purple); --b-badge-text: #fff; }
        :host([color="deep-purple"]) { --b-badge-color: var(--deep-purple); }
        :host([color="indigo"]) { --b-badge-color: var(--indigo); --b-badge-text: #fff; }
        :host([color="blue"]) { --b-badge-color: var(--blue); --b-badge-text: #fff; }
        :host([color="light-blue"]) { --b-badge-color: var(--light-blue); --b-badge-text: #fff; }
        :host([color="cyan"]) { --b-badge-color: var(--cyan); --b-badge-text: #222; }
        :host([color="teal"]) { --b-badge-color: var(--teal); --b-badge-text: #fff; }
        :host([color="green"]) { --b-badge-color: var(--green); --b-badge-text: #fff; }
        :host([color="light-green"]) { --b-badge-color: var(--light-green); --b-badge-text: #222; }
        :host([color="lime"]) { --b-badge-color: var(--lime); --b-badge-text: #222; }
        :host([color="yellow"]) { --b-badge-color: var(--yellow); --b-badge-text: #222; }
        :host([color="amber"]) { --b-badge-color: var(--amber); --b-badge-text: #222; }
        :host([color="orange"]) { --b-badge-color: var(--orange); --b-badge-text: #222; }
        :host([color="deep-orange"]) { --b-badge-color: var(--deep-orange); --b-badge-text: #fff; }
        :host([color="brown"]) { --b-badge-color: var(--brown); --b-badge-text: #fff; }
    `}

    render(){return html`
        ${this.icon?html`<b-icon name=${this.icon}></b-icon>`:''}
        <span class="text"><slot></slot></span>
    `}
})

export default customElements.get('b-badge')
