/*
    # Rail Expand

    For the rows of `<b-app-sidebar hover-item>` (items, section labels): while the sidebar is a rail, the row under the
    mouse (or keyboard focus) expands over the content, and the rest of the rail stays as it is. The row is moved to the
    top layer (a popover) so the rail doesn't clip it; its wrapper keeps its place.

    ```js
    static styles = [css`...`, railExpandStyles]
    railExpand = new RailExpand(this, '.item') // (the host has a `rail` prop, and gets an `expanded` attribute)
    render(){return html`<div class="row"><div class="item">...</div></div>`}
    ```

    Styling vars: --b-app-sidebar-item-expanded-bgd
*/
import { css } from 'lit'
import {hasOpenPopovers} from '../../presenters/popover'

const SUPPORTED = 'showPopover' in HTMLElement.prototype
const DELAY = 80 // ms (so passing over the rail doesn't expand them)
const WARM = 250 // ms after one closes that the next expands right away (moving along the rail)
const SCROLL_SETTLE = 150 // ms after scrolling before one expands
let lastExpanded = 0
let lastScrolled = 0

export const railExpandStyles = css`
    :host([expanded]) .row > [popover] {
        --tint: transparent;
        position: fixed;
        inset: auto;
        top: var(--row-top);
        left: var(--row-left);
        box-sizing: border-box;
        width: max-content;
        height: var(--row-height);
        min-width: var(--row-width);
        max-width: 320px;
        margin: 0;
        padding-top: var(--row-padding);
        padding-bottom: var(--row-padding);
        border: none;
        border-radius: var(--b-app-sidebar-item-radius, 10px);
        overflow: visible;
        /* (stands out from the page and the views; the active tint is see-through) */
        background: linear-gradient(var(--tint), var(--tint)), var(--b-app-sidebar-item-expanded-bgd, var(--theme-bgd-accent));
        box-shadow: 0 0 0 1px rgba(var(--theme-text-rgb), .12), 0 2px 12px rgba(0,0,0,.25);
        animation: row-expand 120ms cubic-bezier(0.4, 0, 0.2, 1);
    }

    :host([expanded]) .row > [popover]:focus-visible {
        outline: 2px solid var(--theme);
    }

    /* (negative: room for the shadow) */
    @keyframes row-expand {
        from { clip-path: inset(-20px calc(100% - var(--row-width)) -20px -20px); }
        to { clip-path: inset(-20px); }
    }

    @media (prefers-reduced-motion: reduce) {
        :host([expanded]) .row > [popover] { animation: none; }
    }
`

// the sidebar an element is in; looks past shadow roots (ex: items in the open panels list)
export function hostSidebar(el){
    while( el ){
        let sidebar = el.closest?.('b-app-sidebar')
        if( sidebar ) return sidebar
        el = el.getRootNode?.().host
    }
}

export default class RailExpand {

    constructor(host, selector){
        this.host = host
        this.selector = selector
        this.onEnter = this.onEnter.bind(this)
        this.onLeave = this.onLeave.bind(this)
        this.onFocus = this.onFocus.bind(this)
        this.onWheel = this.onWheel.bind(this)
        this.onScroll = this.onScroll.bind(this)
        this.collapse = this.collapse.bind(this)
        this.dismiss = this.dismiss.bind(this)

        host.addController(this)
        host.addEventListener('dragstart', this.dismiss, true) // (before the browser draws the drag image)
    }

    get sidebar(){ return hostSidebar(this.host) }
    get enabled(){ return SUPPORTED && !!this.sidebar?.hoverItem }

    // (the row can be rendered later, or again; its wrapper hears the mouse since the row moves)
    hostUpdated(){
        let el = this.host.shadowRoot.querySelector(this.selector)
        if( el != this.el ){
            this.collapse()
            this.el = el
            this.row = el?.parentElement
            this.row?.addEventListener('pointerenter', this.onEnter)
            this.row?.addEventListener('pointerleave', this.onLeave)
            this.row?.addEventListener('focusin', this.onFocus)
            this.row?.addEventListener('focusout', this.collapse)
            this.row?.addEventListener('wheel', this.onWheel, {passive: false})
            this.row?.addEventListener('click', this.dismiss) // (its view or menu opens)
            this.row?.addEventListener('contextmenu', this.dismiss)
        }
        if( !this.host.rail ) this.collapse()
    }

