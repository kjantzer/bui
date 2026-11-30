/*
	Popover
*/
import Popper from 'popper.js'
import device from '../../util/device'

// is the element inside a popover (through shadow roots)?
function inPopover(el){
	while( el ){
		if( el.classList?.contains('popover') ) return true
		el = el.parentElement || el.getRootNode?.().host
	}
	return false
}

// the page never scrolls sideways (html/body overflow: hidden), but focusing something in a popover before it's
// placed (ex: off the right edge) can scroll it there, jumping the whole app: put it back
document.addEventListener('scroll', e=>{
	let el = e.target == document ? document.scrollingElement : e.target
	if( (el == document.documentElement || el == document.body) && el.scrollLeft )
		el.scrollLeft = 0
}, true)

const styles = require('./style.less')

export const DefaultOpts = {
	align: 'bottom',
	className: '',
	clickToggles: true,
	closeOnHide: true,
	maxHeight: 'auto',
	maxHeightThreshold: 400,
	maxWidth: '',
	width: '',
	flip: true,
	overflowBoundry: null, // (none: its scroll parent, or the window when opened inside another popover)
	onClose: ()=>{},
	onKeydown: e=>{}
}

const OpenPopovers = []
let WatchingClicks = false
let WatchingKeyboard = false

const WatchClicks = function(e){
		
	let found = false
	let close = []
	let target = e.path ? e.path.find(el=>el.popOver) : e.target

	// the clicked target already has a popover and has the "toggle" setting, so close the current popover
	if( target && target.popOver && typeof target.popOver != 'function' 
	&& target.popOver.view != target && target.popOver.opts.clickToggles ){

		// tooltips should be shown on mouseover, so dont close on a click
		if( !target.popOver.isTooltip )
			target.popOver._close()

		e.preventDefault()
		e.stopPropagation()
		return false
	}
	
	// close all popovers not part (nested) within the clicked target
	// (`opts.keepOpenFor(path)`: clicks it returns true for count as inside, ex: btns that change what's shown)
	let path = e.composedPath ? e.composedPath() : []
	OpenPopovers.slice(0).reverse().forEach(dd=>{
		if( !found && !dd.contains(target) && !dd.opts.keepOpenFor?.(path, e) ){
			close.push(dd)
			
		// as soon as one of the popovers is nested, all others that follow will be nested, no reason to continue testing
		}else{
			found = true
		}
	})
	
	close.forEach(dd=>dd._close())
}

const WatchKeyboard = function(e){
	let popover = OpenPopovers.slice(0).pop()
	popover._onKeydown(e)
}

// any open (not tooltips)? ex: the app sidebar stays hover expanded while a menu is open
export function hasOpenPopovers(){
	return OpenPopovers.some(dd=>!dd.isTooltip)
}

export function closeAllPopovers(){
	OpenPopovers.forEach(dd=>{
		dd.close()
	})
}

export default class Popover {
	
	constructor(target, view, opts={}){
		
		opts = Object.assign({}, DefaultOpts, opts)
		
		if( !WatchingClicks ){
			WatchingClicks = true
			window.addEventListener(device.isMobile?'touchend':'mousedown', WatchClicks, !device.isMobile)
		}
		
		if( !WatchingKeyboard ){
			WatchingKeyboard = true
			window.addEventListener('keydown', WatchKeyboard, !device.isMobile)
		}
		
		if( typeof view == 'string' ){

			if( customElements.get(view) ){
				view = document.createElement(view)
			}else{
				let _view = document.createElement('div')
				_view.classList.add('tooltip')
				_view.innerHTML = view
				view = _view
			}
		}

		this.closePopoverRequested = this.closePopoverRequested.bind(this)
		
		if( window.Backbone && view instanceof window.Backbone.View )
			view = view.el

		this.opts = opts
		this.view = view

		this.view.addEventListener('close-popover', this.closePopoverRequested)
		
		this.view.classList.add('__view') // DEPRECATED
		this.view.setAttribute('in-popover', '')
		
		this.el = document.createElement('div')
		this.el.classList.add('popover')
		this.el.innerHTML = '<span class="__arrow" x-arrow><span class="__arrow" x-arrow></span></span>'
		this.el.appendChild(view)
		document.body.append(this.el)

		if( !opts.width && opts.matchTargetWidth ){
			let targetWidth = target.clientWidth

			if( opts.matchTargetWidth === true && targetWidth < 80 && target.parentElement)
				targetWidth = target.parentElement.clientWidth
			else if( opts.matchTargetWidth && opts.matchTargetWidth !== true && opts.matchTargetWidth.clientWidth )
				targetWidth = opts.matchTargetWidth.clientWidth

			opts.width = targetWidth+'px'
		}

		if( this.opts.inverse )
			this.el.classList.add('inverse')
		
		if( this.opts.className ){
			this.opts.className.trim()
								.split(' ')
								.forEach(className=> className ? this.el.classList.add(className.trim()) : null);
		}
		
		this.el.popOver = this
		this.view.popOver = this
		
		this.positionOver(target)
		
		// watch for the view to add elements so we can adjust position
		this.mutationObserver = new MutationObserver(this.viewMutated.bind(this));
		this.mutationObserver.observe(this.view, { attributes: true, childList: true, subtree: false });

		// placed again as its size changes (ex: a menu's results render after it opens; or it hangs off the edge)
		this.resizeObserver = new ResizeObserver(()=>this.popper?.update())
		this.resizeObserver.observe(this.el)
		
		// keep track of open popovers so we can remove them later
		OpenPopovers.push(this)
	}

