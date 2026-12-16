/*
    List filters panel: every filter in one place

    Where it shows:
    - `float`: over the list, under the filters btn
    - `dock`: beside the list (under its toolbar, left of any `sidebar:left`), for lists where the person chose "Pin as
      Sidebar" (remembered per list in this browser) and there's room for it; stays open while they work
    - `sheet`: a bottom sheet on phones and touch-only tablets

    Changes are made to a draft (see `createDraft` in ../../data/filters.js), so the list stays as it is until Apply
    (or closing it). Cancel puts them back (and leaves it open).

    Short filters (INLINE_MAX) and typed ones open in place; everything else slides to a page of its own.
    - `values`: ../filter-view/values.js
    - `view` (date, input, slider, search): its custom view (../filter-view), which sets `filter.value` as it's used

    Filter options for it:
    - `group`: heading it's listed under; with none set, they're one list
    - `show: false`: not listed

    `options: {groups: ['Event', ...]}` sets the headings' order (else the order they first appear)

    ```js
    FiltersPanel.open(filters, btn, {filter: 'type'})
    ```
*/
import { LitElement, html } from 'lit'
import Menu from '../../../menu'
import Popover from '../../../popover'
import Panel from '../../../panel'
import Dialog from '../../../dialog'
import device from '../../../../util/device'
import '../filter-saved-presets'
import '../filter-view/values'
import rowStyles from '../filter-view/styles'
import {listValues, stateOf, setValue, renderPicked, renderValue, isUnset, plain, highlight} from '../filter-view/selections'
import styles from './styles'
import Saved, {PRESETS, HISTORY} from './saved'

export {PRESETS}

const isOwnPage = key=>[PRESETS, HISTORY].includes(key) // (not a filter's)

const DOCK_MIN_WIDTH = 820 // px the list needs
const FEW_FILTERS = 5 // (fewer aren't searched or grouped)

// the list's width, without its own left sidebar (ex: print orders' inventory)
// (measured by the column, since what's slotted can also be laid over the list, ex: an uploader)
const roomFor = list=>{
    let dock = list.filtersDock
    return list.offsetWidth - ((dock?.parentElement.offsetWidth || 0) - (dock?.offsetWidth || 0))
}

const INLINE_MAX = 8 // values that fit in place
const MATCHES = 40
const EDGE = 24 // px from the sheet's left edge where a swipe goes back

const openKey = filters=>`b-list:${filters.key}:filters:open`
const sidebarKey = filters=>`b-list:${filters.key}:filters:sidebar`
const expandedKey = filters=>`b-list:${filters.key}:filters:expanded`
const AUTO_COLLAPSE_KEY = 'b-list:filters:auto-collapse' // (every list)
const visible = filters=>filters.map(f=>f).filter(f=>f.attrs.show !== false)

export default class FiltersPanel extends Saved(LitElement) {

    static properties = {
        mode: {type: String, reflect: true},
        query: {type: String},
        page: {type: String}, // key of the filter (or PRESETS, HISTORY) on its own page
        loading: {type: String}, // key of the filter whose values are loading
        hinted: {type: String} // key of the filter being pointed at (see `renderHint`)
    }

    static styles = [rowStyles, styles]

    static canDock(filters){
        let list = filters.list
        return !device.isSmall && !!list?.filtersDock && roomFor(list) >= DOCK_MIN_WIDTH
    }

    // chosen to show beside the list
    static isSidebar(filters){
        try{ if( filters.key ) return !!localStorage.getItem(sidebarKey(filters)) }catch(err){}
        return !!filters.__sidebar
    }

    // filters opened in place are closed again the next time the panel opens
    static get autoCollapse(){
        try{ return !!localStorage.getItem(AUTO_COLLAPSE_KEY) }catch(err){ return false }
    }

    static set autoCollapse(on){
        try{ on ? localStorage.setItem(AUTO_COLLAPSE_KEY, '1') : localStorage.removeItem(AUTO_COLLAPSE_KEY) }catch(err){}
    }

