import { LitElement, html, css, unsafeCSS } from 'lit'
import scrollbars from '../../helpers/scrollbars'
import Menu from '../menu'
import store from '../../util/store'
import range from '../../util/range'

export function sharedStyles(host=':host'){return css`
    ${unsafeCSS(host)} {
        display: grid;
        grid-template-columns: var(--grid-template-cols);
    }

    ${unsafeCSS(host)} > * {
        position: relative;
        padding: var(--list-cell-padding-y, .75rem) var(--list-cell-padding-x, .75rem);
        box-sizing: border-box;
        border-bottom: solid 1px var(--border-color, rgba(var(--theme-text-rgb), .1));
    }

    ${unsafeCSS(host)} > [sticky] {
        border-bottom: solid 1px var(--border-color, rgba(var(--theme-text-rgb), .1));
    }

    
    ${host==':host'
    ?unsafeCSS(`${host}([viewing])`)
    :unsafeCSS(`${host}[viewing]`)} > * {
        background-color: var(--list-cell-viewing-bgd, rgba(var(--theme-rgb), .1));
    }
    
    ${host==':host'
    ?unsafeCSS(`${host}(:hover:not([viewing]):not([isselected]):not([slot="header"]))`)
    :unsafeCSS(`${host}:hover:not([viewing]):not([isselected]):not([slot="header"])`)} > * {
        background-color: var(--list-cell-hover-bgd, var(--theme-bgd-accent2))
    }

    ${host==':host'
    ?unsafeCSS(`${host}(.popover-open)`)
    :unsafeCSS(`${host}.popover-open`)} > * {
        background-color: var(--list-cell-hover-bgd, var(--theme-bgd-accent2))
    }

    :host([viewing]:hover) > * {
        background-color: var(--list-cell-viewing-bgd, rgba(var(--theme-rgb), .12))
    }
    
    ${unsafeCSS(host)} > [sep]:not([sep*="after"]),
    ${unsafeCSS(host)} > [sep*="before"] {
        border-left: solid var(--row-sep-width, 1px) var(--border-color, rgba(var(--theme-text-rgb), .1));
    }

    ${unsafeCSS(host)} > [sep*="after"] {
        border-right: solid var(--row-sep-width, 1px) var(--border-color, rgba(var(--theme-text-rgb), .1));
    }

    ${unsafeCSS(host)} > [sticky][sep]:not([sep*="after"]),
    ${unsafeCSS(host)} > [sticky][sep*="before"] {
        border-left: solid var(--row-sep-width, 1px) var(--border-color, rgba(var(--theme-text-rgb), .2));
    }

    ${unsafeCSS(host)} > [sep*="after"] {
        border-right: solid var(--row-sep-width, 1px) var(--border-color, rgba(var(--theme-text-rgb), .2));
    }

    ${unsafeCSS(host)} > [sep][thick],
    ${unsafeCSS(host)} > [sep*="thick"] {
        --row-sep-width: 4px;
    }

    ${unsafeCSS(host)} > *:first-child {
        padding-left: calc(var(--list-cell-padding-x, .5rem) * var(--list-cell-padding-x-cap, 2));
    }

    ${unsafeCSS(host)} > *:last-child {
        padding-right: calc(var(--list-cell-padding-x, .5rem) * var(--list-cell-padding-x-cap, 2));
    }

    /* --list-sticky-left: room for the selection column (when selecting) */
    ${unsafeCSS(host)} > [sticky] {
        position: sticky;
        left: var(--list-sticky-left, 0px);
        background: var(--list-cell-bgd, var(--theme-bgd));
        z-index: 5;
    }

    ${unsafeCSS(host)} > [sticky]:before {
        position: absolute;
        content: '';
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: -2;
        background: var(--list-cell-bgd, var(--theme-bgd));
    }

    ${unsafeCSS(host)} > [sticky]:after {
        position: absolute;
        content: '';
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: -2;
        background: var(--list-cell-sticky-bgd, var(--list-cell-bgd, var(--theme-bgd)));
    }

    ${unsafeCSS(host)} > [sticky]:first-child + [sticky],
    ${unsafeCSS(host)} > [sticky="2"] {
        left: calc(var(--list-sticky-left, 0px) + var(--grid-col-1-width));
    }

    ${unsafeCSS(host)} > [sticky]:first-child + [sticky] + [sticky],
    ${unsafeCSS(host)} > [sticky="3"] {
        left: calc(var(--list-sticky-left, 0px) + var(--grid-col-1-width) + var(--grid-col-2-width));
    }

    ${unsafeCSS(host)} > [sticky]:first-child + [sticky] + [sticky] + [sticky],
    ${unsafeCSS(host)} > [sticky="4"] {
        left: calc(var(--list-sticky-left, 0px) + var(--grid-col-1-width) + var(--grid-col-2-width) + var(--grid-col-3-width));
    }

    ${unsafeCSS(host)} > [sticky="right"] {
        left: auto;
        right: 0;
        z-index: 4;
    }

    ${host==':host'
    ?unsafeCSS(`${host}(:hover:not([slot="header"]))`)
    :unsafeCSS(`${host}:hover:not([slot="header"])`)} > [sticky]:after {
        background: var(--list-cell-hover-bgd, var(--theme-bgd-accent2));
    }

    ${host==':host'
    ?unsafeCSS(`${host}([viewing])`)
    :unsafeCSS(`${host}[viewing]`)} > [sticky]:before,
    ${host==':host'
    ?unsafeCSS(`${host}([isselected])`)
    :unsafeCSS(`${host}[isselected]`)} > [sticky]:before {
        content: '';
        width: 100%;
        height: 100%;
        background-color: var(--list-cell-viewing-bgd, rgba(var(--theme-rgb), .1));
        position: absolute;
        left: 0;
        top: 0;
        z-index: -1;
    }

    :host-context([selection-on]) {
        padding-left: 2em;
    }
`
}

