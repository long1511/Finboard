# Hướng dẫn dự án FinBoard (tiếng Việt)

Tài liệu này dành cho bạn, không dành cho nhà tuyển dụng. Nó gồm cách chạy dự án, cách đưa lên mạng, phần giải thích code, các câu phỏng vấn hay gặp và cách ghi dự án vào CV.

> **Quan trọng:** trước khi đưa dự án vào CV, bạn phải hiểu và giải thích được từng phần. Dự án được viết với sự hỗ trợ của AI, giống như CV của bạn đã ghi là có dùng Claude Code. Nhà tuyển dụng không quan tâm ai gõ từng dòng, họ hỏi **vì sao** làm như vậy. Hãy đọc hết mục 3 và tự làm ít nhất 2–3 việc ở mục 6 để dự án thật sự là của bạn.

---

## 1. Chạy dự án trên máy

```bash
cd finboard
npm install
npm run dev
```

Mở http://localhost:3000. Các lệnh khác:

| Lệnh | Tác dụng |
| --- | --- |
| `npm test` | Chạy 122 unit test |
| `npm run build` rồi `npm run test:e2e` | Chạy 38 test E2E bằng Playwright (lần đầu cần chạy `npx playwright install chromium`) |
| `npm run build` rồi `npm run lighthouse` | Đo điểm Lighthouse (cần Chrome hoặc Edge) |
| `npm run lint` | Kiểm tra code style |
| `npm run typecheck` | Kiểm tra lỗi TypeScript |
| `npm run build` rồi `node .output/server/index.mjs` | Chạy bản production |

**Lưu ý về CoinGecko:** API miễn phí chỉ cho gọi rất ít lần mỗi phút. Khi bị giới hạn (lỗi 429), app tự chuyển sang dữ liệu mẫu và hiện dòng cảnh báo màu vàng. Muốn ổn định hơn, đăng ký key miễn phí tại https://www.coingecko.com/en/api/pricing (gói Demo), tạo file `.env` từ `.env.example` rồi điền `NUXT_COINGECKO_API_KEY=...`.

---

## 2. Đưa lên GitHub và deploy miễn phí

**Bước 1: Tạo repo trên GitHub.** Đặt tên `finboard`, để Public, **không** tick tạo README.

**Bước 2: Push code lên:**

```bash
cd finboard
git init
git add .
git commit -m "feat: FinBoard crypto market & portfolio dashboard"
git branch -M main
git remote add origin https://github.com/long1511/finboard.git
git push -u origin main
```

Sau khi push, tab **Actions** trên GitHub sẽ tự chạy CI (lint, typecheck, test, build).

**Bước 3: Deploy lên Vercel (miễn phí):**
1. Vào https://vercel.com, đăng nhập bằng GitHub.
2. Chọn *Add New → Project*, rồi chọn repo `finboard`. Vercel tự nhận ra Nuxt, không cần cấu hình gì.
3. (Không bắt buộc) Vào *Settings → Environment Variables*, thêm `NUXT_COINGECKO_API_KEY`.
4. Nhấn Deploy. Bạn sẽ có link dạng `https://finboard-xxx.vercel.app`.

**Bước 4:** Dán link demo vào dòng "Live demo" trong `README.md` và vào CV. Gửi kèm link `.../portfolio?demo=1` để nhà tuyển dụng thấy ngay danh mục mẫu.

---

## 3. Hiểu dự án: nên đọc code theo thứ tự này

### 3.1. `shared/`: logic thuần, nên đọc trước

- `shared/types/market.ts`: các kiểu dữ liệu chính (`CoinMarket`, `CoinDetail`...). Cả server lẫn giao diện đều dùng chung.
- `shared/utils/portfolio.ts`: **phần quan trọng nhất để trả lời phỏng vấn.**
  - **Giá vốn bình quân gia quyền (weighted average cost):** mua 1 BTC giá 100 rồi mua thêm 3 BTC giá 200 thì giá vốn = (100 + 600) / 4 = 175.
  - **Lãi/lỗ đã chốt (realized):** khi bán. Bán 1 BTC giá 150, phí 5, giá vốn 100 thì lãi = 150 − 5 − 100 = 45.
  - **Lãi/lỗ tạm tính (unrealized):** giá trị hiện tại trừ giá vốn của phần còn giữ.
  - `validateTransaction`: chặn bán nhiều hơn số đang có **tại ngày bán**. Hàm này chạy lại toàn bộ lịch sử theo thứ tự ngày, nên cũng chặn được trường hợp sửa hoặc xóa một lệnh mua mà lệnh bán sau đó đang cần đến.