    // opens (or goes to a filter in) the filters for a list; `filter`: key of a filter to show, on its own page
    // (even one that opens in place in the list of filters, so a chip always lands on the same thing)
    static open(filters, target, {filter, focus=true}={}){
        let el = filters.__panel || (filters.__panel = new FiltersPanel())
        el.source = filters
        el.target = target

        // (docked, but there's no longer room for it: show it over the list)
        let wasOpen = el.isOpen && !el.hidden
        if( !wasOpen ){
            el.hidden = false
            el.query = ''
            el.page = null
            el.expanded = FiltersPanel.autoCollapse ? new Set() : el.savedExpanded
            el.draft.syncFromSource()
            el.place()
        }

        let shown = visible(filters)
        if( filter && (shown.length > 1 || filter == PRESETS) ) el.openPage(filter)
        else if( filter ) el.goTo(filter) // (its only filter: nothing to go back to)
        else if( !wasOpen && shown.length == 1 && el.isInline(el.draft.get(shown[0].key)) ) el.goTo(shown[0].key)
        else if( focus ) el.focusSearch()

        return el
    }

    // docked again if it was left open last time (ex: when the list loads)
    static restore(filters, target){
        let open
        try{ open = filters.key && localStorage.getItem(openKey(filters)) }catch(err){}
        if( open && FiltersPanel.isSidebar(filters) && FiltersPanel.canDock(filters) && !filters.__panel?.isOpen )
            FiltersPanel.open(filters, target, {focus: false})
    }

    constructor(){
        super()
        this.query = ''
        this.page = null
        this.expanded = new Set()
        this.onChange = ()=>this.requestUpdate()
        this.onSourceChange = ()=>{
            this.draft.syncFromSource()
            this.requestUpdate()
        }
        this.onResize = this.onResize.bind(this)
        this.addEventListener('keydown', this.onKeydown)
        this.addEventListener('filter-enter', ()=>this.apply())
        this.addEventListener('touchstart', this.onTouchStart.bind(this), {passive: false})
        this.addEventListener('touchmove', this.onTouchMove.bind(this), {passive: false})
        this.addEventListener('touchend', this.onTouchEnd.bind(this))
        this.addEventListener('touchcancel', this.onTouchEnd.bind(this))
    }

    // the applied filters
    set source(filters){
        if( filters == this.__source ) return
        this.__source = filters
        this.draft = filters.createDraft()
        this.draft.on('change', this.onChange)
        ;['change', 'reset', 'use', 'pinned'].forEach(e=>filters.on(e, this.onSourceChange))
    }

    get source(){ return this.__source }

    get filters(){ return visible(this.draft) }

    get changeCount(){ return Object.keys(this.draft.changes).length }

    /*
        Where it shows
    */
    place(){
        let touch = device.isSmall || device.isTouchOnly
        this.mode = FiltersPanel.isSidebar(this.source) && FiltersPanel.canDock(this.source) ? 'dock' : touch ? 'sheet' : 'float'
        this.isOpen = true
        this.style.maxHeight = '' // (left from when it was in a popover)

        if( this.mode == 'dock' ){
            this.source.list.filtersDock.appendChild(this)
            this.remember(true)
        }

        if( this.mode == 'sheet' )
            new Panel(this, {
                title: 'Filters',
                anchor: 'bottom',
                animation: 'rise',
                width: device.isSmall ? '100%' : 'min(560px, 100%)',
                height: '88%',
                onClose: ()=>this.didClose()
            }).open()

        if( this.mode == 'float' )
            this.popOver = new Popover(this.target, this, {
                align: 'bottom-start',
                overflowBoundry: 'window',
                // (clicking one of the list's filter chips goes to that filter, see ../filters-view.js)
                keepOpenFor: path=>path.some(node=>node.localName == 'b-list-filter-chip' && node.filter?.parent == this.source),
                onClose: ()=>this.didClose()
            })

        this.source.emit('panel', true)
    }

    // beside the list, or over it; moved as it is, so changes not applied yet are kept
    setSidebar(on){
        this.source.__sidebar = on // (a list without a key isn't remembered)
        try{
            if( this.source.key )
                on ? localStorage.setItem(sidebarKey(this.source), '1') : localStorage.removeItem(sidebarKey(this.source))
        }catch(err){}

        this.remember(false)
        this.moving = true
        if( this.mode == 'dock' ) this.remove()
        else if( this.mode == 'sheet' ) this.panel?.close()
        else this.popOver?.close()
        this.moving = false

        this.hidden = false
        this.place()
    }

    // (docked) hidden while the list is too narrow for it; it can be opened over the list instead
    onResize(){
        if( this.mode != 'dock' || !this.isOpen ) return
        let width = this.source.list?.offsetWidth && roomFor(this.source.list)
        let hidden = width ? width < DOCK_MIN_WIDTH - 60 : this.hidden
        if( hidden == this.hidden ) return
        this.hidden = hidden
        this.source.emit('panel', !hidden)
    }

