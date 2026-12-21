import type { TransactionInput } from './portfolio'

const IMG = 'https://coin-images.coingecko.com/coins/images'

/** Sample history so visitors (and recruiters) can explore the portfolio page instantly. */
export const DEMO_TRANSACTIONS: TransactionInput[] = [
  { coinId: 'bitcoin', symbol: 'btc', name: 'Bitcoin', image: `${IMG}/1/large/bitcoin.png`, type: 'buy', quantity: 0.15, price: 42_150, fee: 6.5, date: '2026-02-03', note: 'First DCA buy' },
  { coinId: 'ethereum', symbol: 'eth', name: 'Ethereum', image: `${IMG}/279/large/ethereum.png`, type: 'buy', quantity: 2.4, price: 2_380, fee: 4, date: '2026-03-11' },
  { coinId: 'solana', symbol: 'sol', name: 'Solana', image: `${IMG}/4128/large/solana.png`, type: 'buy', quantity: 30, price: 96.4, fee: 2, date: '2026-04-22' },
  { coinId: 'bitcoin', symbol: 'btc', name: 'Bitcoin', image: `${IMG}/1/large/bitcoin.png`, type: 'buy', quantity: 0.1, price: 58_900, fee: 5, date: '2026-06-18', note: 'Second DCA buy' },
  { coinId: 'ethereum', symbol: 'eth', name: 'Ethereum', image: `${IMG}/279/large/ethereum.png`, type: 'sell', quantity: 0.8, price: 3_120, fee: 3, date: '2026-08-05', note: 'Take profit' },
  { coinId: 'binancecoin', symbol: 'bnb', name: 'BNB', image: `${IMG}/825/large/bnb-icon2_2x.png`, type: 'buy', quantity: 4, price: 512, fee: 1.5, date: '2026-09-14' },
  { coinId: 'ripple', symbol: 'xrp', name: 'XRP', image: `${IMG}/44/large/xrp-symbol-white-128.png`, type: 'buy', quantity: 1_500, price: 0.62, fee: 1, date: '2026-10-02' },
  { coinId: 'solana', symbol: 'sol', name: 'Solana', image: `${IMG}/4128/large/solana.png`, type: 'sell', quantity: 10, price: 71.3, fee: 1, date: '2026-11-20', note: 'Cut loss' },
]
