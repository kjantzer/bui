import { LitElement, html, css } from 'lit'
import {repeat} from 'lit/directives/repeat.js'
import device from '../../../util/device'
import './filter-saved-presets'
import Menu from '../../../presenters/menu'
import FiltersPanel, {PRESETS} from './filters-panel'
import './filter-chip'
import '../../../elements/sortable'

/*
    List filters in the toolbar

    - Filters btn (with how many are on, when there's no room for their chips): opens (or closes) the filters panel: beside the list, over it, or a sheet
      on phones (see ./filters-panel)
    - Saved Filters btn (desktop, when the list has saved presets): opens the panel to them
    - pinned filters first, always shown (even when not applied); drag to reorder, right-click to unpin
      (pinned per browser, see Filters.pinned; pin from the filters panel or by right-clicking a chip)
    - a chip for each other active filter (click to change it, ✕ to clear it)

    Keyboard: `f` opens the filters, `c` clears

    The chips show what's applied, not changes in the panel that aren't yet
*/
customElements.define('b-list-filters', class extends LitElement{

    static get properties(){return {
        panelOpen: {type: Boolean}
    }}

    constructor(){
        super()
        this.show = this.show.bind(this)
        this.hide = this.hide.bind(this)
        this.onFilterChange = this.onFilterChange.bind(this)
        this.onPanel = open=>{
            this.panelOpen = open
            this.requestUpdate() // (the chip for the filter it's on)
        }
        this.onPresetsSaved = ()=>this.presetsEl?.coll.fetchSync?.()
    }

    static get styles(){return css`
        :host {
            display: var(--b-list-filters-display, flex);
            gap: .25rem;
            align-items: center;
            flex-shrink: 0;
            position: relative;
        }

        /* active count, only when the chips don't fit (see below): a badge floating on the corner (the btn stays the same size) */
        .filters {
            position: relative;
            display: inline-flex;
            flex-shrink: 0;
        }

        .filters[hidden] { display: none; }

        .filters .count {
            position: absolute;
            top: .1em;
            right: .05em;
            display: none;
            place-items: center;
            min-width: 1.45em;
            height: 1.45em;
            padding: 0 .3em;
            border-radius: 1em;
            background: var(--theme);
            color: var(--theme-bgd);
            box-shadow: 0 0 0 2px var(--theme-bgd);
            font-size: .62em;
            font-weight: 700;
            line-height: 1;
            box-sizing: border-box;
            pointer-events: none;
        }

        b-list-filter-chip, [noshrink] {
            flex-shrink: 0;
        }


        .pins {
            display: flex;
            align-items: center;
            gap: .25rem;
            flex-shrink: 0;
        }

        .pins:empty {
            display: none;
        }

        .pins > .sortable-ghost {
            opacity: .4;
        }

        b-list-filters-saved {
            display: none;
        }

        .filters-btn[active],
        .presets-btn[active] {
            color: var(--theme);
        }

        /* small: the filters btn (and its count) and the pinned filters, which scroll sideways in the room there is
           (see ./index.js); the sheet shows the other active ones */
        @container (max-width: 599px) {
            :host {
                min-width: 0;
            }

            .pins:not(:empty) {
                flex: 0 1 auto;
                min-width: 0;
                overflow-x: auto;
                overscroll-behavior-x: contain;
                scrollbar-width: none;
                padding-right: .75rem;
                mask-image: linear-gradient(to left, transparent, #000 .75rem);
            }

            .pins::-webkit-scrollbar { display: none; }

            b-list-filter-chip:not([pin]),
            .presets-btn {
                display: none;
            }

            .filters .count { display: inline-grid; }
        }
    `}

    get pinnedFilters(){
        return this.filters.pinned.map(key=>this.filters.get(key)).filter(f=>f.attrs.show !== false)
    }

    // active filters that aren't pinned
    get activeFilters(){
        let pinned = this.filters.pinned
        return this.filters.map(f=>f).filter(f=>f.isActive && f.attrs.show !== false && !pinned.includes(f.key))
    }

    render(){return html`


        <span class="filters" ?hidden=${this.filters.size==0}>
            <b-btn icon="filter" clear lg pill class="filters-btn" ?active=${this.panelOpen}
                @click=${this.toggle} tooltip="Filters (f)"></b-btn>
            ${this.filters.length?html`<span class="count">${this.filters.length}</span>`:''}
        </span>

        ${this.renderPresetsBtn()}

        <span class="pins">
            ${repeat(this.pinnedFilters, filter=>filter.key, filter=>this.renderChip(filter, {pinned: true}))}
            ${this.pinnedFilters.length > 1 ? html`<b-sortable item="[pin]" touchDelay="300" @sort-changed=${this.onSortPins}></b-sortable>` : ''}
        </span>

        ${repeat(this.activeFilters, filter=>filter.key, filter=>this.renderChip(filter))}
    `}

    get hasPresets(){ return !device.isSmall && this.filters.size > 0 && this.filters.opts?.presets !== false }

    // (rendered hidden: loads the saved presets so the btn only shows when there are some)
    get presetsEl(){
        return this.renderRoot?.querySelector('b-list-filters-saved')
    }

    renderPresetsBtn(){
        if( !this.hasPresets ) return ''

        let coll = this.presetsEl?.coll
        let active = coll?.length && coll.findMatchesFilters(this.filters.value())
        let title = active ? `Saved Filters: ${active.get('name')}` : `Saved Filters (${coll?.length})`

        return html`
            <b-list-filters-saved hidden .filters=${this.filters}></b-list-filters-saved>
            ${coll?.length?html`
                <b-btn icon="filter_presets" clear lg pill class="presets-btn" ?active=${!!active}
                    tooltip=${title} @click=${()=>this.show({filter: PRESETS})}></b-btn>
            `:''}
        `
    }

    // re-render as the saved presets load / change
    updated(){
        this.toggleAttribute('pins', this.pinnedFilters.length > 0) // (the toolbar makes room for them)

        let el = this.presetsEl
        if( el && el != this.__presetsEl ){
            this.__presetsEl?.coll.off('update reset sync change', this.onFilterChange)
            this.__presetsEl = el
            el.coll.on('update reset sync change', this.onFilterChange)
        }
    }

    renderChip(filter, {pinned}={}){return html`
        <b-list-filter-chip .filter=${filter} ?pin=${pinned} ?open=${this.panelOpen && this.panel?.page == filter.key} @open-filter=${()=>this.show({filter: filter.key})}
            @contextmenu=${e=>this.chipMenu(e, filter)}></b-list-filter-chip>
    `}

    // (sortable reports indexes among the pinned chips)
    onSortPins(e){
        let {oldIndex, newIndex} = e.detail
        let keys = this.pinnedFilters.map(f=>f.key)
        let from = this.filters.pinned.indexOf(keys[oldIndex])
        let to = this.filters.pinned.indexOf(keys[newIndex])
        this.filters.movePin(from, to)
    }

    async chipMenu(e, filter){
        e.preventDefault()
        let pinned = this.filters.isPinned(filter.key)

        let selected = await new Menu([
            {label: pinned ? 'Unpin' : 'Pin to Toolbar', icon: 'push_pin', val: 'pin'},
            filter.isActive ? {label: 'Clear', icon: 'backspace', val: 'clear'} : null
        ].filter(d=>d)).popOver(e.currentTarget, {align: 'bottom-start'})

        if( selected?.val == 'pin' ) this.filters.togglePin(filter.key)
        if( selected?.val == 'clear' ) filter.value = null
    }

    get panel(){ return this.filters.__panel }

    show({filter}={}){
        FiltersPanel.open(this.filters, this.$$('.filters-btn') || this, {filter})
    }

    hide(){
        if( this.panel?.isOpen ) this.panel.close()
    }

    toggle(){
        this.panel?.isOpen && !this.panel.hidden ? this.hide() : this.show()
    }

    // (the list has its size and filters by then)
    firstUpdated(){
        requestAnimationFrame(()=>{
            if( this.isConnected ) FiltersPanel.restore(this.filters, this.$$('.filters-btn') || this)
        })
    }

    connectedCallback(){
        super.connectedCallback()

        if( this.filters ){
            this.filters.on('show', this.show)
            this.filters.on('hide', this.hide)
            this.filters.on('change', this.onFilterChange)
            this.filters.on('reset', this.onFilterChange)
            this.filters.on('pinned', this.onFilterChange)
            this.filters.on('use', this.onFilterChange)
            this.filters.on('panel', this.onPanel)
            this.filters.on('presets-saved', this.onPresetsSaved)
        }
        
    }

    disconnectedCallback(){
        super.disconnectedCallback()
        
        if( this.filters ){
            this.filters.off('show', this.show)
            this.filters.off('hide', this.hide)
            this.filters.off('change', this.onFilterChange)
            this.filters.off('reset', this.onFilterChange)
            this.filters.off('pinned', this.onFilterChange)
            this.filters.off('use', this.onFilterChange)
            this.filters.off('panel', this.onPanel)
            this.filters.off('presets-saved', this.onPresetsSaved)
        }
    }

    onFilterChange(){
        this.requestUpdate()
    }

})

export default customElements.get('b-list-filters')
