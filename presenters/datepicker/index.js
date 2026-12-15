import { LitElement, html } from 'lit'
import {live} from 'lit/directives/live.js'
import '../../helpers/lit/virtualizer'
import {virtualizerRef} from '@lit-labs/virtualizer/virtualize.js'
import dayjs from 'dayjs'
import styles from './styles'
import './month'
import './presets'
import daterange, {label} from './daterange'

export {label}

// scrolling to a month uses scrollIntoView, which moves every ancestor too (even `overflow: hidden` ones, ex: the view
// a list's filters are in); only the months should move
function keepScroll(el, fn){
    let moved = []
    for( let node = el; node; node = node.assignedSlot || node.parentNode || node.host ){
        if( node instanceof Element ) moved.push([node, node.scrollTop, node.scrollLeft])
    }
    fn()
    moved.forEach(([node, top, left])=>{
        if( node.scrollTop != top ) node.scrollTop = top
        if( node.scrollLeft != left ) node.scrollLeft = left
    })
}

customElements.define('b-datepicker', class extends LitElement{

    static get styles(){return styles}

    static get properties(){return {
        value: {type: String},
        min: {type: String},
        max: {type: String},
        range: {type: Boolean, reflect: true},
        inputs: {type: Boolean, reflect: true},
        btns: {type: Object, reflect: true},
        active: {type: String, reflect: true},
        presets: {type: Array},
        applyPresetSelect: {type: Boolean}
    }}
    
    constructor({
        range = true,
        inputs = true,
        btns=true,
        value = new Date(),
        min = '1975-01-01',
        max = '2099-12-31',
        presets = [],
        applyPresetSelect = false
    }={}){
        super()

        this.range = range
        this.inputs = inputs
        this.btns = btns
        this.value = value
        this.min = min
        this.max = max
        this.active = 'start'
        this.presets = presets
        this.applyPresetSelect = applyPresetSelect

        this.onSelectedRangeChange.bind(this)
        this.daysHeader = dayjs.weekdaysMin()

        this.applyMonths()
    }

    set value(val){

        if( !val ) return
        
        if( !Array.isArray(val) ){
            
            if( typeof val == 'string' )
                val = val.split(',')
            else if( val.format ){
                val = val.format('MM/DD/YYYY')
                val = [val, val]
            }
            else
                val = [val.start||val, val.end||val]

            val[1] = val[1] || val[0]
        }

        if( this.selectedRange ){
            this.selectedRange.range = val
            this.scrollToDate(this.selectedRange.active)
        }else{
            this._value = val
        }
    }
    
    get value(){
        // if( !this.selectedRange ) return null

        let dbFormat = 'YYYY-MM-DD'
        if( this.range )
            return {
                start: this.selectedRange?.start.format(dbFormat),
                end: this.selectedRange?.end.format(dbFormat)
            }
        else
            return this.selectedRange?.start.format(dbFormat)
    }

    get label(){
        return this.selectedRange.label
    }

    applyMonths(){

        let min = dayjs(this.min).startOf('day')
        let max = dayjs(this.max).endOf('day')

        if( !this.selectedRange ){

            let [start, end] = this._value||[]
            delete this._value
            this.selectedRange = daterange(start, end, {min, max, range:this.range})
        }

        this.months = []
        while( min.isBefore(max) ){
            
            let d = min.clone()
            d.calendarDays = daysForDate(d)
            
            this.months.push(d)

            min = min.add(1, 'month')
        }
    }

    firstUpdated(){
        this.monthsList = this.$$('lit-virtualizer')
        this.selectedRange.on('change', this.onSelectedRangeChange.bind(this))
    }

    connectedCallback(){
        super.connectedCallback()
        this._didConnect = true
        this.requestUpdate() // (a reconnect renders the layout pinned to the selected range; else it opened on 1975)
    }

    // the pin is only close (months are measured as they render; ex: 3 months off with large days), so once
    // laid out, scroll to the selected range's month (twice: the first scroll measures the months around it)
    async updated(){
        if( !this._pinned ) return
        this._pinned = false

        await this.monthsList?.updateComplete // (first render: the virtualizer isn't set up yet)
        await this.monthsList?.layoutComplete
        this.scrollToMonth(this.indexOfDate('start'), 'start')
    }

    // months not rendered yet are estimated, so a far scroll lands off (ex: today, from 2025);
    // it scrolls again once the months around it are measured
    async scrollToMonth(index, location='center'){
        for( let i = 0; i < 2; i++ ){
            if( !this.isConnected || index < 0 || !this.monthsList?.[virtualizerRef]?._layout ) return
            keepScroll(this, ()=>this.monthsList.scrollToIndex(index, location))
            await this.monthsList.layoutComplete
        }
    }

    scrollToDate(date='start', location='center'){

        if( !this.monthsList ) return
        
        // timeout in case datepicker is in a closing popoover
        setTimeout(()=>{
            if( this.checkVisibility && !this.checkVisibility() ) return
            if( !this.monthsList[virtualizerRef]?._layout ) return // (not laid out yet; ex: just shown)

            this.scrollToMonth(this.indexOfDate(date), location)
        })
    }

    indexOfDate(date){

        if( date == 'today' )
            date = dayjs()

        if( ['start', 'end'].includes(date) ) 
            date = this.selectedRange[date]
            
        let index = this.months.findIndex(m=>m.isSame(date, 'month'))

        return index
    }

    // .layout for the lit-virtualizer
    // https://github.com/lit/lit/tree/main/packages/labs/virtualizer#framing-a-child-element-within-the-viewport
    get _layout(){

        let layout = {}

        // when reconnected to dom, pin to start of selected range (then scrolled there exactly; see updated)
        if( this._didConnect ){
            this._pinned = true
            layout.pin = {
                index: this.indexOfDate('start'),
                block: 'start'
            }
        }

        delete this._didConnect

        return layout
    }

    render(){return html`

        <b-datepicker-presets
            part="presets"
            .presets=${this.presets}
            @preset-selected=${this.onPresetSelected}
        ></b-datepicker-presets>

        <header part="header">

            <input part="custom-date" type="text" placeholder="Type a date (ex: 90 day or 1 yr)" @change=${this.onCustomDateChange}>

            <input part="input" type="text" placeholder="Start date" .key=${'start'}
                .value=${live(this.selectedRange.start.format('MMM D, YYYY'))}
                @focus=${this.dateInputFocused}
                @change=${this.dateInputChange} >
            
            ${this.range?html`
            
            <b-text muted>–</b-text>

            <input part="input" type="text" placeholder="End date" .key=${'end'}
                .value=${live(this.selectedRange.end.format('MMM D, YYYY'))}
                @focus=${this.dateInputFocused}
                @change=${this.dateInputChange} >

            `:''}
        </header>

        <div part="months-header" class="day-header">${this.daysHeader.map(day=>html`
            <div>${day}</div>
        `)}</div>
        
        <main>
        <lit-virtualizer
            part="months"
            .items=${this.months}
            .renderItem=${this.renderMonth.bind(this)}
            .layout=${this._layout}
            @date-selected=${this.onDateSelected}
        ></lit-virtualizer>
        </main>

        <footer part="footer">
            <b-btn clear @click=${this.clearDates} class="clear"
                ?hidden=${this.btns?.clear!==true}>Clear</b-btn>

            <b-btn clear @click=${this.cancelDate}>Cancel</b-btn>
            <b-btn clear color="theme" @click=${this.applyDate}>Apply</b-btn>
        </footer>
    `}

    renderMonth(date){return html`
        <b-datepicker-month 
            .date=${date}
            .selectedRange=${this.selectedRange}
        ></b-datepicker-month>
    `}

    clearDates(){
        this.emitEvent('clear')
        this.emitEvent('done', {action: 'clear'})
    }

    cancelDate(){
        this.emitEvent('cancel')
        this.emitEvent('done', {action: 'cancel'})
    }

    applyDate(){
        this.emitEvent('apply', this.value)
        this.emitEvent('done', {action: 'apply', value: this.value})
    }

    onSelectedRangeChange(prop, val){
        if( prop == 'active' )
            return this.active = val

        
        this.requestUpdate()
    }

    onPresetSelected(e){
        let {start, end} = e.detail
        this.selectedRange.range = [start, end]
        this.selectedRange.active = 'end'

        if( this.applyPresetSelect )
            this.applyDate()
        else
            setTimeout(()=>{
                this.scrollToDate('end')
            },100)
    }

    /* calendar */
    onDateSelected(e){
        let {date, month} = e.detail
        
        if( date )
            this.selectedRange[this.selectedRange.active] = date

        if( month ){

            this.selectedRange.range = [
                month.startOf('month'), 
                this.range ? month.endOf('month') : month.startOf('month')
            ]
        }
    }

    /* input */
    dateInputFocused(e){
        this.selectedRange.active = e.target.key
        this.scrollToDate(this.selectedRange.active)
    }

    onCustomDateChange(e){
        
        let {start, end} = stringToDateRange(e.target.value, {
            start: this.selectedRange.start,
            end: this.selectedRange.end
        })

        if( start && end ){
            start = start.format('YYYY-MM-DD')
            end = end.format('YYYY-MM-DD')
            
            this.selectedRange.range = [start, end]
            this.scrollToDate(this.selectedRange.start, 'start') // not working quite right
        }

        return e.target.value = ''
    }

    dateInputChange(e){
        let {key, value} = e.target

        try {
            this.selectedRange[key] = value
            this.scrollToDate(key)

        }catch(err){
            this.update()
        }
    }

})

