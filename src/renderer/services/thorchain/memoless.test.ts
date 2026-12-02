import { MEMOLESS_API_URL, registerMemoless } from './memoless'

const registerParams = {
  asset: 'BTC.BTC',
  memo: '=:r:thor1rr6rahhd4sy76a7rdxkjaen2q4k4pw2g06w7qp:2399157480/1/0:dx:30',
  amount: '0.02'
}

// Recorded registrar response (2026-11-23)
const registerResponse = {
  success: true,
  internal_api_id: 'e1403d8c374b7395615412c13293ab75',
  asset: 'BTC.BTC',
  memo: registerParams.memo,
  reference: '23906',
  reference_length: 5,
  height: '28787658',
  registration_hash: 'E307BFEAA9C5EA80036D6C1D4BC78E4DA3A9F96F7D6B956FFF0C448ED2B66648',
  registered_by: 'thor1uszfy2dyd2rcjxxpy6wjuv450muljac6ssr70k',
  txHash: 'E307BFEAA9C5EA80036D6C1D4BC78E4DA3A9F96F7D6B956FFF0C448ED2B66648',
  decimals: 8,
  minimum_amount_to_send: '0.00123906',
  suggested_in_asset_amount: '0.02023906'
}

const mockFetch = (body: unknown, status = 200) => {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('services/thorchain/memoless', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('registerMemoless', () => {
    it('posts the memo and decodes the registration', async () => {
      const fetchMock = mockFetch(registerResponse)
      const registration = await registerMemoless(registerParams)

      expect(registration.reference).toBe('23906')
      expect(registration.suggested_in_asset_amount).toBe('0.02023906')
      const [url, init] = fetchMock.mock.calls[0]
      expect(url).toBe(`${MEMOLESS_API_URL}/register`)
      expect(init.method).toBe('POST')
      expect(JSON.parse(init.body)).toEqual({
        asset: 'BTC.BTC',
        memo: registerParams.memo,
        requested_in_asset_amount: '0.02'
      })
    })

    it('throws the registrar error message', async () => {
      mockFetch({ success: false, error: { code: 'HALTED', message: 'memoless transactions are currently halted' } })
      await expect(registerMemoless(registerParams)).rejects.toThrow('memoless transactions are currently halted')
    })

    it('throws the error of a failed HTTP response', async () => {
      mockFetch({ success: false, error: 'rate limited' }, 429)
      await expect(registerMemoless(registerParams)).rejects.toThrow('rate limited')
    })

    it('throws on a response missing fields', async () => {
      const { suggested_in_asset_amount: _omit, ...incomplete } = registerResponse
      mockFetch(incomplete)
      await expect(registerMemoless(registerParams)).rejects.toThrow('Invalid memoless register response')
    })
  })
})
