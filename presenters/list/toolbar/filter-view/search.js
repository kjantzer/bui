/*
    Lookup filter view: values found with a search (`url`, ex: a book), and/or typed in (`allowCreate`, ex: a tag)

    viewOpts:
    - url: search api (a string the term is added to, or `term=>url`)
    - parseResult: an api row → `{label, toolbarLabel, description, val, data}` (see a SearchProfile)
    - allowCreate: typed values can be added (the default without a `url`); `{termLength, label: term=>text}`
    - allowBulkSearch: a pasted list of IDs finds and adds each one
    - selections: how a value can be picked (default Is / Not), or `false`
    - suggestions: common values to pick from, when they're typed in
    - matchAny: the value that means "match any" (ex: 'OR'); shown as a Match all / Match any choice
    - pair: typed as a name and an optional value, saved as `name: value` (ex: `{name: 'Trait', value: 'Value'}`)
    - defaultMenu: shown before typing (values to pick, or `{text}` tips)
    - placeholder, defaultLabel, extendResults(menu, term)
*/
import { LitElement, html, css } from 'lit'
import isLitHTML from '../../../../helpers/lit/isLitHTML'
import device from '../../../../util/device'
import styles from './styles'
import {renderValue, asHTML, plain} from './selections'

customElements.define('b-list-filter-view-search', class extends LitElement{

    static properties = {
        term: {type: String},
        results: {attribute: false},
        loading: {type: Boolean},
        message: {type: String}
    }

    static styles = [styles, css`
        :host {
            display: flex;
            flex-direction: column;
            min-height: 0;
            flex: 1;
        }

        .top { padding: .6rem .75rem; flex-shrink: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: .5rem; }

        .scroll { flex: 1; min-height: 0; overflow: hidden auto; scrollbar-width: none; padding-bottom: .75rem; }

        .pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .4rem; }
        .pair .search { padding: 0 .75rem; }

        .match { display: flex; gap: .3rem; align-items: center; padding: 0 1rem .35rem; }

        .chips { display: flex; flex-wrap: wrap; gap: .35rem; padding: .2rem 1rem .4rem; }

        .add {
            display: flex;
            align-items: center;
            gap: .5rem;
            margin: 1px .4rem;
            padding: .4rem .6rem;
            border-radius: .5rem;
        }

        .add b-icon { color: var(--theme); }

        @media (hover) {
            .add:hover, .result:hover { background: var(--theme-bgd-accent); }
        }

        .result {
            display: block;
            margin: 1px .4rem;
            padding: .35rem .6rem;
            border-radius: .5rem;
            min-height: var(--filter-row, 2rem);
        }

        .result[on] { opacity: .5; }
    `]

    constructor(opts={}){
        super()
        this.opts = opts
        this.term = ''
        this.results = null
    }

    get selections(){
        return this.opts.selections === undefined ? ['Is', 'Not'] : this.opts.selections || null
    }

    get canType(){ return !this.opts.url && this.opts.allowCreate !== false }

    get matchAny(){ return this.opts.matchAny }

    render(){
        let values = this._values || (this._values = this._formatValues(this.filter?.value))
        let shown = values.filter(d=>d.val != this.matchAny)
        let term = this.term.trim()
        let tooShort = term.length < (this.opts.allowCreate?.termLength || 1)
        let defaults = (this.opts.defaultMenu || []).map(d=>typeof d == 'string' ? {label: d, val: d} : d)

        return html`
            <div class="top">
                ${this.opts.pair ? this.renderPair() : html`
                    <label class="search">
                        <b-icon name=${this.canType ? 'add' : 'search'}></b-icon>
                        <input type="text" nav .value=${this.term} placeholder=${this.opts.placeholder || 'Search'}
                            aria-label=${this.filter?.label || 'Search'} @input=${this.onInput} @keydown=${this.onKey} @paste=${this.onPaste}>
                        ${this.loading?html`<b-spinner></b-spinner>`
                        : this.term?html`<button class="erase" title="Clear" @click=${this.clear}><b-icon name="close"></b-icon></button>`:''}
                    </label>
                `}
            </div>

            <div class="scroll">
                ${this.message?html`<div class="note" role="status">${this.message}</div>`:''}

                ${this.canType && term && !tooShort && !this.opts.pair ? html`
                    <button class="add" nav @click=${()=>this.add(term)}>
                        <b-icon name="add"></b-icon><span>Add “${term}”</span>
                    </button>
                `:''}

                ${this.results ? this.renderResults(this.results) : ''}

                ${shown.length && !this.results ? html`
                    ${this.matchAny && shown.length > 1 ? this.renderMatch(values) : ''}
                    ${shown.map(d=>renderValue(
                        {...d, label: d.toolbarLabel || d.label, description: null, selections: this.selections},
                        {on: true, selection: d.selection, not: this.selections?.length == 2 && d.selection == this.selections[1]},
                        {onPick: (v, selection)=>selection === false ? this.takeOut(d) : this.setSelection(d, selection)}
                    ))}
                `:''}

                ${!term && !this.results ? html`
                    ${this.opts.suggestions?.length ? html`
                        <div class="group">Common</div>
                        <div class="chips">${this.opts.suggestions.map(val=>html`
                            <button class="chip" nav ?on=${values.some(d=>d.val == val)}
                                @click=${()=>values.some(d=>d.val == val) ? this.setSelection({val}, false) : this.add(val)}>${val}</button>
                        `)}</div>
                    `:''}
                    ${defaults.map(d=>d.text !== undefined ? html`<div class="note">${d.text}</div>`
                        : values.some(v=>v.val == d.val) ? ''
                        : this.renderResult(d))}
                `:''}
            </div>
        `
    }

    // "name" and (optional) "value"
    renderPair(){
        let {name='Name', value='Value (any)'} = this.opts.pair
        return html`
            <div class="pair">
                <label class="search"><input type="text" nav name="name" placeholder=${name} aria-label=${name} @keydown=${this.onPairKey}
                    @input=${this.onPairInput}></label>
                <label class="search"><input type="text" nav name="value" placeholder=${value} aria-label=${value} @input=${this.onPairInput} @keydown=${this.onPairKey}></label>
            </div>
            <b-btn pill sm color="theme" style="justify-self: start" ?disabled=${!this.pairInputs[0]?.value.trim()} @click=${this.addPair}>Add</b-btn>
        `
    }

    renderMatch(values){
        let any = values.some(d=>d.val == this.matchAny)
        return html`
            <div class="match" role="group" aria-label="Match">
                <button class="chip" ?on=${!any} @click=${()=>any && this.setSelection({val: this.matchAny}, false)}>Match all</button>
                <button class="chip" ?on=${any} @click=${()=>!any && this.add(this.matchAny)}>Match any</button>
            </div>
        `
    }

    renderResults(results){
        if( !results.some(d=>d.val !== undefined) )
            return html`<div class="empty">No results for “${this.term}”</div>`
        return results.map(d=>d.val === undefined ? '' : this.renderResult(d))
    }

    renderResult(d){
        let on = this._values.some(v=>v.val == d.val)
        return html`
            <button class="result" nav ?on=${on} title=${plain({...d, label: d.toolbarLabel || d.label})}
                @click=${()=>this.add(d)}>
                <span class="text">
                    <span class="label">${d.view?._$litType$ || d.view instanceof HTMLElement ? d.view : asHTML(d.label)}</span>
                    ${d.description?html`<span class="sub">${asHTML(d.description)}</span>`:''}
                </span>
            </button>
        `
    }

    // `item`: a result, or a typed value
    add(item, {keep=false}={}){
        if( typeof item != 'object' ) item = {label: item, val: item, created: true}

        this.message = ''
        if( !this._values.some(d=>d.val == item.val) ){
            let first = this.opts.selections?.[0]
            let {selection, index} = this._editing || {} // (a changed value goes back where it was)
            this._values = [...this._values]
            this._values.splice(index ?? this._values.length, 0, {...item, selection: selection ?? first?.val ?? first ?? 'Is'})
            this.commit()
        }
        this._editing = null

        if( !keep ) this.clear()
    }

    // a typed value goes back in the input(s), so it can be changed and added again
    // (not `remove`: that is how the element itself is taken off the page)
    takeOut(d){
        let index = this._values.findIndex(v=>v.val == d.val)
        this.setSelection(d, false)

        let picked = [...this.opts.suggestions || [], ...this.opts.defaultMenu || []].some(v=>(v.val ?? v) == d.val)
        if( !this.canType || picked || typeof d.val != 'string' ) return

        // (something else is being typed)
        let typed = this.opts.pair ? this.pairInputs.map(el=>el.value.trim()).filter(s=>s).join(': ') : this.term.trim()
        if( typed && typed != this._editing?.val ) return

        this._editing = {val: d.val, selection: d.selection, index}

        if( this.opts.pair ){
            let [, name, value] = d.val.match(/^([^:]*):?\s*(.*)$/s)
            this.pairInputs[0].value = name.trim()
            this.pairInputs[1].value = value
        }else
            this.term = d.val

        this.requestUpdate()
        if( device.isSmall || device.isTouchOnly ) return // (the keyboard would cover the list)
        this.updateComplete.then(()=>{
            let el = this.opts.pair ? this.pairInputs[1] : this.renderRoot.querySelector('.top input')
            el?.focus({preventScroll: true})
            el?.select()
        })
    }

    setSelection(d, selection){
        this._values = selection === false
            ? this._values.filter(v=>v.val != d.val)
            : this._values.map(v=>v.val == d.val ? {...v, selection} : v)

        // (nothing left to match)
        if( this._values.every(v=>v.val == this.matchAny) ) this._values = []
        this.commit()
    }

    commit(){
        let value = this.value
        this.filter.value = value.length ? value : null
        this.requestUpdate()
    }

    get pairInputs(){ return [...this.renderRoot?.querySelectorAll('.pair input') || []] }

    addPair(){
        let [name, value] = this.pairInputs.map(el=>el.value.trim())
        if( !name ) return
        this.add(value ? `${name}: ${value}` : name)
        this.pairInputs.forEach(el=>el.value = '')
        this.pairInputs[0].focus()
        this.requestUpdate()
    }

    onPairInput(){
        if( this.pairInputs.every(el=>!el.value.trim()) ) this._editing = null // (starting over)
        this.requestUpdate()
    }

    onPairKey(e){
        if( e.key != 'Enter' || e.isComposing || !this.pairInputs[0].value.trim() ) return
        e.preventDefault()
        e.stopPropagation()
        this.addPair()
    }

    onInput(e){
        this.term = e.target.value
        this.message = ''
        if( !this.term ) this._editing = null
        if( !this.opts.url ) return

        clearTimeout(this._typing)
        if( !this.term.trim() ){
            this._looking = null
            this.results = null
            this.loading = false
            return
        }
        this.loading = true
        this._typing = setTimeout(()=>this.search(this.term.trim()), 200)
    }

    async search(term){
        this._looking = term
        this.loading = true
        try{
            let results = await this.lookup(term)
            if( this._looking != term ) return // (typed more since)
            this.results = results
            this.loading = false
        }catch(err){
            if( this._looking != term ) return
            this.results = null
            this.loading = false
            this.message = 'The search failed. Try again.'
        }
    }

    // the search api's rows, as values
    async lookup(term){
        let {url, parseResult, extendResults} = this.opts
        let encoded = encodeURIComponent(term)
        let resp = await fetch(typeof url == 'function' ? url(encoded) : url+encoded)
        if( !resp.ok ) throw new Error(resp.status)

        let rows = await resp.json()
        let results = (Array.isArray(rows) ? rows : []).map(row=>parseResult ? parseResult(row) : row)
        extendResults?.call(this, results, term)
        return results
    }

    // (a pasted list of IDs: newlines would be lost in the input)
    onPaste(e){
        if( !this.opts.allowBulkSearch ) return
        let text = e.clipboardData?.getData('text') || ''
        let ids = text.split(/[\s,]+/).filter(s=>s)
        let areIDs = ids.length > 1 && (ids.every(id=>/\d/.test(id)) || (/[\n\t]/.test(text) && ids.every(id=>id.length == ids[0].length)))
        if( !areIDs ) return

        e.preventDefault()
        this.bulkAdd([...new Set(ids)])
    }

    async bulkAdd(ids){
        let missing = []
        this.loading = true
        for( let [i, id] of ids.entries() ){
            this.message = `Finding ${i+1} of ${ids.length}…`
            let found
            try{ found = (await this.lookup(id)).find(d=>d.val !== undefined) }catch(err){}
            if( found ) this.add(found, {keep: true})
            else missing.push(id)
        }
        this.clear()
        this.message = `Added ${ids.length - missing.length} of ${ids.length}`+(missing.length ? `. Not found: ${missing.join(', ')}` : '')
    }

    clear(){
        clearTimeout(this._typing)
        this._looking = null
        this._editing = null
        this.term = ''
        this.results = null
        this.loading = false
        this.renderRoot.querySelector('.top input')?.focus({preventScroll: true})
    }

    // enter adds the first result, or what's typed
    async onKey(e){
        if( e.isComposing ) return

        if( e.key == 'Escape' && this.term ){
            e.preventDefault()
            e.stopPropagation()
            this.clear()
        }

        let term = this.term.trim()
        if( e.key != 'Enter' || !term ) return
        e.preventDefault()
        e.stopPropagation()

        if( this.canType ){
            if( term.length >= (this.opts.allowCreate?.termLength || 1) ) this.add(term)
            return
        }

        if( this._looking != term ){
            clearTimeout(this._typing)
            await this.search(term)
        }
        let first = !this.loading && this.term.trim() == term && this.results?.find(d=>d.val !== undefined)
        if( first ) this.add(first)
    }

    get value(){
        if( !this._values ) return this._formatValues(this.filter.value)

        return this._values.map(d=>{
            d = Object.assign({}, d)
            delete d.view // do not save custom element/views
            delete d.selections
            delete d.selected
            delete d.extras

            let label = isLitHTML(d.label) ? d.cacheLabel || d.toolbarLabel || d.val : d.label

            for( let k in d ){
                if( isLitHTML(d[k]) ) // do not cache/save lit html values
                    delete d[k]
            }

            if( label !== undefined ) d.label = label
            return d
        })
    }

    set value(val){
        this._values = this._formatValues(val)
        this.requestUpdate()
    }

    _formatValues(val){
        // value should always be an array of values
        if( val && !Array.isArray(val) )
            val = [val]

        // (copies, so the saved value isn't changed; a plain value becomes an object)
        return (val||[]).map(o=>Object.assign({}, o?.val !== undefined ? o : {label: o, val: o}))
    }

    get label(){ return this.labels.map(d=>d.label).join(this.isAny ? ' or ' : ', ') }

    // one per value (see Filter.valueParts)
    get labels(){
        let val = (this.value || []).filter(d=>!this.matchAny || d.val != this.matchAny)
        if( !val.length ) return [{label: this.opts.defaultLabel || '–'}]
        return val.map(d=>({label: d.toolbarLabel||d.label, selection: d.selection}))
    }

    get isAny(){ return !!this.matchAny && !!this.value?.some(d=>d.val == this.matchAny) }

    // OPTIONAL
    get defaultVal(){
        // when the filters are cleared/reset, what value should be the default?
        return null
    }

    filterBy(model, val, key){
        return this.value.find(d=>d.val==model.get(key))
    }

})

export default customElements.get('b-list-filter-view-search')
