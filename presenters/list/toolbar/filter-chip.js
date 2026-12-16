/*
    An active list filter in the toolbar: its label and what's picked (the first two, then "+3")

    Click to change it (emits `open-filter`; see ./filters-view.js), ✕ to clear it
    A pinned filter that isn't applied shows just its label (dashed)
    In a narrow list, an applied one shows just what's picked
*/
import { LitElement, html, css } from 'lit'
import {renderPicked} from './filter-view/selections'

const MAX_SHOWN = 2

customElements.define('b-list-filter-chip', class extends LitElement{

    static properties = {
        filter: {attribute: false}
    }

    static styles = css`
        :host {
            display: inline-flex;
            align-items: center;
            max-width: 22rem;
            min-height: 2.1em;
            border-radius: .6em;
            box-shadow: inset 0 0 0 1px rgba(var(--theme-text-rgb), .2);
            color: var(--theme-text);
            font-size: .9em;
            line-height: 1.2;
            cursor: pointer;
            user-select: none;
        }

        @media (hover) {
            :host(:hover) { background: var(--theme-bgd-accent); }
        }

        /* its page is open in the filters panel */
        :host([open]) {
            background: color-mix(in srgb, var(--theme) 12%, transparent);
            box-shadow: inset 0 0 0 1px var(--theme);
        }

        .text {
            padding: .35em .1em .35em .7em;
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .label { color: rgba(var(--theme-text-rgb), .6); margin-right: .25em; }
        .value { font-weight: 600; }
        .selection { font-weight: 400; }
        .selection[not] { font-weight: 600; color: var(--orange-700, #c2410c); }
        .more { color: var(--theme-text-accent); font-weight: 600; }

        .clear {
            flex-shrink: 0;
            display: grid;
            place-items: center;
            width: 1.6em;
            height: 1.6em;
            margin-right: .2em;
            border-radius: 50%;
            color: var(--theme-text-accent);
        }

        @media (hover) {
            .clear:hover {
                background: color-mix(in srgb, var(--theme-text) 12%, transparent);
                color: var(--theme-text);
            }
        }

        .clear b-icon {
            font-size: .8em;
        }

        /* pinned, not applied */
        :host([inactive]:not([open])) {
            box-shadow: none;
            outline: dashed 1px rgba(var(--theme-text-rgb), .25);
            outline-offset: -1px;
        }

        :host([inactive]) .text { padding-right: .7em; }
        :host([inactive]) .label { margin: 0; }

        /* narrow lists (only pinned ones show there): just what's picked, to fit more of them; a tap opens it, to clear it there */
        @container (max-width: 599px) {
            :host(:not([inactive])) .label, .clear { display: none; }
            .text { padding-right: .7em; }
        }
    `

    connectedCallback(){
        super.connectedCallback()
        this.refresh ||= ()=>this.requestUpdate()
        this.listenTo(this.filter)
    }

    disconnectedCallback(){
        super.disconnectedCallback()
        this.listenTo(null)
    }

    // (re-listen when given a different filter)
    willUpdate(changed){
        if( changed.has('filter') && this.isConnected )
            this.listenTo(this.filter)
    }

    listenTo(filter){
        if( this.__listening == filter ) return
        this.__listening?.off('change', this.refresh)
        this.__listening = filter
        filter?.on('change', this.refresh)
    }

    updated(){
        this.toggleAttribute('inactive', !this.filter.isActive)
    }

    render(){
        if( !this.filter.isActive ) return html`
            <span class="text" @click=${this.open}><span class="label">${this.filter.label}</span></span>
        `

        return html`
        <span class="text" title=${this.filter.label+': '+stripTags(this.filter.valueLabel)} @click=${this.open}>
            <span class="label">${this.filter.label}</span>
            <span class="value">${renderPicked(this.filter, {max: MAX_SHOWN})}</span>
        </span>
        <span class="clear" title="Clear" @click=${this.clear}><b-icon name="close"></b-icon></span>
    `}

    open(){
        this.dispatchEvent(new CustomEvent('open-filter', {bubbles: true, composed: true}))
    }

    clear(e){
        e.stopPropagation()
        this.filter.value = null
    }

})

function stripTags(s){
    return String(s ?? '').replace(/<[^>]+>/g, '')
}

export default customElements.get('b-list-filter-chip')
