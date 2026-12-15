/*
    Typed filter view: text, or a number with how to compare it

    viewOpts:
    - placeholder, helpText, prefix, suffix, pattern, defaultLabel
    - number: a number and how to compare it, saved as a formula (ex: `>20000`, `<=5`, `!=1`);
      `'range'` adds "between" (`200-500`)

    Enter applies it (`filter-enter`; see ../filters-panel)
*/
import { LitElement, html, css } from 'lit'
import {live} from 'lit/directives/live.js'
import styles from './styles'

const COMPARE = [
    ['', 'is'],
    ['>', 'more than'],
    ['>=', 'at least'],
    ['<', 'less than'],
    ['<=', 'at most'],
    ['!=', 'is not']
]

// a formula → how to compare, and the number(s) (or null when it's not one)
const parse = val=>{
    let str = String(val ?? '').trim()
    let range = str.match(/^([\d.]+)\s*-\s*([\d.]+)$/)
    if( range ) return {op: '-', num: range[1], to: range[2]}
    let m = str.match(/^(>=|<=|!=|=|>|<)?\s*(.*)$/)
    return {op: m[1] == '=' ? '' : m[1] || '', num: m[2].replace(/[$,]/g, '')}
}

const format = num=>num && !isNaN(num) ? Number(num).toLocaleString(undefined, {maximumFractionDigits: 4}) : num

customElements.define('b-list-filter-view-input', class extends LitElement{

    static styles = [styles, css`
        /* (the panel's page or row sets the width) */
        :host { display: grid; grid-template-columns: minmax(0, 1fr); gap: .45rem; padding: .6rem .75rem; }

        .field { display: flex; gap: .4rem; align-items: center; }
        .field > .search { flex: 1; min-width: 0; padding-right: .75rem; }

        select {
            flex-shrink: 0;
            height: 2.2rem;
            padding: 0 .5rem;
            border: none;
            border-radius: 1.1rem;
            background: var(--theme-bgd-accent);
            color: var(--theme-text);
            font: inherit;
            font-size: .95rem;
        }

        select:focus-visible { outline: solid 2px color-mix(in srgb, var(--theme) 60%, transparent); }

        .note { padding: 0 .25rem; }
        .note:empty { display: none; }
        .note[error] { color: var(--red-700, #c62828); }
    `]

    constructor(opts={}){
        super()
        this.opts = opts
    }

    get(key, defaultVal=''){
        // legacy: was on the filter (should use viewOpts)
        return this.opts[key] ?? this.filter?.attrs[key] ?? defaultVal
    }

    render(){
        let number = this.get('number')
        let {op, num, to} = number ? this.parts : {}

        return html`
            <div class="field">
                ${number?html`
                    <select aria-label="Compare" @change=${e=>this.setParts({op: e.target.value})}>
                        ${COMPARE.map(([val, label])=>html`<option value=${val} ?selected=${op == val}>${label}</option>`)}
                        ${number == 'range' || op == '-' ? html`<option value="-" ?selected=${op == '-'}>between</option>` : ''}
                    </select>
                `:''}
                <label class="search">
                    ${this.get('prefix')?html`<span>${this.get('prefix')}</span>`:''}
                    <input type="text" nav inputmode=${number ? 'decimal' : 'text'} placeholder=${number ? 'Number' : this.get('placeholder')}
                        aria-label=${this.filter?.label || ''}
                        .value=${live(String((number ? num : this._text ?? this.value) ?? ''))} @input=${this.onInput} @keydown=${this.onKey}>
                    ${this.get('suffix')?html`<span>${this.get('suffix')}</span>`:''}
                </label>
                ${op == '-' ? html`
                    <label class="search">
                        <input type="text" nav inputmode="decimal" placeholder="to" aria-label="to" .value=${live(to ?? '')}
                            @input=${e=>this.setParts({to: e.target.value})} @keydown=${this.onKey}>
                    </label>
                `:''}
            </div>
            ${this.isInvalid ? html`<div class="note" error>This doesn’t look right${this.get('placeholder') ? html` (${this.get('placeholder')})` : ''}</div>` : ''}
            ${!number && this.get('helpText') ? html`<div class="note">${this.get('helpText')}</div>` : ''}
        `
    }

    get parts(){ return this._parts || (this._parts = parse(this.value)) }

    // a number typed as a formula works too (ex: ">20000", "200-500")
    setParts(changes){
        let parts = {...this.parts, ...changes}
        if( changes.num !== undefined && /^\s*([<>!=]|[\d.]+\s*-\s*\d)/.test(changes.num) ) parts = {...parts, ...parse(changes.num)}
        this._parts = parts

        let {op, num, to} = parts
        num = String(num ?? '').replace(/[$,\s]/g, '')
        to = String(to ?? '').replace(/[$,\s]/g, '')
        this.commit(!num || (op == '-' && !to) ? null : op == '-' ? `${num}-${to}` : op+num)
    }

    get isInvalid(){
        let pattern = !this.get('number') && this.get('pattern')
        return !!pattern && !!this.value && !new RegExp(`^(?:${pattern})$`).test(this.value)
    }

    onInput(e){
        if( this.get('number') ) this.setParts({num: e.target.value})
        else{
            this._text = e.target.value // (as typed, ex: a space before the next word)
            this.commit(this._text.trim() || null)
        }
    }

    commit(val){
        this.__value = val
        this._committing = true
        try{ this.filter.value = val }finally{ this._committing = false }
        this.requestUpdate()
    }

    onKey(e){
        if( e.key != 'Enter' || e.isComposing ) return
        e.preventDefault()
        this.dispatchEvent(new CustomEvent('filter-enter', {bubbles: true, composed: true}))
    }

    get value(){
        if( this.__value === undefined ) this.__value = this.filter?.value ?? null
        return this.__value
    }

    set value(val){
        if( this._committing ) return // (our own)
        this.__value = val ?? null
        this._parts = null
        this._text = null
        this.requestUpdate()
    }

    get label(){
        let val = this.value
        if( !val ) return this.get('toolbarLabel', this.get('defaultLabel', 'unset'))

        if( this.get('number') ){
            let {op, num, to} = parse(val)
            return op == '-' ? `${format(num)} – ${format(to)}`
                : [op && COMPARE.find(([val])=>val == op)?.[1], format(num)].filter(s=>s).join(' ')
        }

        // (shown as html)
        return String(val).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    }

})

export default customElements.get('b-list-filter-view-input')