- `shared/utils/chart.ts`:
  - `downsample` là thuật toán **LTTB (Largest-Triangle-Three-Buckets)**. Nó giảm 8.700 điểm xuống 240 điểm mà vẫn giữ nguyên đỉnh và đáy của biểu đồ.
  - `buildChartGeometry` đổi giá thành tọa độ SVG.
  - `niceTicks` tính các mốc tròn cho trục giá (44K, 45K, 46K...).

### 3.2. `server/`: lớp REST API (Nitro)

- `server/api/*.get.ts`: mỗi file là một endpoint, đặt tên theo quy ước của Nuxt (file `markets.get.ts` tương ứng với `GET /api/markets`).
- `server/utils/coingecko.ts`: gọi CoinGecko. Kết quả được cache bằng `defineCachedFunction`:
  - `maxAge: 60`: giữ cache trong 60 giây.
  - `swr: true` (stale-while-revalidate): trả ngay dữ liệu cũ cho người dùng, đồng thời cập nhật ở nền.
  - Cache dùng chung cho mọi người dùng: dù có 1.000 người truy cập, mỗi phút cũng chỉ gọi CoinGecko 1 lần.
- `server/utils/mappers.ts`: chuyển dữ liệu dạng `snake_case` của CoinGecko sang kiểu dữ liệu của mình. Nếu CoinGecko đổi định dạng thì chỉ phải sửa file này.
- `server/utils/respond.ts` (`withFallback`): nếu CoinGecko lỗi (429, timeout, 5xx) thì trả dữ liệu mẫu trong `server/data/`, kèm `meta.source = 'fallback'`.
- `server/utils/validate.ts`: kiểm tra đầu vào. Sai thì trả 400, không bao giờ đưa tham số người dùng nhập thẳng sang API khác.

### 3.3. `app/`: giao diện Vue

- **Pages** (`app/pages/`): Nuxt tự tạo route theo tên file. `coins/[id].vue` tương ứng với `/coins/bitcoin`.
- **`useFetch`**: gọi API được cả ở server (SSR) lẫn client. Dữ liệu lấy ở server được gửi kèm HTML (payload), nên client không phải gọi lại lần nữa.
- **Pinia stores** (`app/stores/`): lưu danh mục đầu tư và watchlist. Store chỉ lưu **giao dịch**. Holdings và P&L được **tính ra** từ giao dịch (`computed`), nên không bao giờ bị lệch nhau.
- **`plugins/persist.client.ts`**: đọc và ghi `localStorage`. Plugin chờ đến `onNuxtReady` (sau khi Vue hydrate xong) mới đọc dữ liệu, để HTML từ server và lần render đầu ở client khớp nhau. Nếu lệch sẽ có lỗi *hydration mismatch*.
- **Composables:**
  - `usePolling`: tự refresh dữ liệu theo chu kỳ, tạm dừng khi tab bị ẩn (dùng Page Visibility API).
  - `useDebouncedRef`: ô tìm kiếm chỉ lọc sau khi người dùng ngừng gõ 250ms.
- **SCSS** (`app/assets/scss/`):
  - `_tokens.scss`: màu sắc định nghĩa bằng **CSS variables**, nhờ vậy đổi light/dark ngay khi đang chạy mà không phải biên dịch lại.
  - `_abstracts.scss`: breakpoint và mixin `up(md)`, `down(sm)`. Mixin viết theo kiểu mobile-first và được tự động chèn vào mọi component (cấu hình `additionalData` trong `nuxt.config.ts`).

### 3.4. Giá realtime qua WebSocket (tính năng nổi bật)