	get isTooltip(){
		return this.opts.className.includes('tooltip') 
	}

	// (also calls onClose, so the view/opener know it closed)
	closePopoverRequested(){
		this._close()
	}

	positionOver(target){

		this.clearTarget()
		let opts = this.opts

		if( !target ) return

		if( target instanceof MouseEvent 
		|| target instanceof KeyboardEvent 
		|| target instanceof PointerEvent
		|| (target instanceof CustomEvent && target.clientX && target.detail?.clientX) ){
			target = this.createInvisiblePlaceholderTarget(target)
		}

		this.target = target
		this.target.popOver = this

		// marks what it opened from (ex: a btn shows it's open); not for tooltips (`markTarget: false`)
		if( this.opts.markTarget !== false ){
			if( this.target._popoverTarget )
				this.target._popoverTarget.classList.add('popover-open')
			else
				this.target.classList.add('popover-open')
		}

		if( !this.popper ){

			// set position of the popover using Popper
			this.popper = new Popper(target, this.el, {
				placement: opts.align,
				removeOnDestroy: true,
				onCreate: this._onPositionCreate.bind(this),
				onUpdate: this._onPositionUpdate.bind(this),
				modifiers: {
					inner: {
						enabled: opts.inner || false
					},
					offset: {
						enabled: opts.offset?true:false,
						offset: opts.offset
					},
					flip: {
						enabled: opts.flip
					},
					preventOverflow: {
						enabled: opts.preventDefault !== undefined ? opts.preventDefault : true, // FIXME: confusing naming and not sure it works
						// (opened from inside another popover: the window, else it's kept inside that one, often narrower;
						// a click point's placeholder: what was clicked)
						boundariesElement: opts.overflowBoundry || (inPopover(target._popoverTarget || target) ? 'window' : 'scrollParent'),
						// priority: []
						// (by side: `bottom-start`/`bottom-end` shift sideways too, so they stay on screen)
						priority: ['top', 'bottom'].includes(opts.align.split('-')[0]) ? ['left', 'right'] : ['top', 'bottom']
					}
				}
			});

		}else{
			this.popper.reference = target
			this.popper.update()
		}
	}

	createInvisiblePlaceholderTarget(e){
		let target = document.createElement('div')
		target._popoverTarget = (e._popoverTarget || e.currentTarget)
		target.classList.add('popover-invisible-placeholder')
		target.style.position = 'absolute'
		
		if( e.clientX || e.detail?.clientX ){

			if( !Object.isFrozen(e) ){
				e._popoverTarget = target._popoverTarget
				Object.freeze(e)
			}

			target.style.left = (e.clientX||e.detail?.clientX)+'px'
			target.style.top = (e.clientY||e.detail?.clientY)+'px'

		}else if( e instanceof KeyboardEvent ){
			// https://stackoverflow.com/a/16210994/484780
			let root = e.target.getRootNode() // shadowRoot or window
			let range = root.getSelection().getRangeAt(0)
			let rect = range.getBoundingClientRect()

			target.style.left = rect.x+'px'
			target.style.top = rect.y+'px'
			target.style.height = rect.height+'px'
		}

		document.body.appendChild(target)
		return target
	}
	
