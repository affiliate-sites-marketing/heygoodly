# 📘 Hướng Dẫn Kết Nối 6 Nền Tảng MXH (Facebook · Instagram · Threads · TikTok · X · Pinterest)

> **Áp dụng cho:** Hệ thống Admin Portal (`/admin/social` → Tab **3. Kênh & Cài đặt**)  
> **Chuẩn kết nối:** **Phương án 1 — Tách kênh độc lập (Zero-BM-Lock)**  
> **Cập nhật theo chuẩn Meta API 2026**

---

## 🎯 Tại sao dùng Phương án 1 (Tách riêng Facebook & Instagram)?

| Kênh | Kiểu kết nối trên Web | Dùng BM cho tài khoản kênh? | Thời hạn Token | Lợi ích an toàn |
| :--- | :--- | :--- | :--- | :--- |
| **Facebook Fanpage** | Tab **`Facebook`** (OAuth) | **Không** | **Vĩnh viễn** (Page Token) | Không gắn BM, không liên đới BM chạy Ads |
| **Instagram** | Tab **`IG Riêng (Không BM)`** → dán Token trực tiếp | **Không** *(nick IG độc lập 100%)* | **Vĩnh viễn** (SUAT) | Không cần nối Fanpage, không bị khóa kênh nếu BM gặp sự cố |
| **Threads** | Tab **`Threads`** (OAuth) | **Không** | **Tự gia hạn ngầm** (60 ngày) | Độc lập 100%, không cần BM, hỗ trợ thả link `/r/` ở Reply đầu tiên |
| **TikTok** | Tab **`TikTok`** (OAuth v2) | **Không có BM** | **Tự gia hạn ngầm** (Refresh Token) | Photo Carousel & Video URL + đọc lượt View/Like/Share |
| **X (Twitter)** | Tab **`X (Twitter)`** (OAuth 2.0 PKCE) | **Không có BM** | **Tự gia hạn ngầm** (2h auto-refresh) | Đăng Tweet kèm tối đa 4 ảnh (`media.write`) + First Reply `/r/` (gói Free OK) |
| **Pinterest** | Tab **`Pinterest`** (OAuth v5) | **Không có BM** | **Tự gia hạn ngầm** (Refresh Token) | Tự lấy danh sách Boards, đăng Pin gắn thẳng link `/r/` sang Partner + đọc Analytics |

> **Nguyên tắc vàng:** Tuyệt đối **không gom Fanpage + Instagram + Tài khoản chạy Quảng cáo (Ads)** vào chung 1 Business Manager (BM). Khi cần chạy Ads, hãy tạo BM chạy Ads riêng rồi **Share quyền đối tác (Partner)** sang.

---

## PHẦN 1: Kết nối Facebook Fanpage (Không cần BM — Page Token vĩnh viễn)

### Điều kiện bắt buộc
- Nick Facebook kết nối phải có quyền **Quản trị viên (Full Control)** của Fanpage.
- Meta Graph API chỉ hỗ trợ đăng **Fanpage**, không hỗ trợ trang cá nhân.

### Bước 1: Tạo App Facebook mới (Không gắn BM)
1. Truy cập **Meta Developers**: https://developers.facebook.com/apps → bấm nút xanh **Tạo ứng dụng**.
2. **Chi tiết ứng dụng:**
   - Nhập **Tên ứng dụng** tùy ý (VD: `HeyGoodly FB`).
   - Nhập **Email liên hệ** → bấm **Tiếp**.
3. **Trường hợp sử dụng:**
   - Ở cột lọc bên trái chọn **Quản lý nội dung**.
   - Tích chọn **Quản lý mọi thứ trên Trang** *(Manage everything on your Page)* → bấm **Tiếp**.
4. **Doanh nghiệp:**
   - Chọn **"Tôi chưa muốn kết nối danh mục đầu tư kinh doanh"** *(để App sạch hoàn toàn, không dính BM)* → bấm **Tiếp**.
