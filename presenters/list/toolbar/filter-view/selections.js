/*
    Picking a filter's values, for any filter with a list of them (menu like `values`, or looked up)

    A picked value is saved as its `val`, or `{val, selection}` when it has `selections` (ex: Is / Not)
*/
import {html} from 'lit'
import {unsafeHTML} from 'lit/directives/unsafe-html.js'
import isLitHTML from '../../../../helpers/lit/isLitHTML'
import {isDivider} from '../../../menu/util'

export const valOf = entry=>entry && typeof entry == 'object' && !Array.isArray(entry) ? entry.val : entry
export const isUnset = val=>[undefined, null, ''].includes(val)

const same = (a, b)=>typeof a == 'object' || typeof b == 'object' ? JSON.stringify(a) == JSON.stringify(b) : a == b
const selVal = s=>s?.val ?? s
const selLabel = s=>s?.label ?? s

export const picked = filter=>[].concat(filter.value ?? []).filter(v=>!isUnset(valOf(v)))

// how a value is picked: {on, selection, not}
export function stateOf(filter, v){
    if( isUnset(v.val) ) return {on: !picked(filter).length}
    if( Array.isArray(v.val) ) return {on: same(picked(filter), v.val)} // (a set of values)

    let entry = picked(filter).find(entry=>same(valOf(entry), v.val))
    let selection = entry === undefined ? undefined : entry?.selection
    return {
        on: entry !== undefined,
        selection,
        not: entry !== undefined && v.selections?.length == 2 && same(selection, selVal(v.selections[1]))
    }
}

// sets how a value is picked (`selection`), or removes it (`false`); `only`: in place of everything else picked
export function setValue(filter, v, selection, {only}={}){
    if( isUnset(v.val) || (Array.isArray(v.val) && selection === false) ) return filter.value = null
    if( Array.isArray(v.val) ) return filter.value = JSON.parse(JSON.stringify(v.val))

    let entry = v.selections?.length ? {val: v.val, selection: selection ?? selVal(v.selections[0])} : v.val
    let entries = picked(filter)
    let at = entries.findIndex(entry=>same(valOf(entry), v.val))

    if( selection === false )
        entries = entries.filter((entry, i)=>i != at)
    else if( !filter.isMulti || v.clearsAll || only )
        entries = [entry]
    else if( at > -1 )
        entries = entries.map((e, i)=>i == at ? entry : e)
    else{
        // (some are picked alone, ex: Unassigned)
        let alone = filter.values.filter(v=>v?.clearsAll).map(v=>v.val)
        entries = [...entries.filter(e=>!alone.some(val=>same(val, valOf(e)))), entry]
    }

    filter.value = !entries.length ? null : filter.isMulti ? entries : entries[0]
}

// clicking a value's name: just that one, or nothing when it's already the only one
export function pickOnly(filter, v){
    let {on, not} = stateOf(filter, v)
    let alone = on && !not && (isUnset(v.val) || Array.isArray(v.val) || picked(filter).length == 1)
    setValue(filter, v, alone ? false : undefined, {only: true})
}

export const toggle = (filter, v)=>setValue(filter, v, stateOf(filter, v).on ? false : undefined)

// "Clear" and the like: there's a clear btn for that (but not ones that mean something, ex: Incomplete, Any)
const isClear = v=>isUnset(v.val) && !v.menu && (isLitHTML(v.label) || v.icon == 'backspace' || /^(clear|unset|none|-|–|)$/i.test(v.label || ''))

/*
    A filter's values as a flat list: {type: 'group'|'note'|'line'|'value', ...}
    (sub menus are listed under their label)
*/
export function listValues(filter){
    let list = []

    let add = values=>values.forEach(v=>{
        if( v === undefined || v === null || v === '' ) return
        if( typeof v != 'object' ) v = isDivider(v) ? {divider: '-'} : {label: String(v), val: v}

        let heading = v.divider ?? v.title ?? v.heading
        if( heading !== undefined )
            return list.push(['-', '–', 'divider', ''].includes(heading) ? {type: 'line'} : {type: 'group', label: heading})
        if( isDivider(v) ) return list.push({type: 'line'})
        if( v.text !== undefined || v.html !== undefined )
            return list.push({type: 'note', label: v.text ?? unsafeHTML(v.html)})

        if( Array.isArray(v.menu) ){
            if( !v.menu.length ) return
            list.push({type: 'group', label: v.label})
            add(v.menu)
            return list.push({type: 'line'})
        }

        if( !isClear(v) ) list.push({type: 'value', v})
    })

    add(filter.values)

    // no lines at the ends, next to another, or before a heading
    return list.filter((d, i)=>d.type != 'line' || (i > 0 && list[i-1].type == 'value' && ['value', 'note'].includes(list[i+1]?.type)))
}

