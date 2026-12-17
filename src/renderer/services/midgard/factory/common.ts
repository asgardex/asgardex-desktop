import { option as O } from 'fp-ts'
import { Observable } from 'rxjs'
import * as RxOp from 'rxjs/operators'

import { eqOAsset } from '../../../helpers/fp/eq'
import { observableState } from '../../../helpers/stateHelper'
import { SelectedPoolAsset, SelectedPoolChain } from '../midgardTypes'

/**
 * Creates the "selected pool" state of one protocol. Each protocol calls this once, so THORChain
 * and MAYAChain keep separate selections.
 */
export const createSelectedPoolState = () => {
  const {
    /* private getter, to access its value use `selectedPoolAsset$` only */
    get$: _selectedPoolAsset$,
    set: setSelectedPoolAsset
  } = observableState<SelectedPoolAsset>(O.none)

  /**
   * Current selected pool asset to interact with
   * It's `None` if no pool is selected
   **/
  const selectedPoolAsset$: Observable<SelectedPoolAsset> = _selectedPoolAsset$.pipe(
    // "dirty check" to trigger "real" changes of an asset only
    RxOp.distinctUntilChanged(eqOAsset.equals),
    RxOp.shareReplay(1)
  )

  const selectedPoolChain$: Observable<SelectedPoolChain> = selectedPoolAsset$.pipe(
    RxOp.map(O.map(({ chain }) => chain))
  )

  return { selectedPoolAsset$, setSelectedPoolAsset, selectedPoolChain$ }
}
