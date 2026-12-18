/*
    # Scroll Axis

    Touch scrolling for something that scrolls both ways (ex: a wide list): each swipe goes one way only,
    up and down or sideways, whichever it started as. (Browsers let a swipe drift both ways at once.)

    ```js
    import bindScrollAxis from 'bui/util/scroll-axis'

    bindScrollAxis(el)
    ```

    - up and down is the browser's own scrolling, kept from going sideways with `touch-action: pan-y`
    - sideways is done here (browsers can't be told to allow one or the other), and glides to a stop after a flick
    - a swipe made while it's still moving goes the way it's moving; once it stops, the next can go either way
    - while there's nothing to scroll sideways, `el` is left alone (so a parent can still be swiped)
    - a mouse or trackpad isn't affected
*/

const LOCK_DISTANCE = 4 // px moved before deciding (browsers start scrolling by about 10)
const GLIDE = .998 // speed kept each ms after letting go, like iOS
const MIN_VELOCITY = .05 // px/ms; slower than this is stopped
const STILL_MOVING = 100 // ms since it last scrolled
const RECENT = 100 // ms; the speed of a flick is measured over the end of it

export default function bindScrollAxis(el){

    if( !(navigator.maxTouchPoints > 0 || 'ontouchstart' in window) ) return

    let swipe = null
    let glide = null

    const max = ()=>el.scrollWidth - el.clientWidth

    // (set ahead of time: browsers read it before `touchstart`)
    const update = ()=>{
        let action = max() > 1 ? 'pan-y pinch-zoom' : ''
        if( el.style.touchAction != action ) el.style.touchAction = action
    }

    let queued = null
    const queueUpdate = ()=>queued ??= requestAnimationFrame(()=>{ queued = null; update() })
    new ResizeObserver(queueUpdate).observe(el)
    new MutationObserver(queueUpdate).observe(el, {childList: true})

    // the browser's own scrolling, after letting go too
    let top = el.scrollTop
    let movedAt = -Infinity
    el.addEventListener('scroll', ()=>{
        if( el.scrollTop == top ) return
        top = el.scrollTop
        movedAt = performance.now()
    }, {passive: true})

    const stopGlide = ()=>{
        cancelAnimationFrame(glide)
        glide = null
    }

    function startGlide(velocity){
        // (kept here, since browsers may round `scrollLeft`)
        let left = el.scrollLeft
        let last = performance.now()

        const step = now=>{
            let ms = Math.max(0, now - last)
            last = now
            left += velocity * ms
            velocity *= Math.pow(GLIDE, ms)
            el.scrollLeft = left
            glide = Math.abs(velocity) > MIN_VELOCITY && left > 0 && left < max() ? requestAnimationFrame(step) : null
        }
        glide = requestAnimationFrame(step)
    }

    // (capture: a list that's selecting stops these from getting any further)
    el.addEventListener('touchstart', e=>{
        let caught = glide !== null
        stopGlide()
        update()
        swipe = null
        if( e.touches.length > 1 || max() <= 1 ) return

        let {clientX: x, clientY: y} = e.touches[0]
        let moving = caught ? 'x' : performance.now() - movedAt < STILL_MOVING ? 'y' : null
        swipe = {x, y, caught, moving, axis: moving == 'y' ? 'y' : null}
    }, {passive: true, capture: true})

    el.addEventListener('touchmove', e=>{
        if( !swipe || swipe.axis == 'y' ) return
        if( e.touches.length > 1 ) return swipe = null

        let {clientX: x, clientY: y} = e.touches[0]

        if( !swipe.axis ){
            let dx = Math.abs(x - swipe.x)
            let dy = Math.abs(y - swipe.y)
            if( Math.max(dx, dy) < LOCK_DISTANCE ){
                if( swipe.moving == 'x' && e.cancelable ) e.preventDefault() // (or it could start up and down)
                return
            }

            // (not cancelable: the browser is already scrolling)
            swipe.axis = (swipe.moving == 'x' || dx > dy) && e.cancelable && !e.defaultPrevented ? 'x' : 'y'
            if( swipe.axis == 'y' ) return

            // from here, so it doesn't jump by the distance it took to decide
            Object.assign(swipe, {x, left: el.scrollLeft, moves: []})
        }

        if( e.cancelable ) e.preventDefault()
        el.scrollLeft = swipe.left + swipe.x - x
        swipe.moves.push({x, t: e.timeStamp})
        // (always the last two, for when they come slowly)
        swipe.moves = swipe.moves.filter((m, i, all)=>i >= all.length - 2 || e.timeStamp - m.t <= RECENT)
    }, {passive: false})

    el.addEventListener('touchend', e=>{
        let {axis, caught, moves} = swipe || {}
        swipe = null

        // touching it while it glides only stops it
        if( caught && !axis && e.cancelable ) return e.preventDefault()
        if( axis != 'x' ) return

        let [from, to] = [moves[0], moves.at(-1)]
        if( e.timeStamp - to.t > RECENT ) return // held still before letting go

        let velocity = (from.x - to.x) / Math.max(1, to.t - from.t)
        if( Math.abs(velocity) > MIN_VELOCITY ) startGlide(velocity)
    }, {passive: false, capture: true})

    el.addEventListener('touchcancel', ()=>swipe = null, {capture: true})
}