    remember(open){
        try{
            if( !this.source.key ) return
            open ? localStorage.setItem(openKey(this.source), '1') : localStorage.removeItem(openKey(this.source))
        }catch(err){}
    }

    close(){
        if( this.mode == 'dock' ){
            this.remember(false)
            this.remove()
            this.didClose()
        }
        else if( this.mode == 'sheet' ) this.panel?.close()
        else this.popOver?._close()
    }

    // closing applies the changes
    didClose(){
        if( this.moving ) return
        this.isOpen = false
        this.draft.applyToSource()
        this.source.emit('panel', false)
    }

    apply({keepOpen}={}){
        this.draft.applyToSource()
        keepOpen ? this.requestUpdate() : this.close()
    }

    cancel(){
        this.draft.revert()
        this.requestUpdate()
    }

    connectedCallback(){
        super.connectedCallback()
        this.resizeObserver ||= new ResizeObserver(this.onResize)
        if( this.mode == 'dock' ) this.resizeObserver.observe(this.source.list)
    }

    disconnectedCallback(){
        super.disconnectedCallback()
        this.resizeObserver?.disconnect()
    }

    /*
        Filters
    */

    // short enough to open in place
    isInline(filter){
        if( !filter ) return false
        if( filter.isCustomView ) return ['input', 'slider'].includes(filter.attrs.view)
        try{
            let count = listValues(filter).filter(d=>d.type == 'value').length
            return !filter.attrs.onFirstLoad && count > 0 && count <= INLINE_MAX
        }catch(err){ return false }
    }

    // what opening a filter gives, beside its pin while it's pointed at: how many values to pick from, or an icon for
    // looking one up, dates, or typing one in
    renderHint(filter){
        let hint = (icon, title)=>html`<span class="hint" @click=${()=>this.clickFilter(filter)} title=${title}><b-icon name=${icon}></b-icon></span>`
        let {view, viewOpts} = filter.attrs

        if( view == 'date' ) return hint('date_range', 'Dates')
        if( view == 'search' ) return viewOpts?.url ? hint('search', 'Search') : hint('keyboard', 'Type a value')
        if( view == 'input' ) return hint('keyboard', 'Type a value')
        if( view ) return ''

        let count = 0
        try{ count = listValues(filter).filter(d=>d.type == 'value' && !isUnset(d.v.val)).length }catch(err){}
        return count ? html`<span class="hint" @click=${()=>this.clickFilter(filter)} title="${count.toLocaleString()} ${count == 1 ? 'value' : 'values'}">${count.toLocaleString()}</span>` : ''
    }

    // (values fetched the first time are now, to count them; they're also there sooner when it's opened)
    async showHint(filter){
        this.hinted = filter.key
        let fn = filter.attrs.onFirstLoad
        if( !fn || device.isTouchOnly || (this.__hintLoaded ||= new Set()).has(filter.key) ) return
        this.__hintLoaded.add(filter.key)
        try{ await fn.call(this.source.list, filter) }catch(err){ return this.__hintLoaded.delete(filter.key) }
        this.requestUpdate()
    }

    // shows a filter's options: in place, or its page
    async goTo(key){
        this.query = ''
        if( key == PRESETS ) return this.openPage(PRESETS)

        let filter = this.draft.get(key)
        if( !filter ) return
        if( !this.isInline(filter) ) return this.openPage(key)

        this.page = null
        this.setExpanded(key, true)
        await this.updateComplete
        let el = this.filterEl(key)
        this.reveal(el)
        this.focusFirst(el?.querySelector('.inline'))
    }