export default customElements.get('b-datepicker')


function daysForDate(date){
    
    let start = date.day()
    let numDays = date.daysInMonth()
    
    // array of empty day "slots"
    let numWeeks = Math.ceil((start+numDays) / 7)
    let days = new Array(7*numWeeks).fill('')
    let i = 0

    // fill with real days
    while(i<numDays){ days[i+start] = ++i }

    return days
}


// TODO: move to util or helpers?
// inspired by: https://twitter.com/syntaxfm/status/1775907339792490785
export function stringToDateRange(value, {start, end}={}){

    let _start, _end // new values

    start ||= dayjs()
    end ||= dayjs()

    if( ['now', 'today'].includes(value) ){
        _start = _end = dayjs()
    }
        
    if( value == 'this year' ){
        _start = dayjs().startOf('year')
        _end = _start.endOf('year')
    }

    let customMonth = _start ? null : value.match(/^(-\d?)?([a-z]{3})\s?(\d{2,4})?$/i)

    if( customMonth ){
        let [,shift, month, year] = customMonth
        year ||= new Date().getFullYear()

        let date = dayjs(`${month} 1, ${year}`)

        if( shift )
            date = date.add(parseInt(shift)||-1, 'year')

        _start = date
        _end = date.endOf('month')

    }
    
    let custom = _start ? null : value.match(/^([-+])?(\d+)\s?(years?|yr|months?|mo|weeks?|wk|days|d?)?(?: (ago))?$/i)

    customDate: if( custom ){

        let [,shift, unit, period, range] = custom
        if( period == 'yr') period = 'year'
        if( period == 'mo') period = 'month'
        if( period == 'wk') period = 'week'
        if( period == 'd') period = 'day'

        unit = parseInt(unit)

        // assume month (1 = janary)
        if( !period && unit <= 12 ){
            _start = start.set('month', unit-1).startOf('month') // dayjs treats as 0-index; 0 = jan
            _end = _start.endOf('month')
            break customDate
        }

        if( !period && unit <= 365 )
            period = 'day'

        // assume shorthand year "24" for 2024
        // if( !period && unit > 12 && unit < 99 ){
        //     unit += 2000
        //     _start = dayjs().set('year', unit).startOf('year')
        //     _end = _start.endOf('year')
        //     break customDate
        // }

        if( !period && unit > 1900 && unit < 2099 ){
            _start = dayjs().set('year', unit).startOf('year')
            _end = _start.endOf('year')
            break customDate
        }

        // treat unit as negative unless specified
        if( shift != '+' )
            unit = unit * -1

        let date = shift ? start : dayjs()

        date = date.add(unit, period)

        _start = date
        _end = shift ? end : date

        if( range )
            _start = _start.add(unit, period)
        else
            _end = shift ? _end.add(unit, period) : _end.add(Math.abs(unit), period)
    }

    return {start: _start, end: _end}
}