export function grayHeaderStyles(el='b-list-header'){ return css`
    ${unsafeCSS(el)}::part(cell) {
        font-size: 1em;
        font-weight: bold;
        --list-cell-padding-y: .75em;
        background-color: var(--divider-bgd, var(--theme-bgd-accent));
    }

    ${unsafeCSS(el)} {
        /*border-top: solid 1px rgba(var(--theme-text-rgb), .1);*/
        background-color: var(--divider-bgd, var(--theme-bgd-accent));
        --list-cell-sticky-bgd: var(--divider-bgd, var(--theme-bgd-accent));
    }

    ${unsafeCSS(el)}::part(selection-slot) {
        background-color: var(--divider-bgd, var(--theme-bgd-accent));
    }
`}

customElements.define('b-list-header', class extends LitElement{

    static get sharedStyles(){ return sharedStyles() }

    static get sharedFinderStyles(){ return css`

        ${this.sharedStyles}

        :host([slot="header"]) {
            padding-left: .5rem;
            padding-right: .5rem;
        }

        /*:host(:not([slot="header"])) {
            margin-left: .5rem;
            margin-right: .5rem;
        }*/

        :host(:not([slot="header"])) > * {
            border-bottom: none;
        }

        :host > *:first-child {
            border-radius: 4px 0 0 4px;
        }

        :host > *:last-child {
            border-radius: 0 4px 4px 0;
        }

        :host(:nth-child(even):not([isselected])) > * {
            background-color: var(--theme-bgd-accent2);
        }

        @media (hover){
            :host(:hover) > *,
            :host(.popover-open) > * {
                background-color: var(--theme-bgd-accent) !important;
            }

            :host([isselected]:hover) > *,
            :host(.popover-open[isselected]) > * {
                background-color: var(--list-cell-viewing-bgd, rgba(var(--theme-rgb), .2)) !important;
            }
        }
    `}

    constructor(){
        super()
        this.slot = "header"
        this.disableHideShowMenu = false
        this.changeSort = this.changeSort.bind(this)
        this.applySort = this.applySort.bind(this)
    }

    static properties = {
        disableHideShowMenu: {type: Boolean},
        noresize: {type: Boolean}, // columns are resizable by default (drag a column's right edge; double click resets)
        noreorder: {type: Boolean} // columns can be moved by default (drag a header cell left/right)
    }

    static get styles(){return [this.sharedStyles, grayHeaderStyles(), css`

        ${scrollbars.hide()}

        :host {
            position: relative;
            --list-cell-hover-bgd: transparent;
        }

        :host > div,
        :host > b-text,
        :host > span {
            font-size: var(--b-list-header-font-size, 1em);
            font-weight: bold;
        }

        :host([sm]) > div,
        :host([sm]) > b-text,
        :host([sm]) > span {
            font-size: var(--b-list-header-font-size, .75em);
        }

        [name="selection"] {
            display: none;
            background-color: var(--theme-bgd);
        }

        :host-context([selection-on]) [name="selection"],
        :host(:hover) [name="selection"] {
            display: block;
            position: absolute;
            left: 2px;
            top: 0;
            height: 100%;
            display: flex;
            align-items: center;
            padding: 0;
            z-index: 5;
        }

        /* selecting: select all is its own sticky column (lines up with the rows' checkboxes) */
        :host-context([selection-on]) {
            padding-left: 0;
            --list-sticky-left: 2rem;
        }

        :host-context([selection-on]) [name="selection"] {
            position: sticky;
            left: 0;
            grid-row: 1;
            grid-column: span 1 / 1;
            width: 2rem;
            height: auto;
            align-self: stretch;
            justify-content: center;
        }

        [name="selection"]::slotted(b-list-selection-btn) {
            color: inherit;
            z-index: 1000;
            width: calc(2rem - 2px);
        }

        [part="cell"] {
            
            --list-cell-padding-y: .75em;
            background-color: var(--divider-bgd, var(--theme-bgd-accent));
            white-space: nowrap;
            overflow: hidden;
        }

        :host {
            /*border-top: solid 1px rgba(var(--theme-text-rgb), .1);*/
            background-color: var(--divider-bgd, var(--theme-bgd-accent));
            --list-cell-sticky-bgd: var(--divider-bgd, var(--theme-bgd-accent));
        }

        [part="selection-slot"] {
            background-color: var(--divider-bgd, var(--theme-bgd-accent));
        }

        [sort] {
            cursor: pointer;
            display: flex;
            gap: .5em;
            justify-content: space-between
        }

        [sort]:not([sorted]):not(:hover) b-list-header-sort {
            display: none;
        }

        [sort][sorted="asc"] b-list-header-sort {
            --b-btn-icon-rotate: -90deg;
        }

        .col-resize {
            position: absolute;
            top: 0;
            right: 0;
            width: 7px;
            height: 100%;
            padding: 0;
            border: none;
            cursor: col-resize;
            z-index: 2;
            touch-action: none;
        }

        .col-resize:hover,
        .col-resize.resizing {
            background: linear-gradient(to left, var(--theme) 2px, transparent 2px);
        }

        :host(.resizing) {
            cursor: col-resize;
            user-select: none;
        }

        :host(.moving),
        :host(.moving) > * {
            cursor: grabbing !important;
            user-select: none;
        }

        :host(.moving.move-locked),
        :host(.moving.move-locked) > * {
            cursor: not-allowed !important;
        }

    `]}

    get list(){ return this.parentElement }

    firstUpdated(){

        super.firstUpdated()

        scrollbars.stopWheelScrolling(this)

        if( this.slot != 'header') return

        let children = Array.from(this.shadowRoot.children)
        let gridTemplate = []

        // create list of column headers
        let prevW = null
        let cols = children.map((el, i)=>{

            if( !isCell(el) ) return false

            let w = el.getAttribute('w') || prevW || false
            prevW = w

            if(!el.part.contains('cell') )
                el.part.add('cell')
            
            return {width: w, el}

        }).filter(d=>d&&d.width!==false)

        let sorts = []
        let sortsByLabel = {}
        this.list.sorts?.map(sort=>{
            sortsByLabel[sort.attrs?.label||sort.key] = sort
        })

        // now apply formatting to all the headers (and gather additional data)
        cols.forEach((col, i)=>{

            let {width, el} = col

            col.label = el.getAttribute('label') 
                || el.textContent.trim().replace(/\n/g, ' - ').replace(/\s{2,}/g, ' ')
                || `Column ${i+1}`
            col.id = el.getAttribute('cid') || col.label
            col.num = i+1
            col.hide = el.getAttribute('hide') == 'never' ? false : (el.hasAttribute('hide')?true:undefined)
            // sticky columns stay put (their `left` offsets assume they are first)
            col.locked = el.hasAttribute('sticky') || el.getAttribute('move') == 'never'

            // does this header label match a sort label?
            if( sortsByLabel[col.label] ){
                el.setAttribute('sort', sortsByLabel[col.label].key)
            }

            // is this header col linked to a sort?
            if( el.hasAttribute('sort') ){
                
                col.sort = el.getAttribute('sort')
                sorts.push(col.sort)
                el.addEventListener('click', this.changeSort)

                // add sort icon if not present (maybe view wanted to render differently)
                // TODO: make custom element changeable via prop?
                if( !el.querySelector('b-list-header-sort') ){
                    el.appendChild(document.createElement('b-list-header-sort'))
                }
            }

            let colWidth = `--grid-col-${i+1}-width`
            
            this.parentElement.style.setProperty(colWidth, width)

            gridTemplate.push(`var(${colWidth})`)

            el.style.setProperty('visibility', this.disableHideShowMenu ? 'visible' : `var(--grid-col-${i+1}-visibility, visible)`)
            el.style.setProperty('order', `var(--grid-col-${i+1}-order, 0)`)
            el.style.setProperty('opacity', `var(--grid-col-${i+1}-opacity, 1)`)
        })

        this.cols = cols
        this.colsHidden = store.create(`b-list:${this.parentElement.key}:cols-hidden`, this.colsHiddenByDefault)

        if( !this.noresize ){
            // widths are only remembered when the list has a `key` (else lists would share them)
            this.colWidths = this.parentElement.key
                ? store.create(`b-list:${this.parentElement.key}:col-widths`)
                : memoryStore()
            cols.forEach(col=>this.addResizeHandle(col))
        }

        if( !this.noreorder ){
            this.colOrder = this.parentElement.key
                ? store.create(`b-list:${this.parentElement.key}:col-order`)
                : memoryStore()
            // locked cols listen too, so dragging them doesn't sort or select text
            cols.forEach(col=>col.el.addEventListener('pointerdown', e=>this.startMove(e, col)))
        }

        this.parentElement.style.setProperty('--grid-template-cols', gridTemplate.join(' '))

        // get the row element class
        if( customElements.get(this.parentElement.rowElement) ){
            
            // set default method for applying custom css props
            customElements.get(this.parentElement.rowElement).applyGridStyleProps = (row)=>{

                // default to all children, so long as they aren't hidden
                let children = Array.from(row.shadowRoot?.children||[]).filter(el=>isCell(el))

                children.forEach((el, i)=>{
                    el.style.setProperty('visibility', this.disableHideShowMenu ? 'visible' :`var(--grid-col-${i+1}-visibility, visible)`)
                    el.style.setProperty('height', this.disableHideShowMenu ? 'auto' : `var(--grid-col-${i+1}-height, auto)`)
                    // negative when reordered, so non-cell content (ex: full width details) stays after the cells
                    el.style.setProperty('order', `var(--grid-col-${i+1}-order, 0)`)
                    el.style.setProperty('opacity', `var(--grid-col-${i+1}-opacity, 1)`)
                })

            }
        }

        this.applyProps()
        
        // we have sorts matched to one or more columns, so listen for changes and apply them
        if( sorts.length ){
            this.list.sorts.on('change', this.applySort)
            this.applySort()
        }
        
    }

    get colsHiddenByDefault(){
        return this.cols.filter(col=>col.hide).map(col=>col.id)
    }

    render(){return html`
        ${this.content()}
    `}

    content(){
        let rowEl = customElements.get(this.parentElement.rowElement)
        if( !rowEl ) return html``

        let styles = rowEl.sharedStyles || this.constructor.sharedStyles
        let render = (this.slot&&rowEl[this.slot]&&rowEl[this.slot].call(this.parentElement.host||this.parentElement)) || ''

        return html`
            ${render}
            <slot part="selection-slot" name="selection"></slot>
            <style>${styles}</style>
        `
    }

    changeSort(e){

        if( e.target.slot == 'control' ) return
        
        let key = e.currentTarget.getAttribute('sort')
        let sort = this.list.sorts.get(key)

        let values = this.list.sorts.value
        let val = values[key]

        // if( e.metaKey || e.ctrlKey ) // TODO: maybe later - ui needs updated to show more than one sort arrow
        //     values[key] = {desc: true}
        // else
            values = {[key]: {desc: val ? !val.desc : sort.attrs?.desc}}
        
        this.list.sorts.value = values
    }

    applySort(){

        let sort = this.list?.sorts.find(sort=>sort.selected)

        this.cols.map(col=>{

            if( sort && col.sort == sort.key ){
                col.el.setAttribute('sorted', sort.isDesc ? 'desc' : 'asc')
            }else
                col.el.removeAttribute('sorted')
        })

    }

    contextMenu(e){
        this.showMenu(e)
    }

    async showMenu(e){

        let hidden = this.colsHidden() || []
        let hiddenByDefault = this.colsHiddenByDefault
        let hasWidths = Object.keys(this.colWidths?.() || {}).length > 0
        let hasOrder = this.colOrder?.()?.length > 0
        let hasLayout = hasWidths || hasOrder
        let isDefaultHidden = hidden.length == hiddenByDefault.length
            && hidden.every(id=>hiddenByDefault.includes(id))

        // actions are only shown when they'd change something
        let actions = this.disableHideShowMenu ? [] : [
            hidden.length && {label: 'Show All Columns', val: 'show-all', icon: 'visibility', clearsAll: true},
            // (without default hidden cols, this would be the same as Show All)
            hiddenByDefault.length && !isDefaultHidden && {label: 'Reset to Default', val: 'reset', icon: 'restart_alt', clearsAll: true,
                description: hasLayout ? 'Default columns, widths, and order' : ''},
        ]

        if( hasLayout )
            actions.push({label: 'Reset Column Layout', val: 'reset-layout', icon: 'restart_alt', clearsAll: true,
                description: [hasWidths&&'widths', hasOrder&&'order'].filter(d=>d).join(' and ').replace(/^./, s=>s.toUpperCase())})

        actions = actions.filter(d=>d)

        let cols = this.disableHideShowMenu ? [] : this.cols.map(col=>{
            if( col.hide === false )
                return {title: col.label}

            return {
                label: col.label,
                val: col.id,
                col,
            }
        })

        if( !actions.length && !cols.length ) return

        let menu = [
            ...actions,
            (actions.length && cols.length ? '-' : ''),
            (cols.length ? {divider: 'Show/hide columns'} : ''),
            ...cols
        ].filter(d=>d)

        let selected = await new Menu(menu, {
            multiple: 'always',
            iconSelected: 'visibility_off',
            iconDeselected: 'visibility',
            selected: hidden
        }).popOver(e)

        if( !selected ) return

        let action = selected[0]?.clearsAll ? selected[0].val : null

        if( action == 'reset' ){
            this.colsHidden(hiddenByDefault)
            this.colWidths?.(null)
            this.colOrder?.(null)
        }
        else if( action == 'reset-layout' ){
            this.colWidths?.(null)
            this.colOrder?.(null)
        }
        else if( action == 'show-all' || selected.length == 0 )
            this.colsHidden([])
        else
            this.colsHidden(selected.map(d=>d.val))

        this.applyProps()
    }

    applyProps(){

        let parentEl = this.parentElement
        let hidden = this.colsHidden()
        let widths = this.colWidths?.() || {}

        this.cols.forEach(col=>{

            if( hidden?.includes(col.id) ){

                parentEl.style.setProperty(`--grid-col-${col.num}-width`, '0px', 'important')
                parentEl.style.setProperty(`--grid-col-${col.num}-height`, '0px')
                parentEl.style.setProperty(`--grid-col-${col.num}-visibility`, 'hidden')

            }else{
                parentEl.style.setProperty(`--grid-col-${col.num}-width`, widths[col.id] ? widths[col.id]+'px' : col.width)
                parentEl.style.removeProperty(`--grid-col-${col.num}-height`)
                parentEl.style.removeProperty(`--grid-col-${col.num}-visibility`)
            }
        })

        this.applyOrder()
    }

    // cols in the order they're displayed (saved order, with locked cols kept in place)
    get orderedCols(){
        let saved = this.colOrder?.()

        if( !Array.isArray(saved) || !saved.length )
            return this.cols.slice()

        let byId = new Map(this.cols.map(col=>[col.id, col]))
        let seq = [...new Set(saved.map(id=>byId.get(id)).filter(col=>col && !col.locked))]

        // cols added since the order was saved go after the col they follow by default
        this.cols.forEach((col, i)=>{
            if( col.locked || seq.includes(col) ) return
            let prev = this.cols.slice(0, i).reverse().find(c=>seq.includes(c))
            seq.splice(prev ? seq.indexOf(prev)+1 : 0, 0, col)
        })

        return this.fillOrder(seq)
    }

    // locked cols keep their default position; the others fill the remaining spots in `seq` order
    fillOrder(seq){
        let result = this.cols.map(col=>col.locked ? col : null)
        let movable = seq.filter(col=>!col.locked)
        return result.map(col=>col || movable.shift())
    }

    applyOrder(){
        let parentEl = this.parentElement
        let order = this.orderedCols
        let isDefault = order.every((col, i)=>col.num == i+1)

        parentEl.style.setProperty('--grid-template-cols', order.map(col=>`var(--grid-col-${col.num}-width)`).join(' '))

        order.forEach((col, i)=>{
            // negative so anything that isn't a cell (default order 0) stays after the cells
            if( isDefault )
                parentEl.style.removeProperty(`--grid-col-${col.num}-order`)
            else
                parentEl.style.setProperty(`--grid-col-${col.num}-order`, i - order.length)
        })
    }

    startMove(e, col){
        if( e.button !== 0 || isInteractive(e, col.el) ) return

        let startX = e.clientX
        let lastX = startX
        let moving = false
        let result = null
        let frame
        let ghost
        let scrollFrame

        let noSelect = e=>e.preventDefault()

        let move = e=>{
            lastX = e.clientX

            if( !moving ){
                if( Math.abs(lastX - startX) < MOVE_THRESHOLD ) return
                moving = true
                document.getSelection()?.removeAllRanges()
                document.addEventListener('selectstart', noSelect, true)
                this.classList.add('moving')
                this.classList.toggle('move-locked', col.locked)

                if( !col.locked ){
                    this.parentElement.style.setProperty(`--grid-col-${col.num}-opacity`, '.35')
                    ghost = createMoveGhost(col)
                    scrollFrame = requestAnimationFrame(autoScroll)
                }
            }

            if( col.locked ) return

            // the ghost follows the pointer (horizontally, like the column would)
            ghost.style.transform = `translateX(${lastX - startX}px)`

            update()
        }

        // rects are read each frame, so scrolling mid drag is fine
        let update = ()=>{
            frame ||= requestAnimationFrame(()=>{
                frame = null
                result = this.moveResult(col, lastX)
                this.showMoveIndicator(col, result)
            })
        }

        // scroll the list while the pointer is near (or past) the edge of its scrollable area
        let autoScroll = ()=>{
            let dx = this.moveScrollAmount(lastX)

            if( dx ){
                let scroller = this.list?.list || this
                let before = scroller.scrollLeft
                scroller.scrollLeft += dx
                if( scroller.scrollLeft != before ) update()
            }

            scrollFrame = requestAnimationFrame(autoScroll)
        }

        let end = e=>{
            window.removeEventListener('pointermove', move)
            window.removeEventListener('pointerup', end)
            window.removeEventListener('pointercancel', end)
            window.removeEventListener('keydown', cancel, true)

            if( !moving ) return

            if( frame ) cancelAnimationFrame(frame)
            if( scrollFrame ) cancelAnimationFrame(scrollFrame)
            document.removeEventListener('selectstart', noSelect, true)
            this.classList.remove('moving', 'move-locked')
            this.parentElement.style.removeProperty(`--grid-col-${col.num}-opacity`)
            ghost?.remove()
            this.showMoveIndicator()

            // the click after a drag shouldn't sort the column
            let stopClick = e=>e.stopPropagation()
            window.addEventListener('click', stopClick, true)
            setTimeout(()=>window.removeEventListener('click', stopClick, true))

            if( e?.type != 'pointerup' || col.locked ) return

            result = this.moveResult(col, lastX)
            if( !result ) return

            let isDefault = result.every((c, i)=>c.num == i+1)
            this.colOrder(isDefault ? null : result.map(c=>c.id))
            this.applyOrder()
        }

        let cancel = e=>{
            if( e.key != 'Escape' ) return
            e.stopPropagation()
            end()
        }

        window.addEventListener('pointermove', move)
        window.addEventListener('pointerup', end)
        window.addEventListener('pointercancel', end)
        window.addEventListener('keydown', cancel, true)
    }

    // px to scroll this frame when moving a col with the pointer at `x` (0 when not near an edge)
    // the scrollable area is between any sticky cols, so the edge zone is just inside them
    moveScrollAmount(x){
        let rect = this.getBoundingClientRect()
        let left = rect.left
        let right = rect.right

        // only sticky cols that are currently stuck to an edge cover the scrolling area
        this.cols.forEach(col=>{
            let sticky = col.el.getAttribute('sticky')
            if( sticky === null ) return

            let r = col.el.getBoundingClientRect()
            if( !r.width ) return

            let style = getComputedStyle(col.el)

            if( sticky == 'right' ){
                if( Math.abs(rect.right - r.right - (parseFloat(style.right)||0)) <= 2 )
                    right = Math.min(right, r.left)
            }
            else if( Math.abs(r.left - rect.left - (parseFloat(style.left)||0)) <= 2 )
                left = Math.max(left, r.right)
        })

        // faster the closer to (or further past) the edge
        let speed = dist=>Math.round(MOVE_SCROLL_SPEED * Math.min(1, (MOVE_SCROLL_EDGE - dist) / MOVE_SCROLL_EDGE + .2))

        if( x > right - MOVE_SCROLL_EDGE ) return speed(right - x)
        if( x < left + MOVE_SCROLL_EDGE ) return -speed(x - left)
        return 0
    }

    // the order if `col` were dropped at `x` (null if nothing would change)
    moveResult(col, x){
        let order = this.orderedCols
        let targets = order.filter(c=>c != col && c.el.getBoundingClientRect().width > 0)

        let target = targets.find(c=>x < c.el.getBoundingClientRect().right) || targets.at(-1)
        if( !target ) return null

        let rect = target.el.getBoundingClientRect()
        let after = x > rect.left + rect.width / 2

        let seq = order.filter(c=>c != col)
        seq.splice(seq.indexOf(target) + (after ? 1 : 0), 0, col)

        let result = this.fillOrder(seq)
        return result.every((c, i)=>c == order[i]) ? null : result
    }

    // a line where `col` will land, from the header down through the visible rows
    // (on document.body so it's not a grid item picking up cell styles, and can cover the rows)
    showMoveIndicator(col, result){

        if( !result ){
            this.moveIndicator?.remove()
            this.moveIndicator = null
            return
        }

        let i = result.indexOf(col)
        let isVisible = c=>c.el.getBoundingClientRect().width > 0
        let prev = result.slice(0, i).reverse().find(isVisible)
        let next = result.slice(i+1).find(isVisible)
        let x = prev ? prev.el.getBoundingClientRect().right : next.el.getBoundingClientRect().left

        let top = this.getBoundingClientRect().top
        let bottom = Math.min(window.innerHeight, this.parentElement.getBoundingClientRect().bottom)

        if( !this.moveIndicator ){
            this.moveIndicator = document.createElement('div')
            Object.assign(this.moveIndicator.style, {
                position: 'fixed',
                width: '3px',
                borderRadius: '2px',
                background: 'var(--theme, #2e7d32)',
                boxShadow: '0 0 0 1px var(--theme-bgd, #fff)',
                pointerEvents: 'none',
                zIndex: 100000,
            })
            document.body.appendChild(this.moveIndicator)
        }

        Object.assign(this.moveIndicator.style, {
            left: (x - 1.5)+'px',
            top: top+'px',
            height: Math.max(0, bottom - top)+'px'
        })
    }

    addResizeHandle(col){
        let handle = document.createElement('div')
        handle.className = 'col-resize'
        handle.title = 'Drag to resize (double click to reset)'

        // don't let the handle trigger the column's sort
        handle.addEventListener('click', e=>e.stopPropagation())
        handle.addEventListener('dblclick', e=>{
            e.stopPropagation()
            this.colWidths?.({_merge: true, [col.id]: null})
            this.applyProps()
        })
        handle.addEventListener('pointerdown', e=>this.startResize(e, col))

        col.el.appendChild(handle)
    }

    startResize(e, col){
        if( e.button !== 0 ) return

        e.preventDefault()
        e.stopPropagation()

        let handle = e.currentTarget
        let prop = `--grid-col-${col.num}-width`
        let startX = e.clientX
        let startW = col.el.getBoundingClientRect().width
        let width = startW
        let frame

        // dragging over the rows shouldn't select their text
        let noSelect = e=>e.preventDefault()
        document.getSelection()?.removeAllRanges()
        document.addEventListener('selectstart', noSelect, true)

        handle.setPointerCapture(e.pointerId)
        handle.classList.add('resizing')
        this.classList.add('resizing')

        let move = e=>{
            width = Math.round(Math.max(MIN_COL_WIDTH, startW + e.clientX - startX))

            // set the width once per frame (each set relayouts every row)
            frame ||= requestAnimationFrame(()=>{
                frame = null
                this.parentElement.style.setProperty(prop, width+'px')
            })
        }

        // capture is released on pointerup/cancel, and also if the handle is removed mid drag
        let end = ()=>{
            handle.removeEventListener('pointermove', move)
            handle.removeEventListener('lostpointercapture', end)
            document.removeEventListener('selectstart', noSelect, true)
            handle.classList.remove('resizing')
            this.classList.remove('resizing')

            if( frame ) cancelAnimationFrame(frame)

            // ignore a click or tiny accidental drag (keeps a flexible `w` like `1fr`)
            if( Math.abs(width - startW) <= 2 ){
                this.applyProps()
                return
            }

            this.parentElement.style.setProperty(prop, width+'px')
            this.colWidths?.({_merge: true, [col.id]: width})
        }

        handle.addEventListener('pointermove', move)
        handle.addEventListener('lostpointercapture', end)
    }

})

