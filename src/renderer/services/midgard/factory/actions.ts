import * as RD from '@devexperts/remote-data-ts'
import { array as A, function as FP } from 'fp-ts'
import * as Rx from 'rxjs'
import * as RxOp from 'rxjs/operators'

import { LiveData, liveData } from '../../../helpers/rx/liveData'
import { ApiError, ErrorId } from '../../wallet/types'
import { LoadActionsParams, MidgardUrlLD, TxType } from '../midgardTypes'

/** The `getActions` arguments that every protocol's Midgard client takes. */
export type ActionsRequest = {
  address: string
  txid?: string
  asset?: string
  /** Midgard's `type` query value, from `getRequestType` */
  requestType?: string
  /** The requested `TxType` as given by the caller */
  type?: TxType | 'ALL'
  limit: number
  offset: number
}

type ActionsResponse<ApiAction> = { actions: ApiAction[]; count?: string }

export type ActionsServiceConfig<Api, ApiAction, Action> = {
  /** Calls the protocol client's `getActions` (argument lists differ between clients) */
  fetchActions: (
    api: Api,
    request: ActionsRequest
  ) => Promise<ActionsResponse<ApiAction> | { data: ActionsResponse<ApiAction> }>
  getRequestType: (type?: TxType | 'ALL') => string | undefined
  mapAction: (action: ApiAction) => Action
}

/**
 * Builds a protocol's `createActionsService` from the parts that differ between protocols: the call
 * into its Midgard client and the mapping of its action type.
 */
export const createActionsServiceFactory =
  <Api, ApiAction, Action>({ fetchActions, getRequestType, mapAction }: ActionsServiceConfig<Api, ApiAction, Action>) =>
  (midgardUrl$: MidgardUrlLD, getMidgardDefaultApi: (basePath: string) => Api) => {
    const midgardDefaultApi$ = FP.pipe(midgardUrl$, liveData.map(getMidgardDefaultApi), RxOp.shareReplay(1))

    const getActions$ = ({
      itemsPerPage,
      page,
      type,
      addresses = [],
      ...params
    }: LoadActionsParams): LiveData<ApiError, { total: number; actions: Action[] }> =>
      FP.pipe(
        midgardDefaultApi$,
        liveData.mapLeft(() => ({
          errorId: ErrorId.GET_ACTIONS,
          msg: 'API is not available'
        })),
        liveData.chain((api) =>
          FP.pipe(
            Rx.from(
              fetchActions(api, {
                address: addresses.join(','), // address parameter as a concatenated string
                txid: params.txid,
                asset: params.asset,
                requestType: getRequestType(type),
                type,
                limit: itemsPerPage,
                offset: itemsPerPage * page
              })
            ),
            RxOp.catchError((): Rx.Observable<ActionsResponse<ApiAction>> => Rx.of({ actions: [], count: '0' })),
            RxOp.switchMap((response) => Rx.of(RD.success(response))),
            liveData.map((response) => {
              // Unwrap an AxiosResponse
              const { actions, count } = 'data' in response ? response.data : response
              return {
                actions: FP.pipe(actions, A.map(mapAction)),
                total: parseInt(count || '0', 10) // Default to '0' if count is not provided
              }
            }),
            liveData.mapLeft(() => ({
              errorId: ErrorId.GET_ACTIONS,
              msg: 'Error while getting a history'
            })),
            RxOp.startWith(RD.pending),
            RxOp.catchError((e) =>
              Rx.of(
                RD.failure({
                  errorId: ErrorId.GET_ACTIONS,
                  msg: e
                })
              )
            )
          )
        )
      )

    return {
      getActions$
    }
  }