5. Màn hình **Tổng quan** kiểm tra thấy *Doanh nghiệp: Chưa chọn doanh nghiệp nào* → bấm nút xanh **Tạo ứng dụng**.

### Bước 2: Bật đúng 4 quyền Fanpage bắt buộc
1. Ở trang quản lý App vừa tạo, bấm menu trái **Trường hợp sử dụng → Tùy chỉnh** *(dòng Quản lý mọi thứ trên Trang)*.
2. Quyền `pages_show_list` đã có sẵn (`Sẵn sàng thử nghiệm`). Bấm nút **`+ Thêm`** ở cuối **4 dòng** sau:
   - `pages_manage_posts` *(Đăng bài viết, ảnh, video lên Fanpage)*
   - `pages_read_engagement` *(Đọc tương tác & bình luận)*
   - `pages_manage_engagement` *(Trả lời bình luận tự động / Auto-Comment)*
   - `pages_read_user_content` *(Đọc nội dung bình luận của khách hàng)*

### Bước 3: Dán Redirect URI
1. Trên trang Admin web của bạn, vào **`/admin/social` → Tab 3. Kênh & Cài đặt → `+ Thêm App MXH`** → chọn tab **`Facebook`**.
2. Bấm nút **Copy** ở dòng **Redirect URI** (có dạng):
   - Production: `https://<ten-mien-cua-ban>/api/v1/social/oauth/callback/facebook`
   - Local test: `http://localhost:3001/api/v1/social/oauth/callback/facebook`
3. Quay lại Meta Developers, bấm menu trái **`💼 Đăng nhập bằng Facebook cho doanh nghiệp → Cài đặt`**.
4. Dán link vừa copy vào ô **URI chuyển hướng OAuth hợp lệ** → bấm **Lưu thay đổi** (góc dưới phải).

### Bước 4: Lấy App ID & App Secret và Kết nối Fanpage
1. Trên Meta Developers, bấm menu trái góc dưới cùng **`⚙️ Cài đặt ứng dụng → Cơ bản`**.
2. Copy **ID ứng dụng (App ID)** và bấm **Hiển thị** để copy **Khóa bí mật của ứng dụng (App Secret)**.
3. Quay lại trang Admin web (tab **`Facebook`**):
   - **Tên gợi nhớ:** VD `HeyGoodly FB`
   - **APP ID \*:** dán ID ứng dụng
   - **APP SECRET \*:** dán Khóa bí mật
   - Bấm **Lưu App**.
4. Trên thẻ **FACEBOOK** vừa tạo, bấm nút xanh **Kết nối Kênh** → đăng nhập Facebook → tích chọn các Fanpage muốn kết nối trên cửa sổ chọn kênh → bấm **Kết nối** là hoàn tất!

---

## PHẦN 2: Kết nối Instagram Độc lập (Không nhét nick IG vào BM — Token vĩnh viễn)

### Điều kiện bắt buộc trước khi làm
1. **Chuyển nick Instagram sang Tài khoản Chuyên nghiệp — Business:**
   - Mở App/Web Instagram → **Cài đặt (Settings) → Loại tài khoản và công cụ (Account type and tools) → Chuyển sang tài khoản chuyên nghiệp → chọn Business** → chọn danh mục bất kỳ → **Done**.
2. **Trình duyệt khuyến nghị:** Dùng **Chrome** hoặc **Safari** (tránh dùng Brave đang bật khiên chặn cookie/tracker vì Instagram dễ lặp vòng reCAPTCHA khi đăng nhập).
3. **Không cần liên kết Fanpage Facebook** và **không cần thêm nick Instagram vào BM**.

### Bước 1: Tạo 1 App Meta riêng cho Instagram
> **Lưu ý:** Không gắn BM vào App Facebook sạch ở Phần 1 — hãy tạo 1 App riêng chỉ để lấy Token cho Instagram.