export default customElements.get('b-list-header')


const MIN_COL_WIDTH = 30
const MOVE_THRESHOLD = 5 // px a header must be dragged before it starts moving (so a click still sorts)
const MOVE_SCROLL_EDGE = 60 // px from the edge of the list where moving a col starts scrolling it
const MOVE_SCROLL_SPEED = 20 // max px scrolled per frame

// same api as a `store.create()` fn, but kept in memory (for lists without a `key`)
function memoryStore(){
    let data
    return val=>{
        if( val === undefined ) return data
        if( val === null ) return data = undefined

        if( Array.isArray(val) || typeof val != 'object' || !val._merge )
            return data = val

        let {_merge, ...vals} = val
        data = {...(data||{}), ...vals}

        for( let k in data )
            if( data[k] === null || data[k] === undefined ) delete data[k]
    }
}

// a copy of the header cell that follows the pointer while moving a column
function createMoveGhost(col){
    let rect = col.el.getBoundingClientRect()
    let ghost = document.createElement('div')
    ghost.textContent = col.label

    Object.assign(ghost.style, {
        position: 'fixed',
        left: rect.left+'px',
        top: rect.top+'px',
        width: Math.min(rect.width, 320)+'px',
        height: rect.height+'px',
        boxSizing: 'border-box',
        padding: '0 .75em',
        display: 'flex',
        alignItems: 'center',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
        font: getComputedStyle(col.el).font,
        fontWeight: 'bold',
        color: 'var(--theme-text, inherit)',
        background: 'var(--theme-bgd, #fff)',
        border: 'solid 2px var(--theme, #2e7d32)',
        borderRadius: '4px',
        boxShadow: '0 4px 12px rgba(0,0,0,.25)',
        cursor: 'grabbing',
        pointerEvents: 'none',
        zIndex: 100001,
    })

    document.body.appendChild(ghost)
    return ghost
}

