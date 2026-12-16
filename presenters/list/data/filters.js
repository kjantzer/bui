import {titleize} from '../../../util/string'
import pick from '../../../util/pick'
import CollMap from '../../../util/collmap'
import store from '../../../util/store'
import Fuse from 'fuse.js'
import Emitter from 'component-emitter'

import Presets from './filter-presets'
import FilterViewDate from '../toolbar/filter-view/date'
import FilterViewInput from '../toolbar/filter-view/input'
import FilterViewSlider from '../toolbar/filter-view/slider'
import FilterViewSearch from '../toolbar/filter-view/search'
// import FilterViewToken from '../toolbar/filter-view/token'

const CustomViews = {
    'date': FilterViewDate,
    'input': FilterViewInput,
    'slider': FilterViewSlider,
    'search': FilterViewSearch,
    // 'token': FilterViewToken
}

const YesSelections = ['has', 'yes', 'is', 'any']
const NotSelection = /^(is |has )?(not|no|without|exclude)\b/i

// do NOT include 0 or false as unset values
const unsetValues = [undefined, null, '']

const defaultSearch = model => {
    let data = {};
    ['id', 'title', 'name', 'label', 'file', 'dir'].forEach(key=>{
        if( model.has !== undefined ){
            if( model.has(key) )
                data[key] = model.get(key)
        }else if( model[key] !== undefined )
            data[key] = model[key]
    })
    return data;
};

const defaultFilterby = (model, val, key) => {
    if( Array.isArray(val) )
        return val.includes(model.get(key))
    else
        return val == (model.get ? model.get(key) : model[key])
};

const clone = val=>val === undefined ? undefined : JSON.parse(JSON.stringify(val))
const isSame = (a, b)=>JSON.stringify(a ?? null) == JSON.stringify(b ?? null)

export default class Filters extends Map {

    get _storeKey(){ return 'b-list:'+this.key+':filters' }

    /*
        Drafts: a copy to edit, then apply all at once (ex: the filters panel), so the list, its toolbar, and anything
        it fetches only ever see the filters that are applied

        ```js
        let draft = filters.createDraft()
        draft.value('status', 'Done')
        draft.changes // {status: 'Done'}
        draft.applyToSource() // one `change` on `filters` (or draft.revert())
        ```
    */
    createDraft(){
        let draft = new Filters()
        draft.source = this
        draft.key = this.key
        draft.list = this.list
        draft.syncFromSource()
        return draft
    }

    get isDraft(){ return !!this.source }

    // picks up what changed in the applied filters (ex: one cleared from the toolbar); other edits are kept
    syncFromSource(){
        let defs = this.source.__lastFilters || {}
        if( defs != this.__lastFilters ){
            this.use(defs)
            this.__synced = null // (different filters: start over)
        }

        let applied = clone(this.source.value())
        let prev = this.__synced
        let keys = this.map((f, key)=>key).filter(key=>!prev || !isSame(applied[key], prev[key]))

        this.__synced = applied
        this.__setRaw(keys, applied)

        this.__base ||= {}
        keys.forEach(key=>this.__base[key] = clone(applied[key]))
    }

    // what's different from the applied filters ({key: value}, null when unset)
    get changes(){
        let value = this.value()
        let changes = {}
        this.forEach((f, key)=>{
            if( !isSame(value[key], this.__base?.[key]) ) changes[key] = clone(value[key]) ?? null
        })
        return changes
    }

    applyToSource(){
        let changes = this.changes
        if( !Object.keys(changes).length ) return false
        for( let key in changes ) this.__base[key] = clone(changes[key]) ?? undefined
        this.source.update(changes)
        return true
    }

    revert(){
        this.__setRaw(Object.keys(this.changes), this.__base)
    }