1. Truy cập https://developers.facebook.com/apps → bấm **Tạo ứng dụng**.
2. Nhập **Tên ứng dụng** (VD: `HeyGoodly IG`) + Email → bấm **Tiếp**.
3. **Trường hợp sử dụng:** Lọc **Quản lý nội dung** → tích **Quản lý hoạt động nhắn tin và nội dung trên Instagram** → bấm **Tiếp**.
4. **Doanh nghiệp:** Chọn 1 BM sạch *(Meta 2026 bắt buộc gắn BM cho **cái App** để mở khóa Mục tạo mã truy cập, nhưng **nick Instagram của bạn hoàn toàn KHÔNG bị đưa vào BM**)* → bấm **Tiếp** → bấm **Tạo ứng dụng**.

### Bước 2: Thêm nick Instagram làm Người dùng thử & Chấp nhận lời mời
1. Trong trang quản lý App IG vừa tạo, bấm menu trái góc dưới cùng **`Vai trò trong ứng dụng → Vai trò`**.
2. Bấm nút xanh **`+ Thêm người`** (góc trên phải) → tích mục cuối cùng **`📷 Người dùng thử Instagram`** → nhập **username** nick Instagram của bạn (không cần `@`) → bấm **Thêm**.
3. Mở tab trình duyệt đang đăng nhập sẵn nick Instagram đó, truy cập:
   - 👉 https://www.instagram.com/accounts/manage_access/
4. Chọn tab **Lời mời thử nghiệm (Tester Invites)** → bấm **Chấp nhận (Accept)**.

### Bước 3: Tạo cấu hình & Lấy Token không bao giờ hết hạn (SUAT)
1. Quay lại App IG trên Meta Developers → menu trái **Trường hợp sử dụng → Tùy chỉnh** *(API Instagram)* → chọn mục **API setup with Unified login**.
2. **Ở Mục 1 (Đặt cấu hình ứng dụng):**
   - Bấm nút xanh **`Tạo cấu hình mới`**.
   - Ở popup hiện ra *(ghi rõ: Mã sẽ không bao giờ hết hạn)* → bấm nút xanh **`Tạo từ mẫu`** và đợi 2 giây cho hiện chữ **Đã chọn**.
3. **Ở Mục 2 (Tạo mã truy cập):**
   - Bấm mở dòng **`✅ 2. Tạo mã truy cập`** *(nếu mục này đang bị thu gọn)*.
   - Sẽ thấy nick Instagram của bạn kèm **dòng số ID màu xanh dạng `1784...`** nằm ngay dưới tên username (VD: `17841458518789069`).
   - Bấm chữ xanh **`Tạo mã`** ở cột **Mã** ngay bên cạnh tên nick.
   - Khi màn hình chọn phương thức đăng nhập hiện ra, bấm dòng thứ 2: **`📷 Tiếp tục bằng Instagram`** *(không đăng nhập qua Facebook)*.
   - Kiểm tra đúng tên nick Instagram ở mục *Instagram accounts* → bấm **Continue** → **Save / Got it**.
   - Quay lại tab Meta Developers: hộp thoại **Đã tạo mã** sẽ hiện ra → tích ô **`☑ Tôi hiểu`** → bấm **Sao chép** chuỗi **Mã truy cập** (`EAA...`) và copy **dòng số ID màu xanh (`1784...`)** ngay dưới tên nick.
   - *(Mẹo: Nếu dùng trình duyệt Brave mà hộp mã không hiện sau khi bấm Continue, hãy tắt khiên màu cam Brave Shields trên `developers.facebook.com` rồi bấm lại chữ xanh **`Tạo mã`**).*