	contains(target){
		if( !target ) return false
		if( this.el.contains(target) )
			return true
		
		// let parentPopover = this.parentPopover
		// if( parentPopover && parentPopover.contains(target) )
		// 	return true
		
		let targetParent = target.parentElement && target.parentElement.popOver
		if( targetParent && this.el.contains(targetParent.target) )
			return true
			
		return false
	}
	
	get parentPopover(){
		let parentPopover = false
		let parent = this.target
		while(parent && !parentPopover){
			parent = parent.parentElement
			if( parent && parent.popOver )
				parentPopover = parent
		}
		return parentPopover
	}
	
	get isNested(){
		return !!this.parentPopover
	}
	
	viewMutated(mutationsList, observer){
		this._updatePosition()
	}

	clearTarget(){
		if( !this.target ) return

		this.target.popOver = null

		if( this.target.classList.contains('popover-invisible-placeholder') ){
			if( this.target._popoverTarget )
				this.target._popoverTarget.classList.remove('popover-open')
				
			this.target.remove()
		}else
			this.target.classList.remove('popover-open')

		this.target = null
	}
	
	close(){
		
		// if( !this.target || !this.target.popOver ) return; // why was I doing this?
		if( !this.target ) return;
		
		this.el.popOver = null
		this.view.popOver = null
		this.view.removeAttribute('in-popover', '')

		this.view.removeEventListener('close-popover', this.closePopoverRequested)

		this.mutationObserver.disconnect()
		this.resizeObserver?.disconnect()
		this.popper.destroy()

		this.target.emitEvent?.('popover:closed')

		this.clearTarget()
		
		// remove this from the list of open popovers as well as all popovers after it
		var indx = OpenPopovers.indexOf(this)
	    if( indx > -1 ){

			// if tooltip, then only remove this popover
			if( this.isTooltip )
				OpenPopovers.splice(indx, 1)
			else
	        OpenPopovers.splice(indx).forEach((dd,i)=>{
				if( i > 0 ){
					dd._close() // close all popovers nested inside of this one
				}
			})
		}
		
		// no more popovers, remove event listners
		if( OpenPopovers.length == 0 ){
			WatchingClicks = false
			window.removeEventListener(device.isMobile?'touchend':'mousedown', WatchClicks, true)
			
			WatchingKeyboard = false
			window.removeEventListener('keydown', WatchKeyboard, !device.isMobile)
		}
	}
	
	// internal close method that also triggers the onClose callback
	_close(){
		this.close()
		if( this.view?.onClose ) this.view.onClose()
		this.opts.onClose&&this.opts.onClose()
	}
	
	_updatePosition(){
		this.popper?.update() // (the view can change after the popover closed)
	}
	
	_onPositionCreate(data){
		this._setDimensions(data)
	}
	
	_onPositionUpdate(data){
		if( data.hide && this.opts.closeOnHide )
			this._close()
	}

	_setDimensions(data){

		let arrowH = data.arrowElement.offsetHeight
		let top = data.offsets.reference.top
		// NOTE: bottom of element in relation to top of window
		let bottom = data.offsets.reference.bottom

		data.instance.modifiers.forEach(m=>{
			if( m.name == 'preventOverflow' && m.boundaries ){

				let offset = (window.outerHeight * .035)

				// TODO: needs improvement when alignmen is not bottom-*
				let h = (window.innerHeight) - bottom - (arrowH*2) - offset

				// if the popover view becomes less than 1/4 of the screen
				// calc height from the top (alignment will switch)
				if( h <= window.innerHeight/4 )
					h = top - (arrowH*2) - offset

				this.maxHeight = h
				this.view.style.width = this.opts.width||this.view.style.width
				this.view.style.maxWidth = this.opts.maxWidth||this.view.style.maxWidth
			}
		})
	}
	
	_onKeydown(e){

		if( this.opts.closeOnEsc && e.key == 'Escape' )
			this.close()
		
		if( this.opts.onKeydown )
			this.opts.onKeydown(e)
	}
	
	set maxHeight(val){
		if( this.opts.maxHeight != 'auto' )
			this.view.style.maxHeight = this.opts.maxHeight
		else if( this.opts.maxHeight !== false )
			this.view.style.maxHeight = val+'px'
	}
	
}