    // (as is, not checked against the filters' values: they may not be loaded yet)
    __setRaw(keys, values){
        if( !keys.length ) return
        let current = this.value() && this.__value // (reads the defaults the first time)

        keys.forEach(key=>{
            if( values[key] === undefined ) delete current[key]
            else current[key] = clone(values[key])
        })

        keys.forEach(key=>{
            let filter = this.get(key)
            if( !filter ) return
            if( filter.isCustomView && filter.customView ) filter.customView.value = current[key]
            filter.emit('change', this.value(key))
        })

        this.emit('change', Object.fromEntries(keys.map(key=>[key, current[key]])))
    }

    reset(values={}, {silent=false}={}){
        let resetData = {}
        this.map(filter=>{
            resetData[filter.key] = values[filter.key] !== undefined 
                ? values[filter.key] 
                : (filter.attrs.neverReset?filter.value:filter.defaultVal)
        })

        this.value(resetData, {silent})

        if( silent !== true )
            this.emit('reset')
    }

    // nothing for `reset()` to change (filters may still be applied: their defaults)
    get isReset(){ return this.map(filter=>filter.isReset).every(v=>v) }

    toString(){
        let active = []
        this.forEach(filter=>{
            if( filter.isActive )
                active.push(`${filter.label}: ${filter.valueLabel}`)
        })

        return active.join(' | ')
    }

    get length(){ return Object.keys(this.value()).length}

    // alias that makes more sense when working programically
    update(filters, opts){
        this.value(filters, opts)
    }

    get areApplied(){
        return Object.keys(this.value()).length > 0
    }

    value(key, val, opts={}){
        // first time getting value, get it from local storage
        if( this.__value === undefined ){
            this.__value = this.key && !this.isDraft && JSON.parse(localStorage.getItem(this._storeKey)) || {}

            // set default values if something under than falsey
            this.forEach(filter=>{
                if( this.__value[filter.key] == undefined && filter.attrs.defaultVal )
                    this.__value[filter.key] = filter.attrs.defaultVal
            })
        }

        // SETTING
        if( val !== undefined || typeof key == 'object' ){

            this.lastChanged = new Date().getTime()
            
            // may be setting more than one value
            let changes = typeof key == 'object' ? key : {[key]:val}
            let didChange = []

            if( typeof key == 'object' )
                opts = val || {}

            for( let k in changes){
                
                let changeFromVal = this.__value[k]
                let changeToVal = changes[k]

                // is the selected value effectively "unset" (`multi` filters will be an array: `[null]` )
                if( [null, undefined].includes(changeToVal)
                || (Array.isArray(changeToVal) && [null, undefined].includes(changeToVal[0]) ) )
                    delete this.__value[k]
                else{

                    // make sure the value conforms to what the filter definition allows
                    changeToVal = this.get(k)._conformValue(changeToVal)
                    
                    if( changeToVal.length == 0 )
                        delete this.__value[k]
                    else
                        this.__value[k] = changeToVal
                }
                    

                // converting to JSON string so we can compare arrays
                if( JSON.stringify(this.__value[k]) != JSON.stringify(changeFromVal) ){
                    didChange.push(k)
                }else{
                    delete changes[k]
                }
            }
            
            if( this.key && !this.isDraft )
                localStorage.setItem(this._storeKey, JSON.stringify(this.__value))

            if( didChange.length > 0 ){
                // emit a change on each filter
                didChange.forEach(k=>{
                    let filter = this.get(k)    
                    if( filter.isCustomView )
                        filter.customView.value = this.__value[k]
                    filter.emit('change', this.value(k))
                })

                if( opts.silent !== true )
                    this.emit('change', changes)

                this._trackChangedFilters(changes)
            }

        // GETTING (a key's value resolved, ex: a relative date range as its dates; all as saved, ex: for presets)
        }else{
            if( !key ) return Object.assign({}, this.__value)
            let filter = this.get(key)
            return filter ? filter.resolveValue(this.__value[key]) : this.__value[key]
        }
    }