    // scrolls (only the list of filters) just enough to show all of a filter, or its top when it's taller
    reveal(el){
        let scroller = el?.closest('.scroll')
        if( !scroller ) return
        let view = scroller.getBoundingClientRect()
        let {top, bottom} = el.getBoundingClientRect()
        let gap = 8
        let by = 0
        if( bottom + gap > view.bottom ) by = Math.min(bottom + gap - view.bottom, top - gap - view.top)
        else if( top - gap < view.top ) by = top - gap - view.top
        if( by ) scroller.scrollBy({top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'})
    }

    // closes a filter; when its values had scrolled up under its name, the name stays where it is
    async collapse(key){
        this.setExpanded(key, false)
        await this.updateComplete
        let el = this.filterEl(key)
        let scroller = el?.closest('.scroll')
        let above = scroller ? scroller.getBoundingClientRect().top - el.getBoundingClientRect().top : 0
        if( above > 0 ) scroller.scrollTop -= above
    }

    // filters open in place stay open until they're closed again (per list and browser)
    // (or, with "Auto Collapse" on, until the panel opens again)
    setExpanded(key, open){
        open ? this.expanded.add(key) : this.expanded.delete(key)
        this.saveExpanded()
    }

    collapseAll(){
        this.expanded.clear()
        this.saveExpanded()
    }

    saveExpanded(){
        this.requestUpdate()
        try{
            if( !this.source.key ) return
            if( this.expanded.size ) localStorage.setItem(expandedKey(this.source), JSON.stringify([...this.expanded]))
            else localStorage.removeItem(expandedKey(this.source))
        }catch(err){}
    }

    get savedExpanded(){
        try{
            let keys = this.source.key && JSON.parse(localStorage.getItem(expandedKey(this.source)))
            return new Set(Array.isArray(keys) ? keys : [])
        }catch(err){ return new Set() }
    }

    filterEl(key){
        return [...this.renderRoot.querySelectorAll('.filter')].find(el=>el.getAttribute('key') == key)
    }

    async openPage(key){
        if( !isOwnPage(key) && !this.draft.get(key) ) return
        this.query = ''
        this.page = this.lastPage = key
        await this.load(this.draft.get(key))
        await this.updateComplete
        this.focusFirst(this.renderRoot.querySelector('.page-body'))
    }

    async back(){
        let key = this.page
        this.page = null
        await this.updateComplete
        let el = isOwnPage(key) ? this.renderRoot.querySelector(`.saved[page="${key}"]`) : this.filterEl(key)?.querySelector('.open')
        el?.focus({preventScroll: true})
    }

    // (values that are fetched the first time)
    async load(filter){
        let fn = filter?.attrs.onFirstLoad
        if( !fn ) return
        this.loading = filter.key
        try{ await fn.call(this.source.list, filter) }
        catch(err){ console.error(err) }
        finally{ if( this.loading == filter.key ) this.loading = null }
    }

    clickFilter(filter){
        if( !this.isInline(filter) ) return this.openPage(filter.key)
        if( this.expanded.has(filter.key) ) this.collapse(filter.key)
        else this.goTo(filter.key)
    }

    clearAll(){ this.draft.reset() }

    togglePin(filter){ this.source.togglePin(filter.key) }

    async filterMenu(e, filter){
        e.preventDefault()
        let selected = await new Menu([
            {label: this.source.isPinned(filter.key) ? 'Unpin from Toolbar' : 'Pin to Toolbar', icon: 'push_pin', val: 'pin'},
            filter.isActive ? {label: 'Clear', icon: 'backspace', val: 'clear'} : null
        ].filter(d=>d)).popOver(e.currentTarget, {align: 'bottom-start'})

        if( selected?.val == 'pin' ) this.togglePin(filter)
        if( selected?.val == 'clear' ) filter.value = null
    }

    /*
        Render
    */
    render(){
        if( !this.draft ) return ''
        let count = this.changeCount
        let sheet = this.mode == 'sheet'
        let applyLabel = 'Apply '+count+(count == 1 ? ' Change' : ' Changes')
        let page = this.page || this.lastPage // (still there while it slides away)

        this.toggleAttribute('paged', !!this.page)

        return html`
            <header class="top">
                <b-text class="title" display>Filters</b-text>
                ${this.draft.length && !this.page ? html`<b-btn clear pill sm @click=${this.clearAll}>Clear All</b-btn>`:''}
                ${count && !sheet ? html`
                    <b-btn clear pill sm class="cancel" title="Put the filters back" @click=${this.cancel}>Cancel</b-btn>
                    <b-btn pill sm color="theme" class="apply" title=${applyLabel} @click=${()=>this.apply()}>Apply ${count}</b-btn>
                `:html`
                    <b-btn clear pill icon="more_horiz" title="More" class="menu" @click=${this.moreMenu}></b-btn>
                    ${sheet?'':html`<b-btn clear pill icon="close" title="Close" @click=${this.close}></b-btn>`}
                `}
                <input type="file" accept=".bui" hidden @change=${this.importFilters}>
            </header>

            <div class="stack" ?paged=${!!this.page}>
                <section class="main" ?inert=${!!this.page}>
                    ${this.filters.length >= FEW_FILTERS ? html`
                        <label class="search find">
                            <b-icon name="search"></b-icon>
                            <input type="text" nav class="find-input" placeholder="Find a filter or value" aria-label="Find a filter or value"
                                .value=${this.query} @input=${this.onSearchInput} @keydown=${this.onSearchKey}>
                            ${this.query?html`<button class="erase" title="Clear search" @click=${()=>{ this.query = ''; this.focusSearch() }}>
                                <b-icon name="close"></b-icon></button>`:''}
                        </label>
                    `:''}
                    <div class="scroll">
                        ${this.query.trim() ? this.renderSearch() : html`${this.renderSavedRow()}${this.renderGroups()}`}
                    </div>
                </section>
                <section class="page" ?inert=${!this.page}>${page ? this.renderPage(page) : ''}</section>
            </div>

            ${sheet ? html`
                <footer>
                    ${count?html`<b-btn clear pill @click=${this.cancel}>Cancel</b-btn>`:''}
                    <b-btn pill color="theme" class="apply" @click=${()=>this.apply()}>
                        ${count ? applyLabel : 'Done'}
                    </b-btn>
                </footer>
            `:''}

            ${this.hasPresets?html`<b-list-filters-saved hidden .filters=${this.draft}></b-list-filters-saved>`:''}
        `
    }

    // what's applied first, then by group (a filter doesn't move while it's being changed, only once applied)
    get groups(){
        let filters = this.filters
        if( filters.length < FEW_FILTERS ) return [['', filters]]

        let on = filters.filter(f=>this.source.get(f.key)?.isActive)
        let set = this.source.opts?.groups || [] // names, or {name: [filter keys]}
        let names = Array.isArray(set) ? set : Object.keys(set)
        let groupOf = filter=>filter.attrs.group || (names != set && names.find(name=>set[name].includes(filter.key)))
        let grouped = filters.some(groupOf)
        let groups = new Map([['On now', on], ...names.map(name=>[name, []])])

        filters.forEach(filter=>{
            if( on.includes(filter) ) return
            let name = groupOf(filter) || (grouped ? 'Other' : 'Filters')
            if( !groups.has(name) ) groups.set(name, [])
            groups.get(name).push(filter)
        })

        // (in the order they're listed)
        if( names != set ) names.forEach(name=>groups.get(name).sort((a, b)=>set[name].indexOf(a.key) - set[name].indexOf(b.key)))

        let shown = [...groups].filter(([name, filters])=>filters.length)
        return shown.length == 1 && !grouped ? [['', shown[0][1]]] : shown
    }

    renderGroups(){
        return this.groups.map(([name, filters])=>html`
            <section>
                ${name?html`<div class="group">${name}</div>`:''}
                ${filters.map(f=>this.renderFilter(f))}
            </section>
        `)
    }

    renderFilter(filter, {label}={}){
        let active = filter.isActive
        let inline = this.isInline(filter)
        let open = inline && this.expanded.has(filter.key)
        let pinned = this.source.isPinned(filter.key)

        return html`
            <div class="filter" key=${filter.key} ?active=${active} ?open=${open}>
                <div class="head" @contextmenu=${e=>this.filterMenu(e, filter)}
                    @mouseenter=${()=>this.showHint(filter)} @focusin=${()=>this.showHint(filter)}>
                    <button class="open" nav aria-expanded=${open?'true':'false'} @click=${()=>this.clickFilter(filter)}>
                        <span class="text">
                            <span class="name">${label || filter.label}</span>
                            ${active && !open ? html`<span class="value">${renderPicked(filter)}</span>`:''}
                        </span>
                        ${filter.key in this.draft.changes ? html`<span class="dot" title="Not applied yet"></span>` : ''}
                    </button>
                    ${this.hinted == filter.key ? this.renderHint(filter) : ''}
                    <button class="act pin" ?on=${pinned} title=${pinned ? 'Unpin from toolbar' : 'Pin to toolbar (always shown)'}
                        @click=${()=>this.togglePin(filter)}><b-icon name="push_pin"></b-icon></button>
                    ${active?html`<button class="act" title="Clear ${filter.label}" @click=${()=>filter.value = null}><b-icon name="close"></b-icon></button>`:''}
                    <b-icon name="chevron_right" class="chev" @click=${()=>this.clickFilter(filter)}></b-icon>
                </div>
                ${open?html`<div class="inline">${this.viewIn('inline', filter) ? this.renderFilterView(filter) : ''}</div>`:''}
            </div>
        `
    }

    renderPage(key){
        let filter = this.draft.get(key)
        if( !isOwnPage(key) && !filter ) return ''

        return html`
            <header>
                <button class="back" title="Back to all filters" @click=${this.back}>
                    <b-icon name="chevron_left"></b-icon>
                    <b-text semibold clip>${filter ? filter.label : key == HISTORY ? 'History' : 'Saved'}</b-text>
                </button>
                ${filter?html`
                    ${filter.isActive?html`<b-btn clear pill sm @click=${()=>filter.value = null}>Clear</b-btn>`:''}
                    <b-btn clear pill icon="push_pin" ?active=${this.source.isPinned(key)}
                        title=${this.source.isPinned(key) ? 'Unpin from toolbar' : 'Pin to toolbar (always shown)'}
                        @click=${()=>this.togglePin(filter)}></b-btn>
                `:''}
                ${key == HISTORY && this.source.history.size ? html`<b-btn clear pill sm @click=${this.clearHistory}>Clear</b-btn>`:''}
            </header>
            <div class="page-body" tabindex="-1">
                ${key == HISTORY ? this.renderHistory()
                : !filter ? this.renderSavedPage()
                : this.loading == key ? html`<div class="empty"><b-spinner></b-spinner></div>`
                : this.viewIn('page', filter) ? this.renderFilterView(filter, {page: true}) : ''}
            </div>
        `
    }

    // a custom view is one element, so when its filter is open in place too, only one of them has it at a time
    viewIn(place, filter){
        if( !filter.isCustomView || !this.isInline(filter) || !this.expanded.has(filter.key) ) return true
        return (place == 'page') == (this.page == filter.key)
    }

    renderFilterView(filter, {page=false}={}){
        if( filter.isCustomView )
            return filter.customView || html`<div class="empty">Unsupported filter view</div>`
        return html`<b-list-filter-values .filter=${filter} ?page=${page}></b-list-filter-values>`
    }

    /*
        Search: filters by name, their values (ex: "ware" finds Type → Warehouse), and saved filters
    */
    renderSearch(){
        let q = this.query.trim().toLowerCase()
        let filters = this.filters.filter(f=>f.label.toLowerCase().includes(q))
        let presets = this.hasPresets && this.presetsEl?.coll
            ? this.presetsEl.coll.filter(m=>[m.get('name'), m.get('summary')].some(s=>s && String(s).toLowerCase().includes(q))) : []
        let values = this.valueMatches(q)

        if( !filters.length && !presets.length && !values.length )
            return html`<div class="empty">No filters or values match “${this.query}”</div>`

        return html`
            ${filters.length?html`<section>
                <div class="group">Filters</div>
                ${filters.map(f=>this.renderFilter(f, {label: highlight(f.label, q)}))}
            </section>`:''}
            ${presets.length?html`<section>
                <div class="group">Saved</div>
                ${presets.map(m=>this.renderPreset(m))}
            </section>`:''}
            ${values.map(({filter, values})=>html`<section>
                <div class="group">${filter.label}</div>
                ${values.map(v=>renderValue(v, v.custom ? {on: v.selected} : stateOf(filter, v), {
                    radio: !filter.isMulti,
                    label: typeof v.label == 'string' && !v.label.includes('<') ? highlight(v.label, q) : undefined,
                    onPick: (v, selection)=>v.custom ? filter.value = v.selected ? null : v.val : setValue(filter, v, selection)
                }))}
            </section>`)}
        `
    }

    valueMatches(q){
        let found = []
        let left = MATCHES

        for( let filter of this.filters ){
            let values
            try{
                // custom views can offer values too (ex: a date filter's presets; `searchValues(q)` → [{label, val, selected}])
                values = filter.isCustomView
                    ? (filter.customView?.searchValues?.(q) || []).map(v=>({...v, custom: true}))
                    : listValues(filter).filter(d=>d.type == 'value').map(d=>d.v)
            }catch(err){ continue }

            values = values.filter(v=>v.always || plain(v).toLowerCase().includes(q)).slice(0, left)
            left -= values.length
            if( values.length ) found.push({filter, values})
            if( !left ) break
        }
        return found
    }

    onSearchInput(e){
        this.query = e.target.value

        // (so values that haven't loaded yet can be found)
        if( this.__loadedAll ) return
        this.__loadedAll = true
        Promise.allSettled(this.filters.map(async f=>f.attrs.onFirstLoad?.call(this.source.list, f)))
            .then(()=>this.requestUpdate())
    }

    // enter: the first result
    onSearchKey(e){
        if( e.key != 'Enter' || e.isComposing || e.metaKey || e.ctrlKey || !this.query.trim() ) return
        e.preventDefault()
        e.target.select()
        this.renderRoot.querySelector('.main .scroll [nav]')?.click()
    }

    async focusSearch(){
        if( this.page ) this.page = null
        if( this.mode == 'sheet' || device.isTouchOnly ) return // (the keyboard would cover it)
        await this.updateComplete
        requestAnimationFrame(()=>{
            let input = this.renderRoot.querySelector('.find-input') || navItems(this.renderRoot.querySelector('.main'))[0]
            input?.focus({preventScroll: true})
        })
    }

    // a filter's search or input, ready to type (else the page, so the arrow keys start from its top)
    focusFirst(root){
        if( !root || this.mode == 'sheet' || device.isTouchOnly ) return
        requestAnimationFrame(()=>{
            let el = findAll(root, el=>el.localName == 'textarea' || (el.localName == 'input' && ['text', 'number', 'search'].includes(el.type)))[0]
            if( !el && root.matches('.page-body') ) el = root
            el?.focus({preventScroll: true})
        })
    }

    /*
        Keyboard: up/down through what's shown, enter picks, left or escape goes back, cmd/ctrl+enter applies
    */
    onKeydown(e){
        if( e.isComposing ) return
        let target = e.composedPath()[0]
        let typing = /^(INPUT|SELECT|TEXTAREA)$/.test(target.tagName)

        if( e.key == 'Enter' && (e.metaKey || e.ctrlKey) ){
            stop(e)
            return this.apply()
        }

        if( e.key == 'Escape' ){
            stop(e)
            if( this.page ) return this.back()
            if( this.query ){
                this.query = ''
                return this.focusSearch()
            }
            if( this.mode == 'dock' ) return target.blur?.()
            return this.close()
        }

        if( e.key == 'ArrowLeft' && this.page && !typing ){
            stop(e)
            return this.back()
        }

        if( ['ArrowDown', 'ArrowUp'].includes(e.key) && target.tagName != 'SELECT' && target.type != 'number' ){
            let items = navItems(this.renderRoot.querySelector(this.page ? '.page' : '.main'))
            let i = items.indexOf(target)
            if( i < 0 && (!target.matches?.('.page-body') || e.key == 'ArrowUp') ) return // (ex: a calendar with its own keys)
            stop(e)
            items[i + (e.key == 'ArrowDown' ? 1 : -1)]?.focus()
        }
    }

    /*
        Sheet (phones): swipe from the left edge to go back from a filter's page.
        Edge touches stay here: not the app sidebar's edge swipe, and not the browser's back swipe
        (taps there are clicked for, since their touch is canceled)
    */
    onTouchStart(e){
        if( this.mode != 'sheet' || e.touches.length > 1 ) return

        let t = e.touches[0]
        if( t.clientX - this.getBoundingClientRect().left > EDGE ) return

        stop(e)
        this._swipe = {x: t.clientX, y: t.clientY, time: Date.now(), target: e.composedPath()[0], width: this.offsetWidth}
    }

    onTouchMove(e){
        let s = this._swipe
        if( !s ) return
        e.stopPropagation()

        let t = e.touches[0]
        let dx = t.clientX - s.x
        let dy = t.clientY - s.y
        let stack = this.renderRoot.querySelector('.stack')

        if( !s.dragging ){
            if( Math.abs(dx) < 10 && Math.abs(dy) < 10 ) return
            if( !this.page || Math.abs(dy) > Math.abs(dx) || dx < 0 ){
                s.ignore = true
                return
            }
            s.dragging = true
            stack.setAttribute('dragging', '')
        }

        e.preventDefault()
        s.progress = Math.min(1, Math.max(0, dx / s.width))
        s.lastX = t.clientX
        s.lastTime = Date.now()
        stack.querySelector('.page').style.transform = `translateX(${s.progress * 100}%)`
        stack.querySelector('.main').style.transform = `translateX(${-20 * (1 - s.progress)}%)`
    }

    onTouchEnd(e){
        let s = this._swipe
        this._swipe = null
        if( !s ) return
        e.stopPropagation()

        if( !s.dragging ){
            // a tap at the edge (its touch was canceled, so the browser won't click)
            if( !s.ignore && e.type == 'touchend' ) s.target?.click?.()
            return
        }

        let stack = this.renderRoot.querySelector('.stack')
        stack.removeAttribute('dragging')
        stack.querySelectorAll(':scope > section').forEach(el=>el.style.removeProperty('transform'))

        // a quick flick decides it; otherwise past a third of the way
        let velocity = (s.lastX - s.x) / Math.max(1, s.lastTime - s.time)
        if( velocity > .5 || s.progress > 1/3 ) this.back()
    }

    /*
        Import / export
    */
    async moreMenu(e){
        let pinned = FiltersPanel.isSidebar(this.source)
        let {autoCollapse} = FiltersPanel
        let anyOpen = this.filters.some(f=>this.expanded.has(f.key) && this.isInline(f))
        let selected = await new Menu([
            ...(pinned || FiltersPanel.canDock(this.source) ? [
                {label: pinned ? 'Unpin Sidebar' : 'Pin as Sidebar', icon: 'sidebar_close', val: 'sidebar',
                    description: pinned ? 'Show filters over this list' : 'Show filters beside this list'},
                '-'
            ] : []),
            {label: 'Collapse All', icon: 'unfold_less', description: 'Close the filters opened in the list', val: 'collapse', disabled: !anyOpen},
            {label: 'Auto Collapse', icon: autoCollapse ? 'check_box' : 'check_box_outline_blank', val: 'auto-collapse',
                description: 'Start with them closed each time'},
            '-',
            {label: 'Import Filters', icon: 'upload', description: 'From an exported file', val: 'import'},
            {label: 'Export Filters', icon: 'download', description: 'A file to share or import later', val: 'export',
                disabled: !this.draft.length}
        ]).popOver(e.currentTarget, {align: 'bottom-end'})

        if( selected?.val == 'sidebar' ) this.setSidebar(!pinned)
        if( selected?.val == 'collapse' ) this.collapseAll()
        if( selected?.val == 'auto-collapse' ){
            FiltersPanel.autoCollapse = !autoCollapse
            this.saveExpanded() // (what's open now, not from before it was on)
        }
        if( selected?.val == 'import' ) this.renderRoot.querySelector('input[type="file"]').click()
        if( selected?.val == 'export' ) this.exportFilters()
    }

    // a .bui file (from exportFilters); merged with or replacing the current filters
    async importFilters(e){
        let input = e.currentTarget
        let [file] = input.files
        input.value = '' // (the same file can be picked again)
        if( !file ) return

        let data
        try{ data = JSON.parse(await file.text()) }catch(err){}

        let btn = this.renderRoot.querySelector('.menu')
        if( !data?.filters ) throw new UIWarningError('No filters found', {target: btn})
        if( this.source.key != data.key ) throw new UIWarningError('Wrong filters for this list', {target: btn})

        let how = 'Replace'
        if( this.draft.length ){
            let selected = await new Dialog({
                noContent: true,
                btns: [{label: 'Merge', color: 'blue'}, {label: 'Replace', color: 'red'}]
            }).popOver(btn)
            if( !selected ) return
            how = selected.val
        }

        this.draft[how == 'Merge' ? 'update' : 'reset'](data.filters)
    }

    // a .bui file to share, or import later (see importFilters)
    exportFilters(){
        let {key} = this.source
        let content = JSON.stringify({key, filters: this.draft.value()})
        let url = URL.createObjectURL(new Blob([content], {type: 'application/json'}))

        let a = document.createElement('a')
        a.href = url
        a.download = `filters-${this.draft.length}-${key}.bui`
        a.click()
        setTimeout(()=>URL.revokeObjectURL(url), 1000)
    }

    // re-render as the saved filters load / change (the hidden <b-list-filters-saved> tracks them)
    updated(changed){
        if( changed.has('page') && this.isOpen && !this.hidden ) this.source.emit('panel', true) // (the toolbar marks its chip)

        let el = this.presetsEl
        if( !el || el == this.__presetsEl ) return
        this.__presetsEl = el
        el.coll.on('update reset sync change sort', this.onChange)
    }
}

const stop = e=>{
    e.preventDefault()
    e.stopPropagation()
}

// what the arrow keys move through, in order (marked `nav`; in views' shadow roots too)
const navItems = root=>findAll(root, el=>el.hasAttribute('nav'))

// what's shown, in order (into shadow roots too)
function findAll(root, matches){
    let items = []
    let walk = node=>{
        for( let el of node.children || [] ){
            if( matches(el) && el.getClientRects().length ) items.push(el)
            else{
                if( el.shadowRoot ) walk(el.shadowRoot)
                walk(el)
            }
        }
    }
    if( root ) walk(root)
    return items
}

customElements.define('b-list-filters-panel', FiltersPanel)
