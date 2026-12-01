/*
    # Audio

    A simple styled audio bar: a round play/pause btn, elapsed time, a thin seek bar, and the time remaining
    (hover it for keyboard shortcuts: space, esc, ← →, f/l/e for first/last/end clips)

    ```html
    <b-audio src="//media.w3.org/2010/07/bunny/04-Death_Becomes_Fur.mp4"></b-audio>
    ```

    - slots `before`/`after`: full width rows above/below the controls (ex: a title or waveform)
    - slot `progress`: drawn in place of the seek bar (ex: a waveform); the (invisible) slider stays over it,
      so dragging, clicking, and the keyboard still seek
    - status: loading (the bar pulses), loaded, error (a message in place of the bar)

    Styling vars: --b-audio-bgd (soft card; `none` when inside a bar), --b-audio-padding,
    --b-audio-progress, --b-audio-progress-bgd, --b-audio-progress-height, --b-audio-btn-size
*/
import { LitElement, html, css } from 'lit'
import './btn'
import '../presenters/form/controls/range-slider'
import dayjs from 'dayjs'
import duration from 'dayjs/plugin/duration'
import store from '../util/store'

dayjs.extend(duration)

// TODO: hook up settings menu

const formatTime = sec=>{
    var dur = dayjs.duration(sec * 1000)
    var hours = dur.hours()
    var min = hours > 0 ? String(dur.minutes()).padStart(2,'0') : dur.minutes()
    return (hours?hours+':':'') + min + ':' + String(dur.seconds()).padStart(2,'0')
}

let ACTIVE_PLAYER = null

