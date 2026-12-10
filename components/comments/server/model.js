const Model = require('../../../server/model')
const {summarize} = require('../util')
const Files = require('./files')

let PushMsg
let EmailNotification

module.exports = class Comments extends Model {

    static set PushMsg(val){ PushMsg = val }
    static set EmailNotification(val){ EmailNotification = val }
    static set FileOpts(val){ Files.opts = val }

    static forModel(model, group=null){
        return new Comments({
            group: group || model.config.table,
            gid: model.id
        }, model.req)
    }

    static systemCommentFor(model, attrs){
        return this.forModel(model, attrs.group).addSystem(attrs)
    }

    static get api(){return {
        root: '/comments/:group/:gid',
        routes: [
            ['get', '/:id?', 'find'],
            ['post', '', 'add'],
            
            ['get', '/:id/files/:fileid?', 'findFiles'],
            ['post', '/:id/files', 'uploadFile'],
            
            ['put', '/:id', 'update'],
            ['patch', '/:id', 'update'],
            ['delete', '/:id', 'destroy'],

            ['post', '/read', 'markRead'],
            ['post', '/unread', 'markUnread'],
        ],
        sync: true
    }}

    static related = {
        files: {
            relatedID: 'ref_id',
            model: __dirname+'/files', 
            getAttrs(){return {
                id: this.fileid,
                ref_id: this.id,
                parent_group: this.group,
                gid: this.gid
            }},
            // auto include files with this model if it has files
            with(row){ return row.attrs?.meta?.files }
        }
    }

    get config(){ return {
        table: 'comments',
        tableAlias: 'c',
        jsonFields: ['meta'],
        sync: true,
        orderBy: 'id desc'
    }}

    // never include `this.id` in the sync path
    get syncPath(){ return this.apiPathPattern.stringify({group: this.group, gid: this.gid}) }

    async findSummary(){
        let data = await this.find()
        return summarize(data)
    }

    get onlyUnread(){
        return this.gid == 'unread' || this.req.query.unread != undefined
    }

    findWhere(where){
        let {Value, JsonContains, Group, UnsafeSQL} = this.db.clauses
        let userID = this.req.user.id

        if( this.group != '_')
            where.group = this.group

        // if requesting unread comments (with mentions)
        if( this.onlyUnread ){

            // comments NOT by this uer
            where['c.uid'] = new Value('!=', userID)
            where['c.type'] = 'user' // skip system comments since they shouldn't have any mentions
            
            // ignore comments more than 3 months old (to speed things up)
            where.semiRecent = new UnsafeSQL('c.ts_created >= CURDATE() - INTERVAL 90 DAY')
            
            // NOT marked read or new comment
            where.unread = new Group({
                'cr.id': 'IS NULL'
            }, 'OR')

            // if requesting the "unread" report
            if( this.gid == 'unread' ){

                // also include recent comments even if read
                // NOTE: should this be opt-in?
                where.unread.set('recent', 
                    new UnsafeSQL('c.ts_created >= CURDATE() - INTERVAL 2 DAY'))

                // comment must mention this user
                where.mentioned = new Group({
                    'c.meta': new JsonContains(userID, {path:'$.mentions'}),
                    // 'c.group': 'changelog'
                }, 'OR')
            }

        }else if(this.gid == 'history' ){

            // comments NOT by this uer
            // where['c.uid'] = new Value('!=', userID)
            where['c.meta'] = new JsonContains(userID, {path:'$.mentions'})
            where['c.type'] = 'user'

            // optionally limit to unread
            if( this.filters.read == 'unread' ){
                where['c.uid'] = new Value('!=', userID)
                where['cr.id'] = 'IS NULL'
                // unread are sparse, so without a date range this scans the whole table (same range as "unread" report)
                where.semiRecent = new UnsafeSQL('c.ts_created >= CURDATE() - INTERVAL 90 DAY')
            }

        }else {
            where.gid = this.gid
        }
        
    }

    // unread queries filter on `type` and a date range; MySQL may pick a `type` only index and read every user comment
    // (the app can set an index hint for its own indexes, ex: `Comments.UnreadIndexHint = 'FORCE INDEX(type_by_created)'`)
    get findIndexHint(){
        let unread = this.onlyUnread || (this.gid == 'history' && this.filters.read == 'unread')
        return unread && this.constructor.UnreadIndexHint || ''
    }

    findSql(where){
        let uid = this.req.user.id
        return /*sql*/`SELECT c.*, 
                        IF(c.uid = ${uid}, c.ts_created, cr.ts_created) ts_read
                        FROM ${this.config.table} ${this.config.tableAlias} ${this.findIndexHint}
                        LEFT JOIN comment_reads cr ON cr.cid = c.id AND cr.uid = ${uid}
                        ${where}
                        ${this.findOrderBy()}
                        ${this.findLimit}`
    }

    addSystem(attrs){
        return this.add({type: 'system', ...attrs})
    }

    beforeAdd(attrs){
        attrs.group ||= this.group
        attrs.gid ||= this.gid
        attrs.uid ||= this.req.user.id
    }

    async add(...args){
        let resp = await super.add(...args)
        this.notifyMentions(resp)
        return resp
    }

    syncData(data){

        if( data.attrs )
            data.attrs.ts_read = null // dont forward this to other clients

        let mentions = data.attrs?.meta?.mentions

        // if mentions, then forward to all clients of the mentions to the "unread" comment sync path
        if( mentions?.length ){

            let syncPath = this.apiPathPattern.stringify({group: '_', gid: 'unread'})
            let url = this.apiPathPattern.stringify({group: '_', gid: 'unread', id: data.attrs?.id})

            // NOTE: `socketIDs` is a list of sockets to EXCLUDE, so use `toClients` to limit to mentioned users
            this.syncDataDefault({...data, url: url}, {
                syncPaths: [syncPath],
                toClients: socket=>mentions.includes(socket.request.user?.id)
            })
        }
        
        return this.syncDataDefault(...arguments)
    }

    async notifyMentions(){
        let mentions = this.attrs?.meta?.mentions || []

        if( mentions.length == 0 || (!PushMsg && !EmailNotification))
            return

        let meta = this.attrs.meta
        let body = this.attrs.comment_plain || ''
        let msg = {
            tag: this.group+':'+this.gid,
            title: this.req.user.name,
            // (push payloads are limited to ~4KB, so the full comment isn't sent; a long one would fail)
            body: body.length > 300 ? body.slice(0, 300).trim()+'…' : body,
            // since user was directly mentioned, keep notif open
            requireInteraction: true,
            data: {
                path: this.attrs.meta.path
            }
        }

        if( meta.title ){
            msg.title += ' - '+meta.title
        }

        if( meta.icon )
            msg.icon = meta.icon

        if( PushMsg ){
            let recipients = await new PushMsg(msg).sendTo(mentions)
            mentions = mentions.filter(id=>!recipients.includes(id))
        }

        if( EmailNotification && mentions.length > 0 ){
            EmailNotification.sendToMentions(this.req, mentions, {...msg, data: {...msg.data, attrs: this.attrs}})
        }

    }

    async destroy(...args){

        if( this.id ){
            let files = await this.files.find()
            for( let file of files ){
                await file.destroy()
            }
        }

        // TODO: check metadata.files and delete them

        // delete all comments for a group/gid
        // TODO: need to delete files that may exist
        if( !this.id && this.group && this.gid ){
            return await this.db.q(/*sql*/`DELETE FROM ${this.config.table} 
                                            WHERE \`group\` = ? AND gid = ?`, [this.group, this.gid])
        }

        // delete any threaded messages that might exist
        if( this.id )
            await this.db.q(/*sql*/`DELETE FROM ${this.config.table} 
                                    WHERE \`group\` = ? AND gid = ?`, ['thread', this.id])

        return super.destroy(...args)
    }

    async markRead(){
        let {ids, all} = this.req.body

        // mark all unread comments that mention this user as read
        if( all )
            ids = await this.findUnreadMentionIDs()

        if( !ids?.length ) return

        let rows = ids.map(id=>{
            return {cid: id, uid: this.req.user.id}
        })
        this.db.bulkInsert('comment_reads', rows)

        // only sync to this user's clients (other mentioned users may not have read these yet)
        let uid = this.req.user.id
        new Comments({group: '_', gid: 'unread'}).syncData({ids}, {
            toClients: socket=>socket.request.user?.id == uid
        })
    }

    // undo `markRead` for this user (ex: to come back to a comment later)
    async markUnread(){
        let {ids} = this.req.body
        let uid = this.req.user.id

        if( !ids?.length ) return

        await this.db.query(/*sql*/`DELETE FROM comment_reads WHERE uid = ? AND cid IN (?)`, [uid, ids])

        // only sync to this user's clients
        new Comments({group: '_', gid: 'unread'}).syncData({unreadIds: ids}, {
            toClients: socket=>socket.request.user?.id == uid
        })
    }

    async findUnreadMentionIDs(){
        let {JsonContains} = this.db.clauses
        let uid = this.req.user.id
        let mentioned = new JsonContains(uid, {path:'$.mentions'}).toSqlString(this.db, 'c.meta')

        let rows = await this.db.query(/*sql*/`SELECT c.id FROM comments c
                        LEFT JOIN comment_reads cr ON cr.cid = c.id AND cr.uid = ?
                        WHERE cr.id IS NULL AND c.uid != ? AND c.type = 'user' AND ${mentioned}
                        AND c.ts_created >= CURDATE() - INTERVAL 90 DAY`, [uid, uid])

        return rows.map(r=>r.id)
    }

    findFiles(){
        return this.files.find()
    }

    async uploadFile(){

        await this.find()
        let file = await this.files.upload()
        
        let meta = this.attrs.meta
        meta.files = meta.files || []

        meta.files.push(file.id)

        await this.update({meta}, {manualSync: true})

        // in case uploading more than one file, we need to sync all files
        this.files.id = null
        let files = await this.files.find()

        this.syncData({
            action: 'update',
            attrs: {
                id: this.id,
                files
            },
            method: this.req.method,
            url: this.apiPath
        },{
            toClients: this.req.path==this.syncPath ? null : 'all'
        })

        return file
    }
}