// (for searching, and titles)
export const plain = v=>String(v.dataTitle || (typeof v.label == 'string' && v.label) || v.toolbarLabel || v.val || '').replace(/<[^>]+>/g, '')

export const asHTML = label=>typeof label == 'string' ? unsafeHTML(label) : label ?? ''

// a value's row; `onPick(v, selection)` (`false`: remove)
// `onOnly(v)`: clicking the name picks just that one, and the checkbox (or space) adds or removes it; without it, both do
export function renderValue(v, state, {onPick, onOnly, radio, sub, label}){
    let {on, not} = state
    let two = v.selections?.length == 2
    let pick = (e, selection)=>{
        e.preventDefault()
        e.stopPropagation()
        if( !v.disabled ) onPick(v, selection, e)
    }
    let toggle = e=>pick(e, on ? false : undefined)
    let second = two && selVal(v.selections[1])
    let description = sub ?? v.description

    return html`
        <div class="row" @contextmenu=${e=>two && pick(e, second)}>
            <button class="main" nav role=${radio ? 'radio' : 'checkbox'} aria-checked=${on ? 'true' : 'false'} title=${plain(v)}
                ?disabled=${v.disabled}
                @keydown=${e=>onOnly && e.key == ' ' && toggle(e)}
                @click=${e=>{
                    if( two && !on && (e.metaKey || e.ctrlKey) ) return pick(e, second)
                    if( !onOnly ) return toggle(e)
                    e.preventDefault()
                    e.stopPropagation()
                    if( !v.disabled ) onOnly(v, e)
                }}>
                <span class="check" ?adds=${!!onOnly} title=${onOnly ? (on ? 'Remove' : 'Add') : plain(v)}
                    @click=${e=>onOnly && !(two && !on && (e.metaKey || e.ctrlKey)) && toggle(e)}>
                    <span class="box" ?on=${on && !not} ?not=${not} ?radio=${radio}>${not ? '' : html`<b-icon name="check"></b-icon>`}</span>
                </span>
                <span class="text">
                    <span class="label">${label ?? asHTML(v.label)}</span>
                    ${description?html`<span class="sub">${asHTML(description)}</span>`:''}
                </span>
            </button>
            ${two?html`
                <button class="not" ?on=${not} aria-pressed=${not ? 'true' : 'false'}
                    title=${not ? `Change to “${selLabel(v.selections[0])}”` : selLabel(v.selections[1])}
                    @click=${e=>pick(e, not ? selVal(v.selections[0]) : second)}>${String(selLabel(v.selections[1])).toLowerCase()}</button>
            `:''}
        </div>
        ${on && v.selections?.length > 2 ? html`
            <div class="segments" role="group">
                ${v.selections.map(s=>html`<button ?on=${same(state.selection, selVal(s))}
                    @click=${e=>pick(e, selVal(s))}>${selLabel(s)}</button>`)}
            </div>
        `:''}
    `
}

// what's picked, in a line (ex: "Not Advance, Cover Art +3"); style `.selection[not]` and `.more`
export function renderPicked(filter, {max=Infinity}={}){
    let parts = filter.valueParts
    let join = filter.valueJoin
    return html`${parts.slice(0, max).map((d, i)=>html`${i ? join : ''}${d.selection
        ? html`<span class="selection" ?not=${d.not}>${d.selection}</span> ` : ''}${asHTML(String(d.label ?? ''))}`)}${parts.length > max
        ? html` <span class="more">+${parts.length - max}</span>` : ''}`
}

export function highlight(label, q){
    let i = label.toLowerCase().indexOf(q)
    if( !q || i < 0 ) return label
    return html`${label.slice(0, i)}<mark>${label.slice(i, i+q.length)}</mark>${label.slice(i+q.length)}`
}