    toPostData(){
        let value = this.value()
        let data = {}

        for( let key in value ){
            let d = this.value(key)
            // only send "values" from the `search` filter view
            if( Array.isArray(d) )
                data[key] = d.map(item=>{

                    if( item.val != undefined && item.selection == undefined )
                        return item.val
                    else if( item.val !== undefined )
                        return pick(item, ['val', 'selection']) // include more?
                    else
                        return item
                })
            else
                data[key] = d
        }

        return data
    }

    get history(){
        if( this.__history === undefined ){

            this.__history = new CollMap(null, {
                store: store.create(this._storeKey+':history', []),
                storeInOrder: true,
                storeLimit: 50
            })
        }

        return this.__history
    }

    _trackChangedFilters(changes){
        if( this.isDraft ) return // (once applied)

        let name = this.toString()
        let filters = this.value()

        // note: history is de-duped; if previously cached this set of filters, it will move to end of cache stack
        // oldest -> latest applied filter
        if( name )
        this.history.set(name, {
            filters,
            ts: new Date().getTime()
        })
    }

    use(filters){
        
        if( filters == this.__lastFilters )
            return

        this.__lastFilters = filters

        this.forEach(filter=>delete filter.parent)
        this.clear()

        let options = {}
        let presets = []

        for( let key in filters ){

            if( !filters[key] )
                continue

            if( key == 'search' ){
                this.searchOptions = filters[key]
                continue
            }

            if( key == 'presets' ){
                presets = filters[key]
                continue;
            }

            if( key == 'options' ){
                options = filters[key]
                continue;
            }

            let filter = new Filter(key, filters[key])
            filter.parent = this
            this.set(key, filter)
        }

        this.opts = Object.assign({
            presets: presets === false ? false : true
        }, options)

        if( presets )
            this.presets.set(presets)

        this.lastChanged = new Date().getTime()


        let currentValue = this.value()
        let didChangeCurrentValue = false

        // remove invalid filters they may have been in local storage
        for( let key in currentValue ){
            if( !this.get(key) ){
                didChangeCurrentValue = true
                delete currentValue[key]
            }
        }

        if( didChangeCurrentValue ){
            this.__value = currentValue
            
            if( this.key && !this.isDraft )
                localStorage.setItem(this._storeKey, JSON.stringify(this.__value))
        }

        this.emit('use', filters)
    }

    map(fn){
        let resp = []
        this.forEach((v, key)=>resp.push(fn(v, key)))
        return resp
    }

    /*
        Pinned filters: always shown in the toolbar (in this order), even when not applied

        Filters with `pinned: true` start out pinned (with `options: {pins: true}`, the `show: true` ones do too),
        until the person changes what's pinned, which is saved in this browser. One made `pinned` after that still
        shows, as they haven't had the chance to unpin it.
    */
    get _pinsKey(){ return this._storeKey+':pins' }
    get _pinsOfferedKey(){ return this._storeKey+':pins-offered' }

    _readPins(key){
        try{
            let keys = this.key && JSON.parse(localStorage.getItem(key))
            return Array.isArray(keys) ? keys : null
        }catch(err){ return null }
    }

    get _predefinedPins(){ return this.map(f=>f).filter(f=>f.attrs.pinned === true).map(f=>f.key) }

    get pinned(){
        let keys = this.__pinned ||= this._readPins(this._pinsKey)

        if( !keys )
            return this.map(f=>f).filter(f=>f.attrs.pinned ?? (this.opts?.pins && f.attrs.show === true)).map(f=>f.key)

        let offered = this.__pinsOffered ||= this._readPins(this._pinsOfferedKey) || []
        let added = this._predefinedPins.filter(key=>!offered.includes(key) && !keys.includes(key))

        return [...keys, ...added].filter(key=>this.get(key)) // (filters can be removed from a list)
    }

    set pinned(keys){
        let offered = this.__pinsOffered || this._readPins(this._pinsOfferedKey) || []
        this.__pinsOffered = [...new Set([...offered, ...this._predefinedPins])]
        this.__pinned = keys
        try{
            if( this.key ){
                localStorage.setItem(this._pinsKey, JSON.stringify(keys))
                localStorage.setItem(this._pinsOfferedKey, JSON.stringify(this.__pinsOffered))
            }
        }catch(err){}
        this.emit('pinned', keys)
    }