### Bước 4: Dán Token trực tiếp lên Web Admin (3 giây là lên kênh)
1. Vào **`/admin/social` → Tab 3. Kênh & Cài đặt → `+ Thêm App MXH`** → chọn tab **`IG Riêng (Không BM)`**.
2. Giao diện sẽ tự động hiển thị đúng 2 ô dành riêng cho Instagram:
   - **Mã truy cập Instagram (Access Token) \*:** dán chuỗi Token (`EABB...` / `IGAA...`) vừa copy.
   - **ID Tài khoản Instagram (`1784...`):** dán dãy số `1784...` vừa ghi lại *(khuyến nghị điền để nhận diện chính xác 100% ngay lần đầu)*.
3. Bấm nút hồng **`🔑 Kết nối Instagram ngay`** → hệ thống xác thực, mã hóa AES-256 và hiển thị kênh Instagram trạng thái **Đang bật** ngay lập tức!

---

## PHẦN 3: Kết nối Threads (Không cần BM — Tự gia hạn Token)

### Điều kiện bắt buộc
- Đã kích hoạt hồ sơ **Threads công khai (Public)** gắn với tài khoản Instagram của bạn.
- **Bắt buộc dùng HTTPS** (`https://<ten-mien-cua-ban>/api/v1/social/oauth/callback/threads`) — Meta Threads **không chấp nhận** `http://localhost` (chạy trên domain thật đã có SSL là được ngay).

### Bước 1: Tạo App Meta riêng cho Threads (Không gắn BM)
1. Truy cập https://developers.facebook.com/apps → bấm **Tạo ứng dụng**.
2. Nhập **Tên ứng dụng** (VD: `HeyGoodly Threads`) + Email → bấm **Tiếp**.
3. **Trường hợp sử dụng:** Tích chọn **`Truy cập vào API Threads`** *(Access the Threads API)* → bấm **Tiếp**.
4. **Doanh nghiệp:** Chọn **"Tôi chưa muốn kết nối danh mục đầu tư kinh doanh"** *(không gắn BM)* → bấm **Tiếp** → bấm **Tạo ứng dụng**.

### Bước 2: Bật 4 quyền Threads & Dán Redirect URI
1. Trong trang quản lý App Threads, bấm **Trường hợp sử dụng → Tùy chỉnh** *(Truy cập vào API Threads)*.
2. Ở mục **Quyền (Permissions)**: quyền `threads_basic` đã có sẵn — bấm **`+ Thêm`** ở 3 quyền sau:
   - `threads_content_publish` *(Đăng bài Threads)*
   - `threads_manage_replies` *(Tự động trả lời & thả link ở bình luận đầu tiên)*
   - `threads_read_replies` *(Đọc bình luận từ khách hàng)*
3. Ở menu bên trái mục Threads bấm **Cài đặt (Settings)**:
   - Dán `Redirect URI` (dạng `https://<ten-mien-cua-ban>/api/v1/social/oauth/callback/threads`) vào ô **URL gọi lại chuyển hướng (Redirect Callback URLs)**.
   - Điền URL trang chủ web vào 2 ô **URL gọi lại gỡ cài đặt** & **URL yêu cầu xóa dữ liệu** (VD: `https://<ten-mien-cua-ban>`) → bấm **Lưu**.
4. **QUAN TRỌNG — Copy đúng Key Threads:** Ngay tại màn **Cài đặt (Settings)** của API Threads này, copy:
   - **ID ứng dụng Threads (Threads App ID)**
   - **Khóa bí mật ứng dụng Threads (Threads App Secret)**
   *(⚠️ KHÔNG dùng App ID / Secret ở mục Cài đặt ứng dụng → Cơ bản vì Meta cấp cặp ID/Secret riêng cho Threads!).*

