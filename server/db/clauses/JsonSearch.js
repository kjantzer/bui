const Clause = require('./Clause')
const {makePath} = require('./util')
const Group = require('./Group')

/*
    A comparison with a value in the JSON, ex: `>10`, `<= 2026-01-31`, `!=held`

    Values are saved as numbers or text ("28"), so `>` and `<` only look at those that are the same kind
    as what was typed (text would count as 0 when compared with a number)
*/
class Compare {

    static parse(str){
        let [, oper, val] = str?.match(/^(>=|<=|!=|>|<)\s*(.+)$/) || []
        if( !oper ) return

        let isNumber = NUMBER.test(val)
        let isDate = /^\d{4}-\d{2}(-\d{2})?$/.test(val)

        if( isNumber || isDate || oper == '!=' )
            return new this(oper, isNumber ? parseFloat(val) : val, isDate)
    }

    constructor(oper, val, isDate){
        this.oper = oper
        this.val = val
        this.isDate = isDate
    }

    toSqlString(db, field){
        let {oper, val} = this

        // (dates can have a time: compare as much of it as was typed)
        if( this.isDate )
            return `${field} REGEXP '^[0-9]{4}-[0-9]{2}' AND LEFT(${field}, ${val.length}) ${oper} ${db.escape(val)}`

        if( oper == '!=' )
            return typeof val == 'number' ? `${field} != ${val}` : `LOWER(${field}) != ${db.escape(val.toLowerCase())}`

        return `${field} REGEXP '^-?[0-9]+([.][0-9]+)?$' AND ${field} ${oper} ${val}`
    }
}

const NUMBER = /^-?\d+(\.\d+)?$/

// https://dev.mysql.com/doc/refman/5.7/en/json-search-functions.html#function_json-search
module.exports = class JsonSearch extends Clause {

    constructor(value, path='$', conjunction='AND', {not=false, ignoreCase=true}={}){
        super()
        this.value = value
        this.path = path
        this.ignoreCase = ignoreCase
        this.not = not
        this.conjunction = ['and', 'or'].includes(conjunction.toLowerCase()) ? conjunction : 'AND'
    }

    toSqlString(db, key){

        let value = this.value

        if( !Array.isArray(value) )
            value = [value]

        // make (and escape) path
        let path = makePath(this.path, db)

        // values for the same path are alternatives, but comparisons narrow (ex: `>10` and `<30`)
        let [compares, others] = [[], []]
        value.forEach(val=>(val instanceof Compare ? compares : others).push(this.valueSql(db, key, path, val)))

        // excluding: none of them can match
        if( this.not )
            return `(${[...others, ...compares].join(' AND ')})`

        if( compares.length > 0 )
            others.push(`(${compares.join(' AND ')})`)

        return `(${others.join(' '+this.conjunction+' ')})`
    }

    valueSql(db, key, path, val){

        // if no value, then look for existance of the path
        if( val == undefined ){
            let isValue = this.not ? '= 0' : '= 1'
            return `JSON_CONTAINS_PATH(${key}, 'all', '${path}') ${isValue}`
        }

        // (a record without the path isn't a match, so it's kept when excluding)
        let not = this.not ? ' IS NOT TRUE' : ''

        if( val instanceof Compare )
            return `(${val.toSqlString(db, `${key}->>'${path}'`)})${not}`

        // TODO: searching real numbers wont work (number strings are fine)
        if( typeof val == 'number' )
            return `(${key}->>'${path}' = ${val})${not}`

        // https://stackoverflow.com/a/63243229/484780
        // initial test (simple) appears to not affect speed
        if( this.ignoreCase ){
            key = `LOWER(${key})`

            if( val && val.toLowerCase ) // could be a number
                val = val.toLowerCase()
        }

        let isValue = this.not ? 'IS NULL' : 'IS NOT NULL'
        return `JSON_SEARCH(${key}, 'one', ${db.escape(val)}, null, '${path}') ${isValue}`
    }

    // str example: `key: val, key2: %val2, key3, key4: >10`
    static fromString(field, str, group, opts={}){

        let groups = {}

        if( !group )
            group = new Group({}, opts?.conjunction||'AND')

        let values = Array.isArray(str) ? str : str.split(',')
        
        values.forEach(s=>{
            if( !s.trim() ) return
            
            let [key, val] = s.split(':').map(s=>s.trim())

            if( !val ) val = undefined

            // comparison? ex: `>10`
            let compare = Compare.parse(val)
            if( compare )
                val = compare
            // attempt to parse as number (the whole value: `10%` is a wildcard)
            else if( val && NUMBER.test(val) )
                val = parseFloat(val) || val

            groups[key] = groups[key] || []
            groups[key].push(val)
        })

        for( let key in groups ){
            
            let vals = groups[key]

            if( opts?.path )
                key = opts.path+'.'+key

            group.set(
                {toSqlString:()=>field},
                new JsonSearch(vals, key, 'OR', opts)
            )
        }

        return group
    }
}