Luồng dữ liệu: **Binance WebSocket → `LivePriceClient` → `useLiveQuotes` → `<LivePrice>` nháy xanh/đỏ.**

- `app/utils/live-client.ts` (class `LivePriceClient`): **toàn app chỉ mở 1 kết nối WebSocket.**
  - **Đếm tham chiếu (reference counting):** bảng Markets và trang Portfolio có thể cùng theo dõi BTC. Stream BTC chỉ bị hủy khi không còn component nào dùng đến nó.
  - Khi danh sách coin thay đổi, client chỉ gửi phần chênh lệch (`SUBSCRIBE` / `UNSUBSCRIBE`), không đóng rồi mở lại kết nối.
  - **Gom tick (batching):** 50 coin, mỗi coin 1 tick/giây, nghĩa là 50 tin nhắn mỗi giây. Client gom lại và cập nhật giao diện 250ms một lần, tức tối đa 4 lần render mỗi giây.
  - **Tự kết nối lại** theo exponential backoff kèm jitter (chờ 1s, 2s, 4s... tối đa 30s, cộng thêm một khoảng ngẫu nhiên). Nhờ jitter, hàng nghìn client không cùng lúc dồn vào server.
  - Đóng kết nối khi tab bị ẩn quá 30 giây, mở lại khi người dùng quay về tab.
- `shared/utils/live.ts`:
  - **Chống nhầm mã coin:** nhiều coin trùng ký hiệu (ví dụ 2 coin cùng tên "ABC"). Giá realtime chỉ được hiển thị nếu lệch không quá 15% so với giá CoinGecko.
  - Nếu một tick bị sai, app giữ lại giá hợp lệ gần nhất. Lỗi này do chính E2E test phát hiện ra, và là một câu chuyện hay để kể khi phỏng vấn.
- `app/composables/useLiveQuotes.ts`: composable mà các trang gọi để lấy giá live. Khi chạy SSR, nó trả về rỗng.
- Vì sao chọn Binance: endpoint `data-stream.binance.vision` là dữ liệu công khai, miễn phí, không cần key. Với người dùng ở những nước Binance bị chặn (ví dụ Mỹ), app tự hiển thị "Reconnecting…" và vẫn dùng giá CoinGecko, không bị hỏng.

### 3.5. Kiểm thử E2E, accessibility và Lighthouse

- `e2e/*.spec.ts`: Playwright điều khiển trình duyệt thật, click và gõ giống người dùng.
- **Mẹo để test cho kết quả ổn định:** khi chạy test, server trỏ CoinGecko vào một cổng đóng (`playwright.config.ts`), nên luôn dùng dữ liệu snapshot. Số liệu cố định, không phụ thuộc mạng.
- `live.spec.ts`: dùng `page.routeWebSocket()` giả lập server Binance, tự đẩy giá vào rồi kiểm tra ô giá nháy màu.
- `a11y.spec.ts`: axe-core quét chuẩn WCAG AA trên mọi trang, ở cả light và dark mode. Nó đã phát hiện màu xanh `#059669` trên nền trắng chỉ đạt tương phản 3,76:1 (chuẩn yêu cầu 4,5:1), nên các màu ở light mode đã được chỉnh lại.
- `lighthouserc.json`: CI sẽ fail nếu điểm Performance dưới 90.

### 3.6. `nuxt.config.ts`: chiến lược render (`routeRules`)

| Trang | Kiểu render | Giải thích ngắn |
| --- | --- | --- |
| `/` | SSR + SWR 60s | Server render HTML rồi cache 60 giây. Tốt cho SEO và trang hiện ra nhanh |
| `/coins/:id` | SSR + SWR 5 phút | Google đọc được nội dung; link chia sẻ có ảnh preview |
| `/portfolio` | SPA (`ssr: false`) | Dữ liệu nằm trong trình duyệt, server không có gì để render |
| `/about` | SSG (prerender) | Tạo sẵn file HTML lúc build |

---

## 4. Câu hỏi phỏng vấn hay gặp và cách trả lời bằng dự án này

