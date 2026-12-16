/*
    The filters panel's "Saved" page (presets), and its "History" page: the filters used before

    Picking one replaces the filters and applies right away; "add" merges it into what's set (applied with the rest)
*/
import {html} from 'lit'
import Menu from '../../../menu'
import Dialog from '../../../dialog'
import {label as dateRangeLabel} from '../../../datepicker/daterange'
import {edit as editPreset} from '../filter-saved-presets/models'
import '../../../../elements/sortable'

export const PRESETS = '__presets'
export const HISTORY = '__history'

const TYPES = {
    private: ['lock', 'Only you see it'],
    shared: ['people', 'Anyone can use and change it']
}

const HISTORY_SHOWN = 10

export default Base=>class extends Base {

    get hasPresets(){ return this.source?.opts?.presets !== false }
    get hasHistory(){ return this.source?.opts?.history !== false }

    // (rendered hidden: tracks the saved presets and which one is applied)
    get presetsEl(){
        return this.renderRoot?.querySelector('b-list-filters-saved')
    }

    // the preset the current filters match exactly (else none)
    get matchingPreset(){
        let coll = this.presetsEl?.coll
        return this.draft.length && coll?.length ? coll.findMatchesFilters(this.draft.value()) : null
    }

    // the preset that was picked, then changed
    get changedPreset(){
        return !this.matchingPreset && this.draft.length ? this.presetsEl?.model : null
    }

    // saved filters and history, side by side (or the one the list has)
    renderSavedRow(){
        if( !this.hasPresets && !this.hasHistory ) return ''
        return html`<div class="saved-row">${this.renderSavedBtn()}${this.renderHistoryBtn()}</div>`
    }

    renderSavedBtn(){
        if( !this.hasPresets ) return ''
        let match = this.matchingPreset
        let from = this.changedPreset
        let name = (match || from)?.get('name')

        return html`
            <button class="saved" nav page=${PRESETS} ?active=${!!name} title=${name || 'Saved filters'} @click=${()=>this.openPage(PRESETS)}>
                <b-icon name="filter_presets"></b-icon>
                <span class="text">
                    <b-text clip ?semibold=${!!name}>${name || 'Saved'}</b-text>
                    ${from?html`<b-text xs class="changed-tag">Changed</b-text>`:''}
                </span>
            </button>
        `
    }

    renderHistoryBtn(){
        if( !this.hasHistory ) return ''
        return html`
            <button class="saved" nav page=${HISTORY} title="Filters used before" @click=${()=>this.openPage(HISTORY)}>
                <b-icon name="history"></b-icon>
                <span class="text">History</span>
            </button>
        `
    }

    renderSavedPage(){
        let coll = this.presetsEl?.coll
        let builtIn = [...this.source.presets.values()].filter(p=>!p.isUser && p.type == 'system')

        return html`
            <div class="scroll">
                ${this.renderPresetStatus()}

                ${builtIn.length?html`<section>
                    <div class="group">Built in</div>
                    ${builtIn.map(p=>this.renderPick({name: p.label, summary: p.description, filters: p.filters}))}
                </section>`:''}

                ${(coll?.groups || []).map(([group, models])=>html`
                    <section>
                        ${group || builtIn.length || coll.groups.length > 1 ? html`<div class="group">${group || 'Other'}</div>` : ''}
                        ${models.map(m=>this.renderPreset(m))}
                        ${models.length > 1 ? html`<b-sortable item=".preset" handle=".handle"
                            @sort-changed=${e=>this.onSortPresets(e, models)}></b-sortable>` : ''}
                    </section>
                `)}
            </div>
        `
    }

    // what the current filters are, and what can be done with them
    renderPresetStatus(){
        let match = this.matchingPreset
        let from = this.changedPreset
        let count = this.draft.length
        let canCreate = this.willTakeAction('list:preset:create').allowed

        if( match ) return html`<div class="status" active>Using <b>${match.get('name')}</b></div>`

        if( from ) return html`
            <div class="status" changed>
                Changed from <b>${from.get('name')}</b>
                <div class="btns">
                    ${this.canEditPreset(from)?html`<b-btn pill sm color="theme" @click=${()=>this.updatePreset(from)}>Update</b-btn>`:''}
                    ${canCreate?html`<b-btn pill sm clear color="theme" @click=${this.createPreset}>Save as New</b-btn>`:''}
                    <b-btn pill sm clear @click=${()=>this.pickFilters(from.get('filters'))}>Revert</b-btn>
                </div>
            </div>
        `

        if( count ) return html`
            <div class="status">
                ${count} ${count==1?'filter':'filters'} set, not saved
                ${canCreate?html`<div class="btns"><b-btn pill sm color="theme" @click=${this.createPreset}>Save These Filters</b-btn></div>`:''}
            </div>
        `

        return html`<div class="note">Set some filters, then save them here to use again.</div>`
    }

    renderPreset(m){
        let active = m == this.matchingPreset
        let [icon, title] = TYPES[m.get('type')] || []
        return html`
            <div class="preset" ?active=${active} @contextmenu=${e=>this.presetMenu(e, m)}>
                ${this.canEditPreset(m)?html`<b-icon name="drag_indicator" class="handle" title="Drag to reorder"></b-icon>`:''}
                <button class="pick" nav aria-pressed=${active?'true':'false'} @click=${e=>this.pickPreset(m, e)}>
                    <span class="text">
                        <span class="name">${m.get('name')}${m == this.changedPreset?html`<span class="dot" title="Changed since applied"></span>`:''}</span>
                        ${m.get('summary')?html`<span class="sub">${m.get('summary')}</span>`:''}
                    </span>
                </button>
                ${icon?html`<b-icon name=${icon} title=${title}></b-icon>`:''}
                <span class="acts">
                    ${active || !this.draft.length ? '' : html`<b-btn clear pill sm title="Add to the current filters"
                        @click=${()=>this.pickPreset(m, {shiftKey: true})}>Add</b-btn>`}
                    <b-btn clear pill sm icon="more_horiz" class="more" title="Options" @click=${e=>this.presetMenu(e, m)}></b-btn>
                </span>
            </div>
        `
    }

    renderPick({name, summary, filters}){return html`
        <div class="preset">
            <button class="pick" nav @click=${()=>this.pickFilters(filters)}>
                <span class="text"><span class="name">${name}</span>${summary?html`<span class="sub">${summary}</span>`:''}</span>
            </button>
            ${this.draft.length?html`<span class="acts"><b-btn clear pill sm @click=${()=>this.pickFilters(filters, {merge: true})}>Add</b-btn></span>`:''}
        </div>
    `}

    // replaces the filters and applies them (merge: adds to them, applied with the other changes)
    pickFilters(filters, {merge}={}){
        if( merge ) return this.draft.update({...filters})
        this.draft.reset(filters)
        this.apply({keepOpen: true})
    }

    // (shift+click, or its "Add" btn, merges it in)
    pickPreset(model, e){
        this.presetsEl?.applyPreset({model, evt: e})
        if( !e?.shiftKey ) this.apply({keepOpen: true})
    }

    canEditPreset(model){
        return this.willTakeAction('list:preset:edit', {model}).allowed
    }

    async presetMenu(e, model){
        e.preventDefault()
        e.stopPropagation()

        let coll = this.presetsEl.coll
        let canEdit = this.canEditPreset(model)
        let canDelete = this.willTakeAction('list:preset:delete', {model}).allowed
        let group = model.get('group_name') || ''

        let moveTo = [
            ...coll.groupNames.filter(name=>name!=group).map(name=>({label: name, val: name})),
            group ? {label: 'No group', val: '', icon: 'backspace'} : null,
            {label: 'New group...', val: '__new', icon: 'add'}
        ].filter(d=>d)

        let selected = await new Menu([
            {label: 'Apply', icon: 'check', val: 'apply'},
            {label: 'Add to current filters', icon: 'add', val: 'merge'},
            canEdit ? '-' : null,
            canEdit ? {label: 'Edit...', icon: 'pencil', val: 'edit'} : null,
            canEdit ? {label: 'Move to Group', icon: 'folder', menu: moveTo, val: 'move'} : null,
            canDelete ? '-' : null,
            canDelete ? {label: 'Delete', icon: 'trash', val: 'delete'} : null,
            {text: html`Created by <c-user-avatar nameonly uid=${model.get('uid')}></c-user-avatar>
                <br><b-ts .date=${model.get('ts_created')}></b-ts>`}
        ].filter(d=>d)).popOver(e.currentTarget.closest?.('.preset')?.querySelector('.more') || e.currentTarget, {align: 'bottom-end'})

        if( !selected ) return

        if( selected.val == 'apply' ) this.pickPreset(model)
        if( selected.val == 'merge' ) this.pickPreset(model, {shiftKey: true})
        if( selected.val == 'edit' ) await this.withDialog(()=>editPreset(model))
        if( selected.val == 'delete' ) await this.deletePreset(model)

        // (a submenu pick)
        let move = selected.menuSelected
        if( !move ) return
        if( move.val != '__new' ) return coll.moveToGroup(model, move.val)

        this.withDialog(async ()=>{
            let attrs = await Dialog.prompt({title: 'New Group', icon: 'add', prompts: [
                {label: 'Group name', key: 'name', required: true}
            ]}).modal()
            if( attrs?.name ) await coll.moveToGroup(model, attrs.name)
        })
    }

    // a dialog would open under the popover, so close it (applying any changes) and come back after
    async withDialog(fn){
        if( this.mode != 'float' ) return fn()

        let {source, target} = this
        this.close()
        try{ await fn() }
        finally{ if( target?.isConnected ) this.constructor.open(source, target, {filter: PRESETS}) }
    }

    deletePreset(model){
        return this.withDialog(async ()=>{
            if( !await Dialog.confirmDelete({title: `Delete “${model.get('name')}”?`}).modal() ) return
            if( this.presetsEl?.model == model ) this.presetsEl.model = null
            await model.destroySync()
            this.source.emit('presets-saved')
        })
    }

    createPreset(){
        let el = this.presetsEl
        return this.withDialog(async ()=>{
            await el.saveFilters()
            this.source.emit('presets-saved')
        })
    }

    updatePreset(model){
        this.presetsEl.model = model
        this.presetsEl.updateModel()
        this.requestUpdate()
    }

    onSortPresets(e, models){
        let {oldIndex, newIndex} = e.detail
        let sorted = [...models]
        sorted.splice(newIndex, 0, sorted.splice(oldIndex, 1)[0])
        this.presetsEl.coll.saveSort(sorted)
    }

    /*
        History: filters used before (latest first), by day; see ../../data/filters.js `history` (kept per browser)
    */
    renderHistory(){
        let entries = historyEntries(this.source)
        if( !entries.length ) return html`<div class="note">Filters you use on this list will show here.</div>`

        let q = (this.historyQuery||'').trim().toLowerCase()
        let found = q ? entries.filter(d=>d.search.includes(q)) : entries
        let shown = q || this.allHistory ? found : found.slice(0, HISTORY_SHOWN)
        let current = this.source.length ? this.source.toString() : null

        let days = new Map()
        shown.forEach(d=>days.has(d.day) ? days.get(d.day).push(d) : days.set(d.day, [d]))

        return html`
            <div class="scroll history">
                ${entries.length > HISTORY_SHOWN ? html`
                    <label class="search find">
                        <b-icon name="search"></b-icon>
                        <input type="text" nav placeholder="Search history" .value=${this.historyQuery||''}
                            @input=${e=>{ this.historyQuery = e.target.value; this.requestUpdate() }}>
                    </label>
                ` : ''}
                ${!shown.length ? html`<div class="empty">Nothing in history matches “${this.historyQuery}”</div>` : ''}
                ${[...days].map(([day, entries])=>html`<section>
                    <div class="group">${day}</div>
                    ${entries.map(d=>html`
                    <div class="preset" ?active=${d.name == current} @contextmenu=${e=>this.historyEntryMenu(e, d)}>
                        <button class="pick" nav @click=${e=>this.pickFilters(d.filters, {merge: e.shiftKey})}>
                            <span class="text">
                                <span>${d.pairs.map(({label, val})=>html`<span class="pair"><span class="pair-label">${label}</span> <b-text .html=${val}></b-text></span> `)}</span>
                                <span class="sub">${d.time}</span>
                            </span>
                        </button>
                        <span class="acts"><b-btn clear pill sm icon="more_horiz" class="more" title="Options" @click=${e=>this.historyEntryMenu(e, d)}></b-btn></span>
                    </div>
                    `)}
                </section>`)}
                ${found.length > shown.length ? html`
                    <b-btn clear pill sm color="theme" style="margin: .5rem .75rem" @click=${()=>{ this.allHistory = true; this.requestUpdate() }}>Show All ${found.length}</b-btn>
                `:''}
            </div>
        `
    }

    async historyEntryMenu(e, d){
        e.preventDefault()
        e.stopPropagation()

        let selected = await new Menu([
            {label: 'Apply', icon: 'check', val: 'apply'},
            {label: 'Add to current filters', icon: 'add', val: 'merge'},
            this.hasPresets ? {label: 'Save...', icon: 'filter_presets', val: 'save'} : null,
            '-',
            {label: 'Remove from History', icon: 'backspace', val: 'remove'}
        ].filter(d=>d)).popOver(e.currentTarget.closest?.('.preset')?.querySelector('.more') || e.currentTarget, {align: 'bottom-end'})

        if( selected?.val == 'apply' ) this.pickFilters(d.filters)
        if( selected?.val == 'merge' ) this.pickFilters(d.filters, {merge: true})
        if( selected?.val == 'remove' ){ this.source.history.delete(d.name); this.requestUpdate() }
        if( selected?.val == 'save' ){
            this.pickFilters(d.filters)
            this.createPreset()
        }
    }

    async clearHistory(e){
        if( !await Dialog.confirm({title: 'Clear filter history?', body: 'Only for this list, in this browser', btns: ['cancel', {label: 'Clear', color: 'red'}]}).popOver(e.currentTarget) ) return
        this.source.history.clear()
        this.requestUpdate()
    }
}

// history as entries (latest first): its filters, the label/value pairs, the day heading, and the time
export function historyEntries(filters){
    let entries = []
    filters?.history.forEach((d, name)=>{
        let pairs = name.split('|').map(s=>{
            let vals = s.split(':')
            let label = vals.shift().trim()
            return {label, val: vals.join(':').trim()}
        })

        let date = new Date(d.ts)
        let today = new Date().toDateString() == date.toDateString()
        let thisYear = new Date().getFullYear() == date.getFullYear()

        entries.unshift({
            ...d,
            name,
            pairs,
            day: dateRangeLabel(d.ts, d.ts, {monthDay: false}),
            time: today || Date.now() - d.ts < 6*86400000
                ? date.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})
                : date.toLocaleDateString([], {month: 'short', day: 'numeric', year: thisYear ? undefined : 'numeric'}),
            search: name.replace(/<[^>]+>/g, '').toLowerCase()
        })
    })
    return entries
}

