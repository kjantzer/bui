/*
    # Promises
    Creates some promised verions of Backbone methods

    ```js
    import 'helpers/backbone/promises'

    await model.fetchSync()
    await model.saveSync()
    await model.destroySync()

    await collection.fetchSync()
    await collection.createSync()
    ```
*/

import {Model, Collection} from 'backbone'

const syncPromise = function(method, model, opts={}){
    
    let resolve, reject;
    let promise = new Promise((_resolve, _reject)=>{
        resolve = _resolve
        reject = _reject
    })

    opts.error = function(a, b, resp){
        let err = new Error()

        err.name = resp.type
        err.message = resp.error
        err.code = resp.code
        err.trace = resp.trace

        reject(err)
    }

    this.sync(method, model, {
        ...opts,
        success: resolve,  
    })

    return promise
}

Collection.prototype.syncPromise = syncPromise
Model.prototype.syncPromise = syncPromise

const fetchSync = function(opts={}){

    // a fetch is already happening
    if( this.__fetchSyncPromise ) return this.__fetchSyncPromise

    if( opts.once && this.hasFetched )
        return Promise.resolve()

    if( opts.stale && this.hasFetched && new Date().getTime() - this.hasFetched < opts.stale )
        return Promise.resolve()

    if( this.filters && !(this.filters instanceof Map) ){

        if( !opts.data )
            opts.data = {filters: {}}
        
        opts.data.filters = Object.assign({}, opts.data.filters, this.filters)

        // optionally limit results by search
        // example: all products for a particular book ID
        // term='epx4'; searchTypes='products'
        // TODO: support this
        // if( this.search ){
        //     opts.data.term = this.search
        //     opts.data.searchTypes = this.searchTypes
        // }
    }

    if( opts.headers ){
        for( let headerKey in opts.headers ){
            if( opts.headers[headerKey] && typeof opts.headers[headerKey] == 'object' )
                try{ opts.headers[headerKey] = JSON.stringify(opts.headers[headerKey]) }catch(err){}
        }
    }

    return this.__fetchSyncPromise = new Promise((resolve, reject)=>{
        let model = this
        opts.success = function(){
            model.__fetchSyncPromise = null
            model.isFetching = false
            model.hasFetched = new Date().getTime()
            delete model.needsFetching
            resolve(arguments)
        }
        opts.error = function(model, xhr, opts){
            model.__fetchSyncPromise = null
            model.isFetching = false
            reject(xhrError(xhr, arguments))
        }

        model.isFetching = true
        this.fetch.call(this, opts)
    }).finally(()=>{
        // failsafe
        this.__fetchSyncPromise = null
        this.isFetching = false
    })
}

Collection.prototype.fetchSync = fetchSync
Model.prototype.fetchSync = fetchSync

// DEPRECATED: use `fetchSync({once:true})`
const fetchOnce = function(opts){
    if( !this.hasFetched && !this.isFetching ){
        this.fetchSync(opts)
        return true
    }else if( opts && opts.success ){
        opts.success(this, this.models)
        return false;
    }
}

Collection.prototype.fetchOnce = fetchOnce
Model.prototype.fetchOnce = fetchOnce


Model.prototype.saveSync = function(key, val, opts){
    return new Promise(async (resolve, reject)=>{

        let attrs;

        if( key == null || typeof key == 'object' ){
            attrs = key;
            opts = val;
        } else if( key != null ){
            (attrs = {})[key] = val;
        }

        let childChanges = {}

        /*  convert dot notation to object
            {"traits.width": 6} => {traits: {width: 6}}
        */
        for( let k in attrs ){
            
            let [childKey, ...key] = k.split('.')

            if( key?.length ){
                key = key.join('.')
                childChanges[childKey] = childChanges[childKey] || {}
                childChanges[childKey][key] = attrs[k]
                delete attrs[k]
            }
        }

        // save each set of child changes (or merge with existing data to save on this object)
        for( let childKey in childChanges ){

            let child = this.get(childKey) || {}
            let childAttrs = childChanges[childKey]

            // backbone model
            if( child.save && child.url )
                await child.saveSync(childAttrs, opts)
            // standard object, merge with existing attrs (so we dont replace whats already there)
            // if replacement is desired, dot notation saving should not be used
            else
                attrs[childKey] = Object.assign({}, child, childAttrs) // assign to new object to backbone change event fires
        }

        if( attrs && Object.keys(attrs).length == 0 )
            return resolve()

        opts = opts ? Object.assign({}, opts) : {};

        opts.success = function(){
            resolve(arguments)
        }
        opts.error = function(model, xhr, opts){
            reject(xhrError(xhr, arguments))
        }

        this.save.call(this, attrs, opts)
    })
}

Collection.prototype.createSync = function(attrs, opts={}){
    return new Promise((resolve, reject)=>{
        opts.success = function(){
            resolve(arguments)
        }
        opts.error = function(model, xhr, opts){
            reject(xhrError(xhr, arguments))
        }
        this.create(attrs, opts)
    })
}

Model.prototype.destroySync = function(opts={}){

    if( opts.data && typeof opts.data == 'object' )
        try{
            opts.data = JSON.stringify(opts.data)
        }catch(err){
            
        }

    return new Promise((resolve, reject)=>{
        opts.success = function(){
            resolve(arguments)
        }
        opts.error = function(model, xhr, opts){
            reject(xhrError(xhr, arguments))
        }
        this.destroy(opts)
    })
}

Collection.prototype.getOrFetchSync = function(id, opts={}){
    return new Promise((resolve, reject)=>{
        opts.success = model=>{
            resolve(model)
        }

        this.getOrFetch(id, opts)
    })
}


// TODO: update this with custom Error class and support bui/app/errors
const xhrError = function(xhr, resp){

    let err = new Error()

    if( !xhr ){
        let [model, _xhr, opts] = resp

        // the request itself failed (ex: network error, or a response that isn't json); keep its message (not "[object Object]")
        if( opts.errorThrown instanceof Error ){
            err.name = opts.errorThrown.name
            err.message = opts.errorThrown.message
            return err
        }

        let msg = opts.errorThrown && opts.errorThrown.error ? opts.errorThrown.error : opts.errorThrown

        // (an `error` that's an object, ex: {message}, would show as "[object Object]")
        if( msg && typeof msg == 'object' )
            msg = msg.message || msg.error || JSON.stringify(msg)

        err.name = msg
        err.message = msg
        err.type = opts.errorThrown?.type
        err.trace = opts.errorThrown?.trace
        return err
    }

    err.name = xhr.statusText
    err.details = xhr.responseJSON
    err.type = xhr.responseJSON?.type
    err.response = resp

    if( xhr.responseJSON && xhr.responseJSON.error )
        err.name = xhr.responseJSON.error

    if( xhr.responseJSON && xhr.responseJSON.errorMsg )
        err.message = xhr.responseJSON.errorMsg

    return err
}