**SSR khác SSG và CSR thế nào? Khi nào dùng cái nào?**
Trả lời bằng bảng `routeRules` ở trên. Trang thị trường cần SEO và hiện nhanh nên dùng SSR có cache. Trang danh mục chỉ có dữ liệu trong `localStorage` nên dùng CSR. Trang About không đổi nên dùng SSG.

**Hydration mismatch là gì? Bạn đã gặp chưa?**
Đó là khi HTML do server render khác với lần render đầu tiên ở client. Trong dự án có 3 chỗ phải xử lý:
- Watchlist đọc từ `localStorage` sau `onNuxtReady`.
- Dòng "Updated 8s ago" bọc trong `<ClientOnly>`, vì thời gian ở server và client khác nhau.
- Theme được lưu trong `localStorage` và áp bằng một script inline trước khi trang hiển thị, thay vì đọc cookie lúc SSR. Nếu đọc cookie lúc SSR, trang đã cache sẽ dính theme của người truy cập đầu tiên.

**Tối ưu hiệu năng thế nào?**
- Giảm số điểm dữ liệu bằng LTTB: từ 8.700 xuống 240 điểm.
- Cache ở server dùng chung cho mọi người dùng, kiểu SWR.
- Biểu đồ tải lazy ở client, không chặn SSR.
- Ngừng polling khi tab bị ẩn.
- Không dùng thư viện biểu đồ hay icon, nên bundle nhỏ.
- Làm tròn số liệu để payload nhẹ hơn.
- Debounce ô tìm kiếm.

**Xử lý lỗi API thế nào?**
`withFallback` có 3 nhánh: 404 thì trả 404, các lỗi khác (429, 5xx, timeout) thì trả dữ liệu dự phòng kèm cảnh báo, còn nếu không có dữ liệu dự phòng thì trả 503. Ở client có nút Retry và trang lỗi `error.vue`.

**Bảo mật frontend?**
- Mô tả coin từ API có chứa HTML. Server lọc hết thẻ HTML, client hiển thị dạng text, tuyệt đối không dùng `v-html`, và ESLint chặn `v-html` trong toàn dự án.
- Mọi tham số đầu vào đều được validate.
- API key chỉ nằm ở server.

**Bạn test frontend như thế nào?**
- Logic thuần (tính P&L, định dạng số, hình học biểu đồ) được unit test.
- Mapper được test bằng dữ liệu thật đã lưu từ CoinGecko.
- Component được test bằng Vue Test Utils: hiển thị, emit sự kiện, điều khiển bằng bàn phím.
- Composable được test bằng fake timers.
- Tổng cộng 101 test, chạy trong CI trên GitHub Actions.

**Vì sao dùng Pinia? Store của bạn tổ chức thế nào?**
Dùng setup store (giống Composition API). Store chỉ lưu dữ liệu gốc là giao dịch, mọi thứ khác được tính ra từ đó. Đồng bộ giữa các tab bằng sự kiện `storage`.

**Responsive làm thế nào?**
Viết mobile-first với mixin `up()`/`down()`. Bảng tự ẩn cột ở màn hình nhỏ. Có một lỗi điển hình mình đã gặp: phần tử con của CSS Grid mặc định có `min-width: auto` nên bị bảng đẩy tràn trang. Cách sửa là dùng `grid-template-columns: minmax(0, 1fr)`.

**Bạn xử lý dữ liệu realtime thế nào? Có lo hiệu năng không?**
Toàn app chỉ dùng 1 WebSocket, subscription có đếm tham chiếu, tick được gom và cập nhật 250ms một lần (tối đa 4 lần render mỗi giây). Dữ liệu tick lưu trong `shallowRef` và mỗi đợt được thay mới bằng một object, nên mỗi đợt chỉ gây một lần cập nhật reactive. Kết nối tự nối lại theo exponential backoff có jitter, và đóng khi tab bị ẩn.

**Test WebSocket thế nào?**
Viết class client không phụ thuộc Vue và truyền vào một socket giả để unit test. Ở E2E thì dùng `page.routeWebSocket()` của Playwright để giả lập server.