    isPinned(key){ return this.pinned.includes(key) }

    togglePin(key){
        let keys = this.pinned
        this.pinned = keys.includes(key) ? keys.filter(k=>k!=key) : [...keys, key]
    }

    movePin(from, to){
        let keys = [...this.pinned]
        keys.splice(to, 0, ...keys.splice(from, 1))
        this.pinned = keys
    }

    get presets(){
        this.__presets = this.__presets || new Presets()
        this.__presets.filters = this
        return this.__presets
    }

    set searchOptions(opts){
        if( opts === false || opts === null )
            this.__searchOptions = {data:false} // turns search off

        if( typeof opts == 'object' )
            this.__searchOptions = opts
    }
    
    get searchOptions(){
        return Object.assign({
            data: defaultSearch,
            includeMatches: true,
            minMatchCharLength: 3,
            threshold: 0.2,
            location: 0,
            distance: 100,
            placeholder: 'Search',
            delay: 0
        }, this.__searchOptions||{})
    }

    get showSearch(){
        return !!this.searchOptions.data && this.searchOptions.hideIcon!==true
    }

    get shouldSearchTermOnDB(){ return this.searchOptions.db || this.searchOptions.data === 'db' }

    filterByTerm(data){
        return new Promise(resolve=>{
            
            let searchOptions = Object.assign({}, this.searchOptions)
            let keys = searchOptions.keys // the keys to search on

            data.forEach(m=>{
                m.searchMatches = {}
            })

            if( !this.term 
            || (!searchOptions.data || this.shouldSearchTermOnDB )
            || this.term.length < searchOptions.minMatchCharLength )
                return resolve(data)

            data.forEach(m=>{
                m._fuseSearch=searchOptions.data(m)

                // gonna search by fuzzy and exact
                if( m._fuseSearch.fuzzy ){
                    m._exactSearch = m._fuseSearch.exact
                    m._containsSearch = m._fuseSearch.contains
                    m._fuseSearch = m._fuseSearch.fuzzy
                }

                // no search option keys set yet, so set them automatically
                if( !keys )
                    keys = Object.keys(m._fuseSearch)
            })

            // prefix all keys with `_fuseSearch.` so the data is searched properly
            // keys can be an array of strings or objects with name/weight
            if( keys )
            searchOptions.keys = keys.map(key=>{
                if( typeof key == 'string' )
                    return '_fuseSearch.'+key
                
                let newKey = Object.assign({}, key)
                newKey.name = '_fuseSearch.'+newKey.name
                return newKey
            })

            let exactMatches = []

            if( data[0]?._exactSearch ){
                let term = this.term.toLowerCase()
                exactMatches = data.filter(m=>{
                    for( let key in m._exactSearch ){
                        if( m._exactSearch[key]?.toLowerCase?.() == term ){
                            m._exactMatch = {[key]: m._exactSearch[key]}
                            return true
                        }
                    }
                    return false
                })
            }

            let containsMatches = []
            if( data[0]?._containsSearch ){
                let term = this.term.toLowerCase()
                containsMatches = data.filter(m=>{
                    for( let key in m._containsSearch ){
                        if( m._containsSearch[key]?.toLowerCase?.().match(term) ){
                            m._containsMatch = {[key]: m._containsSearch[key]}
                            return true
                        }
                    }
                    return false
                })
            }

            let fuse = new Fuse(data, searchOptions)
            data = fuse.search(this.term)

            // reformat to array of models
            if( searchOptions.includeMatches )
                data = data.map(d=>{
                    d.item.searchMatches = {}
                    d.matches.forEach(m=>{
                        d.item.searchMatches[m.key.replace('_fuseSearch.', '')] = m.value
                    })
                    return d.item
                })

            exactMatches?.forEach(m=>{
                let i = data.indexOf(m)
                if( i < 0 ){
                    data.push(m)
                    m.searchMatches = m._exactMatch
                }else{
                    data[i].searchMatches = {...m.searchMatches, _exactMatch: m._exactMatch}
                }
            })

            containsMatches?.forEach(m=>{
                let i = data.indexOf(m)
                if( i < 0 ){
                    data.push(m)
                    m.searchMatches = m._containsMatch
                }else{
                    data[i].searchMatches = {...m.searchMatches, _containsMatch: m._containsMatch}
                }
            })

            resolve(data)
        })
    }