// is the pointer on something in the header cell that has its own click (ex: a button)?
function isInteractive(e, cellEl){
    for( let el of e.composedPath() ){
        if( el == cellEl ) return false
        if( el.matches?.('b-btn, button, a, input, textarea, select, check-box, select-field, text-field, [contenteditable], [slot="control"], .col-resize') )
            return true
    }
    return false
}

function isCell(el){
    return !el.hidden && !el.slot && !['STYLE', 'SLOT'].includes(el.tagName) && el.getAttribute('cell') != 'no' //&& el.checkVisibility()
    // return !el.hidden && el.tagName != 'STYLE' && el.getAttribute('cell') != 'no'
}

export function applyGrid(el, {start=1, end}={}){

    let children = Array.from(el.shadowRoot.children).filter(el=>isCell(el))

    if( !end ) end = children.length + start - 1

    let nums = range(start, end)

    el.style.setProperty('grid-template-columns', nums.map(num=>`var(--grid-col-${num}-width)`).join(' '))

    children.forEach((el, i)=>{
        let num = nums[i]
        el.style.setProperty('visibility', `var(--grid-col-${num}-visibility, visible)`)
        el.style.setProperty('height', `var(--grid-col-${num}-height, auto)`)
    })
}


// import { LitElement, html, css } from 'lit'

customElements.define('b-list-header-sort', class extends LitElement{

    static properties = {
        icon: {type: String}
    }

    static styles = css`
        :host {
            display: flex;
            align-items: center;
            line-height: 0;
            --b-btn-icon-rotate: 90deg;
        }
    `

    constructor(){
        super()
        this.icon = 'arrow_right_alt' // TODO: global customize?
    }

    render(){return html`
        <b-icon name=${this.icon}></b-icon>
    `}

})

// export default customElements.get('b-list-header-sort')