    hostDisconnected(){ this.collapse() }

    onEnter(e){
        if( e.pointerType != 'mouse' ) return
        this.over = true // (not `:hover`: it doesn't match a row's parents while it's in the top layer)
        if( !this.host.rail ) return
        this.host.requestUpdate() // (the sidebar's hover setting may have changed: tooltip or not)
        if( !this.enabled ) return
        let warm = Date.now() - lastExpanded < WARM
        this.expandSoon(warm ? 0 : this.sidebar.hoverDelay ?? DELAY)
    }

    onLeave(){
        this.over = this.dismissed = false
        this.collapse()
    }

    // tabbed to with the keyboard
    onFocus(){
        if( !this.enabled || !this.el.matches(':focus-visible') ) return
        this.fromFocus = true
        this.expand()
    }

    expandSoon(delay){
        clearTimeout(this.timer)
        this.timer = setTimeout(()=>{
            if( this.dismissed ) return
            let wait = SCROLL_SETTLE - (Date.now() - lastScrolled)
            if( wait > 0 ) return this.expandSoon(wait)
            if( !hasOpenPopovers() ) this.expand()
        }, delay)
    }

    expand(){
        let {host, el, row} = this
        if( this.expanded || !host.rail || !host.isConnected || !el ) return

        // uneven padding (ex: a section label's space above it) is left out, so its text stays centered
        let {width, height} = el.getBoundingClientRect()
        let {paddingTop, paddingBottom} = getComputedStyle(el)
        this.offset = parseFloat(paddingTop) - parseFloat(paddingBottom)

        this.expanded = true
        row.style.height = height+'px' // (keeps its place in the rail)
        el.style.setProperty('--row-width', width+'px')
        el.style.setProperty('--row-height', (height - this.offset)+'px')
        el.style.setProperty('--row-padding', paddingBottom)
        this.place()
        host.toggleAttribute('expanded', true)
        el.popover = 'manual'
        el.showPopover()

        this.nav = this.sidebar.scrollArea
        this.nav?.addEventListener('scroll', this.onScroll)
    }

    place(){
        let rect = this.row.getBoundingClientRect()
        this.el.style.setProperty('--row-top', (rect.top + this.offset)+'px')
        this.el.style.setProperty('--row-left', rect.left+'px')
    }

    collapse(){
        clearTimeout(this.timer)
        this.fromFocus = false
        if( !this.expanded ) return
        this.expanded = false
        lastExpanded = Date.now()
        this.nav?.removeEventListener('scroll', this.onScroll)
        this.el.popover = null // (hides it too)
        this.el.removeAttribute('style')
        this.row.style.height = ''
        this.host.toggleAttribute('expanded', false)
    }

    // closed by using it: stays closed until the mouse comes back
    dismiss(){
        this.dismissed = !!this.over
        this.collapse()
    }

    // (focusing a row can scroll it into view)
    onScroll(){
        if( this.fromFocus ) return this.place()
        lastScrolled = Date.now()
        this.collapse()
    }

    // the top layer isn't in the nav's scroll area: scroll it ourselves (and for the rest of that scroll)
    onWheel(e){
        if( !this.expanded && !(this.wheeling && Date.now() - lastScrolled < SCROLL_SETTLE) ){
            this.wheeling = false
            return
        }
        if( e.ctrlKey ) return // (zoom)
        e.preventDefault()
        this.wheeling = true
        lastScrolled = Date.now()
        this.collapse()
        let nav = this.sidebar?.scrollArea
        if( nav ) nav.scrollTop += e.deltaY * (e.deltaMode == 1 ? 16 : 1)
        if( this.over ) this.expandSoon(SCROLL_SETTLE)
    }
}