    async filter(data){
        let filters = this.map(filter=>filter)

        // apply each filter, waiting for the first one to finish before moving on to the next filter
        return filters.reduce((promise, filter) => {
            return promise.then(data=>filter.filterData(data));
        }, Promise.resolve(data))

    }

    needsDatabaseFetch(changes){
        for( let key in changes ){
            if( this.get(key).isDB )
                return true
        }
        return false
    }

}

/*
    Filter
*/
export class Filter {

    constructor(key, attrs){
        this.key = key
        this.attrs = attrs
    }

    get values(){
        // TODO: implement "context" for function?
        let values = this.attrs.values
        values = typeof values == 'function' ? values.call(this.parent.list, this) : values

        values = values.map(v=>{
            if( typeof v == 'string' && !['divider', '-'].includes(v) )
                v = {label: v, val: v}

            if( v.menu ){
                v.clearsAll = true
                v.val = '[submenu]'

            // make "unset" values uniform
            }else if( typeof v == 'object' && unsetValues.includes(v.val) ){
                v.val = null
                v.clearsAll = true
            }

            return v
        })

        return values
    }

    _conformValue(val){

        if( this.attrs.values ){

            let realValues = this.values

            // make sure the val is an array to simplify testing below
            // a single value will be returned if !isMulti
            let vals = Array.isArray(val) ? val : [val]

            // test each value to make sure it is allowed
            for( let i in vals ){

                let v = vals[i]

                // uniform structure
                if( typeof v != 'object' )
                    v = {val: v}

                // see if this value exists in the allowed/real values
                let realVal = realValues.find(_v=>_v.val==v.val)

                if( realVal ){

                    // should have a "selection" - use first one if not set
                    if( realVal.selections ){
                        
                        if( !v.selection )
                            v.selection = realVal.selections[0]

                        // TODO: test for valid selection

                        vals[i] = v
                    }

                // not a valid value, remove it so we dont use it
                }else{
                    console.log('BUI List - invalid filter value:', val);

                    // lets not remove if this method exists, since it likely fetches available data, making this value "real"
                    if( !this.attrs.onFirstLoad )
                        vals.splice(i,1)
                }
            }
            
            return this.isMulti ? vals : vals[0]
        }

        // TODO: support other filter types? eg: `view: 'input'`, etc
        return val
    }

    get label(){
        return this.attrs.label || titleize(this.key)
    }

    get icon(){
        return this.attrs.icon || null
    }

    get filterBy(){
        if( !this.attrs.filterBy && this.isCustomView && this.customView.filterBy )
            return this.customView.filterBy

        return this.attrs.filterBy || defaultFilterby
    }

    // is a database filter
    get isDB(){
        return this.attrs.db === true
    }

    get isCustomView(){
        return !!this.attrs.view
    }

    get isActive(){
        let val = this.isMulti ? this.value&&this.value[0] : this.value
        return !unsetValues.includes(val)
    }

    get isMulti(){
        return this.attrs.multi === true
    }

    get value(){
        return this.parent.value(this.key)
    }

    // as saved (ex: a relative date range's name; `value` is its dates)
    get rawValue(){
        return this.parent.value()[this.key]
    }

    resolveValue(val){
        let View = this.customViewClass
        return View?.resolveValue ? View.resolveValue(val) : val
    }