customElements.define('b-audio', class extends LitElement {

    static get properties(){return {
        src: {type: String, reflect: true},
        autoplay: {type: Boolean, reflect: true},
        playing: {type: Boolean, reflect: true},
        status: {type: String, reflect: true},
        // currentTime: {type: Number},
    }}

    // supporr subclassing
    get audioElement(){ return 'audio' }

    constructor(src='', {
        autoplay = false
    }={}){
        super()
        this.src = src
        this.autoplay = autoplay
        this.playing = false
    }

    static get styles(){return css`
        :host {
            display: block;
            position:relative;
            border-radius: var(--radius);
            background: var(--b-audio-bgd, var(--theme-bgd-accent2, #f5f5f5));
            --radius: 12px;

            --b-audio-progress: var(--theme, #333);
            --b-audio-progress-bgd: rgba(var(--theme-text-rgb, 0,0,0), .12);
            --b-audio-progress-height: 4px;
        }

        main {
            display: grid;
            grid-template-columns: auto auto minmax(60px, 1fr) auto;
            align-items: center;
            column-gap: .75em;
            padding: var(--b-audio-padding, .5em .9em .5em .5em);
        }

        /* round play/pause */
        .play {
            --radius: 50%;
            --padding: 0;
            width: 2.25em;
            height: 2.25em;
            font-size: var(--b-audio-btn-size, 1em);
        }

        .time {
            min-width: 4ch;
            font-size: .8em;
            font-variant-numeric: tabular-nums;
            color: var(--theme-text-accent, #888);
            white-space: nowrap;
        }

        .time.elapsed {
            text-align: right;
        }

        /* a thin bar (thicker on hover); the thumb shows on hover/drag; --progress set by setProgress */
        [part="progress"] {
            -webkit-appearance: none;
            appearance: none;
            width: 100%;
            min-width: 60px;
            height: 16px; /* (hit area) */
            margin: 0;
            padding: 0;
            border: none;
            outline: none;
            background: none;
            cursor: pointer;
            --track: linear-gradient(to right, var(--b-audio-progress) var(--progress, 0%), var(--b-audio-progress-bgd) var(--progress, 0%));
        }

        [part="progress"]:disabled {
            cursor: default;
        }

        /* the seek bar, or slotted content under an invisible slider (see slot "progress") */
        .progress-wrap {
            position: relative;
            display: grid;
            align-items: center;
            min-width: 60px;
        }

        [name="progress"] { display: none; }

        :host([custom-progress]) [name="progress"] {
            display: block;
            min-width: 0;
            overflow: hidden;
        }

        :host([custom-progress]) [part="progress"] {
            position: absolute;
            inset: 0;
            height: 100%;
            opacity: 0;
        }

        [part="progress"]::-webkit-slider-runnable-track {
            height: var(--b-audio-progress-height);
            border-radius: 1em;
            background: var(--track);
            transition: height 120ms;
        }

        [part="progress"]::-moz-range-track {
            height: var(--b-audio-progress-height);
            border-radius: 1em;
            background: var(--track);
        }

        [part="progress"]::-webkit-slider-thumb {
            -webkit-appearance: none;
            appearance: none;
            width: 12px;
            height: 12px;
            margin-top: calc((var(--b-audio-progress-height) - 12px) / 2);
            border-radius: 50%;
            border: none;
            background: var(--b-audio-progress);
            box-shadow: 0 0 0 3px var(--theme-bgd, #fff);
            opacity: 0;
            transition: opacity 120ms;
        }

        [part="progress"]::-moz-range-thumb {
            width: 12px;
            height: 12px;
            border-radius: 50%;
            border: none;
            background: var(--b-audio-progress);
            opacity: 0;
        }

        main:hover [part="progress"]:not(:disabled),
        [part="progress"]:focus-visible {
            --b-audio-progress-height: 6px;
        }

        main:hover [part="progress"]:not(:disabled)::-webkit-slider-thumb,
        [part="progress"]:active::-webkit-slider-thumb,
        [part="progress"]:focus-visible::-webkit-slider-thumb {
            opacity: 1;
        }

        main:hover [part="progress"]:not(:disabled)::-moz-range-thumb {
            opacity: 1;
        }

        /* loading: the bar pulses */
        :host([status="loading"]) [part="progress"] {
            animation: b-audio-loading 1.2s ease-in-out infinite;
        }

        @keyframes b-audio-loading {
            50% { opacity: .4; }
        }

        @media (prefers-reduced-motion: reduce) {
            :host([status="loading"]) [part="progress"] { animation: none; }
        }

        /* couldn't load: a message in place of the bar and times */
        .error {
            display: none;
            grid-column: 2 / -1;
            align-items: center;
            gap: .4em;
            font-size: .9em;
            color: var(--red, red);
        }

        :host([status="error"]) .error { display: flex; }

        :host([status="error"]) .time,
        :host([status="error"]) .progress-wrap {
            display: none;
        }

        :host([status="error"]) .play {
            --color: var(--theme-bgd-accent, #ddd);
            --textColor: var(--theme-text-accent, #888);
        }

        .settings {
            transform: rotate(90deg);
        }

        [name="before"], [name="after"] {
            display: block;
            grid-column: 1/-1;
        }
    `}

    get audio(){

        if( this._audio ) return this._audio

        let audio = document.createElement(this.audioElement)

        audio.addEventListener('loadedmetadata', this.audioLoaded.bind(this))
        audio.addEventListener('timeupdate', this.audioTimeChange.bind(this))
        audio.addEventListener('ended', this.pause.bind(this))
        audio.addEventListener('error', this.audioLoadError.bind(this))

        return this._audio = audio
    }

    render(){ return html`
        <main part="main">

            <slot name="before"></slot>

            ${this.audio}

            <b-btn class="play" color="theme" icon=${this.playing?'pause':'play_arrow'}
                title=${this.playing ? 'Pause (space)' : 'Play (space)'} @click=${this.playPause}></b-btn>

            <span part="time-elapsed" class="elapsed time">0:00</span>

            <div class="progress-wrap">
                <slot name="progress" @slotchange=${this.progressSlotChange}></slot>
                <input part="progress" type="range" value="0" step="any" disabled
                    aria-label="Seek"
                    @input=${this.progressSliderChanging}
                    @change=${this.progressSliderChangingDone}
                    class="progress"/>
            </div>

            <span part="time-remaining" class="remaining time">0:00</span>

            <span class="error"><b-icon name="warning"></b-icon> Couldn’t load this audio</span>

            <slot name="after"></slot>
        </main>
    `}

    disconnectedCallback(){
        super.disconnectedCallback()
        this.pause()
        this.onHoverLeave()
    }

    firstUpdated(){

        this.progress = this.shadowRoot.querySelector('.progress')
        this.elapsed = this.shadowRoot.querySelector('.elapsed')
        this.remaining = this.shadowRoot.querySelector('.remaining')

        this.addEventListener('mouseenter', this.onHover)
        this.addEventListener('mouseleave', this.onHoverLeave)

        // this.loadAudio(this.src)
    }

    set src(val){
        let oldVal = this.src
        this.__src = val

        if( val == oldVal ) return

        let isPlaying = this.playing

        if( oldVal )
            this.pause()

        setTimeout(()=>{
            this.loadAudio(this.src)

            if( isPlaying )
                this.play()
        })
    
        this.requestUpdate('src', oldVal)
    }
    
    get src(){ return this.__src}
    
    // get status(){ return this.getAttribute('status') }
    // set status(val){
    //     this.setAttribute('status', val)
    // }

    playPause(){
        this.audio.paused ? this.play() : this.pause()
    }

    play(src){

        // if another audio player is playing, pause it
        if( ACTIVE_PLAYER && ACTIVE_PLAYER != this )
            ACTIVE_PLAYER.pause()

        // if audio src has not loaded yet or we have been given a new src, load it now
        if( !this._loaded || src ){
            this.loadAudio(src || this.src )
            return
        }

        if( this.status == 'error' )
            return;

        ACTIVE_PLAYER = this;
        this.audio.play()
        this.playing = true
    }

    pause(){
        ACTIVE_PLAYER = null;
        this.clip = null; // clear any clips
        this.audio.pause()
        this.playing = false
    }
    
    skipBack(val){ this.skip(-val||-10) }
    skipForward(val){ this.skip(val||10) }
    skip(amt){
        var time = this.audio.currentTime + amt;
        if( time < 0 ) time = 0;
        if( time > this.audio.duration ) time = this.audio.duration;
        this.audio.currentTime = time;
    }
    
    loadAudio(src){
        this._loaded = false
        this.status = 'loading'
        this.audio.src = src
    }

// Events ==================================================================

    audioLoadError(){
        this._loaded = true;
        this.status = 'error'
        this.progress.disabled = true
    }

    audioLoaded(){
        this.status = 'loaded'
        this._loaded = true;
        this.progress.disabled = false
        this.progress.max = this.audio.duration
        this.setProgress()

        // clips were set before fully loaded, so set them again if needed
        if( this.clip && this.clip.length == 2 && isNaN(this.clip[1]) )
            this.playLastClip()
        else if( this.clip && this.clip.length > 2 && isNaN(this.clip[2]) )
            this.playEndClips()
        else if( this.autoplay )
            this.play()
    }

/*
    Playing <audio> time has changed
*/
    audioTimeChange(){

        if( this.waveform )
            this.waveform.ts = this.audio.currentTime

        // update the progress slider unless currently seeking
        if( !this.seeking && this.progress )
            this.progress.value = this.audio.currentTime
            
        if( this.progress )
            this.setProgress();

        // reached end of clip, stop
        if( this.clip && this.audio.currentTime >= this.clip[1] ){

            // more than one clip is given, remove the just finished clip and begin playing the next one
            if( this.clip.length > 2 ){
                this.audio.pause();
                setTimeout(function(){ // play next clip after 700ms pause
                    this.playClip(this.clip.splice(2))
                }.bind(this), 700)
            }else{
                this.pause();
            }
        }
    }

/*
    Set Progress: uses current poisition to adjust background of proress slider on and updates elapsed/remaining times
*/
    setProgress(){

        let duration = this.audio.duration
        let time = Number(this.progress.value) || 0
        let percent = duration > 0 && duration != Infinity ? time / duration * 100 : 0

        this.progress.style.setProperty('--progress', percent+'%')

        this.elapsed.innerHTML = formatTime(time)
        this.remaining.innerHTML = duration == Infinity || isNaN(duration) ? '' : '−'+formatTime(duration - time)
    }

    progressSlotChange(e){
        this.toggleAttribute('custom-progress', e.currentTarget.assignedElements().length > 0)
    }

    progressSliderChanging(){
        this.seeking = true
        this.wasPlaying = this.wasPlaying || !this.audio.paused
        this.audio.pause();
        this.setProgress()
    }

    progressSliderChangingDone(){
        this.audio.currentTime = this.progress.value
        this.wasPlaying && this.play()
        this.wasPlaying = null;
        this.seeking = false;
        this.progress.blur() // so slider doesn't hijack the keyboard events
    }

    progressHover(){
        this.classList.add('progress-hover')
        this.setProgress();
    }

    progressHoverLeave(){
        this.classList.remove('progress-hover')
        this.setProgress();
    }
    
// Clips ====================================================================

    setClipLength(item){
        store('audioplayer:clip-length', item.val)
    }

    clipLength(){
        return store('audioplayer:clip-length') || 15
    }

    playFirstClip(){
        if( this.audio.duration < this.clipLength() ) return; // TODO: improve
        this.playClip([0, this.clipLength()])
    }

    playLastClip(){
        if( this.audio.duration < this.clipLength() ) return;
        this.playClip([this.audio.duration - this.clipLength(), this.audio.duration])
    }

    playEndClips(){
        if( this.audio.duration < this.clipLength() ) return;
        this.playClip([0, this.clipLength(), this.audio.duration - this.clipLength(), this.audio.duration])
    }

    playClip(clip){
        this.clip = clip
        if( !isNaN(this.clip[0]) )
            this.audio.currentTime = this.clip[0]
        this.play()
    }
    
// Keyboard Shortcuts =======================================================

    onKeyPress(e){

        if( this.status == 'error' )
            return;

        e.preventDefault()
        e.stopPropagation()
        let metaKey = e.metaKey || e.ctrlKey

        switch(e.which){
            case 32: this.playPause(); break; // space
            case 27: this.pause(); break; // esc
            case 70: this.playFirstClip(); break; // f
            case 76: this.playLastClip(); break; // l
            case 69: this.playEndClips(); break; // e
            case 37: // left
                if( e.shiftKey )
                    this.audio.currentTime = 0;
                else
                    this.skipBack(metaKey?30:10)
                break;
            case 39: // right
                if( e.shiftKey )
                    this.audio.currentTime = this.audio.duration
                else
                    this.skipForward(metaKey?30:10)
                break;
        }
    }

    onHover(){
        this._onKeyPress = this._onKeyPress || this.onKeyPress.bind(this)
        window.addEventListener('keydown', this._onKeyPress)
    }

    onHoverLeave(){
        window.removeEventListener('keydown', this._onKeyPress)
    }

})

export default customElements.get('b-audio')