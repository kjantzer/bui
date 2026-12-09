import { LitElement, html, css } from 'lit'
import DataSource from './data/source'
import Filters from './data/filters'
import Sorts from './data/sorts'
import Layouts from './data/layouts'
import './toolbar'
import './toolbar/selection-bar'
import './infinite-list'
import '../../elements/spinner-overlay'
import '../../helpers/lit/selectors'
import Selection from '../selection'
import Scrollbars from '../../helpers/scrollbars'
import '../../helpers/lit/willTakeAction'
import {isTyping} from '../../util/focus'
import {hasOpenPopovers} from '../popover'

customElements.define('b-list', class extends LitElement {

    static properties = {
        resultCount: {attribute: false} // shown in a badge over the list (set by the toolbar)
    }

    constructor(){
        super()

        this.onKeydown = this.onKeydown.bind(this)
        this.onKeyup = this.onKeyup.bind(this)
        this.createRow = this.createRow.bind(this)
        this.createEmptyElement = this.createEmptyElement.bind(this)
        this.createDivider = this.createDivider.bind(this)
    }

    get coll(){ return this.__coll }
    set coll(coll){
        let didChange = this.__collHasBeenSetOnce && this.__coll != coll
        this.__coll = coll
        this.dataSource.coll = coll
        this.__collHasBeenSetOnce = true

        // I think this is ok to do here
        if( didChange )
            this.shouldFetchData ? this.refresh() : this.reload() 
    }

    set key(key){ this.__key = key }
    get key(){
        return this.__key || this.getAttribute('key')
    }

    get filters(){
        if( !this.__filters )
            this.filters = {}

        return this.__filters
    }
    set filters(filters){
        if( !this.__filters ){    
            this.__filters = new Filters()
            this.filters.key = this.key
            this.filters.list = this
            this.dataSource.filters = this.filters
            this.filters.on('change', this.onFilterChange.bind(this))
        }

        this.filters.use(filters)
    }

    get sorts(){ return this.__sorts }
    set sorts(sorts){
        if( !this.__sorts ){
            this.__sorts = new Sorts()
            this.sorts.key = this.key
            this.sorts.list = this
            this.dataSource.sorts = this.sorts
            this.sorts.on('change', this.onSortChange.bind(this))
        }
        
        this.sorts.use(sorts)
    }

    get layout(){ return this.layouts&&this.layouts.active}
    set layout(val){ if(this.layouts) this.layouts.active = val}
    get layouts(){
        if( !this.__layouts && this.listOptions && this.listOptions.layouts){
            this.__layouts = new Layouts(this.listOptions.layouts)
            this.layouts.key = this.key
            this.layouts.list = this
            this.setAttribute('layout', this.layout)
            this.layouts.on('change', layout=>{
                this.setAttribute('layout', this.layout)
                this.update()
                this.reload()
            })
        }

        return this.__layouts
    }

    get dataSource(){
        if( !this.__dataSource ){
            this.__dataSource = new DataSource(this.listOptions)
            this.__dataSource.on('changed', async ()=>{
                this.toolbar.count = await this.__dataSource.length()
            })
        }
        return this.__dataSource
    }

    static get styles(){return css`
        /* how many results: a badge floating over the content, bottom right */
        .count-badge {
            position: absolute;
            right: 1rem;
            bottom: calc(.85rem + var(--nav-view-bottom-space, 0px));
            z-index: 20;
            padding: .4em .9em;
            border-radius: 999px;
            font-size: .85rem;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
            color: var(--theme-text);
            background: color-mix(in srgb, var(--theme-bgd-accent) 90%, transparent);
            -webkit-backdrop-filter: blur(8px);
            backdrop-filter: blur(8px);
            box-shadow: 0 0 0 1px rgba(var(--theme-text-rgb), .12), 0 2px 10px rgba(0,0,0,.15);
            pointer-events: none;
        }

        .count-badge[hidden] { display: none; }

        /* bulk selecting: how many are selected, in the theme color */
        .count-badge[selecting] {
            color: var(--theme-bgd);
            background: var(--theme);
            box-shadow: 0 2px 8px rgba(0,0,0,.15);
        }

        :host {
            container-type: inline-size;
            display: grid;
            grid-template-rows: auto auto 1fr auto;
            grid-template-columns: auto 1fr auto;
            overflow: hidden;
            flex: 1;
            position: relative;
            z-index: 10;
            grid-template-areas:
                "toolbar toolbar toolbar"
                "sidebarleft header sidebarright"
                "sidebarleft list sidebarright"
                "sidebarleft footer sidebarright";

        }

        [part="list"] { grid-area: list; }
        [part="toolbar"] { grid-area: toolbar; }
        [part="header"] { grid-area: header; }
        [part="footer"] { grid-area: footer; }
        [part="sidebar left"] { grid-area: sidebarleft; }
        [part="sidebar right"] { grid-area: sidebarright; }

        :host([minimized]) > :is(slot, b-infinite-list, b-panels) {
            display: none;
        }

        slot[name="header"],
        slot[name="footer"] {
            display: grid;
            overflow-x: auto;
            min-height: 0;
        }

        slot[name="header"]::slotted(*),
        slot[name="footer"]::slotted(*) {
            overflow-y: auto;
            order: 10;
        }

        /* this doesn't seem to work */
        slot[name="header"]::slotted(*::-webkit-scrollbar),
        slot[name="footer"]::slotted(*::-webkit-scrollbar) {
            display: none;
            width: 0 !important;
            height: 0 !important;
        }

        slot[name="sidebar:right"]::slotted(b-panels),
        slot[name="sidebar:left"]::slotted(b-panels) {
            background: linear-gradient(to bottom, var(--theme-bgd-accent), transparent);
        }

        [part="sidebar left"],
        [part="sidebar right"] {
            display: flex;
        } 

        b-spinner-overlay {
            --spinnerSize: 6em;
        }

        b-list-toolbar {
            /* a 1px line below, like b-nav-view's header border (still drawn as a shadow so
               --list-toolbar-shadow overrides keep working, ex: none) */
            box-shadow: var(--list-toolbar-shadow, 0 1px 0 var(--theme-bgd-accent));
            padding: .25em .5em;
            z-index: 15;
        }

        b-list-toolbar b-btn {
            color: var(--toolbarTextColor);
        }

        /* (in a narrow nav view: the end scrolls above its floating tab bar) */
        b-infinite-list {
            display: block;
            flex: 1;
            overflow: auto;
            position: relative;
            -webkit-overflow-scrolling: touch;
            padding-bottom: var(--nav-view-bottom-space, 0px);
        }

        ${Scrollbars.styleWindows('b-infinite-list')}

        b-infinite-list[selection-on] {
            user-select: none;
        }

        b-infinite-list[selection-on] > [part="row"] {
            margin-left: 2rem;
            padding-left: 0; /* override shared header style */
            position: relative;
            top: unset; /* undo possible sticky position */
            bottom: unset;
        }

        /* checkbox in the selection column (left of each row) */
        b-infinite-list[selection-on] > [part="row"]:after {
            content: '';
            position: absolute;
            left: calc(-2rem + (2rem - 1.1rem) / 2);
            top: calc(50% - .55rem);
            width: 1.1rem;
            height: 1.1rem;
            box-sizing: border-box;
            border-radius: 5px;
            border: solid 1.5px rgba(var(--theme-text-rgb), .3);
            background: var(--theme-bgd) no-repeat center / 80%;
            transition: background-color 120ms, border-color 120ms;
        }

        @media (hover) {
            b-infinite-list[selection-on] > [part="row"]:hover:after {
                border-color: var(--theme);
            }
        }

        b-infinite-list[selection-on] > [part="row"][isselected]:after {
            border-color: var(--theme);
            background-color: var(--theme);
            /* white check */
            background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='none' stroke='white' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round' d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E");
        }

        b-infinite-list > [isselected] {
            position: relative;
            z-index: 0;
        }

        b-infinite-list > [isselected] {
            --list-cell-viewing-bgd: var(--b-list-selected-row-bgd, rgba(var(--theme-rgb), .1));
        }

        b-infinite-list > [isselected]:before {
            position: absolute;
            content: '';
            /* opacity: .1; */
            background: var(--b-list-selected-row-bgd, rgba(var(--theme-rgb), .1));
            /* border: solid 1.4em #E3F2FD;
            border-left-width: 2em; */
            top: 0;
            left: -2em;
            height: 100%;
            width: calc(100% + 2em);
            box-sizing: border-box;
            z-index: -1;
        }

        :host([grid][selection-on]) b-infinite-list [part="row"] {
            border-top-left-radius: 0;
            border-bottom-left-radius: 0;
        }

        :host([grid]) b-infinite-list > [isselected]:before {
            border-radius: var(--grid-cell-radius, 0px);
        }

        /* table lists: the selection column is sticky (an extra grid column before the row's cells)
            so the checkboxes stay visible when scrolling sideways; sticky cells move over for it */
        :host(:not([grid])) b-infinite-list[selection-on] > [part="row"] {
            margin-left: 0;
            --list-sticky-left: 2rem;
        }

        :host(:not([grid])) b-infinite-list[selection-on] > [part="row"]:before,
        :host(:not([grid])) b-infinite-list[selection-on] > [part="row"]:after {
            content: '';
            grid-row: 1;
            grid-column: span 1 / 1;
            position: sticky;
        }

        /* the column's background (cells scroll under it) */
        :host(:not([grid])) b-infinite-list[selection-on] > [part="row"]:before {
            left: 0;
            top: auto;
            width: 2rem;
            height: auto;
            align-self: stretch;
            box-sizing: border-box;
            background: var(--list-cell-bgd, var(--theme-bgd));
            border-bottom: solid 1px var(--border-color, rgba(var(--theme-text-rgb), .1));
            z-index: 6;
        }

        :host(:not([grid])) b-infinite-list[selection-on] > [part="row"][isselected]:before {
            background: linear-gradient(var(--b-list-selected-row-bgd, rgba(var(--theme-rgb), .1)), var(--b-list-selected-row-bgd, rgba(var(--theme-rgb), .1))),
                var(--list-cell-bgd, var(--theme-bgd));
        }

        :host(:not([grid])) b-infinite-list[selection-on] > [part="row"]:after {
            /* centered in the column at rest and when stuck */
            margin-left: calc((2rem - 1.1rem) / 2);
            left: calc((2rem - 1.1rem) / 2);
            top: auto;
            align-self: center;
            z-index: 7;
        }

        /* selected: tint the row (sticky cells tint themselves; see header.js) */
        :host(:not([grid])) b-infinite-list[selection-on] > [isselected] {
            background-color: var(--b-list-selected-row-bgd, rgba(var(--theme-rgb), .1));
        }

        b-infinite-list > * {
            /* keeps any sticky columns working properly  */
            min-width: fit-content;
        }

        contract-draft-row { /* FIXME: remove? */
            padding: 2em;
        }

        contract-draft-row:not(:last-child) {
            border-bottom: solid 1px rgba(0,0,0,.1);
        }
        
        [part="empty-view"] {
            grid-column: 1/-1;
            grid-row: 1/-1;
        }

        [part="divider"] {
            grid-column: 1/-1;
        }

        /* .queuing-overlay {
            display: none;
            background: rgba(255,255,255,.8);
            color: #888;
            z-index: 1000;
        }

        :host([queuing]) .queuing-overlay {
            display: flex;
        } */

        :host([toolbar="bottom"]) {
            grid-template-rows: auto 1fr auto auto;
        }

        :host([toolbar="bottom"]) b-list-toolbar {
            order: 3;
        }

        b-panels {
            overflow: hidden;
            position: relative !important;
            grid-row: 2/-1;
            grid-column: 1/-1;
        }

        b-panel[width="100%"][height="100%"] {
            --radius: 0
        }

        b-panel::part(main) {
            max-width: 100%;
            box-shadow: none;
            border-top: solid 1px var(--theme-bgd-accent);
            background: var(--b-list-filter-overflow-bgd, var(--theme-bgd));
        }

        :host([grid]) [part="list"] {
            display: grid;
            grid-template-columns: repeat( auto-fill, minmax(var(--grid-size, 240px), 1fr) );
            padding: var(--gutter, 1em);
            gap: var(--gutter, 1em);
            align-content: flex-start;
        }

        @media (max-width:599px){

            :host([grid]) {
                --grid-size: var(--grid-size-mobile, 1fr) !important;
            }

            :host([toolbar="bottom-mobile"]) {
                grid-template-rows: auto auto 1fr auto;
            }

            :host([toolbar="bottom-mobile"]) b-list-toolbar {
                order: 3;
            }
        }
    `}

    get spinner(){
        return this.__spinner = this.__spinner 
                            || this.querySelector('[slot="spinner"]')
                            || this.shadowRoot.querySelector('b-spinner-overlay')
    }

    get refreshBtn(){
        return this.$$('[slot="refresh-btn"] > b-btn', '__refreshBtn')
    }

    render(){return html`

        <style>${this.customStyles||''}</style>
        
        <slot name="spinner">
            <b-spinner-overlay></b-spinner-overlay>
        </slot>
        
        <b-list-toolbar 
            key=${this.key}
            .coll=${this.coll}
            .filters=${this.filters}
            .sorts=${this.sorts}
            .layouts=${this.layouts}
            .listOptions=${this.listOptions}
            @filter-term-changed=${this.onFilterTermChange} part="toolbar"
        >
            <slot name="toolbar:before" slot="before"></slot>
            <slot name="toolbar:scroller" slot="scroller"></slot>
            <slot name="toolbar:after" slot="after"></slot>
            <slot name="toolbar:refresh" slot="refresh-btn">
                <b-btn clear lg pill icon="refresh" @click=${this.refresh} ?hidden=${this.listOptions?.refreshBtn===false}></b-btn>
            </slot>
            <!-- <b-label slot="after" class="queuing-label">Queuing filters, release to apply</b-label> -->
            <b-list-selection-bar part="selectionbar">
                <slot name="actions:left" slot="left"></slot>
                <slot name="actions:right" slot="right"></slot>
            </b-list-selection-bar>
        </b-list-toolbar>

        <slot part="sidebar left" name="sidebar:left"></slot>

        <slot name="header" part="header"></slot>

        ${this.selection?.isOn?html`
            <div class="count-badge" part="count-badge" selecting>
                ${(this.selection.result?.size || 0).toLocaleString()} selected
            </div>
        `:html`
            <div class="count-badge" part="count-badge" ?hidden=${this.resultCount == null}>
                ${countLabel(this.resultCount)}
            </div>
        `}

        <b-infinite-list
            part="list"
            .empty="${this.createEmptyElement}"
            .row="${this.createRow}"
            .divider=${this.createDivider}
            .dataSource=${this.dataSource}
            fetch-on-load=${false}
            layout="${this.layout}"
        >
        </b-infinite-list>
        <slot name="footer" part="footer"></slot>

        <slot name="sidebar:right" part="sidebar right"></slot>

        <b-panels name="b-list:${this.key}"></b-panels>
    `}

    connectedCallback(){
        super.connectedCallback()

        window.addEventListener('keydown', this.onKeydown, true)
        window.addEventListener('keyup', this.onKeyup, true)

        let host = this.getRootNode().host

		if( host ){
            this.host = host
            host.list = host.list || this
        }
    }

    disconnectedCallback(){
        super.disconnectedCallback()

        window.removeEventListener('keydown', this.onKeydown, true)
        window.removeEventListener('keyup', this.onKeyup, true)

        if( this.host && this.host.list == this )
            delete this.host
    }

    focusSearchInput(opts){
        let searchBar = this.toolbar.$$('b-list-search-bar')
        if( searchBar )
            searchBar.focus(opts)
    }

    blurSearchInput(){
        let searchBar = this.toolbar.$$('b-list-search-bar')
        if( searchBar )
            searchBar.blur()
    }

    showFilterSelection(opts){
        this.filters.emit('show', opts)
    }

    onKeydown(e){
        // add a timeout to mitigate triggering shortcut from a barcode scan
        clearTimeout(this.__onKeydown)
        this.__onKeydown = setTimeout(()=>{
            this.#onKeydown(e)
        },100)
    }

    #onKeydown(e){

        if( e.cancelBubble )
            return

        // allow parent view to stop these actions if they are not on top
        // see panel for initial use case
        if( this.willTakeAction('view-on-top', e).notAllowed )
            return

        if( this.offsetParent // is this list visible?
        && !isTyping() // NOT inside an input (focus left on a link/btn, ex: the app sidebar, is fine)
        && !hasOpenPopovers() // (ex: a menu or dialog over the list)
        ){

            // TODO: only when mouse is over?
            if( (e.key == 'f' || e.key == 'F')
            && !e.ctrlKey && !e.metaKey // ignore if extra keys pressed
            ){
                let queue = e?.metaKey || e?.ctrlKey || e?.shiftKey
                this.showFilterSelection({queue})
            }

            if( (e.key == 'c' || e.key == 'C')
            && !e.ctrlKey && !e.metaKey // ignore if extra keys pressed
            ){

                if( e.key == 'C')
                    this.showFilterSelection({queue:true})

                this.filters.reset({}, {stopQueuing: e.key!='C'})
            }

            if( e.key == 'g'
            && !e.ctrlKey && !e.metaKey // ignore if extra keys pressed
            ){
                this.coll.trigger('toggle-grouping')
            }

            if( e.key == 's'
            && !e.ctrlKey && !e.metaKey && !e.shiftKey // ignore if extra keys pressed
            ){
                // if selections is allowed (and not already on)
                if( this.listOptions?.selection && !this.selection?.isOn ){
                    // turn on selection IF this is the top level/active list
                    this._ifInDOM().then(e=>{
                        this.selection.begin()
                        // todo: select all results if selection is already on?
                    })
                }
            }

            if( e.key == 'Escape'
            && !e.ctrlKey && !e.metaKey && !e.shiftKey // ignore if extra keys pressed
            ){
                if( this.coll?.isFetching ){
                    this.dataSource?.abortFetch()
                }
            }

            // Like Google search results, focus search when `/` is pressed
            if( e.key == '/'
            && !e.ctrlKey && !e.metaKey && !e.shiftKey // ignore if extra keys pressed
            ){
                setTimeout(()=>{
                    e.preventDefault()
                    this.focusSearchInput({select:true})
                })
            }

            // ctrl+a = turn on bulk selection
            if( (e.ctrlKey || e.metaKey) && (e.key == 'a') ){
                // if selections is allowed (and not already on)
                if( this.listOptions?.selection && !this.selection.isOn ){
                    e.preventDefault()
                    // turn on selection IF this is the top level/active list
                    this._ifInDOM().then(e=>{
                        this.selection.begin()
                        // todo: select all results if selection is already on?
                    })
                }
            }

            // Mac=option key; Windows=alt key
            if( e.altKey & (e.key == 'r' || e.key == '®') ){
                
                // focus search so we can check `document.activeElement`
                setTimeout(()=>{
                    e.preventDefault()
                    this.focusSearchInput()

                    this._ifInDOM().then(e=>{
                        this.refresh()
                        this.blurSearchInput()
                    })
                })
            }
        }
        // if( e.target !== document.body ) return
        // if( !e.metaKey && !e.ctrlKey ) return
        // console.log('here');
        // this.queuing = true
    }

     // traverse up the DOM to see if this list is in the activeElement
    async _ifInDOM(){
        return new Promise(resolve=>{
            setTimeout(()=>{
                let parent = this
                let isActive = false
                while( parent != undefined ){
                    parent = parent.parentElement || parent.getRootNode().host
                    if( isActive = parent == document.activeElement )
                        break
                }

                resolve(isActive)
            })
        })
    }

    onKeyup(e){
        // why was I doing this?
        // if( this.queuing && !this.filters.queuedChanges )
        //     this.queuing =  false
    }

    get queuing(){ return this.filters && this.filters.queuing }
    set queuing(doQueue){
        if( !this.filters ) return

        this.filters.queuing = doQueue

        doQueue ? this.setAttribute('queuing', '') : this.removeAttribute('queuing')
    }

    get rowElement(){ return this.getAttribute('row') || ''}
    get groupByRowElement(){ return this.getAttribute('groupByRow') || ''}
    get emptyElement(){ return this.getAttribute('empty') || 'b-empty-state'}

    get toolbar(){
        return this.shadowRoot.querySelector('b-list-toolbar')
    }

    get list(){
        return this.shadowRoot.querySelector('b-infinite-list')
    }

    createRow(model, {prevModel, nextModel}){

        let row = customElements.get(this.rowElement)

        if( this.groupByRowElement && model.level )
            row = customElements.get(this.groupByRowElement)

        if( row ){
            row = new row()
            row.model = model
            row.list = this
            row.part = 'row'
            // NOTE: will this ever cause lag when lots of rows loaded?
            // if so, change to an opt-in feature
            row.innerHTML = `<slot name="row-${model.id}"></slot>`

            if( row.compareToAdjacentRows )
                row.compareToAdjacentRows({prevModel, nextModel})

            if( row.constructor.applyGridStyleProps )
                setTimeout(()=>{
                    row.constructor.applyGridStyleProps(row)
                })
            
            return row
        }
    }

    noResultsText(term){
        let str = this.listOptions?.noResultsPlaceholder || this.getAttribute('placeholder') || 'No results'
        if( typeof str == 'function' )
            str = str(term)
        else
            str = term ? `${str} “${term}”` : str

        return str
    }

    createEmptyElement(){
        this.emptyView = this.emptyView || document.createElement(this.emptyElement)
        this.emptyView.part = 'empty-view'
        this.emptyView.setAttribute('if', 'first')
        this.emptyView.setAttribute('md', '')
        this.emptyView.setAttribute('overlay', '')
        this.emptyView.list = this
        this.emptyView.dataSource = this.dataSource
        
        // this.emptyView.innerHTML = '<slot name="empty"></slot>'
        
        let term = this.dataSource.filters&&this.dataSource.filters.term
        this.emptyView.value = this.noResultsText(term)
        this.emptyView.requestUpdate()
        return this.emptyView
    }

    createDivider(prevModel, model, nextModel){

        let divider = this.getAttribute('divider')
        
        divider = divider && customElements.get(divider)
        let shouldDisplay = divider && divider.shouldDisplay && divider.shouldDisplay(prevModel, model, this, nextModel)

        if( shouldDisplay && typeof shouldDisplay == 'object' && Object.keys(shouldDisplay).length == 0 )
            shouldDisplay = false

        if( shouldDisplay ){
            divider = new divider(prevModel, model, this, shouldDisplay)
            divider.part = 'divider'
            divider.list = this
            divider.model = model
            divider.prevModel = prevModel
            divider.data = shouldDisplay
            return divider
        }

        return null
    }

    async firstUpdated(){

        // slight delay to let other code apply filters first
        if( this.listOptions?.fetchOnLoad !== false )
        setTimeout(async ()=>{
            this.refresh()
        }, 200)

        // (the header slot can hold more than the column headers, ex: a strip above them; they're the one that scrolls)
        let headers = this.$$('[name="header"]').assignedElements()
        this.header = headers.find(el=>el.localName == 'b-list-header') || headers[0]
        this.footer = this.$$('[name="footer"]').assignedNodes()[0]

        if( this.header || this.footer )
        this.list.addEventListener('scroll', e=>{
            
            if( this.header )
                this.header.scrollLeft = e.currentTarget.scrollLeft

            if( this.footer )
                this.footer.scrollLeft = e.currentTarget.scrollLeft
            
            if( e.currentTarget.scrollLeft == 0 )
                this.removeAttribute('scrolled-x')
            else
                this.setAttribute('scrolled-x', '')
        })

        let grid = this.listOptions&&this.listOptions.grid
        if( grid ){
            this.setAttribute('grid', '')

            if( typeof grid === 'string' )
                this.style.setProperty('--grid-size', grid)
            if( grid.size )
                this.style.setProperty('--grid-size', grid.size)
        
            if( grid.sizeMobile )
                this.style.setProperty('--grid-size-mobile', grid.sizeMobile)
        }

        // TODO: unbind on disconnect?
        this.selection = new Selection(this.list, this.rowElement, Object.assign({
            endWhenNoResults: false,
            toolbar: this.shadowRoot.querySelector('b-list-selection-bar'),
        }, (this.selectionOptions||{})))

        this.selection.on('begin', ()=>{
            this.setAttribute('selection-on', '')
            this.requestUpdate() // (count badge)
        })

        this.selection.on('end', ()=>{
            this.removeAttribute('selection-on')
            this.requestUpdate()
        })

        this.selection.on('change', ()=>this.requestUpdate())

        this.selection.on('contextmenu', ({evt}={})=>{
            if( this.host?.listSelectionContextMenu )
                this.host.listSelectionContextMenu(evt)
            
            this.selectionContextMenu?.(evt)
        })
        
        this.addEventListener('selection:begin', e=>{
            e.stopPropagation()
            this.selection.begin(e)
        })

        this.dataSource.on('fetching', this.onDataSourceFetching.bind(this))
    }

    onDataSourceFetching(isFetching){
        if( this.refreshBtn )
            this.refreshBtn.spinicon = isFetching
    }

    get currentModels(){
        return this.selection.isOn 
        ? this.selection.result.models
        : this.dataSource.data
    }

    get currentModelsOrAll(){
        let models = this.currentModels
        return models.length > 0 ? models : this.dataSource.data
    }

    async refresh(e){
        
        // let's outside code change how refresh happens
        if( e?.currentTarget && this.willTakeAction('refresh-btn').notAllowed )
            return

        if( this.spinner ) this.spinner.show = true
        try{
            this.selection.end()
            this.dataSource.reset()
            await new Promise(resolve=>setTimeout(resolve)) // let datasource abort fetch so list.reset works
            this.list.reset()
            this.toolbar.count = await this.dataSource.length()
        }catch(err){}
        if( this.spinner ) this.spinner.show = false
    }

    async reload(){
        this.selection.end()
        this.dataSource.refilter()
        this.list.reset(this.shouldFetchData)
        this.toolbar.count = await this.dataSource.length()
    }

    get shouldFetchData(){
        // fetchOnLoad defaults to true for infinite list
        return this.dataSource.hasFetched || this.listOptions?.fetchOnLoad !== false
    }

    set term(term){
        this.toolbar.term = term
    }

    async _onChangeReset(){
        try{
            this.list.reset(this.shouldFetchData)
            this.toolbar.count = await this.dataSource.length()
        }catch(err){
            throw new UIError(err.message||err.name)
        }finally{
            if( this.spinner ) this.spinner.show = false
        }
    }

    async onFilterTermChange(){

        if( this.spinner?.show ) return

        // TODO: probably need an opt in feature
        if( this.listOptions && this.listOptions.fetch == 'more' ){
            this.dataSource.reset()
        }

        this.dataSource.applyFilters()
        this._onChangeReset()
    }

    async onFilterChange(changes){
        
        if( this.filters.needsDatabaseFetch(changes) ){
            if( this.spinner ) this.spinner.show = true
            this.dataSource.reset()
        }

        this.dataSource.applyFilters()
        this._onChangeReset()

        this.emitEvent('filter-change', {changes})
    }

    async onSortChange(sorts){

        if( this.sorts.sortOnDB === true ){
            if( this.spinner ) this.spinner.show = true
            this.dataSource.reset()
        }else{
            this.dataSource.sort()
        }
        
        this._onChangeReset()

        this.emitEvent('sort-change', {sorts})
    }

})

export default customElements.get('b-list')

// "1 result", "1,240 results"
export function countLabel(n){
    n = Number(n || 0)
    return `${n.toLocaleString()} ${n == 1 ? 'result' : 'results'}`
}
