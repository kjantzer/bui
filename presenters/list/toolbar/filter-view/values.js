/*
    A filter's list of values (its `values`), in the filters panel

    - `page`: on a page of its own: a search when it's long, and what's picked listed first
*/
import { LitElement, html, css } from 'lit'
import styles from './styles'
import {listValues, picked, valOf, stateOf, setValue, pickOnly, renderValue, plain} from './selections'

const SEARCH_AT = 12
const MAX = 400 // rows shown before asking for a search

customElements.define('b-list-filter-values', class extends LitElement{

    static properties = {
        filter: {attribute: false},
        page: {type: Boolean, reflect: true},
        query: {type: String}
    }

    static styles = [styles, css`
        :host { display: block; }

        :host([page]) {
            display: flex;
            flex-direction: column;
            min-height: 0;
            flex: 1;
        }

        .search { margin: .6rem .75rem; flex-shrink: 0; }

        :host([page]) .values {
            flex: 1;
            min-height: 0;
            overflow: hidden auto;
            scrollbar-width: none;
            padding-bottom: .75rem;
        }

        :host([page]) .values:first-child { padding-top: .4rem; } /* (no search above) */

        :host([page]) .group:not(.picked) {
            position: sticky;
            top: 0;
            z-index: 1;
            background: var(--theme-bgd);
        }
    `]

    constructor(){
        super()
        this.query = ''
        this.onChange = ()=>this.requestUpdate()
    }

    connectedCallback(){
        super.connectedCallback()
        this.filter?.on('change', this.onChange)
    }

    disconnectedCallback(){
        super.disconnectedCallback()
        this.filter?.off('change', this.onChange)
    }

    willUpdate(changed){
        if( !changed.has('filter') ) return
        changed.get('filter')?.off('change', this.onChange)
        this.filter?.off('change', this.onChange)
        this.filter?.on('change', this.onChange)
        this.query = ''
    }

    render(){
        let list = listValues(this.filter)
        let values = list.filter(d=>d.type == 'value')
        let searchable = this.page && values.length > SEARCH_AT
        let q = this.query.trim().toLowerCase()

        if( q ) list = this.matches(list, q)

        // what's picked first (ones not in the list too, ex: no longer an option)
        let on = searchable && !q ? picked(this.filter).map(entry=>
            values.find(({v})=>v.val == valOf(entry))?.v || {label: String(entry?.label ?? valOf(entry)), val: valOf(entry),
                selections: entry?.selection ? ['Is', 'Not'] : null}
        ) : []

        let shown = list.slice(0, MAX)

        return html`
            ${searchable?html`
                <label class="search">
                    <b-icon name="search"></b-icon>
                    <input type="text" nav placeholder="Search ${values.length.toLocaleString()} values" .value=${this.query}
                        aria-label="Search ${this.filter.label}" @input=${e=>this.query = e.target.value} @keydown=${this.onSearchKey}>
                    ${this.query?html`<button class="erase" title="Clear search" @click=${this.clearSearch}><b-icon name="close"></b-icon></button>`:''}
                </label>
            `:''}
            <div class="values">
                ${on.length?html`
                    <div class="group picked">Picked</div>
                    ${on.map(v=>this.renderRow(v))}
                    ${shown[0]?.type == 'value' ? html`<div class="line"></div>` : ''}
                `:''}
                ${shown.map(d=>
                    d.type == 'group' ? html`<div class="group">${d.label}</div>`
                    : d.type == 'note' ? html`<div class="note">${d.label}</div>`
                    : d.type == 'line' ? html`<div class="line"></div>`
                    : this.renderRow(d.v)
                )}
                ${list.length > MAX ? html`<div class="note">Search to find ${(list.length - MAX).toLocaleString()} more</div>` : ''}
                ${!list.length ? html`<div class="empty">${q ? html`Nothing matches “${this.query}”` : 'No values'}</div>` : ''}
            </div>
        `
    }

    renderRow(v){
        return renderValue(v, stateOf(this.filter, v), {
            radio: !this.filter.isMulti,
            onPick: (v, selection, e)=>this.pick(()=>setValue(this.filter, v, selection), e),
            onOnly: this.filter.isMulti && ((v, e)=>this.pick(()=>pickOnly(this.filter, v), e))
        })
    }

    // values by name (or all of a group's, by its name), under their headings
    matches(list, q){
        let groups = [{items: []}]
        list.forEach(d=>{
            if( d.type == 'group' ) groups.push({heading: d, items: []})
            else if( d.type == 'value' ) groups.at(-1).items.push(d)
        })

        return groups.flatMap(({heading, items})=>{
            let all = heading && plain(heading).toLowerCase().includes(q)
            let found = all ? items : items.filter(({v})=>(plain(v)+' '+(typeof v.description == 'string' ? v.description : '')).toLowerCase().includes(q))
            return found.length ? [...(heading ? [heading] : []), ...found] : []
        })
    }

    // (keeps the row under the mouse where it is when "Picked" above it grows or shrinks)
    async pick(change, e){
        let scroller = this.page && this.renderRoot.querySelector('.values')
        let el = e?.currentTarget
        let top = el?.getBoundingClientRect().top

        change()
        this.requestUpdate()
        await this.updateComplete

        if( scroller && el?.isConnected ) scroller.scrollTop += el.getBoundingClientRect().top - top
    }

    clearSearch(){
        this.query = ''
        this.renderRoot.querySelector('.search input')?.focus()
    }

    // enter: picks the first match (as clicking its name does)
    onSearchKey(e){
        if( e.key == 'Escape' && this.query ){
            e.stopPropagation()
            e.preventDefault()
            this.query = ''
        }

        if( e.key == 'Enter' && this.query && !e.isComposing ){
            e.preventDefault()
            e.stopPropagation()
            let first = this.matches(listValues(this.filter), this.query.trim().toLowerCase()).find(d=>d.type == 'value')
            if( first ) this.pick(()=>pickOnly(this.filter, first.v))
            e.target.select()
        }
    }

})

export default customElements.get('b-list-filter-values')
