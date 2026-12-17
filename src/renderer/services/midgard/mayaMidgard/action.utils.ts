import { Action as ActionAPI } from '@xchainjs/xchain-mayamidgard'

import { mapAction as mapMidgardAction } from '../factory/action.utils'
import { Action } from './types'

export { getRequestType } from '../factory/action.utils'

export const mapAction = (action: ActionAPI): Action => mapMidgardAction(action)
