import { Action as ActionAPI } from '@xchainjs/xchain-midgard'

import { mapAction as mapMidgardAction } from '../factory/action.utils'
import { Action } from './types'

export { getRequestType, getTxType, mapCoin, mapTransaction } from '../factory/action.utils'

export const mapAction = (action: ActionAPI): Action => mapMidgardAction(action)