### Bước 3: Thêm nick Threads làm Người dùng thử & Chấp nhận
1. Menu trái góc dưới cùng bấm **`Vai trò trong ứng dụng → Vai trò` → `+ Thêm người`** → chọn **`Người dùng thử Threads (Threads Tester)`** → nhập username Threads → bấm **Thêm**.
2. Mở **Threads** trên web/app (https://www.threads.net/settings/account) → vào **Cài đặt → Tài khoản → Quyền trang web (Website permissions) → Lời mời (Invites)** → bấm **Chấp nhận (Accept)**.

### Bước 4: Lưu App & Kết nối trên Web Admin
1. Vào **`/admin/social` → Tab 3. Kênh & Cài đặt → `+ Thêm App MXH`** → chọn tab **`Threads (Không BM)`**.
2. Điền **Tên gợi nhớ**, **Threads App ID**, **Threads App Secret** → bấm **Lưu App**.
3. Bấm nút xanh **Kết nối Kênh** → đăng nhập Threads → bấm **Tiếp tục / Cho phép** → xác nhận kênh trên Modal web là xong! *(Hệ thống tự động gia hạn Token ngầm trước khi hết hạn).*

---

## PHẦN 4: Kết nối TikTok (Không có BM)

1. Mở https://developers.tiktok.com/apps → đăng nhập nick TikTok thường → **Create an App**.
2. Bật 2 sản phẩm: **Login Kit** và **Content Posting API** (scopes: `user.info.basic`, `video.list`, `video.publish`, `video.upload`).
3. Dán Redirect URI **`https://<ten-mien-cua-ban>/api/v1/social/oauth/callback/tiktok`** *(bắt buộc HTTPS)* → **Save**.
4. Copy **Client Key** & **Client Secret** → vào `/admin/social` → **`+ Thêm App MXH`** → chọn **`TikTok`** → bấm **`Lưu & Kết nối ngay`**.
   - *Lưu ý:* App mới chưa qua Audit sẽ đăng ở chế độ Private/Inbox; gửi Audit ngắn trên TikTok Developers để mở đăng Public.

---

## PHẦN 5: Kết nối X / Twitter (Không có BM — Gói Free OK)

1. Mở https://developer.x.com/en/portal/dashboard → tạo Project & App (gói Free hỗ trợ ~500 bài/tháng).
2. Vào **User authentication settings → Set up**:
   - App permissions: **Read and write**
   - Type of App: **Web App, Automated App or Bot**
   - Callback URI / Redirect URL: `https://<ten-mien-cua-ban>/api/v1/social/oauth/callback/x` *(hoặc `http://localhost:3001/...` khi test local)*
   - Website URL: `https://<ten-mien-cua-ban>` → **Save**.
3. Copy **OAuth 2.0 Client ID** & **Client Secret** → vào `/admin/social` → **`+ Thêm App MXH`** → chọn **`X (Twitter)`** → bấm **`Lưu & Kết nối ngay`**.
   - *Tính năng:* Hỗ trợ tự động upload ảnh (`media.write`), tự động thả link `/r/{storeSlug}` ở First Reply, và tự làm mới Token (PKCE + `offline.access`).

---

## PHẦN 6: Kết nối Pinterest (Không có BM — Tự chọn Board & Gắn Link `/r/`)

1. Đảm bảo tài khoản Pinterest ở chế độ **Business** (miễn phí) và đã tạo sẵn ít nhất **1 Board**.
2. Mở https://developers.pinterest.com/apps/ → **Connect App** → đặt tên App.
3. Trong trang App → dán Redirect URI **`https://<ten-mien-cua-ban>/api/v1/social/oauth/callback/pinterest`** vào **Redirect URIs** → **Save**.
4. Copy **App ID** & **App secret key** → vào `/admin/social` → **`+ Thêm App MXH`** → chọn **`Pinterest`** → bấm **`Lưu & Kết nối ngay`** → tích chọn các **Board** muốn đăng Pin trên cửa sổ chọn kênh.
   - *Lưu ý:* App mới ở trạng thái Trial chạy trên Sandbox (có thể đổi nhanh qua biến môi trường `SOCIAL_PINTEREST_API_URL=https://api-sandbox.pinterest.com/v5` trong `.env`); bấm gửi yêu cầu **Standard Access** trên Pinterest Developers (duyệt 1–3 ngày) để đăng Pin Public thật.

---

## PHẦN 7: Xử lý lỗi thường gặp (Troubleshooting)

| Lỗi gặp phải | Nguyên nhân | Cách xử lý nhanh |
| :--- | :--- | :--- |
| **`Invalid Scopes: pages_read_user_content`** *(hoặc thiếu scope khi nối Facebook)* | Chưa bấm `+ Thêm` đủ 4 quyền Fanpage trong App Meta | Vào **Trường hợp sử dụng → Tùy chỉnh** (Quản lý mọi thứ trên Trang) → bấm `+ Thêm` đủ 4 quyền: `pages_manage_posts`, `pages_read_engagement`, `pages_manage_engagement`, `pages_read_user_content`. |
| **`Ứng dụng không hoạt động`** | Nhập nhầm `App ID` sang App khác hoặc App đã bị xóa | Kiểm tra lại `ID ứng dụng` đúng ở **⚙️ Cài đặt ứng dụng → Cơ bản** (khớp với dãy số trên thanh URL `/apps/<APP_ID>/`). |
| **`Hãy chọn cấu hình ở Bước 1 trước khi tạo mã truy cập`** | Chưa bấm tạo cấu hình ở Mục 1 của API Instagram | Ở **Mục 1 (Đặt cấu hình ứng dụng)** bấm **Tạo cấu hình mới → Tạo từ mẫu**, sau đó bấm lại **Tạo mã** ở Mục 2. |
| **Vào màn login Instagram bị lặp vòng `reCAPTCHA`** | Trình duyệt Brave bật khiên chặn cookie/tracker hoặc đang bật VPN | Tắt VPN, đổi sang **Chrome** hoặc **Safari**, đăng nhập sẵn `instagram.com` ở 1 tab riêng rồi bấm lại **Tạo mã**. |
| **Dán Token IG nhưng không nối được** | Dán nhầm Token vào ô *ID cấu hình Unified Login* | Cắt đoạn Token ra, bấm đúng nút màu hồng **`🔑 Dán Token IG (Không BM)`** và dán vào popup (kèm ID `1784...`). |
| **`Invalid platform app`** *(khi bấm OAuth IG cũ)* | Meta 2026 khóa OAuth IG kiểu cũ cho App mới tạo | Không dùng OAuth IG cũ — dùng đúng luồng **Mục 2 → tab `IG Riêng (Không BM)`** ở Phần 2. |
| **Threads báo `Invalid client_id` hoặc `Invalid redirect_uri`** | Copy nhầm App ID chính thay vì *Threads App ID*, hoặc dùng `http://localhost` | Lấy đúng **Threads App ID & Threads App Secret** trong *Trường hợp sử dụng → Tùy chỉnh (API Threads) → Cài đặt*, và dùng domain `https://`. |

---

## PHẦN 8: Nguyên tắc vận hành an toàn (Chống die / Chống checkpoint)

1. **Tách BM chạy Ads:** BM/Via giữ Fanpage & Instagram chỉ làm nhiệm vụ giữ kênh, không gắn thẻ thanh toán chạy Ads.
2. **Dự phòng Admin:** Mỗi Fanpage nên có tối thiểu **2 nick Facebook làm Admin** để phòng ngừa checkpoint.
3. **Giãn lịch đăng tự động:** Mỗi kênh nên đặt 2–4 khung giờ vàng/ngày (cách nhau tối thiểu 2–3 tiếng), tận dụng AI biến tấu nội dung khác nhau cho từng nền tảng.
4. **Link Affiliate:** Không thả link affiliate trần (Shopee/Amazon/ClickBank...) dày đặc trong caption — ưu tiên dẫn về bài review trên domain riêng của bạn hoặc đặt link ở bình luận đầu tiên.
5. **Ảnh đăng Instagram:** Instagram bắt buộc bài đăng phải có tối thiểu 1 ảnh hoặc Video/Reel *(hệ thống đã tự động chuẩn hóa kích thước & tỷ lệ 1:1 / 4:5 trước khi đăng)*.