    get customViewClass(){
        let viewName = this.attrs.view
        if( !viewName ) return null
        if( CustomViews[viewName] ) return CustomViews[viewName]
        if( typeof viewName == 'string' ) return customElements.get(viewName)
        if( viewName.prototype instanceof HTMLElement ) return viewName
        return null
    }

    set value(val){
        this.parent.value(this.key, val)
    }

    get defaultVal(){
        if( this.attrs.defaultVal !== undefined ) return this.attrs.defaultVal
        
        if( this.isCustomView )
            return this.customView.defaultVal !== undefined ? this.customView.defaultVal : null

        let first = this.values[0]
        return first ? first.val : null
    }

    // unset counts too, unless a `defaultVal` is defined (lists don't start with the implied ones, ex: the first value)
    get isReset(){
        if( this.attrs.neverReset ) return true

        let unset = v=>unsetValues.includes(Array.isArray(v) ? v[0] : v)
        let val = this.rawValue
        if( unset(val) ) return !this.attrs.defaultVal || unset(this.attrs.defaultVal)

        let defaultVal = this.defaultVal
        if( unset(defaultVal) ) return false

        // (conformed, as it would be when set, ex: an array when `multi`)
        return isSame(val, defaultVal) || isSame(val, this._conformValue(clone(defaultVal)))
    }

    // what's picked, for display: [{label, selection, not}] (`selection` only when it says something, ex: "Not")
    get valueParts(){
        let val = this.value
        let part = (label, selection)=>{
            if( YesSelections.includes(String(selection ?? '').toLowerCase()) ) selection = ''
            return {label, selection, not: NotSelection.test(selection || '')}
        }

        if( this.attrs.summarize ){
            let vals = Array.isArray(val) ? val.map(v=>v?.val||v) : val && (val.val||val)
            if( vals?.length > 0 )
                return [part(typeof this.attrs.summarize == 'function' ? this.attrs.summarize(vals) : vals.length+' filters')]
        }

        if( this.isCustomView ){
            let view = this.customView
            if( !view ) return [part('UNSUPPORTED')]
            return view.labels ? view.labels.map(d=>part(d.label, d.selection)) : [part(view.label)]
        }

        let unset = v=>unsetValues.includes(v)
        let same = (a, b)=>unset(a) || unset(b) ? unset(a) && unset(b) : a == b
        let values = this.values.filter(v=>v && typeof v == 'object' && !v.divider && !v.text && !v.noDisplay && !v.heading)
        let labelOf = v=>v.toolbarLabel || v.label || v.val

        if( Array.isArray(val) ){
            let set = values.find(v=>Array.isArray(v.val) && JSON.stringify(v.val) == JSON.stringify(val)) // (one value for several)
            if( set ) return [part(labelOf(set))]
        }

        return (Array.isArray(val) ? val : [val]).map(entry=>{
            let key = entry && typeof entry == 'object' ? entry.val : entry
            let v = values.find(v=>same(v.val, key))
            return part(v ? labelOf(v) : String(key), entry?.selection)
        })
    }

    // (ex: "Not Advance, Cover Art")
    get valueLabel(){
        return this.valueParts.map(d=>[d.selection, d.label].filter(s=>s).join(' ')).join(this.valueJoin)
    }

    get valueJoin(){ return this.isCustomView && this.customView?.isAny ? ' or ' : ', ' }

    get customView(){
        if( !this._customView ){

            let View = this.customViewClass

            if( View ){
                this._customView = new View((this.attrs.viewOpts||{}))
                this._customView.filter = this
            }
        }

        return this._customView
    }

    filterData(data){
        return new Promise(resolve=>{

            // pass through the data unchanged if any of these are met
            if( !this.isActive ) return resolve(data)
            if( !this.filterBy ) return resolve(data)
            if( this.isDB ) return resolve(data)

            let val = this.value
            data = data.filter(m=>this.filterBy.call(this.parent.list, m, val, this.key))
            resolve(data)
        })
    }

}

Emitter(Filters.prototype)
Emitter(Filter.prototype)