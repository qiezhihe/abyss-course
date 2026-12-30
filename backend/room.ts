import {settle,valid} from '../shared/rules.ts'
import {isRecord,summarize} from '../shared/records.ts'
type Room={send:(data:unknown,options:{to:string})=>void}
export default {
 message(room:Room,player:{id:string},order:unknown){
  room.send(isRecord(order)?summarize(order):valid(order)?settle(order):{error:"invalid_order"},{to:player.id})
 }
}
