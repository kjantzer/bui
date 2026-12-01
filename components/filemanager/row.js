import { LitElement, html, css } from 'lit'
import './preview'
import {FileRowMixin, enableDragAndDropDownload} from './row-mixin'

export {enableDragAndDropDownload} // legacy export

customElements.define('b-file-row', class extends FileRowMixin(LitElement){

    static get properties(){return {
        layout: {type: String, reflect: true},
        overshadow: {type: Boolean}, // (no longer used; kept for callers that set it)
        palette: {type: Boolean},
        nodrag: {type: Boolean},
    }}

    static get styles(){return css`
        :host {
            display: block;
            position:relative;
            --radius: 12px;
        }

        /* a bordered card (no shadow) */
        .card {
            position: relative;
            border: solid 1px var(--file-row-border, rgba(var(--theme-text-rgb), .1));
            border-radius: var(--radius);
            background: var(--theme-bgd);
            overflow: hidden;
        }

        /* (hover: just a slightly darker border) */
        :host(:hover) .card {
            border-color: var(--file-row-border-hover, rgba(var(--theme-text-rgb), .2));
        }

        .img {
            background: var(--file-preview-bgd, var(--theme-bgd-accent));
            padding: .75em;
            box-sizing: border-box;
        }

        img {
            position: relative;
            display: flex;
            justify-content: center;
            align-items: center;
            width: 100%;
            flex-shrink: 0;
            min-height: var(--img-height, var(--img-min-height, 240px));
            max-height: var(--img-height, var(--img-max-height, 100%));
            box-sizing: border-box;
            object-fit: contain;
            pointer-events: none;
        }

        img[audio] {
            object-fit: none;
        }

        img[hidden] { visibility: hidden; }

        [part="preview"] b-file-icon {
            display: none;
            position: absolute;
            --size: calc(.5 * var(--img-height, var(--img-min-height, 240px)));
        }
        
        img[hidden] ~ b-file-icon {
            display: inline-block;
        }

        /* small translucent badges on the preview (size, pages, duration...) */
        .chip {
            display: inline-flex;
            align-items: center;
            gap: .3em;
            font-size: .7rem;
            font-weight: 600;
            line-height: 1.5;
            padding: 0 .5em;
            margin: .35em;
            border-radius: 6px;
            background: rgba(20, 20, 20, .62);
            color: #fff;
            backdrop-filter: blur(4px);
            white-space: nowrap;
        }

        .chip + .chip { margin-left: 0; }
        .chip b-icon { --size: 1em; }
        .chip .x { opacity: .6; }

        /* actions on hover (the menu is also on right click) */
        .actions {
            position: absolute;
            top: .5em;
            right: .5em;
            z-index: 10;
            display: flex;
            gap: .35em;
            opacity: 0;
            transition: opacity 120ms;
        }

        :host(:hover) .actions,
        .actions:focus-within {
            opacity: 1;
        }

        .actions b-btn {
            --color: rgba(255, 255, 255, .94);
            --textColor: #1f1f1f;
            box-shadow: 0 1px 3px rgba(0,0,0,.2);
            --radius: 50%;
        }

        :host([noactions]) .actions,
        :host([sorting]) .actions { display: none; }

        [name="drag"]::slotted(*){
            position: absolute;
            width: 100%;
            height: 100%;
            cursor: move;
        }

        section {
            padding: .75rem .9rem .85rem;
            box-sizing: border-box;
            min-width: 0;
        }

        :host([layout="mini-row"]) {
            --img-min-height: 2em;
            --file-icon-size: 2em;
        }

        :host([layout="mini-row"]) main {
            display: grid;
            grid-template-columns: auto 1fr;
        }

        :host([layout="mini-row"]) b-file-preview {
            width: 6em;
        }

        :host([layout="mini-row"]) .drag-msg {
            font-size: 1em;
        }

        :host([layout="mini-row"]) .actions { display: none; }

        .palette {
            position: absolute;
            top: 2px;
            left: 2px;
        }

        /* row: only when the card itself is wide enough (the wide attr, see ResizeObserver); else stacked */
        :host([layout="row"][wide]) main {
            display: grid;
            grid-template-columns: minmax(0, var(--preview-width, 38%)) minmax(0, 1fr);
        }

        :host([layout="row"][wide]) .img {
            height: 100%;
        }

        :host([layout="row"][wide]) section {
            display: flex;
            flex-direction: column;
            min-height: 0;
        }

        :host(:not([sorting])) b-dragdrop .sort { display: none; }
        :host([sorting]) b-dragdrop .drag { display: none; }
    `}

    // (the row layout needs room for its content beside the preview)
    static ROW_MIN_WIDTH = 520

    constructor(){
        super()
        this.overshadow = true
        this.palette = false
        this._resize = new ResizeObserver(()=>{
            let wide = this.offsetWidth >= this.constructor.ROW_MIN_WIDTH
            if( wide == this.wide ) return
            this.toggleAttribute('wide', wide)
            this.requestUpdate() // (subclasses may render differently; ex: comments beside the preview)
        })
    }

    connectedCallback(){
        super.connectedCallback()
        this._resize.observe(this)
    }

    disconnectedCallback(){
        super.disconnectedCallback?.()
        this._resize.disconnect()
    }

    get wide(){ return this.hasAttribute('wide') }

    onWillTakeDragAction(e){
        // nothing by default
    }

    render(){return html`
        
        ${this.renderDragdrop()}

        <div class="card" part="card">

            <main>
                <b-file-preview class="img" part="preview" icon="${this.model.isVideo?'play_arrow':''}"
                @preview=${this.preview}
                @contextmenu=${this.showMenu}>
                    <slot name="drag"></slot>

                    <img src="${this.model.previewURL}" draggable="false" onerror="this.hidden=true" onload="this.hidden=false" ?audio=${this.model.isAudio}>

                    <b-file-icon ext=${this.model.get('ext')}></b-file-icon>

                    ${this.renderActions()}
                    
                    ${this.model.isVideo?html`
                    
                        <span class="chip" slot="bottom-left" part="duration">
                            <b-timer .startAt=${this.model.duration*1000} fixed></b-timer>
                        </span>

                        <span class="chip" slot="bottom-left" part="resolution" ?hidden=${!this.model.resolution}>
                            ${this.model.resolution}</span>

                    `:''}

                    ${this.model.isAudio?html`
                    
                        <span class="chip" slot="bottom-left" part="duration">
                            <b-timer .startAt=${this.model.duration*1000} fixed></b-timer>
                        </span>

                    `:''}

                    ${this.model.isImg?html`
                    
                        <span class="chip" slot="bottom-left" part="size">
                            ${this.model.width}
                            <span class="x">×</span>
                            ${this.model.height}
                            
                        </span>

                        ${this.model.get('ext')=='gif'?html`
                        <span class="chip" slot="bottom-left">
                            GIF${this.model.get('traits')?.pages>1?`/${this.model.get('traits').pages}`:''}
                        </span>

                            ${this.model.get('traits')?.loop!==undefined?html`
                                <span class="chip" slot="bottom-left" title="Loops">
                                    <b-icon name="loop"></b-icon>
                                    ${this.model.get('traits')?.loop===0?'':this.model.get('traits')?.loop}
                                </span>
                            `:''}
                        `:''}

                        ${this.model.get('traits')?.exif?.image?.Make?html`
                            <span class="chip" slot="bottom-left" title="Photograph">
                                <b-icon name="photo_camera"></b-icon>
                                &nbsp;${this.model.get('traits')?.exif?.image?.Make}
                            </span>
                        `:''}

                    `:''}

                    ${this.model.isNonStandardDocument?html`
                    
                        <span class="chip" slot="bottom-left" part="size">
                            ${this.model.width}
                            <span class="x">×</span>
                            ${this.model.height}
                             in
                        </span>

                    `:''}

                    ${this.model.isDocument?html`
                    <span class="chip" ?hidden=${!(this.model.pages>1)} slot="bottom-left" part="pages">
                        ${this.model.pages} pages
                    </span>
                    `:''}

                    ${this.model.get('ext')=='psd'?html`
                    <span class="chip" ?hidden=${!(this.model.get('traits')?.layers>1)} slot="bottom-left" part="pages">
                        ${this.model.get('traits')?.layers} layers
                    </span>
                    `:''}

                    ${this.model.isEpub?html`

                        ${this.model.get('traits')?.content?.$?.version?html`
                        <span class="chip" slot="bottom-left" part="version">${this.get('ext')?.toUpperCase()} ${this.model.get('traits')?.content?.$?.version}</span>
                        `:''}

                    <span class="chip" ?hidden=${!(this.model.chapters>1)} slot="bottom-left" part="pages">
                        ${this.model.chapters} chapters
                    </span>
                    `:''}
                    

                    ${this.renderPreviewContent()}
                    <slot name="preview"></slot>

                </b-file-preview>

                <section part="content"><slot name="content">${this.renderContent()}</slot></section>
            </main>

        </div>
    `}

    renderActions(){return html`
        <div class="actions" @click=${e=>e.stopPropagation()}>
            <b-btn sm icon="download" title="Download" aria-label="Download" @click=${this.download}></b-btn>
            <b-btn sm icon="settings" title="More (or right click)" aria-label="More actions" @click=${this.showMenu}></b-btn>
        </div>
    `}

    renderPreviewContent(){ return '' }
    renderContent(){ return ''}

    showMenu(){}

})

export default customElements.get('b-file-row')