**Kể một bug bạn tìm ra nhờ test?**
Khi Binance gửi một giá sai, app loại giá đó nhưng lại làm mất luôn giá đúng trước đó, khiến giá trên màn hình nhảy ngược về giá cũ. E2E test bắt được lỗi này. Cách sửa: `matchQuotes` nhận thêm tham số `previous` để giữ lại giá hợp lệ gần nhất, kèm thêm unit test cho trường hợp này.

**Đo hiệu năng thế nào?**
Dùng Lighthouse CI, lấy trung vị của 3 lần đo ở chế độ giả lập mobile. Trang `/portfolio` ban đầu chỉ được 86 điểm vì LCP chậm: trang SPA chờ trình duyệt rảnh mới đọc `localStorage`. Mình sửa để trang SPA đọc ngay, vì không có HTML từ server nên không có rủi ro hydration mismatch, và điểm tăng lên 94.

**Accessibility?**
- Modal giữ focus bên trong (focus trap) và đóng được bằng Esc.
- Có `aria-sort` trên cột bảng, `aria-pressed` trên nút sao.
- Biểu đồ điều khiển được bằng phím mũi tên.
- Có link "Skip to content".
- Tôn trọng tùy chọn `prefers-reduced-motion`.

---

## 5. Ghi vào CV

Thêm vào mục **Projects**, đặt **trên** StockTrade:

```
FinBoard · Crypto Market & Portfolio Dashboard                    12/2026
Description: Web app to track crypto prices and manage a personal portfolio
with live data, interactive charts and profit/loss calculation.
github.com/long1511/finboard · <live demo URL>
Role: Solo developer
Tech Stack: Nuxt 4, Vue 3, TypeScript, Pinia, SCSS, WebSocket, Vitest, Playwright
Key Contributions:
- Built real-time price streaming over WebSocket: one shared connection,
  reference-counted subscriptions, batched UI updates (max 4 renders/s),
  auto-reconnect with exponential backoff.
- Used Nuxt hybrid rendering per route (SSR + SWR cache, SPA, SSG);
  responsive mobile-first layouts with SCSS and media queries.
- Designed a REST API layer (Nitro) with input validation, server-side
  caching and an offline fallback when the upstream API is rate limited.
- Implemented portfolio accounting (weighted average cost, realized and
  unrealized P&L) with validation against overselling.
- Quality: 122 unit tests (Vitest), 38 E2E tests (Playwright) incl. WebSocket
  mocking and axe WCAG AA audits; Lighthouse CI budget (performance 91-96,
  accessibility 100); CI on GitHub Actions.
```

Sau khi thêm dự án này, có thể đổi dòng *Vue 3, Nuxt 3: self-learning* trong phần Skills thành *Vue 3, Nuxt 3/4: personal project*. **Chỉ đổi khi bạn đã hiểu code.**

---

## 6. Việc nên tự làm thêm (để dự án là của bạn)

Chọn 2–3 việc, tự code, commit lên GitHub. Mỗi việc là một câu chuyện để kể khi phỏng vấn.

1. **Đa ngôn ngữ Anh/Việt** với `@nuxtjs/i18n`. *Dễ.*
2. **Hiển thị giá bằng VND**: thêm tham số `vs_currency` vào API và nút chuyển USD/VND. *Trung bình.*
3. **Biểu đồ giá trị danh mục theo thời gian** (tái sử dụng `PriceChart`). *Trung bình.*
4. **Cảnh báo giá** bằng Notification API khi giá vượt ngưỡng. *Trung bình.*
5. **Biểu đồ nến (candlestick)** cho trang coin, lấy dữ liệu từ stream `kline` của Binance. *Khó*, nhưng rất "fintech".
6. **Đăng nhập và đồng bộ danh mục** bằng Supabase. *Khó.* Đây là điểm cộng lớn vì tin tuyển dụng có nhắc đến server và database.

Mỗi lần làm, hãy tạo nhánh `feature/...`, commit nhỏ với message rõ ràng, rồi mở Pull Request cho chính mình. Lịch sử commit đẹp cũng là điểm cộng.
