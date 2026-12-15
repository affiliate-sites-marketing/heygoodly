'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { usePathname } from 'next/navigation';
import { AUTH_SESSION_CHANGED_EVENT, userPreferenceService } from '@/services/userPreferenceService';

export type AdminLocale = 'en' | 'vi';

interface AdminI18nContextValue {
  locale: AdminLocale;
  setLocale: (locale: AdminLocale) => void;
  toggleLocale: () => void;
  t: (text: string) => string;
}

const STORAGE_KEY = 'admin:locale';

/** Exact English -> Vietnamese dictionary for Admin ProCMS UI */
const EXACT_VI_MAP: Record<string, string> = {
  'Category name is required': 'Tên chuyên mục là bắt buộc',
  'Please review highlighted form errors.': 'Vui lòng kiểm tra các trường bị lỗi được đánh dấu.',
  'Please fill out all required fields': 'Vui lòng điền đầy đủ các trường bắt buộc',
  'Failed to save category.': 'Lưu chuyên mục thất bại.',
  'Store name is required': 'Tên cửa hàng là bắt buộc',
  'Offer title is required': 'Tiêu đề ưu đãi là bắt buộc',
  'Post title is required': 'Tiêu đề bài viết là bắt buộc',
  'Tag name is required': 'Tên thẻ tag là bắt buộc',
  'Executive Operations Dashboard': 'Bảng điều khiển Vận hành Cấp cao',
  'Real-time affiliate performance, conversion telemetry, and operational health.': 'Hiệu năng tiếp thị liên kết thời gian thực, đo lường chuyển đổi và trạng thái vận hành.',
  'Write Review': 'Viết bài Review',
  'Operational Alerts & Action Items': 'Cảnh báo Vận hành & Cần xử lý',
  'User Reports Pending': 'Báo cáo mã lỗi chờ xử lý',
  'Deals Expire in < 48h': 'Ưu đãi hết hạn trong < 48h',
  'Unread Inquiries': 'Tin nhắn độc giả chưa đọc',
  'Verified Success Rate': 'Tỷ lệ coupon hợp lệ',
  'Top Performing Merchants': 'Thương hiệu Hiệu quả Nhất',
  'Highest referral volume and merchant performance': 'Thương hiệu có lượt click và chuyển đổi cao nhất',
  'Top Converting Offers': 'Ưu đãi Được Dùng Nhiều Nhất',
  'Most redeemed discount promo codes and exclusive deals': 'Mã giảm giá và ưu đãi độc quyền được sao chép nhiều nhất',
  'View All Stores →': 'Xem tất cả thương hiệu →',
  'View All Offers →': 'Xem tất cả ưu đãi →',
  'Redis Fast Redirect': 'Chuyển hướng Redis siêu tốc',
  'Cache Hit': 'Tỷ lệ trúng Cache',
  'Peak Clicks': 'Đỉnh điểm Click',
  'Average Daily': 'Trung bình ngày',
  'Projected Growth': 'Dự kiến tăng trưởng',
  'High Converting': 'Chuyển đổi cao',
  'Exclusive Deal': 'Ưu đãi độc quyền',
  'Verified Code': 'Mã đã kiểm duyệt',
  'Active Deals': 'Ưu đãi hoạt động',

  // ============================================================================
  // 1. SIDEBAR GROUPS, NAVIGATION & HEADER CHROME
  // ============================================================================
  'OPERATIONS': 'VẬN HÀNH',
  'CMS & CHANNELS': 'NỘI DUNG & KÊNH',
  'SECURITY & SYSTEM': 'BẢO MẬT & HỆ THỐNG',
  'Dashboard': 'Bảng điều khiển',
  'AI Assistant': 'Trợ lý AI (Chat)',
  'AI Configurations (Database)': 'Cấu hình AI (Lưu Database)',
  'Save multiple API Keys & Models (Ollama, OpenRouter, OpenAI, Claude, Gemini, Qwen, Kimi...) to PostgreSQL and switch anytime.': 'Lưu nhiều API Key & Model (Ollama, OpenRouter, OpenAI, Claude, Gemini, Qwen, Kimi...) vào PostgreSQL và chuyển đổi bất cứ lúc nào.',
  'Open AI Chat': 'Mở Chat AI',
  'Saved Configurations': 'Cấu hình đã lưu',
  'Create New Instead': 'Tạo cấu hình mới',
  'No AI configurations saved in database yet.': 'Chưa có cấu hình AI nào được lưu trong database.',
  'Complete Step 1 & Step 2 below and click "Save Configuration" to store your API Key & Model.': 'Hoàn tất Bước 1 & Bước 2 bên dưới rồi bấm "Lưu Cấu hình" để lưu API Key & Model.',
  'Fallback': 'Dự phòng',
  'No key (Local)': 'Không cần key (Local)',
  'Set Default': 'Đặt mặc định',
  'Set Fallback': 'Đặt dự phòng',
  'Unset Fallback': 'Bỏ dự phòng',
  'Edit Saved Configuration': 'Sửa cấu hình đã lưu',
  'Add New AI Configuration': 'Thêm cấu hình AI mới',
  'Get API Key': 'Lấy API Key',
  'Profile Name': 'Tên cấu hình',
  'AI Provider': 'Nhà cung cấp AI',
  'API Key': 'Khóa API (API Key)',
  'Custom Base URL': 'Base URL tùy chỉnh',
  'Select Model & Save to Database': 'Chọn Model & Lưu vào Database',
  'Test': 'Kiểm tra',
  'Save Config': 'Lưu Cấu hình',
  'Update Config': 'Cập nhật Cấu hình',
  'Generating 1 Article...': 'Đang tạo 1 bài viết...',
  'New Chat': 'Cuộc trò chuyện mới',
  'Recent Chats': 'Lịch sử trò chuyện',
  'No saved chats yet.': 'Chưa có cuộc trò chuyện nào được lưu.',
  'Delete chat': 'Xóa cuộc trò chuyện',
  'AI Provider Settings': 'Cài đặt Nhà cung cấp AI',
  'Setup AI Key': 'Cấu hình API Key',
  'New': 'Mới',
  'Loading conversation...': 'Đang tải cuộc trò chuyện...',
  'Chat directly with your configured AI model for content ideas, SEO reviews, translations, and research.': 'Trò chuyện trực tiếp với model AI đã cấu hình để lên ý tưởng, viết bài Review SEO, dịch thuật và nghiên cứu.',
  'Write SEO Product Review': 'Viết bài Review chuẩn SEO',
  'Generate a structured review outline with pros/cons table & FAQs': 'Tạo dàn ý bài đánh giá chuyên sâu kèm bảng ưu/nhược điểm & FAQ',
  'Optimize Title & Meta CTR': 'Tối ưu Tiêu đề & Meta CTR',
  'Suggest 5 high-CTR SEO titles (<60 chars) & meta descriptions': 'Gợi ý 5 tiêu đề SEO (<60 ký tự) & Meta Description hút click',
  'Rewrite & Edit News': 'Biên tập & Viết lại tin tức',
  'Turn source news into clean, original editorial journalism': 'Chuyển bài tin nguồn thành văn phong báo chí sắc sảo, có Key Takeaways',
  '7-Day Content Plan': 'Kế hoạch nội dung 7 ngày',
  'Plan a weekly mix of in-depth Reviews & trending News posts': 'Lên lịch tuần gồm 3 bài Review chuyên sâu và 4 bài News xu hướng',
  'Regenerate': 'Tạo lại',
  'Thinking with': 'Đang suy nghĩ với',
  'Message AI Assistant... (Enter to send, Shift+Enter for new line)': 'Nhắn tin cho Trợ lý AI... (Enter để gửi, Shift+Enter để xuống dòng)',
  'Send message': 'Gửi tin nhắn',
  'Copied response!': 'Đã sao chép câu trả lời!',
  'Chat deleted.': 'Đã xóa cuộc trò chuyện.',
  'Failed to delete chat.': 'Xóa cuộc trò chuyện thất bại.',
  'AI configuration saved to database!': 'Đã lưu cấu hình AI vào database!',
  'AI configuration updated in database!': 'Đã cập nhật cấu hình AI trong database!',
  'AI configuration deleted.': 'Đã xóa cấu hình AI.',
  'Default AI configuration updated!': 'Đã cập nhật cấu hình AI mặc định!',
  'Fallback AI configuration updated!': 'Đã cập nhật cấu hình AI dự phòng!',
  'Delete AI Configuration?': 'Xóa cấu hình AI?',
  'Please select a Provider and Model first.': 'Vui lòng chọn Nhà cung cấp và Model trước.',
  'Please enter an API Key for this provider.': 'Vui lòng nhập API Key cho nhà cung cấp này.',
  'Use custom': 'Dùng mã tùy chỉnh',
  'Select AI config...': 'Chọn cấu hình AI...',
  'Search AI config...': 'Tìm cấu hình AI...',
  'Select or type model...': 'Chọn hoặc nhập model...',
  'Loading models...': 'Đang tải model...',
  'Search model or type custom ID...': 'Tìm model hoặc nhập mã tùy chỉnh...',
  'Enter any custom model ID directly': 'Nhập trực tiếp mã model bất kỳ',
  'Add a configuration in Settings → AI Writer': 'Vào Cài đặt → AI Writer để thêm cấu hình',
  'Search chats...': 'Tìm lịch sử chat...',
  'Pinned': 'Đã ghim',
  'Pin chat': 'Ghim hội thoại',
  'Unpin chat': 'Bỏ ghim',
  'Rename chat': 'Đổi tên',
  'Save as Draft Post': 'Tạo bài nháp',
  'Edit & Resend': 'Sửa & Gửi lại',
  'Stop': 'Dừng',
  'Attach Store': 'Gắn Store',
  'Attach URL': 'Gắn URL',
  'Attach File / Image': 'Đính kèm File / Ảnh',
  'Slash Prompts': 'Lệnh nhanh (/)',
  'Tokens used': 'Token đã dùng',
  'Persona': 'Vai trò AI',
  'CMS Agent': 'CMS Agent',
  'Allow AI to query live CMS stats, audit SEO, inspect inquiries, and create drafts/offers': 'Cho phép AI truy vấn thống kê CMS trực tiếp, kiểm toán SEO, đọc liên hệ khách hàng và tạo bài nháp / mã giảm giá',
  'Live CMS Analytics': 'Thống kê CMS Trực tiếp',
  'Auto-Create Review Draft': 'Tự động tạo bài Review NHÁP',
  'Generate a full SEO review (HTML, meta, tags, coupons) & save as DRAFT': 'Tự viết bài review chuẩn SEO (HTML, meta, tags, mã giảm giá) & lưu thành bài NHÁP',
  '1-Click Draft': 'Tạo nháp 1-Click',
  'Auto-Create 1 Full Review Draft': 'Tự động tạo 1 bài Review NHÁP hoàn chỉnh',
  'Auto-pick top unreviewed store, write full SEO review & save as DRAFT in DB': 'Tự chọn store chưa có review, viết bài SEO hoàn chỉnh & lưu thẳng bài NHÁP vào DB',
  'Auto-pick an unreviewed top store (or any store you name), write a full SEO review & save as DRAFT.': 'Tự chọn store chưa có review (hoặc store bạn chỉ định), viết bài review SEO hoàn chỉnh và lưu thành bài NHÁP.',
  'Query live clicks, top stores, posts & deals expiring within 48h': 'Truy vấn lượt click, top store, bài viết & mã sắp hết hạn trong 48h',
  'SEO Audit & Fix': 'Kiểm toán & Sửa SEO',
  'Scan posts missing meta title, meta description, excerpt, or image': 'Quét bài viết thiếu meta title, meta description, tóm tắt hoặc ảnh đại diện',
  'Read unread feedbacks & draft professional reply emails': 'Đọc tin nhắn chưa đọc và soạn sẵn email phản hồi chuyên nghiệp',
  'Unreviewed Stores': 'Store chưa có bài Review',
  'Find top stores missing a review post & create DRAFT articles': 'Tìm các store nhiều traffic chưa có bài review & tạo bài NHÁP',
  'Create Store Offer': 'Tạo Mã giảm giá cho Store',
  'Add a new coupon or deal to an existing partner store': 'Thêm mới mã giảm giá hoặc ưu đãi vào store đối tác có sẵn',
  'Live CMS Analytics & Expiring Deals': 'Thống kê CMS & Deal sắp hết hạn',
  'Query real DB stats, top stores, and coupons expiring within 48h': 'Truy vấn số liệu DB thực tế, top store và mã sắp hết hạn trong 48h',
  'Audit Posts SEO Health': 'Kiểm toán Sức khỏe SEO Bài viết',
  'Find posts missing meta descriptions, excerpts, or featured images': 'Tìm bài viết thiếu meta description, tóm tắt hoặc ảnh đại diện',
  'Unreviewed High-Traffic Stores': 'Store nhiều Click chưa có Review',
  'Discover top partner stores without a review post yet': 'Khám phá các store đối tác hàng đầu chưa có bài đánh giá',
  'Triage Unread Customer Inquiries': 'Phân loại Liên hệ Chưa đọc',
  'Summarize unread feedbacks & draft professional reply emails': 'Tóm tắt phản hồi chưa đọc & soạn sẵn email trả lời chuyên nghiệp',
  'Guide': 'Hướng dẫn',
  'How to Use AI Assistant': 'Hướng dẫn sử dụng Trợ lý AI',
  'Quick Start': 'Bắt đầu nhanh',
  'Choose AI Provider & Model': 'Chọn Nhà cung cấp & Model AI',
  'Pick a saved API configuration and model from the top bar (e.g. local Ollama llama3.1:8b, OpenRouter, OpenAI, Gemini, Claude).': 'Chọn cấu hình API đã lưu và model từ thanh công cụ phía trên (ví dụ Ollama llama3.1:8b, OpenRouter, OpenAI, Gemini, Claude).',
  'Keep CMS Agent Enabled': 'Bật chế độ CMS Agent',
  'When the green CMS Agent toggle is ON, AI can query your live PostgreSQL data and safely create DRAFT posts or offers.': 'Khi nút CMS Agent màu xanh được BẬT, AI có thể truy vấn trực tiếp dữ liệu PostgreSQL và tạo bài NHÁP hoặc mã giảm giá an toàn.',
  'Type Naturally or Use / Commands': 'Nhắn tự nhiên hoặc gõ lệnh /',
  'Ask in Vietnamese or English, type "/" for instant templates, or attach a Store, URL, or File below the chat box.': 'Hỏi bằng tiếng Việt hoặc tiếng Anh, gõ "/" để chọn lệnh nhanh, hoặc đính kèm Store, URL hay File ngay dưới ô nhập.',
  'Built-in CMS Automation Tools': 'Công cụ Tự động hóa CMS tích hợp sẵn',
  'Live Analytics & Expiring Offers': 'Thống kê Trực tiếp & Deal sắp hết hạn',
  'View real-time clicks, top stores, post stats, and coupons expiring within 48h.': 'Xem lượt click thực tế, top store, thống kê bài viết và mã giảm giá sắp hết hạn trong 48h.',
  'SEO Audit & One-Command Fix': 'Kiểm toán SEO & Sửa nhanh bằng 1 lệnh',
  'Detect posts missing meta title, meta description, excerpt, or featured image.': 'Phát hiện bài viết thiếu meta title, meta description, tóm tắt hoặc ảnh đại diện.',
  'Create DRAFT Review Posts': 'Tạo bài Review NHÁP tự động',
  'Find unreviewed top stores and create DRAFT posts safely (never auto-publishes).': 'Tìm các store nhiều traffic chưa có review và lưu thẳng thành bài NHÁP an toàn (không tự xuất bản).',
  'Add Store Offers / Coupons': 'Thêm Mã giảm giá / Ưu đãi cho Store',
  'Create a new offer linked to any partner store directly from chat.': 'Tạo ưu đãi mới gắn vào bất kỳ store đối tác nào ngay trong khung chat.',
  'Summarize unread feedback messages and draft polite reply emails.': 'Tóm tắt các tin nhắn liên hệ chưa đọc và soạn sẵn email phản hồi lịch sự.',
  'Pro Tips': 'Mẹo dùng hiệu quả',
  'Attach a Store (@Store) to inject real store facts and active promo codes so AI never invents fake codes.': 'Gắn Store (@Store) để nạp thông tin thật và mã giảm giá đang chạy — AI sẽ không bao giờ bịa mã.',
  'Attach any URL to crawl and rewrite news or product pages in seconds.': 'Gắn đường dẫn URL bất kỳ để AI tự đọc nội dung và viết lại tin tức hoặc bài đánh giá trong vài giây.',
  'Click "Save as Draft Post" under any AI reply to open it directly in the Post Editor.': 'Bấm "Tạo bài nháp" dưới bất kỳ câu trả lời nào của AI để mở ngay trong trình soạn thảo bài viết.',
  'Every session remembers up to 30 turns in PostgreSQL. Pin or rename important chats in the left sidebar.': 'Mỗi phiên chat nhớ tới 30 lượt hội thoại trong PostgreSQL. Bạn có thể ghim hoặc đổi tên ở cột bên trái.',
  'Try now': 'Thử ngay',
  'Quick Slash Commands': 'Lệnh nhanh phổ biến',
  'CMS Agent Active': 'CMS Agent đang bật',
  'CMS Agent Off': 'CMS Agent đang tắt',
  'Live DB': 'Dữ liệu thật',
  'SEO Audit': 'Kiểm toán SEO',
  'Growth': 'Tăng trưởng',
  'Support': 'Hỗ trợ',
  'READ': 'ĐỌC DỮ LIỆU',
  'SAFE WRITE': 'GHI AN TOÀN',
  'All AI write actions create DRAFT posts or logged offers and never delete production data.': 'Mọi thao tác ghi của AI chỉ tạo bài NHÁP hoặc ưu đãi có Audit Log, tuyệt đối không xóa dữ liệu thật.',
  'Create Post': 'Tạo bài viết',
  'Quick Create Article with AI': 'Tạo bài viết nhanh bằng AI',
  'Fill into Post Editor': 'Mở & Điền vào Form Tạo Bài Viết',
  'AI writes & pre-fills the Post Editor so you can review before creating': 'AI tự viết & điền sẵn toàn bộ vào Form Tạo Bài Viết để bạn duyệt lại rồi bấm tạo',
  'Article Type': 'Loại bài viết',
  'Store / Product Review': 'Bài Review Store / Sản phẩm',
  'Uses real DB store info & coupons': 'Tự lấy thông tin Store & mã giảm giá thật trong DB',
  'News / Editorial Guide': 'Bài Tin tức / Hướng dẫn',
  'From topic or reference URL': 'Viết từ chủ đề hoặc đường dẫn bài nguồn (URL)',
  'Select Partner Store': 'Chọn Store đối tác',
  'Choose a Store (auto-injects live coupons)...': 'Chọn một Store (tự động nạp mã giảm giá đang chạy)...',
  'No specific store (use custom topic below)': 'Không gắn Store cụ thể (nhập chủ đề bên dưới)',
  'Focus / Angle (Optional)': 'Góc viết / Trọng tâm (Tùy chọn)',
  'Topic or Headline': 'Chủ đề hoặc Tiêu đề',
  'e.g. Honest 2026 review, pricing, pros/cons & best promo codes': 'VD: Đánh giá chi tiết 2026, bảng giá, ưu/nhược điểm & mã giảm giá tốt nhất',
  'e.g. Top 5 Best Black Friday Tech Deals Worth Buying': 'VD: Top 5 ưu đãi công nghệ đáng mua nhất mùa sale',
  'Reference URL (Optional)': 'Link bài nguồn tham khảo (Tùy chọn)',
  'Article Length': 'Độ dài bài viết',
  'Draft in Chat First': 'Viết thử trong Chat trước',
  'Generate & Review in Editor': 'Viết & Mở Form để Duyệt',
  'Generating & Filling Editor...': 'Đang viết & điền vào Form...',
  'Please select a Store or enter a topic first.': 'Vui lòng chọn Store hoặc nhập chủ đề trước.',
  'Please enter a topic or reference URL first.': 'Vui lòng nhập chủ đề hoặc link nguồn trước.',
  'Article generated! Opening Post Editor for your review...': 'Đã viết xong! Đang mở Form Tạo Bài Viết để bạn duyệt...',
  'Failed to generate article.': 'Tạo bài viết thất bại.',
  'Insert Random 3': 'Chèn ngẫu nhiên 3 mẫu',
  'Randomly pick 3 templates (with their saved avatars) and insert into this store': 'Chọn ngẫu nhiên 3 mẫu đánh giá (kèm ảnh đại diện đã lưu sẵn) và chèn vào Store này',
  '⚡ Auto-Sort Coupons...': '⚡ Tự động sắp xếp Coupon...',
  '🆕 Auto-Sort: Newest Created First': '🆕 Tạo sau xếp trên (Mới nhất lên #1)',
  '⚡ Auto-Sort: Smart Best (Recommended)': '⚡ Thông minh nhất (Khuyên dùng)',
  '🔥 Auto-Sort: Highest Discount (% / $)': '🔥 Giảm giá cao nhất (% / $)',
  '🏷️ Auto-Sort: Promo Codes First': '🏷️ Ưu tiên Mã Code trước → Deal sau',
  '📈 Auto-Sort: Most Used / Popular': '📈 Nhiều lượt dùng nhất lên đầu',
  'Auto-sorted offers! Click Save Order to apply.': 'Đã tự động sắp xếp Coupon! Bấm Lưu thứ tự để áp dụng.',
  'Auto-sorted and saved store coupon order!': 'Đã tự động sắp xếp và lưu thứ tự Coupon cho Store!',
  'Expand all': 'Mở rộng tất cả',
  'Collapse all': 'Thu gọn tất cả',
  'Auto-calc from reviews': 'Tự tính từ đánh giá',
  'Leave at 0% to auto-calculate from reviews below': 'Để 0% để tự tính điểm từ các đánh giá bên dưới',
  'Avatar URL (optional)...': 'Link ảnh Avatar (tùy chọn)...',
  'Avatar uploaded!': 'Đã tải ảnh đại diện lên!',
  'Failed to upload avatar': 'Tải ảnh đại diện thất bại',
  'Modified': 'Đã sửa',
  'Manage Reviewers': 'Quản lý Người Review',
  'Add or manage saved reviewers': 'Thêm mới hoặc quản lý danh sách người đánh giá đã lưu',
  'Add, edit avatar, or delete saved reviewer profiles for reuse across all stores.': 'Thêm mới, đổi ảnh đại diện hoặc xóa hồ sơ người đánh giá để dùng lại cho mọi Store.',
  'Add New Reviewer Profile': 'Thêm Người Review mới',
  'Edit Reviewer Profile': 'Chỉnh sửa Người Review',
  'Cancel Edit': 'Hủy sửa',
  'Reviewer name (e.g. Hannah M.)...': 'Tên người review (VD: Hannah M.)...',
  'Add Reviewer': 'Thêm người review',
  'Search saved reviewers...': 'Tìm người review đã lưu...',
  'Loading reviewers...': 'Đang tải danh sách...',
  'No saved reviewers found. Add one above!': 'Chưa có người review nào. Hãy thêm mới ở trên!',
  'Saved reviewer profile!': 'Đã lưu người review!',
  'Updated reviewer profile!': 'Đã cập nhật người review!',
  'Deleted reviewer profile!': 'Đã xóa người review!',
  'Failed to save reviewer profile': 'Lưu người review thất bại',
  'Failed to delete reviewer profile': 'Xóa người review thất bại',
  'AI Auto-Scan Brand': 'AI Quét Brand Tự động',
  'AI Auto-Write Reviews': 'AI Tự viết & Đăng Review',
  'AI Auto-Write News': 'AI Tự viết & Đăng Tin tức',
  'AI Brand Intelligence': 'Trí tuệ AI Quét Brand',
  'AI Auto-Scan Brand & Coupons': 'AI Quét Brand & Mã giảm giá Tự động',
  'Automatically crawl official brand website, extract logo, brand bio, live promo codes & generate SEO schema.': 'Tự động quét website thương hiệu, trích xuất logo, mô tả, mã giảm giá đang chạy & tạo sẵn Schema SEO.',
  'Brand Domain or Affiliate Network URL': 'Tên miền Brand hoặc Link Affiliate Network',
  'Auto-detect brand logo, social banner & domain metadata': 'Tự nhận diện logo thương hiệu, ảnh bìa & thông tin tên miền',
  'Scan & verify active promo codes and seasonal deals': 'Tự quét & xác thực mã giảm giá, chương trình khuyến mãi đang chạy',
  'Auto-generate 5 SEO FAQs & shopper rating breakdown': 'Tự sinh 5 câu hỏi FAQ chuẩn SEO & biểu đồ đánh giá người mua',
  '1-click sync directly into Merchant Stores catalog': 'Đồng bộ 1-click trực tiếp vào danh sách Thương hiệu (Stores)',
  'Start AI Brand Scan': 'Bắt đầu AI Quét Brand',
  'AI Editorial Autopilot': 'AI Biên tập Tự động',
  'AI Auto-Write & Publish Reviews': 'AI Tự động Viết & Đăng Bài Review',
  'Automatically select top unreviewed stores, write Wirecutter-style SEO reviews with live coupons, and publish on schedule.': 'Tự chọn Store nhiều traffic chưa có review, viết bài đánh giá chuẩn SEO kèm mã giảm giá thật và tự động đăng theo lịch.',
  'Target Store or Niche Focus (Optional)': 'Store mục tiêu hoặc Ngành hàng (Tùy chọn)',
  'Leave blank to auto-pick highest-traffic unreviewed store...': 'Để trống để AI tự chọn Store nhiều lượt click chưa có bài review...',
  'Pulls real store profile & verified promo codes from database': 'Lấy thông tin Store & mã giảm giá thật từ database',
  'Writes 1,100+ word SEO review with Pros/Cons table & FAQs': 'Viết bài review chuẩn SEO >1.100 từ kèm bảng Ưu/Nhược điểm & FAQ',
  'Auto-selects cover image, category, tags & meta description': 'Tự chọn ảnh bìa, chuyên mục, thẻ tag & mô tả chuẩn SEO',
  'Supports instant Auto-Publish or Draft queue for review': 'Hỗ trợ tự động đăng ngay hoặc lưu hàng đợi bài Nháp chờ duyệt',
  'Run AI Review Autopilot Now': 'Chạy AI Tự viết & Đăng Review',
  'AI Newsroom Engine': 'AI Tòa soạn Tin tức Tự động',
  'AI Auto-Write & Publish News': 'AI Tự động Viết & Đăng Tin tức',
  'Continuously monitor trending RSS & deal feeds, rewrite original journalism with Key Takeaways, and auto-publish daily.': 'Theo dõi liên tục nguồn tin RSS & deal xu hướng, biên tập lại thành bài báo mới kèm Key Takeaways và tự đăng mỗi ngày.',
  'News Source URL or Trending Topic (Optional)': 'Link nguồn tin hoặc Chủ đề xu hướng (Tùy chọn)',
  'Monitors configured RSS & consumer deals feeds 24/7': 'Theo dõi nguồn tin RSS & deal tiêu dùng đã cấu hình 24/7',
  'Rewrites fresh, plagiarism-free editorial stories with Key Takeaways': 'Viết lại tin mới hoàn toàn không trùng lặp kèm mục Điểm nổi bật',
  'Auto-fills SEO slug, tags, featured image & internal links': 'Tự điền slug SEO, tags, ảnh đại diện & liên kết nội bộ',
  'Configurable daily publishing quota & auto-schedule': 'Tùy chỉnh giới hạn số bài đăng mỗi ngày & lịch chạy tự động',
  'Run AI News Autopilot Now': 'Chạy AI Tự viết & Đăng Tin tức',
  'Automated AI Pipeline': 'Quy trình Tự động hóa AI',
  'Article Type & Right Sidebar Configuration': 'Loại bài viết & Cấu hình Cột phải',
  'Review articles link to a Partner Store with promo codes; News articles attach a custom sidebar banner with no store linked': 'Bài Review gắn kèm Cửa hàng & mã giảm giá; Bài Tin tức không gắn shop mà cho phép gắn Banner cột phải',
  'Article Format & Sidebar Mode': 'Loại bài viết & Chế độ hiển thị cột phải',
  'Review Article (Attach Store)': 'Bài Review (Gắn Shop / Store)',
  'Store card, promo codes & /reviews': 'Thẻ cửa hàng, mã giảm giá & mục /reviews',
  'News Article (Attach Banner)': 'Bài Tin tức (Gắn Banner)',
  'No store linked, custom banner & /news': 'Không gắn shop, gắn banner tùy chỉnh & /news',
  'News Mode Active (No Store Linked)': 'Đang ở chế độ Bài Tin tức (Không gắn Shop)',
  'This article will automatically publish to News (/news). You can attach a custom clickable banner in the right sidebar below.': 'Bài viết này sẽ tự động đăng vào mục Tin tức (/news). Bạn có thể gắn ảnh Banner có link ở cột phải bên dưới.',
  '1. Sidebar Banner': '1. Banner cột phải',
  'Display a custom promotional or editorial banner image in the right sidebar.': 'Hiển thị ảnh banner quảng bá hoặc thông báo tùy chỉnh ở cột phải bài tin tức.',
  '2. Related News & Articles': '2. Tin tức & Bài viết liên quan',
  'Recommends related articles in the same category with thumbnails.': 'Gợi ý các bài viết liên quan cùng chuyên mục kèm ảnh đại diện.',
  'News Sidebar Banner Image': 'Ảnh Banner cột phải cho Bài Tin tức',
  'Upload or pick a banner from Media Library (recommended portrait or square, e.g. 600x750 or 600x600).': 'Tải lên hoặc chọn ảnh Banner từ Thư viện ảnh (khuyên dùng khổ dọc hoặc vuông, ví dụ 600x750 hoặc 600x600).',
  'Banner Click Link URL (Optional)': 'Đường dẫn khi bấm vào Banner (Tùy chọn)',
  'Banner Caption / Alt Text (Optional)': 'Chú thích / Alt Text cho Banner (Tùy chọn)',
  'Select a partner store to link...': 'Chọn một Cửa hàng (Store) để gắn vào bài review...',
  '⚠ Select a Partner Store above so this article routes to Product Reviews (/reviews).': '⚠ Hãy chọn một Cửa hàng ở trên để bài viết tự động hiển thị ở mục Đánh giá (/reviews).',
  'No Banner Image Attached': 'Chưa gắn ảnh Banner',
  'Upload or select a banner on the left to preview it here.': 'Tải lên hoặc chọn ảnh Banner ở cột trái để xem trước tại đây.',
  'Sidebar banner is currently hidden.': 'Banner cột phải hiện đang được ẩn.',
  'Related News & Articles': 'Tin tức & Bài viết liên quan',
  'Auto-populated with latest stories from the same category.': 'Tự động hiển thị các bài tin mới nhất cùng chuyên mục.',
  'Clickable News Banner': 'Banner Tin tức có gắn link',
  'Turn off to save safely as Draft for editorial approval first': 'Tắt để lưu an toàn ở dạng Nháp chờ biên tập duyệt trước',
  'Open AI Assistant': 'Mở Trợ lý AI',
  'Running AI Engine...': 'Đang chạy AI Engine...',
  '🤖 General Assistant': '🤖 Trợ lý Tổng hợp',
  '✍️ Product Review Editor': '✍️ Biên tập viên Review',
  '📈 Affiliate SEO Strategist': '📈 Chuyên gia SEO Affiliate',
  '📰 Tech & Deals Journalist': '📰 Nhà báo Tin công nghệ',
  '🌐 EN ↔ VI Translator': '🌐 Dịch thuật EN ↔ VI',
  '💻 Full-Stack Engineer': '💻 Kỹ sư Lập trình',
  'Product Review': 'Bài Review sản phẩm',
  'SEO Titles & Meta': 'Tiêu đề SEO & Meta',
  'Rewrite News': 'Viết lại tin tức',
  'Head-to-Head Compare': 'So sánh đối đầu',
  'Buyer FAQs': 'Câu hỏi FAQ',
  'Translate EN ↔ VI': 'Dịch EN ↔ VI',
  'Draft imported to Post Editor!': 'Đã chuyển nội dung sang trình soạn bài viết!',
  'Paste reference URL (news or product page)...': 'Dán link bài báo hoặc trang sản phẩm tham khảo...',
  'Generation stopped.': 'Đã dừng tạo câu trả lời.',
  'Stores Directory': 'Danh bạ Thương hiệu',
  'Offers & Coupons': 'Mã giảm giá & Ưu đãi',
  'Articles & Reviews': 'Bài viết & Đánh giá',
  'Categories': 'Chuyên mục',
  'Tags': 'Thẻ Tag',
  'Tag Management': 'Quản lý Thẻ Tag',
  'Manage Tags': 'Quản lý Thẻ Tag',
  'Add New Tag': 'Thêm thẻ tag mới',
  'Edit Tag': 'Chỉnh sửa thẻ tag',
  'Tag Name': 'Tên thẻ tag',
  'Tag Slug': 'Đường dẫn tĩnh (Slug)',
  'Tag Color': 'Màu đại diện',
  'Tag Description': 'Mô tả thẻ tag',
  'Featured Tag': 'Thẻ tag nổi bật',
  'All Tags': 'Tất cả thẻ tag',
  'Total Tags': 'Tổng số thẻ tag',
  'Featured Tags': 'Thẻ nổi bật',
  'Regular Tags': 'Thẻ thông thường',
  'Active Tags': 'Thẻ đang hoạt động',
  'Delete Tag': 'Xóa thẻ tag',
  'Confirm Tag Deletion': 'Xác nhận xóa thẻ tag',
  'Organize, categorize and index articles and media assets with high-performance taxonomy tags.': 'Tổ chức, phân loại và lập chỉ mục bài viết, cửa hàng, ưu đãi và media với thẻ tag hiệu năng cao.',
  'Tags Total': 'thẻ tag',
  'All Entities': 'Tất cả thực thể',
  'Posts & Reviews': 'Bài viết & Đánh giá',
  'Merchant Stores': 'Cửa hàng đối tác',
  'Offers & Deals': 'Mã giảm giá & Ưu đãi',
  'Media Assets': 'Tài nguyên Media',
  'Unused Tags': 'Thẻ chưa dùng',
  'Unused / Standalone': 'Chưa dùng / Độc lập',
  'Search tags by name, slug...': 'Tìm thẻ tag theo tên, slug...',
  'Tag Name & Badge': 'Tên thẻ & Huy hiệu',
  'Connected Entities (Usage)': 'Thực thể liên kết (Lượt dùng)',
  'Name: A → Z': 'Tên: A → Z',
  'Name: Z → A': 'Tên: Z → A',
  'Copy slug': 'Sao chép slug',
  'Media Library': 'Thư viện Media',
  'Navigation Menus': 'Menu Điều hướng',
  'Static & Policy Pages': 'Trang tĩnh & Chính sách',
  'Customer Inquiries': 'Liên hệ Khách hàng',
  'Newsletter Subscribers': 'Đăng ký Bản tin',
  'Staff Accounts': 'Tài khoản Nhân sự',
  'Roles & RBAC Matrix': 'Phân quyền & Vai trò',
  'Action Tracing & Audit': 'Nhật ký Hoạt động',
  'Action Tracing & Audit Logs': 'Nhật ký Hoạt động & Kiểm toán',
  'System Settings': 'Cấu hình Hệ thống',

  'Editorial CMS & Ops': 'Hệ thống Quản trị & Biên tập',
  'Role:': 'Vai trò:',
  '2FA & Profile': '2FA & Hồ sơ',
  'Live Site': 'Xem Trang Chủ',
  '2FA Active': 'Đã bật 2FA',
  'Sign Out': 'Đăng xuất',
  'Collapse Sidebar': 'Thu gọn thanh bên',
  'Expand Sidebar': 'Mở rộng thanh bên',
  'Control Panel': 'Bảng điều khiển',
  'Create New': 'Tạo mới',
  'Edit Record': 'Chỉnh sửa',
  'Store Details': 'Chi tiết Thương hiệu',
  'Article Editor': 'Trình biên tập Bài viết',
  'Switch Active RBAC Role': 'Chuyển đổi vai trò kiểm thử RBAC',
  'View My Profile & 2FA': 'Xem hồ sơ & Bảo mật 2FA',

  // ============================================================================
  // 2. COMMON BUTTONS, ACTIONS & FORM CONTROLS
  // ============================================================================
  'Save': 'Lưu lại',
  'Save Changes': 'Lưu thay đổi',
  'Save All Settings': 'Lưu toàn bộ cấu hình',
  'Save Permissions': 'Lưu Phân quyền',
  'Cancel': 'Hủy bỏ',
  'Delete': 'Xóa',
  'Clone': 'Nhân bản',
  'Edit': 'Sửa',
  'Preview': 'Xem trước',
  'Editor': 'Trình soạn thảo',
  'Live Preview': 'Xem trước trực tiếp',
  'View Live': 'Xem thực tế',
  'Live Journal': 'Xem Chuyên trang',
  'Back to list': 'Quay lại danh sách',
  'Back to stores': 'Quay lại danh sách hãng',
  'Back to offers': 'Quay lại danh sách ưu đãi',
  'Back to articles': 'Quay lại danh sách bài viết',
  'Back to categories': 'Quay lại chuyên mục',
  'Back to menus': 'Quay lại menu',
  'Back to pages': 'Quay lại trang tĩnh',
  'Back to users': 'Quay lại nhân sự',
  'Back to roles': 'Quay lại phân quyền',
  'Back to Roles Matrix': 'Quay lại Ma trận Phân quyền',
  'Back to Edit': 'Quay lại chỉnh sửa',
  'Reset filters': 'Đặt lại bộ lọc',
  'Reset Filters': 'Đặt lại bộ lọc',
  'Clear all filters': 'Xóa tất cả bộ lọc',
  'Export CSV': 'Xuất file CSV',
  'Export CSV Report': 'Xuất Báo cáo CSV',
  'Clear All': 'Xóa tất cả',
  'Select All': 'Chọn tất cả',
  'Deselect All': 'Bỏ chọn tất cả',
  'Close': 'Đóng',
  'Apply': 'Áp dụng',
  'Replace': 'Thay ảnh',
  'Desktop (1000px)': 'Máy tính (1000px)',
  'Tablet (768px)': 'Máy tính bảng (768px)',
  'Mobile (390px)': 'Điện thoại (390px)',

  // ============================================================================
  // 3. IMAGE UPLOAD, MEDIA LIBRARY MODAL & WORD STUDIO EDITOR
  // ============================================================================
  'Upload File': 'Tải tệp lên',
  'Image Link': 'Dán Link Ảnh',
  'Library': 'Thư viện',
  'Pixabay': 'Pixabay',
  'Unsplash': 'Unsplash',
  'Openverse': 'Openverse',
  'Online Stock': 'Kho ảnh Online',
  'Local Library': 'Thư viện nội bộ',
  'Pixabay Stock': 'Kho ảnh Online',
  'Search free stock photos (e.g., coffee, laptop, fashion)...': 'Tìm ảnh miễn phí (vd: coffee, laptop, fashion)...',
  'Import & Insert Image': 'Tải về & Chèn ảnh',
  'Importing to Library...': 'Đang tải về Thư viện...',
  'Search free Pixabay photos (e.g., coffee, laptop, fashion)...': 'Tìm ảnh miễn phí trên Pixabay (vd: coffee, laptop, fashion)...',
  'Horizontal': 'Ảnh ngang',
  'Vertical': 'Ảnh dọc',
  'Photo': 'Ảnh chụp',
  'Illustration': 'Minh họa',
  'Vector': 'Vector',
  'Browse Library': 'Chọn từ Thư viện',
  'Open Media Library': 'Mở Thư viện Media',
  'Or select from': 'Hoặc chọn ảnh có sẵn từ',
  'Click to upload image': 'Nhấn để tải ảnh từ máy tính',
  'Converts to WebP automatically • Tag required': 'Tự động tối ưu sang WebP • Bắt buộc gắn Tag',
  'Optimizing & converting to WebP...': 'Đang tối ưu & chuyển đổi sang WebP...',
  'Remove Image': 'Xóa hình ảnh',
  'Failed to upload image': 'Tải hình ảnh thất bại',
  'Add Search Tags Before Uploading': 'Gắn Thẻ Tìm Kiếm Trước Khi Tải Lên',
  'Every image in the Media Library must have at least 1 tag for instant filtering.': 'Mỗi hình ảnh trong Thư viện Media bắt buộc có ít nhất 1 thẻ (tag) để tìm kiếm nhanh.',
  'Cancel Upload': 'Hủy tải lên',
  'Confirm & Upload': 'Xác nhận & Tải lên',
  'Confirm & Upload Image': 'Xác nhận & Tải ảnh lên',
  'Media & Asset Library': 'Thư viện Media & Tài nguyên',
  'Select an image from the library or upload a new WebP asset': 'Chọn hình ảnh từ thư viện hoặc tải lên ảnh WebP mới',
  'Insert Selected Image': 'Chèn Ảnh Đã Chọn',
  'Copy Image URL': 'Sao chép URL ảnh',
  'Copied!': 'Đã sao chép!',
  'Word Studio 100%': 'Word Studio 100%',
  'Microsoft Word Studio': 'Microsoft Word Studio',

  // ============================================================================
  // 4. DASHBOARD (`/admin/dashboard`)
  // ============================================================================
  'Operational Overview': 'Tổng quan Vận hành Hệ thống',
  'Enterprise analytics, coupon verification health, and referral telemetry.': 'Phân tích hiệu suất toàn diện, tình trạng mã giảm giá và số liệu chuyển hướng.',
  'Executive Operations Center': 'Trung tâm Điều hành Hệ thống',
  'Real-time affiliate performance, editorial publishing velocity, and ProCMS telemetry.': 'Hiệu suất tiếp thị liên kết thời gian thực, tốc độ xuất bản bài viết và số liệu hệ thống.',
  'Add Merchant': 'Thêm Thương hiệu',
  'New Coupon': 'Thêm Mã Giảm Giá',
  'Active Stores Directory': 'Thương hiệu Đang hoạt động',
  'Active Coupons & Deals': 'Mã giảm giá & Ưu đãi',
  'Live in CMS': 'Đang hiển thị trên CMS',
  'Recorded Store Clicks': 'Tổng Lượt Click Thương hiệu',
  'Published Articles': 'Bài viết Đã xuất bản',
  'Affiliate Outbound Referrals & Growth': 'Biểu đồ Lượt Click & Tăng trưởng Affiliate',
  'Daily referral clicks and conversion trends across all stores': 'Xu hướng lượt click chuyển hướng hàng ngày trên toàn bộ thương hiệu',
  'Referral Clicks': 'Lượt click chuyển hướng',
  'Network Distribution': 'Phân bổ Mạng lưới Affiliate',
  'Share of traffic by affiliate partner network': 'Tỷ trọng lưu lượng theo mạng lưới đối tác tiếp thị liên kết',
  'Direct Redirect: HTTP 307': 'Chuyển hướng trực tiếp: HTTP 307',
  'Anti-Bot Active': 'Đã bật Chống Bot',
  'Recent Administrative Actions': 'Hoạt động Quản trị Gần đây',
  'View Activity Audit →': 'Xem Nhật ký Kiểm toán →',
  'View Activity Audit': 'Xem Nhật ký Kiểm toán',
  'Infrastructure Telemetry': 'Trạng thái Hạ tầng Hệ thống',
  'Database Engine': 'Hệ quản trị Cơ sở dữ liệu',
  'Operational': 'Hoạt động tốt',
  'Authentication': 'Xác thực Bảo mật',
  'Secured': 'Đã bảo mật',
  'SEO IndexNow': 'Chỉ mục SEO IndexNow',
  'Standby': 'Sẵn sàng',
  '7 Days': '7 ngày',
  '30 Days': '30 ngày',
  '90 Days': '90 ngày',
  'New Article': 'Viết bài mới',
  'Published Reviews': 'Bài đánh giá đã đăng',
  'Active Stores': 'Thương hiệu hoạt động',
  'Tracked Outbound Clicks': 'Lượt click Affiliate',
  'Click & Traffic Velocity': 'Biểu đồ Lưu lượng & Lượt Click',
  'Pageviews': 'Lượt xem trang',
  'Affiliate Clicks': 'Lượt click Affiliate',
  'By store count': 'Theo số lượng hãng',
  'Top Performing Stores': 'Thương hiệu Hiệu suất Cao',
  'View All Stores': 'Xem tất cả hãng',
  'Recent Audit Trail': 'Nhật ký Hoạt động Gần đây',
  'Full Audit Log': 'Xem toàn bộ nhật ký',
  'Quick Operations': 'Thao tác Nhanh',

  // ============================================================================
  // 5. STORES DIRECTORY & STORE FORM (`/admin/stores`, `StoreForm.tsx`)
  // ============================================================================
  'Merchant Stores Directory': 'Danh bạ Thương hiệu Đối tác',
  'Partner Stores Directory': 'Danh bạ Thương hiệu Đối tác',
  'Manage merchant brand profiles, logos, and discount coupons.': 'Quản lý hồ sơ thương hiệu, logo và mã giảm giá.',
  'Manage merchant brand profiles, logos, and verified discount coupons.': 'Quản lý hồ sơ thương hiệu, logo và mã giảm giá đã kiểm duyệt.',
  'Add New Store': 'Thêm Thương hiệu Mới',
  'Add Store': 'Thêm Thương hiệu',
  'Create New Partner Store': 'Tạo Thương hiệu Đối tác Mới',
  'Configure brand identity, referral links, and promotional metrics.': 'Cấu hình nhận diện thương hiệu, liên kết giới thiệu và chỉ số khuyến mãi.',
  'Save Store': 'Lưu Thương hiệu',
  'Publish Store': 'Xuất bản Thương hiệu',
  'Brand Identity & Links': 'Nhận diện Thương hiệu & Liên kết',
  'Store Name *': 'Tên Thương hiệu *',
  'URL Slug *': 'Đường dẫn tĩnh (Slug) *',
  'Website Domain *': 'Tên miền Website *',
  'Category *': 'Chuyên mục *',
  'Direct Affiliate Destination URL *': 'Đường dẫn đích Affiliate (Tracking URL) *',
  'Store Brand Logo & Cover Banner': 'Logo Thương hiệu & Ảnh Bìa (Banner)',
  'Store Logo (Square)': 'Logo Thương hiệu (Vuông)',
  'Upload or select a square brand logo from the Media Library (requires tags).': 'Tải lên hoặc chọn logo vuông từ Thư viện Media (bắt buộc gắn thẻ tag).',
  'Store Cover Banner (Optional)': 'Ảnh bìa Thương hiệu (Tùy chọn)',
  'Wide cover banner displayed at the top of the store detail page.': 'Ảnh bìa ngang hiển thị ở đầu trang chi tiết thương hiệu.',
  'Short Store Summary': 'Tóm tắt Ngắn gọn về Thương hiệu',
  'Displayed under the store name in the left sidebar of the client store page (clamped to 2–3 lines).': 'Hiển thị dưới tên thương hiệu ở cột trái trang cửa hàng (tối đa 2–3 dòng).',
  'Short Summary (2–3 sentences)': 'Mô tả ngắn (2–3 câu)',
  '💡 Tip: Enter 2–3 concise sentences so shoppers quickly grasp the brand highlights. Clamped to 3 lines on the client store page.': '💡 Mẹo: Nhập 2–3 câu ngắn gọn nêu bật ưu điểm của hãng. Hiển thị tối đa 3 dòng trên trang khách.',
  'Status & Visibility': 'Trạng thái & Hiển thị',
  'Active Status': 'Trạng thái Hoạt động',
  'Publicly visible on website': 'Hiển thị công khai trên website',
  'Featured Store': 'Thương hiệu Nổi bật',
  'Pin to top store directory': 'Ghim lên đầu danh bạ thương hiệu',
  'Affiliate Configuration': 'Cấu hình Tiếp thị Liên kết (Affiliate)',
  'Direct Merchant': 'Đối tác Trực tiếp (Direct)',
  'Max Discount Display': 'Mức giảm Tối đa Hiển thị',
  'Rating Score (1.0 - 5.0)': 'Điểm Đánh giá (1.0 - 5.0)',
  'Live Card Preview': 'Xem trước Thẻ Thương hiệu',
  'Store Name Preview': 'Xem trước Tên Thương hiệu',
  'Editorial Overview & Description': 'Bài giới thiệu & Đánh giá Thương hiệu',
  'Compose the brand overview and promo code redemption guide in Word Studio (100% Full-Width Canvas)': 'Soạn thảo bài giới thiệu thương hiệu và hướng dẫn nhập mã giảm giá trong Word Studio (Toàn màn hình 100%)',
  'Popular Searches Pills': 'Từ khóa Tìm kiếm Phổ biến (SEO Pills)',
  'Quick-search keyword pills displayed above the store review section for SEO and shopper convenience.': 'Các thẻ từ khóa tìm kiếm nhanh hiển thị trên trang thương hiệu giúp tối ưu SEO.',
  'Search Keywords (Comma- or newline-separated)': 'Danh sách Từ khóa (Phân cách bằng dấu phẩy hoặc xuống dòng)',
  'Tag Pills Preview:': 'Xem trước Thẻ từ khóa:',
  'Store FAQs & Schema Q&A': 'Câu hỏi Thường gặp (FAQ & Schema Q&A)',
  'Configure frequently asked questions and answers displayed at the bottom of the store page.': 'Cấu hình danh sách câu hỏi và trả lời thường gặp hiển thị ở cuối trang thương hiệu.',
  'Add FAQ': 'Thêm FAQ',
  'No custom FAQs added for this store yet.': 'Chưa có câu hỏi FAQ tùy chỉnh nào cho thương hiệu này.',
  'The store page automatically displays 5 default FAQs (how to redeem codes, return policy, coupon stacking, free shipping). Click below to add custom questions.': 'Trang thương hiệu tự động hiển thị 5 câu hỏi FAQ mặc định. Nhấn nút bên dưới để thêm câu hỏi riêng.',
  'Add First Question': 'Thêm Câu hỏi Đầu tiên',
  'Question *': 'Câu hỏi *',
  'Answer *': 'Câu trả lời *',
  'Add Another Question': 'Thêm Câu hỏi Khác',
  'Remove FAQ': 'Xóa câu hỏi này',
  'Client Store Landing Page Preview': 'Xem trước Trang Thương hiệu (Client)',
  'All Categories': 'Tất cả chuyên mục',
  'All Networks': 'Tất cả mạng lưới',
  'All Statuses': 'Tất cả trạng thái',
  'Active Only': 'Chỉ đang hoạt động',
  'Inactive Only': 'Chỉ ngừng hoạt động',
  'Featured Directory Only': 'Chỉ thương hiệu nổi bật',
  'Featured Only': 'Chỉ hãng nổi bật',
  'Sort: Name (A to Z)': 'Sắp xếp: Tên (A đến Z)',
  'Sort: Name (A–Z)': 'Sắp xếp: Tên (A–Z)',
  'Sort: Highest Rating': 'Sắp xếp: Điểm đánh giá cao nhất',
  'Sort: Most Coupons': 'Sắp xếp: Nhiều mã giảm giá nhất',
  'Sort: Highest Traffic / Clicks': 'Sắp xếp: Nhiều lượt click nhất',
  'Sort: Highest Clicks': 'Sắp xếp: Nhiều lượt click nhất',
  'Network:': 'Mạng lưới:',
  'All Stores': 'Tất cả hãng',
  'Store / Brand': 'Thương hiệu',
  'Merchant Brand': 'Thương hiệu',
  'Category': 'Chuyên mục',
  'Network': 'Mạng lưới',
  'Offers': 'Ưu đãi',
  'Coupons / Offers': 'Mã giảm giá / Ưu đãi',
  'Rating': 'Đánh giá',
  'Clicks': 'Lượt click',
  'Traffic': 'Lượt truy cập',
  'Status': 'Trạng thái',
  'Actions': 'Thao tác',
  'Active': 'Hoạt động',
  'Paused': 'Tạm dừng',
  'Inactive': 'Ngừng hoạt động',
  'Featured': 'Nổi bật',
  'No merchant stores match your current filters.': 'Không có thương hiệu nào khớp với bộ lọc hiện tại.',

  // ============================================================================
  // 6. OFFERS PAGE & OFFER FORM (`/admin/offers`, `OfferForm.tsx`)
  // ============================================================================
  'Coupons, Promo Codes & Deals': 'Mã Giảm Giá, Voucher & Ưu Đãi',
  'Manage discount vouchers, promo codes, and merchant affiliate offers.': 'Quản lý mã giảm giá, voucher khuyến mãi và ưu đãi tiếp thị liên kết.',
  'Create Offer': 'Tạo Ưu đãi',
  'Create First Offer': 'Tạo Ưu đãi Đầu tiên',
  'Manage in Offers': 'Quản lý trong mục Ưu đãi',
  'Create New Promotional Offer': 'Tạo Ưu đãi Khuyến mãi Mới',
  'Configure discount voucher codes, merchant affiliate URLs, and offer visibility.': 'Cấu hình mã giảm giá, đường dẫn tiếp thị liên kết và trạng thái hiển thị.',
  'Save Offer': 'Lưu Ưu đãi',
  'Publish Offer': 'Xuất bản Ưu đãi',
  'All Merchant Stores': 'Tất cả thương hiệu',
  'Sort: Newly Created': 'Sắp xếp: Mới tạo gần đây',
  'Sort: Most Used & Redeemed': 'Sắp xếp: Dùng nhiều nhất',
  'Sort: Highest Discount': 'Sắp xếp: Giảm giá cao nhất',
  'Sort: Title (A to Z)': 'Sắp xếp: Tiêu đề (A đến Z)',
  'Type:': 'Loại:',
  'All Offers': 'Tất cả ưu đãi',
  'Coupons (Code)': 'Mã giảm giá (Code)',
  'Deals (Direct Link)': 'Khuyến mãi (Link trực tiếp)',
  '★ Exclusive Only': '★ Chỉ ưu đãi Độc quyền',
  '★ Exclusive': '★ Độc quyền',
  'Direct Deal': 'Deal Trực tiếp',
  'Promo Code': 'Mã Giảm Giá',
  'Image': 'Hình ảnh',
  'Store & Offer': 'Thương hiệu & Ưu đãi',
  'Voucher Code': 'Mã Voucher',
  'Discount': 'Mức giảm',
  'Uses': 'Lượt dùng',
  'No code (Auto-apply)': 'Không cần mã (Tự động áp dụng)',
  'No code needed': 'Không cần nhập mã',
  'Offer Information': 'Thông tin Ưu đãi',
  'Merchant Store *': 'Thương hiệu *',
  'Offer Type *': 'Loại Ưu đãi *',
  'Coupon Code (Requires promo code)': 'Mã giảm giá (Cần nhập mã khi thanh toán)',
  'Direct Deal (Auto-applied at checkout)': 'Khuyến mãi trực tiếp (Tự động giảm trên web)',
  'Offer Title *': 'Tiêu đề Ưu đãi *',
  'Coupon Promo Code *': 'Mã Code Giảm Giá *',
  'Discount & Destination URL': 'Mức giảm & Đường dẫn Đích',
  'Discount Amount *': 'Giá trị giảm *',
  'Discount Unit': 'Đơn vị giảm',
  '% Percentage Off': '% Phần trăm giảm',
  '$ Fixed USD Off': '$ Số tiền cố định (USD)',
  'Destination URL (Tracking Link) *': 'Đường dẫn đích (Link Affiliate) *',
  'Terms & Exclusions': 'Điều khoản & Điều kiện áp dụng',
  'Offer Status': 'Trạng thái Ưu đãi',
  'Exclusive Code': 'Ưu đãi Độc quyền',
  'Exclusive HeyGoodly partner deal': 'Ưu đãi độc quyền dành riêng cho đối tác HeyGoodly',
  'Offer Active': 'Kích hoạt hiển thị',
  'Display in store coupon list': 'Hiển thị trên trang mã giảm giá của hãng',
  'Product / Offer Image': 'Hình ảnh Sản phẩm / Ưu đãi',
  'Promotional Image / Product Photo': 'Ảnh Khuyến mãi / Ảnh Sản phẩm',
  'Upload product photo or choose from Media Library (must include tags).': 'Tải ảnh sản phẩm lên hoặc chọn từ Thư viện Media (bắt buộc có tag).',
  'Customer Voucher Preview': 'Xem trước Thẻ Ưu đãi',
  'Special discount offer on selected products': 'Ưu đãi giảm giá đặc biệt cho các sản phẩm chọn lọc',
  'Get Deal →': 'Nhận Ưu đãi →',
  'No promotional offers match your current filters.': 'Không có ưu đãi nào khớp với bộ lọc hiện tại.',

  // ============================================================================
  // 7. ARTICLES & REVIEWS + POST FORM (`/admin/posts`, `PostForm.tsx`)
  // ============================================================================
  'Editorial Articles & Reviews': 'Bài viết & Đánh giá Chuyên sâu',
  'Articles & Editorial Reviews': 'Bài viết & Đánh giá Chuyên sâu',
  'Author and publish independent product tests, buying guides, and breaking editorial dispatches.': 'Biên soạn và xuất bản các bài đánh giá sản phẩm độc lập, cẩm nang mua sắm và tin tức chuyên sâu.',
  'Write New Article': 'Viết Bài Mới',
  'Write Article': 'Viết bài mới',
  'Write New Article & Review': 'Viết Bài Đánh Giá & Tin Tức Mới',
  'Craft in-depth product reviews, buyer guides, and industry news with live preview.': 'Soạn thảo bài đánh giá sản phẩm chuyên sâu, cẩm nang mua sắm và tin tức kèm chế độ xem trước trực tiếp.',
  'Create New Article': 'Tạo Bài viết Mới',
  'Publish Article': 'Xuất bản Bài viết',
  'Schedule Release': 'Lên lịch Xuất bản',
  'Save Draft': 'Lưu Bản nháp',
  'Save Article': 'Lưu Bài viết',
  'Headline & Summary': 'Tiêu đề & Tóm tắt Bài viết',
  'Headline / Title *': 'Tiêu đề Bài viết *',
  'Article URL Slug *': 'Đường dẫn tĩnh (Slug) *',
  'Summary / Lead Excerpt *': 'Tóm tắt / Đoạn mở đầu (Sapo) *',
  'Publishing & Scheduled Release': 'Xuất bản & Hẹn giờ Đăng bài',
  'Control article visibility, schedule publication time, and placement': 'Kiểm soát trạng thái hiển thị, hẹn giờ xuất bản tự động và vị trí nổi bật',
  'Publication Mode': 'Chế độ Xuất bản',
  'Publish Live': 'Đăng ngay',
  'Live immediately': 'Hiển thị công khai ngay',
  'Schedule': 'Hẹn giờ',
  'Set time & date': 'Chọn ngày & giờ đăng',
  'Internal review': 'Lưu nội bộ để duyệt',
  'Scheduled Publish Time *': 'Thời gian Hẹn giờ Đăng *',
  'Quick Presets': 'Chọn nhanh Thời gian',
  '+1 Hour': '+1 Giờ tới',
  '+3 Hours': '+3 Giờ tới',
  'Tomorrow Morning (09:00)': 'Sáng mai (09:00)',
  'Tomorrow Evening (20:00)': 'Tối mai (20:00)',
  '💡 This article will be automatically published to the homepage and category pages at the scheduled time.': '💡 Bài viết này sẽ tự động xuất bản lên trang chủ và chuyên mục đúng vào thời điểm đã hẹn.',
  'Public Display Date': 'Ngày hiển thị công khai',
  'Default: Today': 'Mặc định: Hôm nay',
  'Feature on Homepage Hero / Spotlight': 'Ghim nổi bật trên Trang chủ (Hero / Spotlight)',
  'Article Body Content': 'Nội dung Chi tiết Bài viết',
  'Microsoft Word Studio Editor • Full support for Font Family, Font Size, Data Tables, Alignment, A4 Paper View & Affiliate Blocks': 'Trình soạn thảo Microsoft Word Studio • Hỗ trợ đầy đủ Phông chữ, Cỡ chữ, Bảng biểu, Căn lề, Khổ giấy A4 & Khối Affiliate',
  'Category & Media': 'Chuyên mục & Ảnh đại diện',
  'Editorial Category *': 'Chuyên mục Bài viết *',
  'Featured Cover Image': 'Ảnh bìa Đại diện (Cover Image)',
  'Author & Benchmarks': 'Tác giả & Chỉ số Đánh giá',
  'Author Name': 'Tên Tác giả',
  'Author Role / Beat': 'Chức danh / Chuyên trách',
  'Lab Score (0 - 5.0)': 'Điểm Đánh giá Lab (0 - 5.0)',
  'Read Time': 'Thời lượng đọc',
  'Tags (Comma-separated)': 'Thẻ Tags (Phân cách bằng dấu phẩy)',
  'Right Sidebar & Affiliate Store Configuration': 'Cấu hình Thanh bên Phải (Right Sidebar) & Thương hiệu Affiliate',
  'Configure the partner store, active promo codes, related reviews, and editorial guarantee displayed in the article right sidebar': 'Cấu hình thương hiệu đối tác, mã giảm giá đang hoạt động, bài đánh giá liên quan và hộp cam kết hiển thị ở cột phải bài viết',
  'Right Sidebar Config': 'Cấu hình Cột phải',
  'Target Partner Store': 'Thương hiệu Đối tác Đích',
  '✨ Auto-detect from title / slug': '✨ Tự động nhận diện từ tiêu đề / slug',
  'Store Display Name (Optional Override)': 'Tên Hiển thị Thương hiệu (Tùy chọn ghi đè)',
  'CTA Button Text': 'Nội dung Nút Kêu gọi (CTA Button)',
  'Short Description Under Store Name': 'Mô tả Ngắn dưới Tên Thương hiệu',
  'Right Sidebar Widget Visibility': 'Hiển thị các Khối Tiện ích (Widgets) ở Cột phải',
  '1. Brand Deals Card': '1. Thẻ Thương hiệu & Ưu đãi',
  'Store logo, rating stars, summary, and promo code CTA button.': 'Hiển thị logo hãng, điểm sao, mô tả ngắn và nút lấy mã giảm giá.',
  '2. Active Promo Codes': '2. Danh sách Mã giảm giá Đang mở',
  'Displays up to 3 active coupons for the selected store.': 'Hiển thị tối đa 3 mã giảm giá đang hoạt động của thương hiệu được chọn.',
  '3. Related Lab Reviews': '3. Bài Đánh giá Liên quan',
  'Recommends related reviews in the same category with thumbnails.': 'Gợi ý các bài đánh giá cùng chuyên mục kèm ảnh thu nhỏ.',
  '4. Testing Guarantee & Tags': '4. Cam kết Đánh giá Độc lập & Tags',
  'Independent testing guarantee box with #tag pills.': 'Hộp cam kết kiểm nghiệm độc lập kèm danh sách thẻ #tag.',
  'Guarantee Box Title': 'Tiêu đề Hộp Cam kết',
  'Guarantee Description': 'Nội dung Mô tả Cam kết',
  'Right Sidebar Preview': 'Xem trước Cột Phải',
  'Live Sync': 'Đồng bộ Trực tiếp',
  'Published Stories': 'Bài đã xuất bản',
  'Scheduled Releases': 'Bài hẹn giờ đăng',
  'Pending Drafts': 'Bản nháp đang chờ',
  'Total Reader Views': 'Tổng lượt đọc',
  'All Editorial Categories': 'Tất cả chuyên mục bài viết',
  'All Publishing Statuses': 'Tất cả trạng thái xuất bản',
  'Published Only': 'Chỉ bài đã đăng',
  'Scheduled Only': 'Chỉ bài hẹn giờ',
  'Drafts Only': 'Chỉ bản nháp',
  'Sort: Highest Reader Views': 'Sắp xếp: Lượt xem cao nhất',
  'Published': 'Đã xuất bản',
  'PUBLISHED': 'ĐÃ XUẤT BẢN',
  'Scheduled': 'Hẹn giờ',
  'SCHEDULED': 'HẸN GIỜ',
  'Draft': 'Bản nháp',
  'DRAFT': 'BẢN NHÁP',
  'Article / Headline': 'Tiêu đề Bài viết',
  'Author': 'Tác giả',
  'Brand Store': 'Thương hiệu gắn kèm',
  'Views': 'Lượt xem',
  'Updated': 'Cập nhật',
  'No editorial articles match your current filters.': 'Không có bài viết nào khớp với bộ lọc hiện tại.',

  // ============================================================================
  // 8. CATEGORIES & CATEGORY FORM (`/admin/categories`, `CategoryForm.tsx`)
  // ============================================================================
  'Editorial Categories Management': 'Quản lý Chuyên mục Nội dung',
  'Editorial Categories': 'Chuyên mục Nội dung',
  'Configure editorial taxonomy matching client navigation bars: Tech, Business, Entertainment, US Politics, Reviews, and Lifestyle.': 'Cấu hình phân loại chuyên mục đồng bộ với thanh điều hướng trang chủ.',
  'Create New Editorial Category': 'Tạo Chuyên mục Nội dung Mới',
  'Configure category taxonomy, navigation order, and public URL routing.': 'Cấu hình phân loại chuyên mục, thứ tự hiển thị trên menu và đường dẫn URL công khai.',
  'Add Category': 'Thêm Chuyên mục',
  'Create Category': 'Tạo Chuyên mục',
  'Save Category': 'Lưu Chuyên mục',
  'Category Details': 'Thông tin Chi tiết Chuyên mục',
  'Category Name *': 'Tên Chuyên mục *',
  'Navigation Order *': 'Thứ tự Hiển thị trên Menu *',
  'Category Description *': 'Mô tả Chuyên mục *',
  'Visibility & Metrics': 'Trạng thái Hiển thị & Thống kê',
  'Show in Navigation': 'Hiển thị trên Thanh điều hướng',
  'Display on client top nav bar': 'Hiển thị trên menu chính của trang chủ',
  'Published Articles Count': 'Số lượng Bài viết Đã xuất bản',
  'Order': 'Thứ tự',
  'Category Name': 'Tên Chuyên mục',
  'Public URL': 'Đường dẫn Công khai',
  'Articles': 'Bài viết',
  'Active in Nav': 'Hiển thị trên Menu',
  'Inactive / Hidden': 'Đang ẩn',
  'Sort: Navigation Order': 'Sắp xếp: Thứ tự hiển thị',
  'Sort: Most Published Articles': 'Sắp xếp: Nhiều bài viết nhất',
  'No categories match the active filters.': 'Không có chuyên mục nào khớp với bộ lọc.',

  // ============================================================================
  // 9. MEDIA LIBRARY (`/admin/media`)
  // ============================================================================
  'Media Library & Asset Management': 'Thư viện Media & Quản lý Tài nguyên',
  'Media Library & Digital Assets': 'Thư viện Media & Tài nguyên số',
  'Centralized image repository. Mandatory tag indexing is enforced on upload for instant search and reuse.': 'Kho lưu trữ hình ảnh tập trung. Bắt buộc gắn thẻ (tag) khi tải lên để tìm kiếm và tái sử dụng nhanh chóng.',
  'Upload Image (Tag Required)': 'Tải ảnh lên (Bắt buộc gắn Tag)',
  'Upload Media': 'Tải ảnh lên',
  'Open Drag & Drop Upload Zone': 'Mở khung Kéo & Thả tải ảnh nhanh',
  'Hide Drag & Drop Upload Zone': 'Đóng khung Kéo & Thả tải ảnh',
  'Upload & Optimize New Image': 'Tải lên & Tối ưu Hình ảnh Mới',
  'Automatically converts to optimized WebP. You will be prompted to add at least one search tag.': 'Tự động chuyển đổi sang chuẩn WebP tối ưu. Bạn sẽ được yêu cầu gắn ít nhất 1 thẻ tìm kiếm.',
  'Target Folder:': 'Thư mục lưu:',
  'Promotional Banners': 'Banner Khuyến mãi',
  'Logos & Icons': 'Logo & Biểu tượng',
  'Click to select an image or drag and drop files here': 'Nhấn để chọn ảnh hoặc kéo thả tệp vào đây',
  'PNG, JPG, WEBP, SVG up to 10MB': 'PNG, JPG, WEBP, SVG tối đa 10MB',
  'Tags:': 'Thẻ (Tags):',
  'All Assets': 'Tất cả tài nguyên',
  'Stores': 'Cửa hàng',
  'Banners': 'Biểu ngữ',
  'Icons': 'Biểu tượng',
  'All tags': 'Tất cả thẻ',
  'Search by file name, tag (#review, #apple, #tech)...': 'Tìm theo tên tệp, thẻ (#review, #apple, #tech)...',
  'All Formats': 'Tất cả định dạng',
  'Newest Uploaded': 'Mới tải lên nhất',
  'Largest Size': 'Dung lượng lớn nhất',
  'File Name (A → Z)': 'Tên tệp (A → Z)',
  'Grid View': 'Dạng lưới',
  'Table View': 'Dạng bảng',
  'No matching media files found': 'Không tìm thấy tệp media phù hợp',
  'Try changing your search query or clearing tag filters.': 'Thử thay đổi từ khóa tìm kiếm hoặc xóa bộ lọc thẻ.',
  'Optimized': 'Đã tối ưu',
  'Untagged': 'Chưa gắn thẻ',
  'View Details & Tags': 'Xem chi tiết & Thẻ',
  'Copied image URL to clipboard': 'Đã sao chép liên kết ảnh vào bộ nhớ tạm',
  'Delete image': 'Xóa ảnh',
  'Delete file': 'Xóa tệp',
  'Delete Media Asset': 'Xóa tệp Media',
  'Are you sure you want to delete this image permanently? This action cannot be undone.': 'Bạn có chắc chắn muốn xóa vĩnh viễn hình ảnh này? Thao tác này không thể hoàn tác.',
  'Delete Image': 'Xóa ảnh',
  'Image deleted from media library': 'Đã xóa ảnh khỏi thư viện media',
  'Failed to delete media asset.': 'Không thể xóa tệp media.',
  'Please add at least 1 tag to categorize and index this image!': 'Vui lòng thêm ít nhất 1 thẻ (tag) để phân loại và lập chỉ mục cho ảnh này!',
  'Image uploaded and saved to PostgreSQL library!': 'Hình ảnh đã được tải lên và lưu vào thư viện!',
  'Failed to upload image.': 'Không thể tải lên hình ảnh.',
  'Failed to update tags.': 'Không thể cập nhật thẻ.',
  'Failed to remove tag.': 'Không thể xóa thẻ.',
  'File Name': 'Tên tệp',
  'Search Tags': 'Thẻ tìm kiếm',
  'Folder': 'Thư mục',
  'Dimensions': 'Kích thước',
  'Size': 'Dung lượng',
  'Format': 'Định dạng',
  'Uploaded': 'Ngày tải lên',
  'Copy URL': 'Sao chép URL',
  'View Details & Manage Tags': 'Xem chi tiết & Quản lý thẻ',
  'Tag Uploaded Image': 'Gắn thẻ hình ảnh tải lên',
  'Tags are required for fast indexing and reuse across the CMS.': 'Bắt buộc gắn thẻ để lập chỉ mục tìm kiếm và tái sử dụng nhanh chóng trong CMS.',
  'Folder:': 'Thư mục:',
  'Articles (articles)': 'Bài viết (articles)',
  'Stores (stores)': 'Cửa hàng (stores)',
  'Banners (banners)': 'Biểu ngữ (banners)',
  'Icons / Logos (icons)': 'Biểu tượng / Logo (icons)',
  'Classification Tags (Minimum 1 required)': 'Thẻ phân loại (Bắt buộc ít nhất 1 thẻ)',
  'Type a tag and press Enter (e.g. review, tech, m3...)': 'Nhập thẻ và nhấn Enter (ví dụ: review, tech, m3...)',
  'Tags enable instant filtering and search in the Media Library.': 'Thẻ giúp lọc và tìm kiếm tức thì trong Thư viện Media.',
  'Optimizing & saving...': 'Đang tối ưu & lưu...',
  'Complete Upload & Save': 'Hoàn tất tải lên & Lưu',
  'Manage Search Tags': 'Quản lý thẻ tìm kiếm',
  'Click "x" to remove or type a new tag': 'Nhấn "x" để xóa hoặc nhập thẻ mới',
  'No tags assigned yet': 'Chưa có thẻ nào được gán',
  'Enter a new tag for this image...': 'Nhập thẻ mới cho hình ảnh này...',
  '+ Add Tag': '+ Thêm thẻ',
  'Suggested tags (click to quick-add):': 'Thẻ gợi ý (nhấn để thêm nhanh):',
  'File Size': 'Dung lượng tệp',
  'Public / CDN URL': 'Liên kết CDN / Công khai',
  'Copy Link': 'Sao chép liên kết',
  'Open Original': 'Mở ảnh gốc',
  'Category Tags (Required)': 'Thẻ danh mục (Bắt buộc)',
  'Added:': 'Đã thêm:',
  'Type a tag and press Enter or comma (e.g., review, tech, m3...)': 'Nhập thẻ và nhấn Enter hoặc dấu phẩy (vd: review, tech, m3...)',
  'Add Tag': 'Thêm thẻ',
  'No tags yet:': 'Chưa có thẻ nào:',
  'Please enter or select at least 1 tag below to categorize this image.': 'Vui lòng nhập hoặc chọn ít nhất 1 thẻ dưới đây để phân loại hình ảnh này.',
  'Popular tag suggestions (click to quick-add):': 'Gợi ý thẻ phổ biến (nhấn để thêm nhanh):',
  'Adding tags helps images remain easily searchable and organized in the library.': 'Gắn thẻ giúp hình ảnh dễ dàng tìm kiếm và sắp xếp ngăn nắp trong thư viện.',

  // ============================================================================
  // 10. NAVIGATION MENUS & MENU FORM (`/admin/menus`, `MenuForm.tsx`)
  // ============================================================================
  'Navigation Menus Manager': 'Quản lý Menu Điều hướng',
  'Configure primary header links, footer sitemaps, category drop-downs, and custom affiliate routes.': 'Cấu hình liên kết thanh điều hướng chính, menu chân trang, danh mục thả xuống và đường dẫn tùy chỉnh.',
  'Add Navigation Menu Item': 'Thêm Mục Menu Điều Hướng Mới',
  'Configure link destination, navigation placement, and display order.': 'Cấu hình đường dẫn đích, vị trí hiển thị trên menu và thứ tự sắp xếp.',
  'Add Menu Item': 'Thêm mục Menu',
  'Save Menu Item': 'Lưu mục Menu',
  'Menu Item Details': 'Chi tiết Mục Menu',
  'Menu Label *': 'Nhãn Hiển thị trên Menu *',
  'Navigation Placement *': 'Vị trí Hiển thị *',
  'Header Main Navigation': 'Thanh Điều hướng Chính (Header)',
  'Footer Sitemap Links': 'Liên kết Chân trang (Footer)',
  'Destination Type *': 'Loại Đích đến *',
  'Editorial Category': 'Chuyên mục Bài viết',
  'Display Order *': 'Thứ tự Hiển thị *',
  'Target Category Slug *': 'Đường dẫn (Slug) Chuyên mục Đích *',
  'Target Store Slug *': 'Đường dẫn (Slug) Thương hiệu Đích *',
  'Target Page Route *': 'Đường dẫn Trang tĩnh Đích *',
  'Target URL *': 'Đường dẫn URL Đích *',
  'Status & Preview': 'Trạng thái & Xem trước Đường dẫn',
  'Active in Navigation': 'Kích hoạt trên Menu',
  'Visible on public website': 'Hiển thị công khai trên website',
  'Resolved URL Preview': 'Đường dẫn URL Thực tế',
  'Menu Label': 'Nhãn Menu',
  'Placement': 'Vị trí hiển thị',
  'Destination Type': 'Loại đích đến',
  'Target Destination': 'Đường dẫn đích',
  'All Destination Types': 'Tất cả loại đích đến',
  'Custom External URL': 'Đường dẫn tùy chỉnh (URL)',
  'Static Page': 'Trang tĩnh',
  'Merchant Store': 'Thương hiệu đối tác',
  'Order (1 → 99)': 'Thứ tự (1 → 99)',
  'Order (99 → 1)': 'Thứ tự (99 → 1)',
  'Label (A → Z)': 'Tên nhãn (A → Z)',
  'Label (Z → A)': 'Tên nhãn (Z → A)',

  // ============================================================================
  // 11. STATIC PAGES & PAGE FORM (`/admin/pages`, `PageForm.tsx`)
  // ============================================================================
  'Static Pages & Legal Compliance': 'Trang Tĩnh & Pháp Lý Tuân Thủ',
  'Manage legal disclosures, affiliate compliance statements, terms of service, and editorial guidelines.': 'Quản lý tuyên bố miễn trừ trách nhiệm tiếp thị liên kết, điều khoản dịch vụ, chính sách bảo mật và nguyên tắc biên tập.',
  'Create Static / Policy Page': 'Tạo Trang Tĩnh / Chính Sách Mới',
  'Manage legal policies, affiliate disclosures, editorial standards, and custom pages.': 'Quản lý trang chính sách pháp lý, tuyên bố affiliate, tiêu chuẩn biên tập và trang tùy chỉnh.',
  'Create Static Page': 'Tạo Trang Tĩnh Mới',
  'Create Page': 'Tạo Trang mới',
  'Save Page': 'Lưu Trang tĩnh',
  'Publish Page': 'Xuất bản Trang tĩnh',
  'Page Identity & Route': 'Định danh Trang & Đường dẫn URL',
  'Page Title *': 'Tiêu đề Trang *',
  'Public Route Preview': 'Xem trước Đường dẫn Công khai',
  'Summary / Subtitle *': 'Tóm tắt / Tiêu đề phụ *',
  'Publishing & Navigation': 'Xuất bản & Thứ tự Điều hướng',
  'Published Status': 'Trạng thái Xuất bản',
  'Publicly accessible via URL': 'Cho phép truy cập công khai qua URL',
  'Navigation Sort Order': 'Thứ tự Sắp xếp trên Menu',
  'SEO & Meta Tags': 'Cấu hình SEO & Thẻ Meta',
  'Meta Title (50–60 chars)': 'Tiêu đề SEO (Meta Title • 50–60 ký tự)',
  'Meta Description (150–160 chars)': 'Mô tả SEO (Meta Description • 150–160 ký tự)',
  'Page Body Content (Word Studio)': 'Nội dung Chi tiết Trang (Word Studio)',
  'Compose full legal disclosures, editorial policies, or landing page content with live formatting': 'Soạn thảo toàn bộ nội dung chính sách pháp lý, quy chuẩn biên tập hoặc trang giới thiệu với định dạng trực quan',
  'Client Static Page Preview': 'Xem trước Trang Tĩnh (Client)',
  'Page Title': 'Tiêu đề Trang',
  'Live URL': 'Đường dẫn Trực tiếp',
  'Last Modified': 'Cập nhật Lần cuối',
  'Status: All': 'Trạng thái: Tất cả',
  'Status: Published Only': 'Trạng thái: Đã xuất bản',
  'Status: Drafts Only': 'Trạng thái: Bản nháp',
  'Navigation Order (1 → 99)': 'Thứ tự điều hướng (1 → 99)',
  'Navigation Order (99 → 1)': 'Thứ tự điều hướng (99 → 1)',
  'Page Title (A → Z)': 'Tiêu đề trang (A → Z)',
  'No static pages found. Try adjusting your keyword search or status filter.': 'Không tìm thấy trang tĩnh nào khớp với bộ lọc.',

  // ============================================================================
  // 12. FEEDBACK & SUBSCRIBERS (`/admin/feedback`, `/admin/subscribers`)
  // ============================================================================
  'Customer Inquiries & Feedback': 'Liên hệ & Phản hồi Khách hàng',
  'Review user coupon reports, merchant listing applications, and partnership proposals.': 'Xem xét báo cáo mã giảm giá từ độc giả, đăng ký hợp tác thương hiệu và yêu cầu hỗ trợ.',
  'Sender': 'Người gửi',
  'Message Snippet': 'Nội dung tóm tắt',
  'Date': 'Ngày gửi',
  'Unread': 'Chưa đọc',
  'Read': 'Đã đọc',
  'Mark as Read': 'Đánh dấu đã đọc',
  'Newest First': 'Mới nhất trước',
  'Oldest First': 'Cũ nhất trước',
  'Sender (A → Z)': 'Người gửi (A → Z)',
  'No customer inquiries found. Try adjusting your keyword query or clear active filters.': 'Không tìm thấy liên hệ nào từ khách hàng.',

  'Readers who signed up via the homepage Dispatch block. Configure the block content in System Settings → Newsletter.': 'Danh sách độc giả đăng ký nhận bản tin từ trang chủ. Cấu hình nội dung hộp đăng ký tại Cấu hình Hệ thống → Bản tin.',
  'Email': 'Địa chỉ Email',
  'Source': 'Nguồn đăng ký',
  'Subscribed At': 'Thời gian đăng ký',
  'Unsubscribed': 'Đã hủy đăng ký',
  'Email (A → Z)': 'Email (A → Z)',
  'Add Subscriber': 'Thêm người đăng ký',
  'No subscribers found. Signups from the homepage newsletter block will appear here.': 'Chưa có người đăng ký bản tin nào.',

  // ============================================================================
  // 13. STAFF ACCOUNTS & USER FORM (`/admin/users`, `UserForm.tsx`)
  // ============================================================================
  'Staff & Administrator Accounts': 'Tài khoản Nhân sự & Quản trị viên',
  'Staff Accounts & 2FA Security': 'Tài khoản Nhân sự & Bảo mật 2FA',
  'Manage admin users, granular RBAC privilege tiers, and RFC 6238 TOTP two-factor security status.': 'Quản lý tài khoản nhân sự, cấp bậc phân quyền RBAC và trạng thái xác thực hai lớp (2FA TOTP).',
  'Provision New Staff Account': 'Khởi Tạo Tài Khoản Nhân Sự Mới',
  'Configure staff identity, RBAC role tier, and 2FA security settings.': 'Cấu hình thông tin nhân sự, cấp bậc phân quyền RBAC và thiết lập bảo mật 2FA.',
  'Save Account': 'Lưu Tài khoản',
  'Create Account': 'Tạo Tài khoản',
  'Staff Identity': 'Thông tin Định danh Nhân sự',
  'Full Name *': 'Họ và Tên *',
  'Email Address *': 'Địa chỉ Email *',
  'Initial Password *': 'Mật khẩu Khởi tạo *',
  'Reset Password (leave blank to keep current)': 'Đặt lại Mật khẩu (Để trống nếu giữ nguyên)',
  'Role & Security': 'Vai trò RBAC & Bảo mật 2FA',
  'Assigned RBAC Role *': 'Vai trò Phân quyền RBAC *',
  'Super Administrator': 'Quản trị viên Cấp cao (Super Admin)',
  'Senior Editor': 'Biên tập viên Chính (Senior Editor)',
  'Affiliate Manager': 'Quản lý Affiliate (Affiliate Manager)',
  'Account Active': 'Kích hoạt Tài khoản',
  'Allow sign-in to backoffice': 'Cho phép đăng nhập vào hệ thống quản trị',
  '2FA TOTP Status': 'Trạng thái Bảo mật 2FA TOTP',
  'RFC 6238 Authenticator enabled': 'Đã kích hoạt xác thực qua ứng dụng Authenticator',
  'Add Staff User': 'Thêm Nhân sự Mới',
  'Add Staff Member': 'Thêm Nhân sự',
  'User': 'Nhân sự',
  'Role Tier': 'Vai trò',
  'Two-Factor Auth': 'Bảo mật 2FA',
  'Created Date': 'Ngày tạo',
  'All Roles': 'Tất cả vai trò',
  '2FA: All Security Tiers': '2FA: Tất cả trạng thái',
  '2FA: Active Only': '2FA: Đã kích hoạt',
  '2FA: Not Configured': '2FA: Chưa thiết lập',
  'Full Name (A → Z)': 'Họ tên (A → Z)',
  'Full Name (Z → A)': 'Họ tên (Z → A)',
  'Created Date (Newest)': 'Ngày tạo (Mới nhất)',

  // ============================================================================
  // 14. ROLES & RBAC MATRIX + CREATE ROLE (`/admin/roles`, `roles/create/page.tsx`)
  // ============================================================================
  'Role-Based Access Control (Dynamic RBAC)': 'Kiểm soát Truy cập theo Vai trò (RBAC Động)',
  'Roles & RBAC Permission Matrix': 'Ma trận Phân quyền & Vai trò (RBAC)',
  'Configure operational privileges for each staff role. Core system permissions are granted by default and locked across all roles.': 'Cấu hình quyền hạn chi tiết cho từng vai trò nhân sự. Các quyền cốt lõi của hệ thống được cấp mặc định và khóa bảo vệ.',
  'Create Custom Role': 'Tạo Vai trò Tùy chỉnh',
  'Create Custom RBAC Role': 'Tạo Vai Trò Phân Quyền (RBAC) Mới',
  'Define role metadata and select granular permissions. Core baseline permissions are automatically granted and locked.': 'Định nghĩa thông tin vai trò và chọn quyền hạn chi tiết. Các quyền cốt lõi được cấp tự động và khóa cố định.',
  'Create Role': 'Tạo Vai trò Mới',
  'Role Identity': 'Thông tin Định danh Vai trò',
  'Role Name *': 'Tên Vai trò *',
  'Role Slug *': 'Mã định danh (Slug) *',
  'Core Baseline Included': 'Đã bao gồm Quyền Cốt lõi Mặc định',
  'Access Admin ProCMS, Dashboard Overview, Personal Profile & 2FA, and Media Library Upload are enabled by default and locked.': 'Quyền Truy cập ProCMS, Xem Bảng điều khiển, Hồ sơ cá nhân & 2FA, và Thư viện Media được bật mặc định và khóa cố định.',
  'Permission Selection Matrix': 'Ma trận Lựa chọn Quyền hạn Chi tiết',
  'Configured Roles': 'Danh sách Vai trò',
  'Select a role to manage its permissions': 'Chọn một vai trò để cấu hình quyền hạn',
  'System': 'Hệ thống',
  'Full Superuser Authorization': 'Toàn quyền Quản trị Tối cao',
  'Default • Locked for All Roles': 'Mặc định • Khóa cố định cho mọi vai trò',
  'Always Granted (Cannot Disable)': 'Luôn được cấp (Không thể tắt)',

  // Permission Catalog Modules, Labels & Descriptions (`roles/_lib/data.ts`)
  'Core System Privileges (Mandatory)': 'Quyền Hệ thống Cốt lõi (Bắt buộc)',
  'Minimum baseline permissions granted to all roles by default and locked against modification.': 'Các quyền cơ bản tối thiểu được cấp mặc định cho mọi vai trò và được khóa để tránh tắt nhầm.',
  'Access Admin ProCMS': 'Truy cập Hệ thống Quản trị ProCMS',
  'Sign in to the admin console and access core workspace features': 'Đăng nhập vào bảng điều khiển quản trị và sử dụng các tính năng làm việc cơ bản',
  'View Dashboard Overview': 'Xem Tổng quan Bảng điều khiển',
  'View operational KPIs, performance charts, and system notifications': 'Xem chỉ số KPI vận hành, biểu đồ hiệu suất và thông báo hệ thống',
  'Personal Profile & 2FA': 'Hồ sơ Cá nhân & Bảo mật 2FA',
  'View own account profile, change password, and manage two-factor authentication': 'Xem hồ sơ cá nhân, đổi mật khẩu và quản lý xác thực hai lớp (2FA)',
  'Media Library & Image Upload': 'Thư viện Media & Tải ảnh lên',
  'Open the shared Media Library to browse and insert images while editing': 'Mở Thư viện Media dùng chung để duyệt và chèn hình ảnh khi biên tập nội dung',

  'Stores Directory Management': 'Quản lý Danh bạ Thương hiệu',
  'View Stores': 'Xem Thương hiệu',
  'Browse and inspect partner merchant profiles': 'Duyệt và xem chi tiết hồ sơ các thương hiệu đối tác',
  'Create Stores': 'Tạo Thương hiệu Mới',
  'Add new merchant brands and affiliate domain links': 'Thêm thương hiệu đối tác mới và cấu hình liên kết tên miền affiliate',
  'Update Stores': 'Cập nhật Thương hiệu',
  'Edit store logos, star ratings, and merchant descriptions': 'Chỉnh sửa logo thương hiệu, điểm đánh giá sao và bài mô tả hãng',
  'Delete Stores': 'Xóa Thương hiệu',
  'Archive or remove merchants from the store directory': 'Lưu trữ hoặc xóa thương hiệu khỏi danh bạ đối tác',
  'Clone Stores': 'Nhân bản Thương hiệu',
  'Duplicate an existing merchant configuration as a draft': 'Nhân bản nhanh cấu hình của một thương hiệu sẵn có',
  'Commission & Affiliate Intel': 'Thông tin Hoa hồng & Đối tác Affiliate',
  'View affiliate commission rates and direct manager contacts': 'Xem tỷ lệ hoa hồng tiếp thị liên kết và thông tin liên hệ quản lý đối tác',

  'Coupons & Deals Management': 'Quản lý Mã giảm giá & Ưu đãi',
  'View Offers': 'Xem Ưu đãi & Mã giảm giá',
  'Browse coupon vouchers and promotional deals': 'Duyệt danh sách mã voucher và các chương trình khuyến mãi',
  'Create Offers': 'Tạo Ưu đãi Mới',
  'Add new promo codes or promotional campaigns': 'Thêm mã giảm giá mới hoặc chiến dịch khuyến mãi trực tiếp',
  'Update Offers': 'Cập nhật Ưu đãi',
  'Modify discount amounts, expiration dates, and terms': 'Chỉnh sửa mức giảm giá, đường dẫn đích và điều khoản áp dụng',
  'Delete Offers': 'Xóa Ưu đãi',
  'Remove expired or invalid coupons': 'Xóa các mã giảm giá đã hết hạn hoặc không còn hiệu lực',
  'Clone Offers': 'Nhân bản Ưu đãi',
  'Duplicate existing coupons with a single click': 'Nhân bản nhanh mã giảm giá hiện có chỉ với một cú nhấp chuột',

  'Articles & Reviews Management': 'Quản lý Bài viết & Đánh giá',
  'View Articles': 'Xem Bài viết',
  'Read product review drafts and buying guides': 'Xem danh sách bài đánh giá sản phẩm, bản nháp và cẩm nang mua sắm',
  'Create Articles': 'Viết Bài mới',
  'Compose reviews, deal boxes, and pros/cons tables': 'Soạn thảo bài đánh giá, chèn hộp ưu đãi và bảng ưu/nhược điểm',
  'Update Articles': 'Chỉnh sửa Bài viết',
  'Edit article content, sidebar config, and lab benchmark scores': 'Chỉnh sửa nội dung bài viết, cấu hình cột phải và điểm chấm Lab',
  'Delete Articles': 'Xóa Bài viết',
  'Archive or permanently delete review articles': 'Lưu trữ hoặc xóa vĩnh viễn bài viết đánh giá',
  'Publish & Schedule': 'Xuất bản & Hẹn giờ Đăng',
  'Publish articles live or schedule future release times': 'Xuất bản bài viết công khai ngay hoặc hẹn giờ tự động đăng',
  'Clone Articles': 'Nhân bản Bài viết',
  'Duplicate an article as a draft for re-editing': 'Nhân bản bài viết thành bản nháp để biên tập lại',

  'CMS & Content Channels': 'Quản lý Chuyên mục & Kênh Nội dung',
  'View Categories': 'Xem Chuyên mục',
  'View editorial taxonomy and category hierarchy': 'Xem danh sách phân loại chuyên mục nội dung',
  'Manage Categories': 'Quản lý Chuyên mục',
  'Create, edit, and reorder editorial categories': 'Tạo mới, chỉnh sửa và sắp xếp thứ tự các chuyên mục',
  'Configure header, footer, and portal navigation menus': 'Cấu hình menu thanh điều hướng đầu trang và chân trang',
  'Manage terms of service, privacy policy, and about pages': 'Quản lý trang điều khoản dịch vụ, chính sách bảo mật và giới thiệu',
  'View and respond to reader inquiries and feedback': 'Xem và phản hồi các tin nhắn liên hệ từ độc giả',

  'Staff Accounts & Security': 'Tài khoản Nhân sự & Bảo mật',
  'View Staff Accounts': 'Xem Tài khoản Nhân sự',
  'Browse staff accounts and assigned roles': 'Xem danh sách tài khoản nhân sự và vai trò được phân công',
  'Create Staff Accounts': 'Tạo Tài khoản Nhân sự',
  'Provision new backoffice accounts for team members': 'Khởi tạo tài khoản quản trị mới cho thành viên trong đội ngũ',
  'Update Staff Accounts': 'Cập nhật Tài khoản Nhân sự',
  'Change staff roles, email addresses, or account status': 'Thay đổi vai trò nhân sự, địa chỉ email hoặc trạng thái hoạt động',
  'Emergency 2FA Reset': 'Khôi phục Khẩn cấp 2FA',
  'Reset 2FA when a staff member loses their authenticator device': 'Đặt lại bảo mật 2FA khi nhân sự mất thiết bị xác thực',

  'View Role Matrix': 'Xem Ma trận Phân quyền',
  'Inspect role definitions and detailed permission mappings': 'Xem định nghĩa các vai trò và bảng ánh xạ quyền hạn chi tiết',
  'Manage Roles & Permissions': 'Quản lý Vai trò & Phân quyền',
  'Create custom roles and update the RBAC permission matrix': 'Tạo vai trò tùy chỉnh mới và cập nhật ma trận phân quyền RBAC',
  'View Action Tracing & Audit': 'Xem Nhật ký Hoạt động & Kiểm toán',
  'Access immutable audit logs of all user actions and data diffs': 'Truy cập nhật ký kiểm toán ghi lại mọi thao tác và thay đổi dữ liệu',

  'System Settings & SEO': 'Cấu hình Hệ thống & SEO',
  'General Configuration': 'Cấu hình Thông tin Chung',
  'Update site name, brand logos, and contact details': 'Cập nhật tên website, logo thương hiệu và thông tin liên hệ',
  'SEO & Verification Meta': 'Thẻ Meta SEO & Xác minh Mạng lưới',
  'Configure PartnerBoost, Impact, and Google Search Console tags': 'Cấu hình thẻ xác minh PartnerBoost, Impact và Google Search Console',
  'Manage Google Tag Manager and Google Analytics IDs': 'Quản lý mã theo dõi Google Tag Manager và Google Analytics 4',
  'Monetization & Banners': 'Quảng cáo & Banner Tài trợ',
  'Manage sponsored banner placements across the site': 'Quản lý banner quảng cáo tài trợ hiển thị trên website',

  // ============================================================================
  // 15. ACTION TRACING & AUDIT (`/admin/tracing`)
  // ============================================================================
  'Action Tracing & Comprehensive Audit Trail': 'Nhật ký Truy vết & Kiểm toán Hệ thống',
  'Immutable audit log tracking all system changes: editorial reviews, promo code updates, RBAC permission changes, and 2FA sign-ins.': 'Nhật ký kiểm toán bất biến ghi nhận mọi thay đổi: bài đánh giá, cập nhật mã giảm giá, thay đổi phân quyền RBAC và đăng nhập 2FA.',
  'Total Events': 'Tổng Sự kiện',
  'Immutable system audit records': 'Bản ghi kiểm toán hệ thống bất biến',
  'Sensitive Actions': 'Thao tác Nhạy cảm',
  'Data deletions & RBAC changes': 'Xóa dữ liệu & thay đổi quyền RBAC',
  'Active Operators': 'Quản trị viên Hoạt động',
  'Staff accounts with recorded actions': 'Tài khoản nhân sự có thao tác được ghi nhận',
  'Last 24 Hours': '24 Giờ Qua',
  'Events recorded today': 'Sự kiện được ghi nhận hôm nay',
  'All Action Types': 'Tất cả loại thao tác',
  'CREATE (New Record)': 'CREATE (Tạo mới bản ghi)',
  'UPDATE (Modified)': 'UPDATE (Cập nhật dữ liệu)',
  'DELETE (Removed)': 'DELETE (Xóa bản ghi)',
  'PUBLISH (Published)': 'PUBLISH (Xuất bản)',
  'RBAC MATRIX (Role Permissions)': 'RBAC MATRIX (Thay đổi phân quyền)',
  'LOGIN (2FA Sign-In)': 'LOGIN (Đăng nhập 2FA)',
  'All Modules': 'Tất cả phân hệ',
  'Coupons & Deals': 'Mã giảm giá & Ưu đãi',
  'Partner Stores': 'Thương hiệu đối tác',
  'RBAC Roles & Permissions': 'Vai trò & Phân quyền RBAC',
  'Staff Accounts & 2FA': 'Tài khoản nhân sự & 2FA',
  'Authentication & Security': 'Xác thực & Bảo mật',
  'All Staff Members': 'Tất cả nhân sự',
  'Time Range:': 'Khoảng thời gian:',
  'All Time': 'Toàn thời gian',
  'Last 24h': '24 giờ qua',
  'Last 7 Days': '7 ngày qua',
  'Last 30 Days': '30 ngày qua',
  'Timestamp': 'Thời gian',
  'Operator': 'Người thực hiện',
  'Action Type': 'Loại thao tác',
  'Module': 'Phân hệ',
  'Target & Summary': 'Đối tượng & Chi tiết',
  'IP / Client': 'Địa chỉ IP / Thiết bị',
  'Inspect': 'Chi tiết',

  // ============================================================================
  // 16. SYSTEM SETTINGS (`/admin/settings`) & PROFILE (`/admin/profile`)
  // ============================================================================
  'System & Platform Configuration': 'Cấu hình Hệ thống & Nền tảng',
  'System Settings & Configuration': 'Cấu hình Hệ thống & Tích hợp',
  'Global metadata, search engine ownership verification tags, and third-party telemetry.': 'Thông tin định danh chung, thẻ xác minh công cụ tìm kiếm và mã theo dõi bên thứ ba.',
  'Brand & Identity': 'Thương hiệu & Định danh',
  'SEO & Verification': 'SEO & Thẻ xác minh',
  'Telemetry & GTM': 'Đo lường & GTM',
  'Monetization & Ads': 'Quảng cáo & Kiếm tiền',
  'Newsletter': 'Bản tin (Newsletter)',
  'General & Branding': 'Thông tin chung & Thương hiệu',
  'Tracking & Analytics': 'Theo dõi & Phân tích (GA4/GTM)',
  'Site Identity & Branding': 'Định danh Website & Thương hiệu',
  'Primary public branding displayed in headers and email footers': 'Thông tin thương hiệu hiển thị trên thanh đầu trang và chân trang email',
  'Platform Public Name': 'Tên công khai của Nền tảng',
  'Tagline (SEO Title Suffix)': 'Khẩu hiệu (Hậu tố tiêu đề SEO)',
  'Brand Logo': 'Logo Thương hiệu Website',
  'Upload or select a brand logo from the Media Library (must include tags).': 'Tải lên hoặc chọn logo thương hiệu từ Thư viện Media (bắt buộc gắn tag).',
  'Brand Color Theme (Client & Admin)': 'Bảng màu Thương hiệu (Client & Admin)',
  'Choose a curated color palette or enter any custom hex color. Changes apply across both the public Client Portal and Admin ProCMS.': 'Chọn bảng màu gợi ý hoặc nhập mã màu Hex tùy chỉnh. Thay đổi sẽ áp dụng đồng bộ cho cả trang Client và Admin ProCMS.',
  'Restore Default Crimson': 'Khôi phục màu Đỏ mặc định',
  'Editorial Crimson': 'Đỏ Biên tập',
  'Royal Cobalt': 'Xanh Hoàng gia',
  'Forest Emerald': 'Xanh Ngọc lục bảo',
  'Modern Indigo': 'Xanh Chàm hiện đại',
  'Studio Violet': 'Tím Studio',
  'Ocean Teal': 'Xanh Biển sâu',
  'Burnt Amber': 'Cam Đất ấm',
  'Obsidian Slate': 'Xám Đá Obsidian',
  'Primary Brand Color': 'Màu Thương hiệu Chính',
  'Hover / Darker Accent Color': 'Màu Hover / Nhấn đậm hơn',
  'Live Theme Preview': 'Xem trước Giao diện',
  'Primary CTA Button': 'Nút Hành động Chính',
  'Soft Pill Badge': 'Nhãn Nổi bật Nhẹ',
  'Editorial Link': 'Liên kết Bài viết',
  'Click "Save Changes" above to publish this palette for all visitors and admin users.': 'Nhấn "Lưu thay đổi" ở phía trên để áp dụng bảng màu này cho toàn bộ người dùng và quản trị viên.',
  'Custom': 'Tùy chỉnh',
  'Contact Support Email': 'Email liên hệ hỗ trợ',
  'Editorial Support Hotline': 'Số điện thoại đường dây nóng',
  'Search Engine Ownership Meta Tags': 'Thẻ Meta Xác minh Quyền sở hữu Công cụ Tìm kiếm',
  'Injected into the public <head> for automated search engine verification': 'Được chèn tự động vào thẻ <head> công khai để xác minh quyền sở hữu với công cụ tìm kiếm',
  'PartnerBoost Verification Meta Tag': 'Thẻ Meta Xác minh PartnerBoost',
  'Impact.com Site Verification Meta Tag': 'Thẻ Meta Xác minh Impact.com',
  'Google Search Console Verification Meta Tag': 'Thẻ Meta Xác minh Google Search Console',
  'Bing Webmaster Verification Meta Tag': 'Thẻ Meta Xác minh Bing Webmaster',
  'Custom <head> Code (Verification Meta & Scripts)': 'Mã Tùy chỉnh thẻ <head> (Meta Xác minh & Script)',
  'Paste any <meta>, <link>, <script>, or <style> tags required by affiliate networks or tracking providers. Rendered server-side inside <head>.': 'Dán bất kỳ thẻ <meta>, <link>, <script>, hoặc <style> nào từ các Affiliate Network hoặc công cụ tracking. Hệ thống sẽ tự động render vào trong thẻ <head> từ server.',
  'Invalid Format': 'Sai định dạng',
  'valid tag(s)': 'thẻ hợp lệ',
  'HTML syntax is valid and ready for <head> injection.': 'Cú pháp HTML hợp lệ và sẵn sàng gắn vào thẻ <head>.',
  'Unclosed HTML comment (missing "-->").': 'Chú thích HTML chưa được đóng (thiếu "-->").',
  'Unclosed tag': 'Thẻ chưa được đóng',
  'Missing closing tag': 'Thiếu thẻ đóng',
  'Unexpected closing tag': 'Thẻ đóng không hợp lệ',
  'Unsupported tag': 'Thẻ không được hỗ trợ',
  'Only <meta>, <link>, <script>, and <style> tags are allowed.': 'Chỉ cho phép các thẻ <meta>, <link>, <script>, và <style>.',
  'Malformed attributes in tag': 'Thuộc tính bị sai cú pháp trong thẻ',
  'unclosed quote or missing ">"': 'thiếu dấu nháy đóng hoặc thiếu dấu ">"',
  '<meta> tag must include attributes (e.g. name and content).': 'Thẻ <meta> phải có thuộc tính (ví dụ: name và content).',
  '<link> tag must include an "href" attribute.': 'Thẻ <link> phải có thuộc tính "href".',
  '<script> tag must have a "src" attribute or inline JavaScript code.': 'Thẻ <script> phải có thuộc tính "src" hoặc mã JavaScript bên trong.',
  '<style> tag must contain CSS rules.': 'Thẻ <style> phải chứa mã CSS bên trong.',
  'Invalid HTML format: only valid <meta>, <link>, <script>, or <style> tags are allowed.': 'Sai định dạng HTML: chỉ chấp nhận các thẻ <meta>, <link>, <script>, hoặc <style> hợp lệ.',
  'Telemetry & Event Tracking': 'Mã Đo lường & Theo dõi Sự kiện',
  'Container IDs for Google Tag Manager, GA4, and conversion pixels': 'Mã định danh cho Google Tag Manager, Google Analytics 4 và Pixel chuyển đổi',
  'Google Tag Manager (GTM) Container ID': 'Mã Google Tag Manager (GTM Container ID)',
  'Google Analytics 4 (GA4) Measurement ID': 'Mã Đo lường Google Analytics 4 (GA4 ID)',
  'Meta / Facebook Pixel ID': 'Mã Meta / Facebook Pixel ID',
  'Desktop Header Banner 728x90': 'Banner Quảng cáo Đầu trang (728x90)',
  'Configure promotional sponsorship banner shown on the public desktop header': 'Cấu hình banner tài trợ hiển thị trên thanh đầu trang máy tính',
  'Show on public header': 'Hiển thị trên đầu trang chủ',
  'Banner Creative Image URL (728x90 px)': 'Đường dẫn Ảnh Banner (728x90 px)',
  'Destination Sponsor URL': 'Đường dẫn Đích của Nhà tài trợ',
  'Live Banner Preview': 'Xem trước Banner Quảng cáo',
  'Homepage Newsletter Block': 'Khối Đăng ký Bản tin Trang chủ (Dispatch)',
  'Show on homepage': 'Hiển thị trên trang chủ',
  'Eyebrow Label': 'Nhãn Phụ phía trên (Eyebrow)',
  'Headline': 'Tiêu đề Chính',
  'Description': 'Mô tả Chi tiết',
  'Email Input Placeholder': 'Chữ gợi ý trong Ô nhập Email',
  'Button Text': 'Chữ trên Nút Đăng ký',
  'Success Message': 'Thông báo Khi Đăng ký Thành công',
  'Reset Banner Defaults': 'Khôi phục Mặc định Banner',
  'Live 728x90 Header Banner Preview': 'Xem trước Trực tiếp Banner Đầu trang (728x90)',
  'Real-time preview of the public client masthead unit': 'Mô phỏng trực tiếp giao diện banner quảng cáo trên đầu trang chủ',
  'Banner Eyebrow Badge': 'Nhãn Nổi bật (Badge)',
  'Banner Subtitle Tag': 'Nhãn Phụ (Subtitle)',
  'Banner Headline Title': 'Tiêu đề Chính của Banner',
  'Banner Supporting Description': 'Mô tả Chi tiết dưới Tiêu đề',
  'Upload a 728x90 banner background image, choose from Media Library, or paste an image URL.':
    'Tải ảnh nền banner 728x90 từ máy tính, chọn từ Thư viện Media hoặc dán liên kết URL ảnh.',
  'News Article Side Banners (Left & Right)': 'Banner 2 Bên Bài Tin Tức (Trái & Phải)',
  'Display sticky vertical promotional banners flanking News articles (posts without a linked Store) on wide desktop screens':
    'Hiển thị banner dọc bám theo trang ở 2 bên trái/phải cho toàn bộ bài Tin tức (bài không gắn Store) trên màn hình máy tính rộng',
  'Enable on News pages': 'Bật trên trang Tin tức',
  'Left Side Banner': 'Banner Cạnh Trái',
  'Right Side Banner': 'Banner Cạnh Phải',
  'Left Banner Image (160x600 or 200x600 px)': 'Ảnh Banner Trái (160x600 hoặc 200x600 px)',
  'Right Banner Image (160x600 or 200x600 px)': 'Ảnh Banner Phải (160x600 hoặc 200x600 px)',
  'Upload a vertical banner image (recommended 160x600 or 200x600 px) for the left rail of News articles.':
    'Tải ảnh banner dọc (khuyên dùng 160x600 hoặc 200x600 px) cho cạnh trái bài Tin tức.',
  'Upload a vertical banner image (recommended 160x600 or 200x600 px) for the right rail of News articles.':
    'Tải ảnh banner dọc (khuyên dùng 160x600 hoặc 200x600 px) cho cạnh phải bài Tin tức.',
  'Destination URL (Click Link)': 'Đường dẫn Đích (Link khi bấm)',
  'Alt Text / Accessibility Label': 'Văn bản mô tả (Alt Text)',
  'Side banners only appear on News articles (posts with no linked Store). Posts linked to a Store automatically render in the Reviews layout with brand deals & coupons.':
    'Banner 2 bên chỉ hiển thị trên bài Tin tức (bài không gắn Store). Bài có gắn Store sẽ tự động hiển thị theo bố cục Review kèm thẻ thương hiệu & mã giảm giá.',
  'Filter settings...': 'Tìm mục cấu hình...',
  'General': 'Cơ bản',
  'Growth & Monetization': 'Tăng trưởng & Kiếm tiền',
  'System & Security': 'Hệ thống & Bảo mật',
  'Security & Policies': 'Bảo mật & Chính sách',
  'AI Writer & Auto-Publish': 'AI Writer & Tự động đăng',
  'AI Writer Engine & API Configuration': 'Cấu hình AI Writer & API Key',
  'Connect OpenRouter, DeepSeek, Gemini, Groq, Cerebras, Mistral, or Ollama to generate SEO Reviews & News articles.':
    'Kết nối OpenRouter, DeepSeek, Gemini, Groq, Cerebras, Mistral hoặc Ollama để tự động viết bài Review & Tin tức chuẩn SEO.',
  'Enable AI Writer': 'Bật AI Writer',
  'Primary AI Provider': 'Nhà cung cấp AI chính',
  'Model Name': 'Tên Model',
  'Primary API Key': 'API Key chính',
  'Custom Base URL (Optional / Ollama)': 'Base URL tùy chỉnh (Không bắt buộc / Ollama)',
  'Default Article Language': 'Ngôn ngữ viết bài mặc định',
  'Default Editorial Tone': 'Văn phong biên tập mặc định',
  'Test AI Connection': 'Kiểm tra kết nối AI',
  'Fallback AI Provider (Optional Auto-Failover)': 'AI Dự phòng (Tự chuyển khi key chính hết lượt)',
  'Scheduled AI Auto-Publisher': 'Tự động quét tin & đăng bài theo lịch',
  'Enable Auto-Publisher Cron': 'Bật lịch tự động đăng bài',
  'Publishing Mode': 'Chế độ lưu bài tự động',
  'Max Articles Per Day (SEO Safe: 2-5)': 'Số bài tối đa / ngày (Chuẩn SEO: 2–5)',
  'Auto-write missing Store Reviews': 'Tự viết Review cho Store chưa có bài',
  'Run Auto-Publisher Now (1 Post)': 'Chạy tự động ngay (Tạo 1 bài)',

  // Extended System Configuration & Settings
  'Corporate Office Address': 'Địa chỉ Văn phòng Doanh nghiệp',
  'Browser Favicon': 'Favicon Trình duyệt',
  'Upload or select a 32x32 favicon icon from Media Library.': 'Tải lên hoặc chọn biểu tượng favicon 32x32 từ Thư viện Media.',
  'Seasonal & Holiday Theme (Client Portal)': 'Giao diện Sự kiện & Ngày lễ (Trang Client)',
  'Switch effortlessly between Normal mode, Auto-scheduled US holidays, or Manual event themes (with optional falling snow/confetti).': 'Chuyển đổi linh hoạt giữa giao diện Thường, Tự động theo lịch lễ Mỹ, hoặc Chọn thủ công từng sự kiện (kèm hiệu ứng tuyết rơi/pháo giấy).',
  'Active: Normal': 'Đang bật: Bình thường',
  'Normal (Off)': 'Bình thường (Tắt)',
  'Standard year-round layout': 'Giao diện chuẩn quanh năm',
  'Auto by Calendar': 'Tự động theo Lịch lễ',
  'Automatically switches on US holidays': 'Hệ thống tự bật đúng dịp lễ Mỹ',
  'Manual Pick': 'Tự chọn Thủ công',
  'Force any holiday theme right now': 'Bật ngay giao diện sự kiện bất kỳ',
  'Select Holiday Theme': 'Chọn Giao diện Ngày lễ',
  'Normal (Default)': 'Bình thường (Mặc định)',
  'Black Friday & Cyber Monday': 'Black Friday & Cyber Monday',
  'Christmas / Holiday Season': 'Giáng sinh / Mùa lễ hội',
  'New Year Clearance': 'Năm mới / Xả kho đầu năm',
  'Halloween Spooky Savings': 'Halloween',
  '4th of July / Independence Day': 'Quốc khánh Mỹ (4/7)',
  'Auto Schedule Active': 'Đang chạy Lịch Tự động',
  'Today matches': 'Hôm nay tương ứng',
  'Enable Festive Visual Effects (Snow / Confetti / Shimmer)': 'Bật Hiệu ứng Lễ hội (Tuyết rơi / Pháo giấy / Ánh sáng)',
  'Lightweight non-blocking overlay. Turn off to show only the holiday ribbon & icon.': 'Hiệu ứng nhẹ không che nút bấm. Tắt nếu chỉ muốn hiện thanh thông báo & icon lễ hội.',
  'Holiday & Geo Themes': 'Giao diện Ngày lễ & Quốc gia',
  'Configure global, 6-market shared, and country-specific sale themes with automatic Geo-IP detection and non-overlapping priority rules.': 'Cấu hình giao diện ngày lễ chung toàn cầu, chung 6 thị trường và riêng từng nước theo Geo-IP cùng quy tắc ưu tiên không trùng lặp.',
  'Reset Defaults': 'Khôi phục Mặc định',
  '1. Master Activation Mode': '1. Chế độ Kích hoạt Tổng',
  'Enable festive falling effects (snow, confetti, shimmer)': 'Bật hiệu ứng lễ hội (tuyết rơi, pháo giấy, ánh sáng)',
  'Off (Normal Layout)': 'Tắt (Giao diện Thường)',
  'Standard year-round appearance across all countries.': 'Hiển thị giao diện chuẩn quanh năm cho tất cả quốc gia.',
  'Auto (Geo-IP + Priority Calendar)': 'Tự động (Geo-IP + Lịch Ưu tiên)',
  'Detects visitor country via IP & timezone, resolving global vs regional holidays without overlap.': 'Tự nhận diện quốc gia qua IP & múi giờ, xử lý ngày lễ chung/riêng không trùng lặp.',
  'Manual Global Override': 'Ép Thủ công Toàn cầu',
  'Force one specific holiday theme across every market worldwide.': 'Ép toàn bộ thị trường chạy cùng 1 giao diện sự kiện.',
  'Select Global Manual Theme': 'Chọn Giao diện Thủ công Toàn cầu',
  '2. Live Geo-IP & Priority Simulator': '2. Mô phỏng Geo-IP & Quy tắc Ưu tiên',
  'Test which holiday theme wins for any market and date without waiting for the calendar.': 'Kiểm tra ngay giao diện nào sẽ hiển thị theo từng quốc gia & ngày bất kỳ.',
  'Preview Live Site': 'Xem trực tiếp Website',
  'Simulated Visitor Market': 'Thị trường Khách truy cập',
  'Simulated Date': 'Ngày Giả lập',
  'Admin Override Active': 'Đang áp dụng Ghi đè Admin',
  'Result: Normal Default Layout (no active holiday matched for this country & date).': 'Kết quả: Giao diện Thường (không có ngày lễ nào khớp với nước và ngày này).',
  'Active Theme': 'Giao diện Đang bật',
  'Overlap resolved automatically (highest priority won):': 'Đã tự xử lý trùng lặp (ưu tiên cao nhất thắng):',
  '3. Per-Country Overrides (6 Target Markets)': '3. Tùy biến Riêng từng Quốc gia (6 Thị trường)',
  '3. Per-Country Overrides (6 Target Markets & Other Countries)': '3. Tùy biến Riêng từng Quốc gia (6 Thị trường & Các nước khác)',
  'Other Country...': 'Quốc gia khác...',
  'Add Other Country': 'Thêm Quốc gia khác',
  'Remove country override': 'Xóa tùy biến quốc gia này',
  'Keep on "Auto" to follow the priority calendar, or pin/disable a specific market independently when Mode is Auto.': 'Giữ "Tự động" để chạy theo lịch ưu tiên, hoặc ghim/tắt riêng từng nước khi đang ở chế độ Tự động.',
  'Auto (Calendar)': 'Tự động (Theo lịch)',
  '4. Holiday Rules & Non-Overlapping Priority Calendar': '4. Bảng Quy tắc Ngày lễ & Độ ưu tiên Không trùng lặp',
  'Priority 100 (Global Mega) > Priority 80–90 (Country Major) > Priority 50 (Standard). Higher priority always wins on overlapping dates.': 'Ưu tiên 100 (Mega Toàn cầu) > 80–90 (Lễ lớn Quốc gia) > 50 (Chuẩn). Độ ưu tiên cao hơn luôn thắng khi trùng ngày.',
  'Add Custom Rule': 'Thêm Quy tắc Mới',
  'All Rules': 'Tất cả Quy tắc',
  'World Global': 'Chung Thế giới',
  'Shared 6 Markets': 'Chung 6 Nước',
  'Event & Theme': 'Sự kiện & Giao diện',
  'Scope': 'Phạm vi',
  'Markets': 'Thị trường',
  'Priority': 'Ưu tiên',
  'Action': 'Thao tác',
  'World': 'Thế giới',
  '6 Markets': '6 Nước',
  'Country': 'Quốc gia',
  'Add Custom Holiday Rule': 'Thêm Quy tắc Ngày lễ Mới',
  'Event Name': 'Tên Sự kiện',
  'Country Specific': 'Riêng từng Quốc gia',
  'Visual Theme': 'Giao diện Hiển thị',
  'Include Markets': 'Áp dụng cho Nước',
  'Exclude Markets (optional)': 'Loại trừ Nước (tùy chọn)',
  'Custom Top Banner Text (optional)': 'Chữ Banner Đầu trang tùy chỉnh (tùy chọn)',
  'Add Rule': 'Thêm Quy tắc',
  'Holiday & Geo theme configuration saved to PostgreSQL.': 'Đã lưu cấu hình Ngày lễ & Geo-IP vào PostgreSQL.',
  'Restored default 6-market & global priority calendar (click Save to persist).': 'Đã khôi phục lịch ưu tiên mặc định cho 6 thị trường & toàn cầu (bấm Lưu để áp dụng).',
  'Footer Copyright Notice': 'Bản quyền Chân trang (Footer Copyright)',
  'Default Meta Title': 'Tiêu đề Meta Mặc định (SEO Title)',
  'Default Meta Description': 'Mô tả Meta Mặc định (SEO Description)',
  'Canonical Website URL': 'Đường dẫn Gốc (Canonical URL)',
  'Social Sharing Open Graph Image': 'Ảnh Chia sẻ Mạng xã hội (Open Graph Image)',
  'Search Engine Indexing': 'Lập Chỉ mục Tìm kiếm (Robots Indexing)',
  'Allow Search Engines (index, follow)': 'Cho phép Công cụ Tìm kiếm lập chỉ mục (index, follow)',
  'Block Search Crawlers (noindex, nofollow)': 'Chặn Công cụ Tìm kiếm (noindex, nofollow)',
  'Cloudflare Web Analytics Token': 'Mã Token Cloudflare Web Analytics',
  'Affiliate Link Cloaking & Network Settings': 'Thiết lập Tiếp thị Liên kết & Rút gọn Link',
  'Configure outgoing affiliate link prefixes, partner tags, and FTC compliance disclosures.': 'Cấu hình tiền tố link chuyển hướng affiliate, mã đối tác và tuyên bố miễn trừ trách nhiệm FTC.',
  'Outbound Redirect Prefix': 'Tiền tố Chuyển hướng Tiếp thị Liên kết',
  'Amazon Associate Tag': 'Mã Đối tác Amazon Associates',
  'Impact Radius Publisher ID': 'Mã Nhà xuất bản Impact.com',
  'CJ Affiliate Publisher ID': 'Mã Nhà xuất bản CJ Affiliate (Commission Junction)',
  'ShareASale Affiliate ID': 'Mã Nhà xuất bản ShareASale',
  'FTC Affiliate Disclosure Statement': 'Tuyên bố Tuân thủ & Miễn trừ Hoa hồng Tiếp thị (FTC Disclosure)',
  'Displayed prominently across public reviews, buying guides, and coupon modals.': 'Hiển thị minh bạch trên các bài đánh giá, cẩm nang mua sắm và popup coupon công khai.',
  'Subscriber Welcome Email Subject': 'Tiêu đề Email Chào mừng Độc giả Mới',
  'Double Opt-In Verification': 'Xác thực Đăng ký 2 bước (Double Opt-in)',
  'Security & Access Policies': 'Chính sách Bảo mật & Truy cập',
  'Global login lockout windows, TOTP authenticator tolerances, and developer bypass modes.': 'Quy tắc khóa tài khoản đăng nhập sai, độ trễ mã TOTP và chế độ thử nghiệm nhà phát triển.',
  'Max Failed Login Attempts': 'Số lần Đăng nhập Sai Tối đa trước khi Khóa',
  'Account Lockout Duration (Seconds)': 'Thời gian Khóa Tài khoản (Giây)',
  '2FA Authenticator Issuer Name': 'Tên Đơn vị Phát hành Mã 2FA (Issuer Name)',
  '2FA TOTP Window Size Tolerance': 'Độ lệch Bước thời gian TOTP (Window Tolerance)',
  'Developer 2FA Bypass Mode': 'Chế độ Bỏ qua 2FA khi Thử nghiệm (Dev Bypass)',
  'Developer Test OTP Passcode': 'Mã OTP Cố định Thử nghiệm (Dev Test OTP)',
  'Reset to Defaults': 'Khôi phục Mặc định',
  'Reset All Settings?': 'Khôi phục Toàn bộ Cấu hình Mặc định?',
  'Reset all system settings across all tabs to baseline factory defaults? This action will overwrite your current configuration in PostgreSQL.': 'Khôi phục toàn bộ cài đặt hệ thống trên mọi tab về mặc định ban đầu? Thao tác này sẽ ghi đè cấu hình hiện tại trong PostgreSQL.',
  'Discard Changes': 'Hủy Thay đổi',
  'You have unsaved changes': 'Bạn có thay đổi chưa được lưu',
  'Remember to save your configuration changes to persist them to the database.': 'Hãy bấm Lưu để cập nhật các thay đổi vào cơ sở dữ liệu.',
  'Saving...': 'Đang lưu...',
  'Valid GTM format': 'Định dạng GTM hợp lệ',
  'Valid GA4 format': 'Định dạng GA4 hợp lệ',
  'System configuration saved successfully in PostgreSQL!': 'Đã lưu cấu hình hệ thống thành công vào PostgreSQL!',
  'System configuration restored to factory defaults!': 'Đã khôi phục cấu hình hệ thống về mặc định ban đầu!',

  // ============================================================================
  // 16B. USER PROFILE VIEW/EDIT & ADMIN PASSWORD RESET + ALL FORM SECTIONS
  // ============================================================================
  'View and edit complete staff profile details, contact information, RBAC role privileges, 2FA security, and default or custom password resets.':
    'Xem và chỉnh sửa toàn bộ thông tin hồ sơ nhân sự, liên hệ, phân quyền RBAC, bảo mật 2FA và đặt lại mật khẩu mặc định hoặc tùy chỉnh.',
  'Save Profile & Account': 'Lưu Hồ sơ & Tài khoản',
  'User Profile & Contact Information': 'Thông tin Hồ sơ & Liên hệ Nhân sự',
  'Complete personal identity, department title, contact details, and regional timezone.':
    'Thông tin định danh cá nhân, chức danh phòng ban, thông tin liên hệ và múi giờ làm việc.',
  'Phone Number': 'Số điện thoại',
  'Department / Job Title': 'Phòng ban / Chức danh',
  'Regional Timezone': 'Múi giờ Khu vực',
  'Staff Avatar / Profile Photo': 'Ảnh đại diện Nhân sự (Avatar)',
  'Square profile photo displayed on editorial author bylines and ProCMS header.':
    'Ảnh đại diện vuông hiển thị trên thẻ tác giả bài viết và thanh công cụ quản trị.',
  'Editorial Biography & Social Profiles': 'Tiểu sử Biên tập viên & Mạng xã hội',
  'Public author biography and professional social links shown on review articles.':
    'Tiểu sử tác giả và liên kết mạng xã hội chuyên nghiệp hiển thị trên các bài viết đánh giá.',
  'Editorial Author Bio': 'Tiểu sử Tác giả (Bio)',
  'X (Twitter) Profile URL': 'Liên kết Hồ sơ X (Twitter)',
  'LinkedIn Profile URL': 'Liên kết Hồ sơ LinkedIn',
  'Password Management & Admin Reset': 'Quản lý & Đặt lại Mật khẩu (Admin Reset)',
  "Administrators can reset this user's password back to the system default password or assign a custom password at any time.":
    'Quản trị viên có thể đặt lại mật khẩu của nhân sự về mật khẩu mặc định hệ thống hoặc thiết lập mật khẩu tùy chỉnh bất cứ lúc nào.',
  'Set Custom Password': 'Đặt Mật khẩu Tùy chỉnh',
  'Copy Password': 'Sao chép Mật khẩu',
  'System Default Password': 'Mật khẩu Mặc định Hệ thống',
  'Standard temporary credential for new or reset staff accounts.':
    'Mật khẩu mặc định tiêu chuẩn dùng khi cấp mới hoặc khôi phục tài khoản nhân sự.',
  'Copy default password': 'Sao chép mật khẩu mặc định',
  'Copied': 'Đã chép',
  'Click to immediately reset this user account password to the default system password.':
    'Nhấn để đặt lại ngay mật khẩu của tài khoản này về mật khẩu mặc định của hệ thống.',
  'This new user account will be initialized with the default password above.':
    'Tài khoản mới này sẽ được khởi tạo với mật khẩu mặc định ở trên.',
  'Reset to Default Password': 'Đặt lại về Mật khẩu Mặc định',
  'Use Default Password': 'Dùng Mật khẩu Mặc định',
  'Custom Password *': 'Mật khẩu Tùy chỉnh *',
  'Generate Strong Password': 'Tạo Mật khẩu Mạnh Ngẫu nhiên',
  'Hide password': 'Ẩn mật khẩu',
  'Show password': 'Hiện mật khẩu',
  'Copy custom password': 'Sao chép mật khẩu tùy chỉnh',
  'Enter any custom password or click “Generate Strong Password”.':
    'Nhập mật khẩu tùy ý hoặc nhấn "Tạo Mật khẩu Mạnh Ngẫu nhiên".',
  'Apply Custom Password': 'Áp dụng Mật khẩu Tùy chỉnh',
  'Set as Initial Password': 'Đặt làm Mật khẩu Khởi tạo',
  'Require Password Change on Next Sign-In': 'Yêu cầu Đổi mật khẩu ở Lần đăng nhập tiếp theo',
  'Force user to choose a new personal password the next time they log in.':
    'Bắt buộc nhân sự phải đặt lại mật khẩu cá nhân mới trong lần đăng nhập kế tiếp.',
  'User Profile Overview': 'Tổng quan Hồ sơ Nhân sự',
  'Unnamed Staff User': 'Nhân sự Chưa đặt tên',
  'Suspended': 'Đã đình chỉ',
  '2FA Enabled': 'Đã bật 2FA',
  '2FA Pending': 'Chưa bật 2FA',
  'Phone': 'Điện thoại',
  'Not provided': 'Chưa cập nhật',
  'Timezone': 'Múi giờ',
  'Last Login': 'Đăng nhập gần nhất',
  'Never': 'Chưa từng',
  'Never signed in': 'Chưa từng đăng nhập',
  'Password Reset': 'Đặt lại MK gần nhất',
  'Just now (Default Reset)': 'Vừa xong (Đặt về Mặc định)',
  'Just now (Custom Admin Reset)': 'Vừa xong (Admin đặt tùy chỉnh)',
  'Set on creation': 'Đặt khi tạo tài khoản',
  'Updated today': 'Cập nhật hôm nay',
  'Role & Security Controls': 'Phân quyền & Kiểm soát Bảo mật',
  'Two-Factor Authentication (2FA)': 'Xác thực Hai lớp (2FA)',
  'TOTP Authenticator active (uncheck to reset)': 'Đang bật TOTP Authenticator (bỏ chọn để đặt lại)',
  'Not enrolled in 2FA yet': 'Chưa đăng ký xác thực 2FA',
  'Reset to Default Password?': 'Đặt lại về Mật khẩu Mặc định?',
  'Reset to Default': 'Đặt về Mặc định',
  'Set Custom Password?': 'Đặt Mật khẩu Tùy chỉnh?',
  'Password copied to clipboard': 'Đã sao chép mật khẩu vào bộ nhớ tạm',
  'Custom password must be at least 6 characters long.': 'Mật khẩu tùy chỉnh phải có ít nhất 6 ký tự.',
  'Custom initial password applied to form.': 'Đã áp dụng mật khẩu khởi tạo tùy chỉnh.',
  'Reset password to default (HeyGoodly@2026)': 'Đặt lại mật khẩu về mặc định (HeyGoodly@2026)',
  'Edit profile, account details & custom password': 'Chỉnh sửa hồ sơ, tài khoản & đặt mật khẩu tùy chỉnh',
  'Role': 'Vai trò',
  'Login History & Session Trace': 'Lịch sử Đăng nhập & Truy vết Phiên',
  'Chronological audit trail of sign-in timestamps, IP addresses, browser devices, and authentication methods for this user.':
    'Nhật ký truy vết chi tiết theo thời gian các lần đăng nhập, địa chỉ IP, trình duyệt/thiết bị và phương thức xác thực của nhân sự này.',
  'Last Login & Trace': 'Đăng nhập Gần nhất & Truy vết',
  'Last Sign-In Time': 'Thời điểm Đăng nhập Gần nhất',
  'Last IP & Location': 'IP & Vị trí Gần nhất',
  'Total Recorded Logins': 'Tổng số Phiên Đăng nhập',
  'Total Logins & Created': 'Tổng Đăng nhập & Ngày tạo',
  'Total Logins': 'Tổng số lần đăng nhập',
  'Record Live Sign-In': 'Ghi nhận Đăng nhập Hiện tại',
  'Login Timestamp': 'Thời điểm Đăng nhập',
  'Device & Browser': 'Thiết bị & Trình duyệt',
  'IP & Location': 'Địa chỉ IP & Vị trí',
  'Auth Method': 'Phương thức Xác thực',
  'Status / Duration': 'Trạng thái / Thời lượng',
  'No login sessions recorded for this user yet.': 'Chưa có phiên đăng nhập nào được ghi nhận cho nhân sự này.',
  'View full login timestamp history for this user': 'Xem toàn bộ lịch sử thời gian đăng nhập của nhân sự này',
  'Edit Full User Profile & Password': 'Chỉnh sửa Toàn bộ Hồ sơ & Mật khẩu',
  'Active now': 'Đang trực tuyến',
  'Invalid password': 'Sai mật khẩu',
  'Success': 'Thành công',
  'Failed': 'Thất bại',
  'Password': 'Mật khẩu',
  'Highlights:': 'Nổi bật:',
  '★ Featured Editor Picks': '★ Bài viết Chọn lọc Nổi bật',
  'Article Headline': 'Tiêu đề Bài viết',
  'Score & Rating': 'Điểm & Đánh giá',
  'Hero': 'Tiêu điểm',
  'Live Reader Mode:': 'Chế độ Đọc thử Trực tiếp:',
  'Simulating reader experience on the public portal (including Right Sidebar).':
    'Mô phỏng giao diện đọc bài thực tế trên trang khách (bao gồm cả Cột bên phải).',
  'Untitled Article': 'Bài viết Chưa đặt tiêu đề',
  'Your Article Headline Will Appear Here': 'Tiêu đề Bài viết Sẽ Hiển thị Tại Đây',
  'Editorial Testing & Lab Benchmarks': 'Kiểm thử Độc lập & Đánh giá Thực tế',
  'Independent Evaluation': 'Đánh giá Độc lập',
  'HeyGoodly Lab Score & Verdict': 'Điểm Đánh giá & Kết luận từ HeyGoodly Lab',
  'Based on durability benchmarks, pricing accuracy, and hands-on testing.':
    'Dựa trên tiêu chuẩn độ bền, đối chiếu giá thực tế và kiểm thử trực tiếp.',

  // Exact FormSection Titles & Labels from StoreForm, CategoryForm, MenuForm, PageForm, Roles
  'Add New Merchant Store': 'Thêm Thương hiệu Đối tác Mới',
  'Configure merchant credentials, logos, referral URLs, and SEO taxonomy.':
    'Cấu hình thông tin thương hiệu, logo, liên kết giới thiệu và phân loại SEO.',
  'Store Identity & Domain': 'Định danh Thương hiệu & Liên kết Affiliate',
  'Step 1 (Required): Enter brand name and affiliate tracking link. Slug and display domain are generated automatically.':
    'Bước 1 (Bắt buộc): Nhập tên thương hiệu và liên kết affiliate. Đường dẫn tĩnh (Slug) và tên miền hiển thị sẽ tự động sinh.',
  'Step 2 (Optional): Upload brand logo and cover banner. If omitted, an automatic brand monogram badge is used.':
    'Bước 2 (Tùy chọn): Tải lên logo và ảnh bìa thương hiệu. Nếu bỏ trống, hệ thống sẽ tự tạo biểu tượng chữ cái đầu.',
  'Quick Brand Setup Guide': 'Hướng dẫn Tạo Thương hiệu Nhanh',
  'Only Store Name (*) and Affiliate Tracking URL (*) are required to create a brand. URL Slug and Official Domain are auto-filled for you; Logo, Category, Description, FAQs, and Reviews are optional.':
    'Chỉ cần điền Tên Thương hiệu (*) và Liên kết Tiếp thị Liên kết - Affiliate URL (*) là tạo được ngay. Đường dẫn Slug và Tên miền sẽ tự động điền; các mục Logo, Chuyên mục, Mô tả, FAQ và Đánh giá đều là tùy chọn (có thể bổ sung sau).',
  'Please fix the following fields before saving': 'Vui lòng kiểm tra và điền các trường còn thiếu/lỗi dưới đây trước khi lưu',
  'Please check required fields': 'Vui lòng kiểm tra trường bắt buộc',
  'Go to field': 'Đi tới ô này',
  'Fields marked with * are required.': 'Các trường có dấu * là bắt buộc.',
  'Store Name': 'Tên Thương hiệu',
  'Affiliate Tracking URL': 'Liên kết Tiếp thị Liên kết (Affiliate URL)',
  'Official Domain': 'Tên miền Chính thức',
  'Official Domain (Optional)': 'Tên miền Hiển thị (Tùy chọn)',
  'Category (Optional)': 'Chuyên mục (Tùy chọn)',
  '-- No Category (Optional) --': '-- Chưa chọn chuyên mục (Tùy chọn) --',
  'Auto-generated': 'Tự động tạo',
  'Auto-generated from Brand Name': 'Tự động tạo theo Tên thương hiệu',
  'Auto-generated from Category': 'Tự động tạo theo Chuyên mục',
  'Optional • Auto-extracted from Review if blank': 'Tùy chọn • Để trống sẽ tự lấy từ phần Review',
  'Extract from Review': 'Tự lấy từ phần Review',
  'Extracted summary from Review section!': 'Đã tự trích xuất đoạn tóm tắt từ phần Review / Mô tả!',
  'Write content in the Editorial Overview & Description section below first, or leave this blank.':
    'Bạn có thể nhập nội dung ở phần Tổng quan Biên tập & Mô tả bên dưới trước, hoặc cứ để trống mục này.',
  'Write content in the Article Body Content section below first, or leave this blank.':
    'Bạn có thể nhập nội dung ở phần Nội dung Bài viết bên dưới trước, hoặc cứ để trống mục này.',
  'Optional: Leave blank to automatically take the opening paragraph from the Review / Description below...':
    'Tùy chọn: Có thể để trống để hệ thống tự lấy 2–3 câu mở đầu trong phần Review / Mô tả bên dưới...',
  'You can leave this blank — the system will automatically extract 2–3 opening sentences from the Editorial Review section below.':
    'Có thể để trống — hệ thống sẽ tự động lấy 2–3 câu mở đầu từ phần Tổng quan Biên tập / Review bên dưới.',
  'Automatically includes the brand name tag as you type Store Name. You can also add additional topic tags.':
    'Tự động sinh tag theo Tên Thương hiệu ngay khi bạn gõ. Bạn có thể gõ thêm các tag chủ đề khác nếu muốn.',
  'Automatically includes the selected Merchant Store brand name tag. You can also add extra promo tags.':
    'Tự động sinh tag theo Thương hiệu Đối tác đã chọn. Bạn có thể thêm các tag khuyến mãi khác nếu muốn.',
  'Auto-extracted': 'Tự động trích xuất',
  'Optional': 'Tùy chọn',
  'Required • Brand display name shown across the portal.': 'Bắt buộc • Tên thương hiệu hiển thị trên toàn bộ website.',
  'Required • Paste your full partner tracking link (e.g. https://dutchpetinc.pxf.io/QYQax6). Duplicate https:// is automatically cleaned.':
    'Bắt buộc • Dán nguyên đường link affiliate đối tác (VD: https://dutchpetinc.pxf.io/QYQax6). Hệ thống tự động loại bỏ https:// thừa.',
  'Please enter the store / brand name.': 'Vui lòng nhập Tên Thương hiệu.',
  'Store name must not exceed 150 characters.': 'Tên thương hiệu không được vượt quá 150 ký tự.',
  'URL Slug must contain letters or numbers (e.g. dutch-vet).': 'Đường dẫn tĩnh (URL Slug) phải chứa chữ cái hoặc số (VD: dutch-vet).',
  'Please enter the Affiliate Tracking URL (e.g. https://dutchpetinc.pxf.io/QYQax6).':
    'Vui lòng nhập Liên kết Tiếp thị Liên kết / Affiliate URL (VD: https://dutchpetinc.pxf.io/QYQax6).',
  'Rating score must be between 0.0 and 5.0.': 'Điểm đánh giá phải nằm trong khoảng từ 0.0 đến 5.0.',
  'Store Brand Logo': 'Logo Thương hiệu',
  'Store Brand Logo (Optional)': 'Logo Thương hiệu (Tùy chọn)',
  'Total Reviews Count': 'Tổng số Lượt đánh giá',
  'Offer Title': 'Tiêu đề Mã giảm giá / Ưu đãi',
  'Coupon Promo Code': 'Mã Coupon (Promo Code)',
  'Discount Amount': 'Mức Giảm giá',
  'Destination URL (Tracking Link)': 'Liên kết Đích (Affiliate Tracking Link)',
  'Please select a Merchant Store.': 'Vui lòng chọn Thương hiệu Đối tác.',
  'Please enter the Offer Title.': 'Vui lòng nhập Tiêu đề Ưu đãi / Mã giảm giá.',
  'Please enter the Coupon Promo Code (or switch Offer Type to Direct Deal).':
    'Vui lòng nhập Mã Coupon (hoặc đổi Loại ưu đãi sang Direct Deal không cần mã).',
  'Please enter the Discount Amount.': 'Vui lòng nhập Mức giảm giá.',
  'Please enter the Destination URL (Tracking Link).': 'Vui lòng nhập Liên kết Đích (Tracking URL).',
  'Quick Category Setup': 'Hướng dẫn Tạo Chuyên mục Nhanh',
  'Only Category Name (*) is required. URL Slug is generated automatically from the category name; Banner Image and Editorial Description are optional.':
    'Chỉ cần nhập Tên Chuyên mục (*). Đường dẫn tĩnh (URL Slug) sẽ tự động sinh theo tên; Ảnh bìa và Mô tả chuyên mục là tùy chọn.',
  'URL Slug must contain letters or numbers (e.g. tech).': 'Đường dẫn tĩnh (URL Slug) phải chứa chữ cái hoặc số (VD: tech).',
  'Quick Article & Review Setup': 'Hướng dẫn Viết Bài & Đánh giá Nhanh',
  'Only Headline / Title (*) and Article Body Content (*) are required. URL Slug is generated automatically; Excerpt, Category, Cover Image, and Brand Sidebar are optional.':
    'Chỉ cần nhập Tiêu đề Bài viết (*) và Nội dung Bài viết (*) là có thể lưu/xuất bản. Đường dẫn Slug tự động sinh; Tóm tắt, Chuyên mục, Ảnh bìa và Cột Thương hiệu là tùy chọn.',
  'Headline / Title': 'Tiêu đề Bài viết',
  'Article URL Slug': 'Đường dẫn Tĩnh (URL Slug)',
  'Summary / Lead Excerpt (Optional)': 'Tóm tắt Mở đầu (Tùy chọn)',
  'Editorial Category (Optional)': 'Chuyên mục Bài viết (Tùy chọn)',
  'Please enter the article headline / title.': 'Vui lòng nhập Tiêu đề Bài viết.',
  'URL Slug must contain letters or numbers.': 'Đường dẫn tĩnh (URL Slug) phải chứa chữ cái hoặc số.',
  'Please write the article body content.': 'Vui lòng nhập Nội dung Bài viết.',
  'Menu Label / Title': 'Nhãn / Tiêu đề Menu',
  'Destination Target': 'Đích đến của Liên kết',
  'Please enter the menu label / title.': 'Vui lòng nhập Nhãn / Tiêu đề Menu.',
  'Please enter the destination target path or URL (e.g. /stores).':
    'Vui lòng nhập Đích đến của Liên kết (VD: /stores).',
  'Quick Static Page Setup': 'Hướng dẫn Tạo Trang Tĩnh Nhanh',
  'Only Page Title (*) and Document Content (*) are required. URL Slug and SEO Meta Title are generated automatically from the Page Title.':
    'Chỉ cần nhập Tiêu đề Trang (*) và Nội dung Tài liệu (*). Đường dẫn Slug và Tiêu đề SEO sẽ tự động sinh theo tiêu đề trang.',
  'Please enter the Page Title.': 'Vui lòng nhập Tiêu đề Trang.',
  'Please write the page content.': 'Vui lòng nhập Nội dung Trang.',
  'Please enter the staff Full Name.': 'Vui lòng nhập Họ và Tên nhân sự.',
  'Please enter a valid Email Address.': 'Vui lòng nhập Địa chỉ Email hợp lệ.',
  'Please enter the Role Name.': 'Vui lòng nhập Tên Vai trò.',
  'URL Slug': 'Đường dẫn Tĩnh (URL Slug)',
  'Official Domain *': 'Tên miền Chính thức *',
  'Affiliate Tracking URL *': 'Liên kết Tiếp thị Liên kết (Affiliate URL) *',
  'Visual Assets': 'Hình ảnh Nhận diện Thương hiệu',
  'Store Brand Logo *': 'Logo Thương hiệu *',
  'Square logo (PNG or JPG). Recommended 200x200.': 'Logo hình vuông (PNG hoặc JPG). Khuyên dùng 200x200px.',
  'Store Banner / Cover (Optional)': 'Ảnh bìa / Banner Thương hiệu (Tùy chọn)',
  'Wide banner for store coupon landing page.': 'Banner ngang hiển thị ở đầu trang mã giảm giá của thương hiệu.',
  'Store Short Summary': 'Tóm tắt Ngắn về Thương hiệu',
  "Concise summary paragraph (clamped to 2–3 lines on client) displayed right above the 'Get Coupon Alerts' button.":
    "Đoạn mô tả ngắn gọn (hiển thị 2–3 dòng trên trang chủ) nằm ngay phía trên nút 'Nhận thông báo mã giảm giá'.",
  'Short Summary (2–3 Lines)': 'Tóm tắt Ngắn (2–3 dòng)',

  'Create New Category': 'Tạo Chuyên mục Mới',
  'Configure editorial taxonomy shown in client navigation bars and category landing pages.':
    'Cấu hình chuyên mục hiển thị trên thanh điều hướng và trang danh mục bài viết.',
  'Category Information': 'Thông tin Chuyên mục',
  'Category Media & Cover': 'Hình ảnh & Ảnh bìa Chuyên mục',
  'Category Header Banner (Optional)': 'Banner Đầu trang Chuyên mục (Tùy chọn)',
  'Wide cover banner displayed at the top of category landing page.':
    'Ảnh bìa ngang hiển thị ở đầu trang chuyên mục.',
  'Display & Taxonomy': 'Hiển thị & Sắp xếp',
  'Order shown in header nav': 'Thứ tự trên thanh menu',
  'Category Active': 'Kích hoạt Chuyên mục',
  'Visible in navigation bar': 'Hiển thị trên thanh điều hướng',
  'Quick Card Preview': 'Xem trước Thẻ Chuyên mục',
  'No banner uploaded': 'Chưa tải ảnh banner',
  'Description & Editorial Notes': 'Mô tả & Ghi chú Biên tập',
  'Microsoft Word Studio Editor • 100% full-width canvas with full Ribbon support for Font Family, Font Size, Data Tables & Affiliate Blocks':
    'Trình soạn thảo Microsoft Word Studio • Khung soạn thảo toàn màn hình hỗ trợ đầy đủ Phông chữ, Cỡ chữ, Bảng biểu & Khối tiếp thị',
  'Manage All': 'Quản lý tất cả',
  'No articles currently assigned to this category.': 'Hiện chưa có bài viết nào thuộc chuyên mục này.',

  'Add New Navigation Menu Item': 'Thêm Mục Menu Điều hướng Mới',
  'Configure navigation link title, target URL, and preview live client layout in real time.':
    'Cấu hình tiêu đề liên kết, đường dẫn đích và xem trước trực tiếp bố cục menu trên trang khách.',
  'Add to Navigation': 'Thêm vào Menu',
  'Quick Link Presets': 'Mẫu Liên kết Nhanh',
  'Menu Item Configuration': 'Cấu hình Mục Menu',
  'Menu Label / Title *': 'Nhãn / Tiêu đề Menu *',
  'Visible link text in the public website navigation bar.': 'Chữ hiển thị trên thanh điều hướng của trang chủ.',
  'Target Link Type': 'Loại Liên kết Đích',
  'Custom Path / External URL': 'Đường dẫn Tùy chỉnh / URL Ngoài',
  'Category Landing Page': 'Trang Chuyên mục',
  'CMS Content Page': 'Trang Nội dung Tĩnh (CMS)',
  'Destination Target *': 'Đích đến của Liên kết *',
  'Placement & Priority': 'Vị trí & Thứ tự Ưu tiên',
  'Navigation Bar Position': 'Vị trí Thanh Điều hướng',
  'Top sticky masthead menu': 'Menu cố định đầu trang',
  'Footer Sitemap': 'Sơ đồ Chân trang (Footer)',
  'Bottom footer column': 'Cột liên kết cuối trang',
  'Display Sort Order': 'Thứ tự Sắp xếp Hiển thị',
  'Lower numbers appear further to the left (Header) or top (Footer).':
    'Số nhỏ hơn sẽ ưu tiên hiển thị bên trái (Đầu trang) hoặc phía trên (Chân trang).',
  'Link Active (Visible to Public)': 'Kích hoạt Liên kết (Hiển thị Công khai)',
  'Uncheck to hide without deleting': 'Bỏ chọn để tạm ẩn mà không cần xóa',
  'Live Client Website Preview': 'Xem trước Trực tiếp trên Trang chủ',
  'Real-time Sync': 'Đồng bộ Thời gian thực',
  'Header Nav': 'Menu Đầu trang',
  'Desktop': 'Máy tính',
  'Mobile': 'Di động',

  'Publish or update legal disclosures, about information, and compliance policy pages.':
    'Xuất bản hoặc cập nhật các trang pháp lý, giới thiệu và chính sách bảo mật.',
  'Page Content & Details': 'Nội dung & Thông tin Trang',
  'Search Engine Optimization (SEO)': 'Tối ưu hóa Công cụ Tìm kiếm (SEO)',
  'Meta Title': 'Tiêu đề SEO (Meta Title)',
  'Meta Description': 'Mô tả SEO (Meta Description)',
  'Publishing Status': 'Trạng thái Xuất bản',
  'Published & Active': 'Đã xuất bản & Hoạt động',
  'Accessible on live site': 'Có thể truy cập công khai',
  'Position in footer / legal list': 'Vị trí ở chân trang / danh sách pháp lý',
  'Google Search Preview': 'Xem trước Kết quả Tìm kiếm Google',
  'Document Content (Microsoft Word Studio)': 'Nội dung Tài liệu (Microsoft Word Studio)',
  'Word-style document editor • Full support for Font Family, Font Size, Data Tables, Alignment & A4 Paper View':
    'Trình soạn thảo chuẩn Word • Hỗ trợ đầy đủ Phông chữ, Cỡ chữ, Bảng dữ liệu, Căn lề & Khổ giấy A4',

  'Create Custom Operational Role': 'Tạo Vai trò Vận hành Tùy chỉnh',
  'Define a new operational role and configure granular module permissions. Core system permissions are granted by default and locked.':
    'Định nghĩa vai trò vận hành mới và cấu hình quyền hạn chi tiết theo từng phân hệ. Các quyền hệ thống cốt lõi được cấp mặc định và khóa cố định.',
  'Role Information': 'Thông tin Vai trò',
  'Module Permissions': 'Quyền hạn theo Phân hệ',
  'Locked • Required for All Roles': 'Đã khóa • Bắt buộc cho Mọi Vai trò',
  'Mandatory baseline permissions required to sign in and operate':
    'Các quyền nền tảng bắt buộc để đăng nhập và vận hành hệ thống',
  'Always Granted': 'Luôn được cấp',
  'Required': 'Bắt buộc',

  // Toasts, Confirm & Alert Dialog Titles/Messages & Tooltips across Admin
  'Confirm': 'Xác nhận',
  'Got it': 'Đã hiểu',
  'Close notification': 'Đóng thông báo',
  'Action Not Permitted': 'Thao tác Không được phép',
  'Cannot deactivate the Super Administrator account.': 'Không thể tạm khóa tài khoản Quản trị viên Cấp cao (Super Administrator).',
  'Cannot delete the Super Administrator account.': 'Không thể xóa tài khoản Quản trị viên Cấp cao (Super Administrator).',
  'Confirm Account Activation': 'Xác nhận Kích hoạt Tài khoản',
  'Confirm Account Deactivation': 'Xác nhận Tạm khóa Tài khoản',
  'Activate Now': 'Kích hoạt Ngay',
  'Deactivate': 'Tạm khóa',
  'Enable Two-Factor Authentication (2FA)': 'Bật Xác thực Hai lớp (2FA)',
  'Disable Two-Factor Authentication (2FA)': 'Tắt Xác thực Hai lớp (2FA)',
  'Enable 2FA': 'Bật 2FA',
  'Confirm Disable': 'Xác nhận Tắt',
  'Confirm Permanent Account Deletion': 'Xác nhận Xóa Vĩnh viễn Tài khoản',
  'Delete Account': 'Xóa Tài khoản',
  'Are you sure you want to': 'Bạn có chắc chắn muốn',
  'reactivate': 'kích hoạt lại',
  'deactivate': 'tạm khóa',
  'enable': 'bật',
  'disable': 'tắt',
  'the account for': 'tài khoản của',
  'This account will be temporarily locked and unable to sign in.': 'Tài khoản này sẽ bị tạm khóa và không thể đăng nhập.',
  'two-factor authentication (TOTP) for': 'xác thực hai lớp (TOTP) cho',
  'Account security will be reduced to password-only sign-in.': 'Mức độ bảo mật tài khoản sẽ giảm xuống chỉ dùng mật khẩu.',
  'The user will be required to enter a 6-digit verification code (Google Authenticator / Authy) upon sign-in.':
    'Người dùng sẽ được yêu cầu nhập mã xác thực 6 chữ số (Google Authenticator / Authy) khi đăng nhập.',
  'Are you sure you want to delete the account': 'Bạn có chắc chắn muốn xóa tài khoản',
  'All associated operational privileges and records will be permanently removed.':
    'Toàn bộ quyền hạn vận hành và dữ liệu liên quan sẽ bị xóa vĩnh viễn.',
  'Are you sure you want to reset the password for': 'Bạn có chắc chắn muốn đặt lại mật khẩu cho',
  'back to the system default password': 'về mật khẩu mặc định của hệ thống',
  '? You can also set a custom password on the Edit Profile screen.':
    '? Bạn cũng có thể đặt mật khẩu tùy chỉnh tại màn hình Chỉnh sửa Hồ sơ.',
  'Click to toggle status': 'Nhấn để chuyển đổi trạng thái',
  '2FA is ENABLED. Click to disable 2FA for this account': 'Đang BẬT 2FA. Nhấn để tắt 2FA cho tài khoản này',
  '2FA is DISABLED. Click to enable 2FA for this account': 'Đang TẮT 2FA. Nhấn để bật 2FA cho tài khoản này',
  'Cannot deactivate Super Administrator': 'Không thể tạm khóa Super Administrator',
  'Active. Click to DEACTIVATE this account': 'Đang hoạt động. Nhấn để TẠM KHÓA tài khoản này',
  'Deactivated. Click to REACTIVATE this account': 'Đã tạm khóa. Nhấn để KÍCH HOẠT LẠI tài khoản này',
  'Cannot delete Super Administrator account': 'Không thể xóa tài khoản Super Administrator',
  'Permanently delete account': 'Xóa vĩnh viễn tài khoản',
  'Edit account details': 'Chỉnh sửa thông tin tài khoản',
  'Delete subscriber?': 'Xóa người đăng ký?',
  'Subscriber removed': 'Đã xóa người đăng ký',
  'Copied email to clipboard': 'Đã sao chép địa chỉ email',
  'No subscribers to export': 'Không có người đăng ký nào để xuất',
  'Copy email': 'Sao chép email',
  'Delete subscriber': 'Xóa người đăng ký',
  'Saved system configuration changes!': 'Đã lưu các thay đổi cấu hình hệ thống!',
  'Reset unsaved changes to last saved values': 'Đã khôi phục các thay đổi chưa lưu về giá trị đã lưu gần nhất',
  'Role is Protected': 'Vai trò được Bảo vệ Hệ thống',
  'System Administrator role is locked and cannot be deleted.': 'Vai trò Quản trị viên Hệ thống đã được khóa bảo vệ và không thể xóa.',
  'Cannot Delete Active Role': 'Không thể Xóa Vai trò Đang sử dụng',
  'Delete Role?': 'Xóa Vai trò?',
  'Delete Role': 'Xóa Vai trò',
  'System Locked — All permissions permanently enabled': 'Hệ thống đã khóa — Toàn bộ quyền hạn luôn được bật cố định',
  'Save Permission Matrix': 'Lưu Ma trận Phân quyền',
  'Delete this custom role': 'Xóa vai trò tùy chỉnh này',
  'Required for all roles (cannot be disabled)': 'Bắt buộc cho mọi vai trò (không thể tắt)',
  'Copied asset URL to clipboard': 'Đã sao chép đường dẫn URL tệp vào bộ nhớ tạm',
  'Delete Media Asset?': 'Xóa Tệp Media?',
  'Media asset deleted': 'Đã xóa tệp Media',
  'Updated asset metadata': 'Đã cập nhật thông tin chi tiết tệp Media',
  'View live store page': 'Xem trang thương hiệu thực tế',
  'Edit store': 'Sửa thương hiệu',
  'Delete store': 'Xóa thương hiệu',
  'Preview offer details': 'Xem trước chi tiết ưu đãi',
  'Duplicate offer': 'Nhân bản ưu đãi',
  'Edit offer': 'Sửa ưu đãi',
  'Delete offer': 'Xóa ưu đãi',
  'View live article': 'Xem bài viết thực tế',
  'Edit article': 'Sửa bài viết',
  'Delete article': 'Xóa bài viết',
  'View category page': 'Xem trang chuyên mục',
  'Edit category': 'Sửa chuyên mục',
  'Delete category': 'Xóa chuyên mục',
  'Edit menu item': 'Sửa mục menu',
  'Delete menu item': 'Xóa mục menu',
  'View live page': 'Xem trang tĩnh thực tế',
  'Edit page': 'Sửa trang tĩnh',
  'Delete page': 'Xóa trang tĩnh',
  'View inquiry details': 'Xem chi tiết liên hệ',
  'Delete inquiry': 'Xóa liên hệ',
  'Profile & security settings saved successfully!': 'Đã lưu cài đặt hồ sơ & bảo mật thành công!',
  'Password updated successfully!': 'Đã cập nhật mật khẩu thành công!',
  'Two-factor authentication (2FA) enabled successfully!': 'Đã kích hoạt xác thực hai lớp (2FA) thành công!',
  'Two-factor authentication (2FA) has been disabled.': 'Đã tắt xác thực hai lớp (2FA).',
  'Recovery codes copied to clipboard!': 'Đã sao chép mã khôi phục vào bộ nhớ tạm!',
  'Terminated all other active sessions.': 'Đã đăng xuất toàn bộ các phiên hoạt động khác.',
  'Session terminated.': 'Đã kết thúc phiên đăng nhập.',

  // ============================================================================
  // 17. PAGINATION & COMMON STATUS MESSAGES
  // ============================================================================
  'Rows per page:': 'Số dòng mỗi trang:',
  'First Page': 'Trang đầu',
  'Previous Page': 'Trang trước',
  'Next Page': 'Trang tiếp',
  'Last Page': 'Trang cuối',
  'Loading offers...': 'Đang tải danh sách ưu đãi...',
  'Loading record...': 'Đang tải dữ liệu...',
  '0 offers': '0 ưu đãi',
  'No records match your current filters.': 'Không có dữ liệu nào khớp với bộ lọc hiện tại.',
  'Offers Total': 'ưu đãi tổng cộng',
  'Stores Total': 'thương hiệu tổng cộng',
  'Articles Total': 'bài viết tổng cộng',
  'Categories Total': 'chuyên mục tổng cộng',
  'Found': 'Tìm thấy',
  'matching offers': 'ưu đãi phù hợp',
  'matching stores': 'thương hiệu phù hợp',
  'matching articles': 'bài viết phù hợp',
  'matching categories': 'chuyên mục phù hợp',
  'matching results': 'kết quả phù hợp',
  'Showing': 'Hiển thị',
  'of': 'trên',
  'records': 'bản ghi',

  // ============================================================================
  // 17. ACCOUNT & SECURITY PROFILE (`/admin/profile`)
  // ============================================================================
  'Admin Workspace': 'Không gian Quản trị',
  'Security & Identity': 'Bảo mật & Danh tính',
  'Administrator Command Center': 'Trung tâm Chỉ huy Quản trị',
  'Account & Security Profile': 'Hồ sơ Tài khoản & Bảo mật',
  'Tier-1 Clearance': 'Bảo mật Cấp 1',
  'Manage cryptographic TOTP authenticators, editorial author bylines, active device audit logs, and account-wide security telemetry.': 'Quản lý xác thực TOTP mật mã, bút danh biên tập, nhật ký thiết bị hoạt động và đo từ xa bảo mật toàn tài khoản.',
  'Emergency Lockdown': 'Khóa Khẩn cấp',
  'Back to Dashboard': 'Quay lại Bảng điều khiển',
  'Session Online': 'Phiên trực tuyến',
  'Edit Photo': 'Đổi ảnh đại diện',
  '2FA Inactive': '2FA Chưa bật',
  'Security Health': 'Tình trạng Bảo mật',
  'Optimal': 'Tối ưu',
  'Action Needed': 'Cần xử lý',
  'Argon2id + TOTP Active': 'Argon2id + 2FA Đang bật',
  'Argon2id Active (No 2FA)': 'Argon2id Đang bật (Chưa có 2FA)',
  'Root Level 5': 'Cấp độ Gốc 5',
  'Clearance': 'Cấp độ Truy cập',
  'Level 5 (Root)': 'Cấp 5 (Gốc)',
  'Devices': 'Thiết bị',
  'Command Sections': 'Mục Điều hành',
  '2FA Authenticator': 'Xác thực 2FA',
  'Personal Information': 'Thông tin Cá nhân',
  'Password & Auth': 'Mật khẩu & Xác thực',
  'Active Devices': 'Thiết bị Hoạt động',
  'Security Audit Log': 'Nhật ký Bảo mật',
  'Alert Preferences': 'Cài đặt Thông báo',
  'Verified': 'Đã xác minh',
  'Live': 'Trực tiếp',
  'Setup Now': 'Cài đặt ngay',

  // 2FA & Password Challenge Gates
  'Password Verification Required': 'Yêu cầu Xác thực Mật khẩu',
  'To view and manage Two-Factor Authentication credentials, secret keys, and backup recovery codes, please verify your account master password.': 'Để xem và quản lý chứng chỉ Xác thực Hai yếu tố, khóa bí mật và mã khôi phục dự phòng, vui lòng xác thực mật khẩu chính của tài khoản.',
  'Enter Account Password': 'Nhập Mật khẩu Tài khoản',
  'Unlock 2FA Settings': 'Mở khóa Cài đặt 2FA',
  'Lock 2FA': 'Khóa Cài đặt 2FA',
  'Security Verification Required': 'Yêu cầu Xác thực Bảo mật',
  'To update your master password or manage sensitive authentication mechanisms, please authenticate with your master password or 2FA passcode.': 'Để cập nhật mật khẩu chính hoặc quản lý các cơ chế xác thực nhạy cảm, vui lòng xác thực bằng mật khẩu chính hoặc mã 2FA.',
  'Verify with Password': 'Xác thực bằng Mật khẩu',
  'Verify with 2FA TOTP': 'Xác thực bằng Mã 2FA TOTP',
  'Verify & Unlock': 'Xác thực & Mở khóa',
  'Lock Credentials': 'Khóa Quản lý Mật khẩu',
  'Enter 6-digit TOTP code': 'Nhập mã TOTP 6 chữ số',

  // 2FA Tab (Unlocked)
  'Authenticator App (RFC 6238 TOTP)': 'Ứng dụng Xác thực (RFC 6238 TOTP)',
  'Hardware and software two-factor authentication compatible with Google Authenticator, Authy, and 1Password.': 'Xác thực hai yếu tố phần mềm và phần cứng tương thích với Google Authenticator, Authy và 1Password.',
  'Two-Factor Authentication Methods': 'Phương thức Xác thực Hai yếu tố',
  'Choose your primary or secondary two-factor authentication mechanism.': 'Chọn cơ chế xác thực hai yếu tố chính hoặc dự phòng của bạn.',
  'Authenticator App': 'Ứng dụng Xác thực',
  'Work Email OTP': 'Mã OTP qua Email Công việc',
  'Hardware Security Key': 'Khóa Bảo mật Phần cứng',
  'SMS Verification': 'Xác thực qua SMS',
  'Rotating 6-digit codes generated by Google Authenticator, Authy, or 1Password.': 'Mã 6 chữ số luân phiên được tạo bởi Google Authenticator, Authy hoặc 1Password.',
  'Single-use passcodes dispatched to your verified administrator email.': 'Mã sử dụng một lần được gửi đến email quản trị viên đã xác minh của bạn.',
  'FIDO2 / WebAuthn physical security tokens (YubiKey, Touch ID, Passkey).': 'Mã thông báo bảo mật vật lý FIDO2 / WebAuthn (YubiKey, Touch ID, Passkey).',
  'Emergency cellular SMS passcode sent to registered mobile device.': 'Mật mã SMS gửi đến thiết bị di động đã đăng ký trong trường hợp khẩn cấp.',
  'Primary Method': 'Phương thức Chính',
  'Backup Method': 'Phương thức Dự phòng',
  'Enterprise Standard': 'Tiêu chuẩn Doanh nghiệp',
  'Emergency': 'Khẩn cấp',
  'Send Verification Email': 'Gửi Email Xác minh',
  'Test Email Passcode': 'Kiểm tra Mã qua Email',
  'Register Hardware Key': 'Đăng ký Khóa Phần cứng',
  'FIDO2 / WebAuthn Keys Configured': 'Khóa FIDO2 / WebAuthn Đã cấu hình',
  'No hardware keys enrolled yet': 'Chưa có khóa phần cứng nào được liên kết',
  'Connect YubiKey or Touch ID': 'Kết nối YubiKey hoặc Touch ID',
  'Disable 2FA': 'Tắt 2FA',
  'Enable 2FA Now': 'Bật 2FA Ngay',
  'Your Account is Guarded by Two-Factor Authentication': 'Tài khoản của bạn được bảo vệ bởi Xác thực Hai yếu tố',
  'Every sign-in to HeyGoodly ProCMS requires your master password plus a rotating 6-digit numeric passcode from your authenticator app.': 'Mỗi lần đăng nhập vào HeyGoodly ProCMS đều yêu cầu mật khẩu chính cộng với mã số 6 chữ số luân phiên từ ứng dụng xác thực của bạn.',
  '2FA Is Currently Disabled': '2FA Hiện Đang Bị Tắt',
  'We strongly advise enabling 2FA for all administrative accounts to safeguard commission links, partner credentials, and merchant integrations.': 'Chúng tôi khuyến nghị kích hoạt 2FA cho tất cả tài khoản quản trị để bảo vệ liên kết tiếp thị, thông tin đối tác và tích hợp người bán.',
  'Test your authenticator app sync right now to ensure your clock and passcode match.': 'Kiểm tra đồng bộ ứng dụng xác thực của bạn ngay bây giờ để đảm bảo đồng hồ và mật mã khớp nhau.',
  'Passcode Verified (Sync OK)': 'Mật mã Đã Xác minh (Đồng bộ OK)',
  'Entering 6 digits...': 'Đang nhập 6 chữ số...',
  'Invalid Passcode': 'Mật mã Không hợp lệ',
  'Type 6 digits (e.g. 123456)': 'Nhập 6 chữ số (VD: 123456)',
  'Autofill Test Code': 'Điền mã Thử nghiệm',
  'Clear': 'Xóa',
  'Emergency Backup Recovery Codes (8)': 'Mã Khôi phục Dự phòng Khẩn cấp (8)',
  'Keep these single-use codes in a safe place. They allow emergency access if you lose your mobile phone.': 'Lưu giữ các mã sử dụng một lần này ở nơi an toàn. Chúng cho phép truy cập khẩn cấp nếu bạn bị mất điện thoại di động.',
  'Reveal': 'Hiện mã',
  'Hide': 'Ẩn mã',
  'Copy All': 'Sao chép Tất cả',
  'Download .txt': 'Tải xuống .txt',
  'Each code becomes invalid immediately after one use.': 'Mỗi mã sẽ mất hiệu lực ngay sau một lần sử dụng.',
  'Regenerate 8 New Codes': 'Tạo lại 8 Mã mới',

  // Personal Information
  'Personal Information & Editorial Bio': 'Thông tin Cá nhân & Bút danh Biên tập',
  'Your identity and credentials displayed across product review bylines and audit records.': 'Danh tính và thông tin của bạn hiển thị trên các bài đánh giá sản phẩm và nhật ký hệ thống.',
  'Profile Saved': 'Đã Lưu Hồ Sơ',
  'Official Work Email *': 'Email Công việc Chính thức *',
  'Contact Phone Number': 'Số Điện thoại Liên hệ',
  'Department / Role Title': 'Phòng ban / Chức danh',
  'Preferred Timezone': 'Múi giờ Ưu tiên',
  'Author Bio & Reviewer Profile': 'Tiểu sử Tác giả & Hồ sơ Đánh giá',
  'This bio is appended to your hands-on product reviews and shopping guides.': 'Tiểu sử này được gắn vào các bài đánh giá sản phẩm thực tế và hướng dẫn mua sắm của bạn.',
  'Twitter / X Handle or URL': 'Tài khoản Twitter / X hoặc Đường dẫn',
  'Avatar Photo (Media Library or Direct Upload)': 'Ảnh Đại diện (Thư viện Media hoặc Tải lên Trực tiếp)',
  'Save Profile Changes': 'Lưu Thay đổi Hồ sơ',

  // Password & Auth Tab
  'Password & Authentication Security': 'Bảo mật Mật khẩu & Xác thực',
  'Update your administrative account password and review cryptographic hashing standards.': 'Cập nhật mật khẩu tài khoản quản trị và xem xét các tiêu chuẩn băm mật mã.',
  'Password Updated': 'Đã Cập nhật Mật khẩu',
  'Current Password *': 'Mật khẩu Hiện tại *',
  'Enter current password': 'Nhập mật khẩu hiện tại',
  'New Strong Password *': 'Mật khẩu Mới Đủ mạnh *',
  'At least 8 characters': 'Tối thiểu 8 ký tự',
  'Strong Password': 'Mật khẩu Mạnh',
  'Moderate Strength': 'Độ mạnh Trung bình',
  'Weak': 'Yếu',
  '8+ Characters': 'Từ 8 ký tự trở lên',
  'Uppercase Letter': 'Chữ hoa',
  'Number (0-9)': 'Chữ số (0-9)',
  'Special Symbol': 'Ký tự đặc biệt',
  'Confirm New Password *': 'Xác nhận Mật khẩu Mới *',
  'Re-type new password': 'Nhập lại mật khẩu mới',
  'Passwords do not match.': 'Mật khẩu xác nhận không khớp.',
  'Sign out of all other devices and terminate remote sessions': 'Đăng xuất khỏi tất cả các thiết bị khác và chấm dứt các phiên từ xa',
  'Update Master Password': 'Cập nhật Mật khẩu Chính',
  'Cryptographic Hashing Architecture': 'Kiến trúc Băm Mật mã',
  'HeyGoodly ProCMS utilizes the Argon2id memory-hard password hashing algorithm with unique salt per record, protecting against GPU and ASIC cracking attempts.': 'HeyGoodly ProCMS sử dụng thuật toán băm mật khẩu kháng bộ nhớ Argon2id với salt duy nhất cho từng bản ghi, bảo vệ chống lại các cuộc tấn công bẻ khóa bằng GPU và ASIC.',
  'Password Last Changed:': 'Mật khẩu Thay đổi Lần cuối:',

  // Active Devices Tab
  'Authorized Device Sessions': 'Phiên Thiết bị Đã Ủy quyền',
  'Hardware devices and geographic locations currently holding authenticated ProCMS tokens.': 'Các thiết bị phần cứng và vị trí địa lý hiện đang lưu trữ mã thông báo ProCMS đã xác thực.',
  'Revoke All Other Sessions': 'Hủy Tất cả Phiên khác',
  'Loading authorized device sessions...': 'Đang tải các phiên thiết bị đã ủy quyền...',
  'Active Now': 'Đang hoạt động',
  'Current Device': 'Thiết bị Hiện tại',
  'Revoke': 'Chấm dứt',
  'No authorized device sessions found.': 'Không tìm thấy phiên thiết bị đã ủy quyền nào.',

  // Security Audit Log Tab
  'Security Audit & Activity Log': 'Nhật ký Hoạt động & Kiểm tra Bảo mật',
  'Immutable chronological record of authentication attempts, credential changes, and clearance events.': 'Bản ghi thời gian bất biến về các lần xác thực, thay đổi thông tin xác thực và sự kiện cấp quyền.',
  'Retention: 90 Days': 'Thời hạn lưu: 90 Ngày',
  'Loading security audit records...': 'Đang tải nhật ký kiểm tra bảo mật...',
  'No security audit logs recorded yet.': 'Chưa có nhật ký kiểm tra bảo mật nào được ghi lại.',
  'All Event Types': 'Tất cả loại sự kiện',
  'Sign-Ins & Authentication': 'Đăng nhập & Xác thực',
  '2FA & Recovery Codes': '2FA & Mã Khôi phục',
  'Password Modifications': 'Thay đổi Mật khẩu',
  'Profile & Details Updates': 'Cập nhật Thông tin Hồ sơ',
  'Roles & Permissions': 'Vai trò & Phân quyền',
  'Filter by Event Type': 'Lọc theo Loại sự kiện',
  'Search audit records...': 'Tìm kiếm nhật ký bảo mật...',
  'Remote Session': 'Phiên từ xa',
  'Revoke Session': 'Chấm dứt Phiên',

  // Alert Preferences Tab
  'System Alerts & Notifications': 'Cảnh báo Hệ thống & Thông báo',
  'Choose which critical security and affiliate telemetry triggers dispatch an instant alert.': 'Chọn các cảnh báo bảo mật quan trọng và chỉ số tiếp thị liên kết sẽ gửi thông báo tức thì.',
  'Preferences Saved': 'Đã Lưu Tùy Chọn',
  'New Device Sign-In Alerts': 'Cảnh báo Đăng nhập Thiết bị Mới',
  'Receive immediate email notifications whenever a sign-in occurs from an unrecognized IP or browser.': 'Nhận thông báo qua email ngay lập tức khi phát hiện đăng nhập từ IP hoặc trình duyệt lạ.',
  '2FA & Credential Modification Warnings': 'Cảnh báo Sửa đổi 2FA & Thông tin Xác thực',
  'High-priority alert if 2FA status, master password, or recovery codes are regenerated.': 'Cảnh báo ưu tiên cao nếu trạng thái 2FA, mật khẩu chính hoặc mã khôi phục được tạo lại.',
  'Affiliate Click Surge / Commission Alert': 'Cảnh báo Đột biến Lượt click / Hoa hồng Tiếp thị Liên kết',
  'Get notified when an offer experiences high volume traffic or reaches commission payout thresholds.': 'Nhận thông báo khi ưu đãi có lượng truy cập tăng vọt hoặc đạt ngưỡng thanh toán hoa hồng.',
  'Expiring Coupon & Dead Offer Warnings': 'Cảnh báo Coupon Hết hạn & Ưu đãi Ngừng hoạt động',
  'Daily digest of merchant coupon codes that will expire within the next 48 hours.': 'Bản tin tổng hợp hàng ngày về các mã coupon của người bán sẽ hết hạn trong vòng 48 giờ tới.',
  'Customer Feedback & Partnership Leads': 'Phản hồi Khách hàng & Cơ hội Hợp tác',
  'Instant alert when a reader submits feedback or a merchant requests affiliate partnership.': 'Cảnh báo tức thì khi độc giả gửi phản hồi hoặc thương hiệu yêu cầu hợp tác tiếp thị liên kết.',
  'Save Notification Rules': 'Lưu Quy tắc Thông báo',

  // Wizard Modal
  'Set Up Two-Factor Authentication': 'Thiết lập Xác thực Hai yếu tố',
  'RFC 6238 TOTP Standard': 'Tiêu chuẩn RFC 6238 TOTP',
  '1. Open Google Authenticator, Microsoft Authenticator, or Authy on your mobile phone.': '1. Mở ứng dụng Google Authenticator, Microsoft Authenticator hoặc Authy trên điện thoại của bạn.',
  '2. Scan this QR Code or manually type the Secret Key below:': '2. Quét mã QR này hoặc nhập Khóa bí mật thủ công bên dưới:',
  'Manual Secret Key': 'Khóa Bí mật Thủ công',
  'Next: Verify Passcode': 'Tiếp theo: Xác minh Mật mã',
  'Enter the 6-digit confirmation code generated by your authenticator app:': 'Nhập mã xác nhận 6 chữ số được tạo bởi ứng dụng xác thực của bạn:',
  'Verifying Code...': 'Đang xác minh mã...',
  'Confirm & Activate 2FA': 'Xác nhận & Kích hoạt 2FA',
  '2FA Protection Activated!': 'Bảo vệ 2FA Đã Kích hoạt!',
  'Your administrator account is now guarded by multi-factor authentication. Store your emergency recovery backup codes in a safe place.': 'Tài khoản quản trị của bạn hiện đã được bảo vệ bởi xác thực đa yếu tố. Hãy lưu trữ các mã khôi phục dự phòng khẩn cấp ở nơi an toàn.',
  'Done & Close': 'Hoàn tất & Đóng',

  // Device & Audit Pagination
  'to': 'đến',
  'device sessions': 'phiên thiết bị',
  'audit records': 'bản ghi nhật ký',

  // ============================================================================
  // 18. ACTION BUTTONS & UI TOOLTIPS (title attributes)
  // ============================================================================
  'View on public store coupon page': 'Xem trên trang mã giảm giá thương hiệu',
  'Clone Coupon': 'Nhân bản mã giảm giá',
  'Edit Coupon': 'Chỉnh sửa mã giảm giá',
  'Delete Coupon': 'Xóa mã giảm giá',
  'View Live on Client Website': 'Xem trực tiếp trên website',
  'Clone Article': 'Nhân bản bài viết',
  'Edit Article & Content': 'Chỉnh sửa bài viết & nội dung',
  'Delete Article': 'Xóa bài viết',
  'View Live Store Page': 'Xem trang thương hiệu thực tế',
  'Clone Store': 'Nhân bản thương hiệu',
  'Edit Store & Logo': 'Chỉnh sửa thương hiệu & Logo',
  'Delete Store': 'Xóa thương hiệu',
  'View Coupons, Promo Codes & Deals in this store': 'Xem mã giảm giá & ưu đãi của cửa hàng này',
  'Click to view all coupons, promo codes & deals in this store': 'Xem tất cả mã giảm giá & ưu đãi của cửa hàng này',
  'Click to view all articles in this category': 'Xem tất cả bài viết trong danh mục này',
  'View articles in this category': 'Xem bài viết trong danh mục này',
  'Edit Category': 'Chỉnh sửa chuyên mục',
  'Delete Category': 'Xóa chuyên mục',
  'View Live Page': 'Xem trang thực tế',
  'Edit Page': 'Chỉnh sửa trang tĩnh',
  'Delete Page': 'Xóa trang tĩnh',
  'Edit Item': 'Chỉnh sửa mục',
  'Delete Item': 'Xóa mục',
  'Read Message': 'Xem nội dung tin nhắn',
  'Delete Inquiry': 'Xóa tin nhắn liên hệ',
  'First page': 'Trang đầu',
  'Previous page': 'Trang trước',
  'Next page': 'Trang tiếp',
  'Last page': 'Trang cuối',
  'Copy full event JSON': 'Sao chép toàn bộ JSON sự kiện',
  'Manage all tags centrally': 'Quản lý tất cả thẻ tag tập trung',
  'Clear search': 'Xóa tìm kiếm',
  'Click to toggle active status': 'Bấm để bật/tắt hoạt động',
  'Clear all login sessions for this user': 'Hủy toàn bộ phiên đăng nhập của người dùng này',
  'Desktop Preview (1200px)': 'Xem trước Desktop (1200px)',
  'Mobile Viewport (375px)': 'Xem trước Mobile (375px)',
  'Tablet viewport (768px)': 'Xem trước Tablet (768px)',
  'Desktop viewport (1100px)': 'Xem trước Desktop (1100px)',
  'Mobile viewport (375px)': 'Xem trước Mobile (375px)',
  'Close preview window': 'Đóng cửa sổ xem trước',
  'Terminate all other sessions immediately': 'Chấm dứt tất cả các phiên đăng nhập khác ngay lập tức',
  'Sign out of current active session': 'Đăng xuất khỏi phiên hoạt động hiện tại',
  'Revoke and sign out this remote device session': 'Thu hồi và đăng xuất phiên thiết bị này',
  'Click to copy promo code': 'Bấm để sao chép mã ưu đãi',
  'Preview offer on store page': 'Xem trước ưu đãi trên trang cửa hàng',
  'Exclusive Offer': 'Ưu đãi độc quyền',
  'Preview on live site': 'Xem trước trên website thực tế',
  'Delete login record': 'Xóa bản ghi đăng nhập',
  'Edit login record': 'Chỉnh sửa bản ghi đăng nhập',
  'Save changes': 'Lưu thay đổi',
  'Click to edit profile photo': 'Bấm để đổi ảnh đại diện',
  'View on client website': 'Xem trên website',
  'View store page on client website': 'Xem trang thương hiệu trên website',
  'Featured Article': 'Bài viết nổi bật',
  'Open Tag Management in new tab': 'Mở Quản lý Thẻ Tag trong tab mới',
  'Clear tag filter': 'Bỏ lọc thẻ tag',
  'Clear tag': 'Bỏ chọn thẻ',
  'Open Digital Media Library': 'Mở Thư viện Media số',
  'Open original image': 'Mở ảnh gốc',
  'Remove image': 'Xóa ảnh',
  'Items per page': 'Số dòng mỗi trang',
  'Undo (Ctrl+Z)': 'Hoàn tác (Ctrl+Z)',
  'Redo (Ctrl+Y)': 'Làm lại (Ctrl+Y)',
  'Fullscreen Mode': 'Chế độ toàn màn hình',
  'Exit Fullscreen': 'Thoát toàn màn hình',
  'Bold (Ctrl+B)': 'In đậm (Ctrl+B)',
  'Italic (Ctrl+I)': 'In nghiêng (Ctrl+I)',
  'Underline (Ctrl+U)': 'Gạch chân (Ctrl+U)',
  'Strikethrough': 'Gạch ngang',
  'Subscript (X₂)': 'Chỉ số dưới (X₂)',
  'Superscript (X²)': 'Chỉ số trên (X²)',
  'Font Color': 'Màu chữ',
  'Text Highlight Color': 'Màu nền tô sáng chữ',
  'Bullet List': 'Danh sách đầu dòng',
  'Numbered List': 'Danh sách đánh số',
  'Decrease Indent (Outdent)': 'Giảm lùi lề',
  'Increase Indent': 'Tăng lùi lề',
  'Line Spacing': 'Giãn cách dòng',
  'Align Left (Ctrl+L)': 'Căn trái (Ctrl+L)',
  'Align Center (Ctrl+E)': 'Căn giữa (Ctrl+E)',
  'Align Right (Ctrl+R)': 'Căn phải (Ctrl+R)',
  'Justify (Ctrl+J)': 'Căn đều hai bên (Ctrl+J)',
  'Normal Paragraph': 'Đoạn văn bình thường',
  'Main Section Heading (H2)': 'Tiêu đề chính (H2)',
  'Sub-Heading (H3)': 'Tiêu đề phụ (H3)',
  'Blockquote': 'Trích dẫn',
  'Insert Data Table': 'Chèn bảng dữ liệu',
  'Upload image from computer': 'Tải ảnh từ máy tính',
  'Shared Media Library': 'Thư viện Media dùng chung',
  'Insert Hyperlink (Ctrl+K)': 'Chèn liên kết (Ctrl+K)',
  'Insert CTA Button': 'Chèn nút kêu gọi hành động (CTA)',
  'Horizontal Divider Line': 'Đường phân cách ngang',
  'Insert Promo Deal Box': 'Chèn hộp ưu đãi khuyến mãi',
  'Pros & Cons Comparison Grid': 'Bảng so sánh Ưu & Nhược điểm',
  'Lab Editorial Verdict Box': 'Hộp kết luận & Đánh giá chuyên sâu',
  'Pre-designed Article Section Templates': 'Mẫu khung phần bài viết được thiết kế sẵn',
  'Move block up': 'Di chuyển khối lên trên',
  'Move block down': 'Di chuyển khối xuống dưới',
  'Duplicate this block': 'Nhân bản khối này',
  'Duplicate block': 'Nhân bản khối',
  'Change block border & background style': 'Đổi kiểu viền & nền khối',
  'Change block style': 'Đổi kiểu khối',
  'Insert image into this block': 'Chèn ảnh vào khối này',
  'Choose image from Media Library': 'Chọn ảnh từ Thư viện Media',
  'Delete selected block/component': 'Xóa khối/thành phần đã chọn',
  'Delete this block from article': 'Xóa khối này khỏi bài viết',
  'Zoom out (-10%)': 'Thu nhỏ (-10%)',
  'Zoom in (+10%)': 'Phóng to (+10%)',
  'Full width 100%': 'Toàn chiều rộng 100%',

  // Word Studio Enhanced Styles, Headings & Image Layouts
  'Heading & Styles': 'Tiêu đề & Kiểu chữ',
  'Paragraph': 'Đoạn văn',
  'Font': 'Phông chữ',
  'Normal': 'Bình thường',
  'Body Text': 'Văn bản',
  'Main Title': 'Tiêu đề chính',
  'Section': 'Đầu mục lớn',
  'Sub-Section': 'Đầu mục con',
  'Minor Title': 'Tiêu đề nhỏ',
  'Quote': 'Trích dẫn',
  'More Styles': 'Thêm định dạng',
  'Ready Presets': 'Mẫu có sẵn',
  'Editorial Formatting Presets': 'Mẫu định dạng bài viết có sẵn',
  'Lead / Intro Paragraph': 'Đoạn mở đầu nổi bật (Lead)',
  'Prominent 18px opening hook': 'Chữ lớn 18px thu hút người đọc ngay đầu bài',
  'Key Takeaway Box': 'Hộp Tóm tắt Ý chính',
  'Highlighted summary callout for readers': 'Khung xanh nhấn mạnh 1-2 ý chốt quan trọng',
  'Editorial Pull-Quote': 'Câu trích dẫn nổi bật',
  'Standout quote with crimson bar': 'Trích dẫn in nghiêng kèm viền đỏ thương hiệu',
  'Highlight Badge Pill': 'Thẻ Nhãn Nổi bật (Badge)',
  'Turn selection into pill badge': 'Biến chữ đang chọn thành huy hiệu nổi bật',
  'Code / Specs Snippet': 'Khối Mã / Thông số kỹ thuật',
  'Dark monospace coupon or spec block': 'Khung nền tối hiển thị mã hoặc thông số',
  'Footnote / Disclosure Note': 'Chú thích nhỏ cuối đoạn',
  'Small 12px muted caption style': 'Chữ nghiêng nhỏ 12px làm ghi chú / chú thích',
  'Full Review Outline (H1 → H3)': 'Chèn Khung Bài Review Chuẩn (H1 → H3)',
  'Auto-insert ready-to-fill review structure': 'Tự chèn sẵn dàn bài H1, H2, H3, Pros/Cons để điền',
  'Quick Insert:': 'Chèn nhanh:',
  'Insert Image': 'Chèn ảnh',
  'Image Layouts': 'Kiểu chèn ảnh',
  'Choose Image Layout Style': 'Chọn kiểu bố cục hình ảnh',
  'Single Image (Centered)': '1 Ảnh Căn giữa',
  'Balanced 80% centered card with caption': 'Ảnh căn giữa 80% cân đối kèm chú thích',
  'Full-Width Hero Image': 'Ảnh Tràn khung 100%',
  'Edge-to-edge 100% review banner photo': 'Ảnh lớn hết chiều ngang 100% cho bài review',
  'Image Left + Text Wrap': 'Ảnh bên Trái (Chữ chạy quanh)',
  'Floated left so text wraps alongside': 'Đặt ảnh trái để đoạn văn tự ôm bên phải',
  'Image Right + Text Wrap': 'Ảnh bên Phải (Chữ chạy quanh)',
  'Floated right alongside commentary': 'Đặt ảnh phải song song phần bình luận',
  '2-Image Side-by-Side Grid': 'Lưới 2 Ảnh Song song',
  'Compare 2 photos horizontally': 'Đặt 2 ảnh cạnh nhau (Trước/Sau hoặc góc chụp)',
  '3-Image Gallery Row': 'Hàng 3 Ảnh Gallery',
  '3-column product showcase strip': 'Hiển thị 3 ảnh sản phẩm theo hàng ngang',
  'Image + Feature Text Card': 'Khối Ảnh + Văn bản (2 cột)',
  'Photo + highlighted copy in 2 columns': '1 bên ảnh, 1 bên tiêu đề & mô tả nổi bật',
  'Link': 'Chèn Link',
  'Table': 'Tạo Bảng',
  'Pros & Cons': 'Ưu & Nhược điểm',
  'Callout': 'Hộp Ghi chú',
  'Deal Box': 'Hộp Ưu đãi',
  'CTA Button': 'Nút CTA',
  'Templates': 'Mẫu Khối',
  'Tip Box': 'Hộp Mẹo hay',
  'Warning Box': 'Hộp Cảnh báo',
  'Editorial Verdict Box': 'Hộp Kết luận Review',
  '2-Image Grid': 'Lưới 2 ảnh',
  '3-Image Gallery': 'Hàng 3 ảnh',
  'Image + Text': 'Ảnh + Chữ',
  'Key Takeaway': 'Ý chính',
  'Review Outline (H1–H3)': 'Dàn bài Review (H1–H3)',
  'Change Text Case': 'Đổi kiểu chữ HOA / thường',
  'Checklist (Green Checkmarks)': 'Danh sách dấu tích xanh (✓)',
  'Inline Code / Promo Pill': 'Khối mã Inline / Mã giảm giá',
  'Clear Formatting': 'Xóa định dạng chữ',
  'Default': 'Mặc định',
  'Replace Image': 'Đổi ảnh khác',
  'Edit Image': 'Sửa ảnh & cỡ',
  'Insert Images & Visual Layouts': 'Chèn Hình ảnh & Chọn Kiểu Bố cục',
  'Edit Image & Layout': 'Chỉnh sửa Hình ảnh & Bố cục',
  'Single Image': '1 Ảnh đơn',
  'Alignment & Text Wrap Style': 'Căn lề & Kiểu chữ ôm ảnh',
  'Center': 'Căn giữa',
  'Full Width': 'Toàn chiều ngang',
  'Float Left': 'Nổi bên Trái',
  'Float Right': 'Nổi bên Phải',
  'Centered figure': 'Ảnh căn giữa',
  '100% full banner': 'Tràn viền 100%',
  'Text wraps right': 'Chữ chạy bên phải',
  'Text wraps left': 'Chữ chạy bên trái',
  'Image Size / Width': 'Kích thước / Độ rộng ảnh',
  'Frame Style': 'Kiểu khung viền ảnh',
  'Card Shadow': 'Đổ bóng Card',
  'Rounded': 'Bo góc mềm',
  'Clean': 'Phẳng tối giản',
  'Image Side': 'Vị trí đặt ảnh',
  'Image Left': 'Ảnh bên Trái',
  'Image Right': 'Ảnh bên Phải',
  'Section Title': 'Tiêu đề khối',
  'Feature Commentary': 'Nội dung mô tả nổi bật',
  'Insert 2-Image Grid': 'Chèn Lưới 2 Ảnh',
  'Insert 3-Image Gallery': 'Chèn Hàng 3 Ảnh',
  'Insert Image + Text Card': 'Chèn Khối Ảnh + Chữ',
  'Update Image': 'Cập nhật Ảnh',
  'Drag corners to resize': 'Kéo 4 góc hoặc cạnh để phóng to / thu nhỏ',
  'Size:': 'Cỡ:',
  'Left': 'Trái',
  'Right': 'Phải',
  'Full': 'Đầy',
  'Drag': 'Kéo di chuyển',
  'Drag to move': 'Kéo thả đổi vị trí',
  'Drag to move anywhere': 'Nhấn giữ và kéo ảnh tới bất kỳ vị trí nào trong bài',
  'Drop here • Center': 'Thả vào đây • Căn giữa',
  'Drop Left • Text Wraps Right': 'Thả bên Trái • Chữ tự ôm bên phải',
  'Drop Right • Text Wraps Left': 'Thả bên Phải • Chữ tự ôm bên trái',
  'New Line': 'Xuống dòng',
  'Insert a new line below this block': 'Tạo dòng mới ngay bên dưới khối này',
  'Line Above': 'Dòng trên',
  'Insert a new line above this block': 'Tạo dòng mới ngay phía trên khối này',
  'Clear Style': 'Xóa style',
  'Reset Normal': 'Về chữ thường',
  'Remove all styling & reset to plain text (Ctrl+\\)': 'Xóa nhanh toàn bộ style & đưa về chữ thường (Ctrl+\\)',
  'Strip card styling and convert to plain text': 'Xóa khung style và chuyển thành chữ thường',
  'Regenerate from Brand Name': 'Tạo lại theo tên thương hiệu',
  'All': 'Tất cả',
  'Review Library': 'Thư viện Review',
  'Browse Review Library': 'Mở Thư viện Review',
  'Auto-Add 3 Sample Reviews': 'Gợi ý 3 review mẫu',
  'Add Blank Review': 'Thêm review trống',
  'Pick from Review Library': 'Chọn từ Thư viện Review',
  'Save to Library': 'Lưu vào thư viện',
  'Saved to Review Library!': 'Đã lưu mẫu vào Thư viện Review!',
  'Saved to FAQ Library!': 'Đã lưu mẫu vào Thư viện FAQ!',
  'FAQ Library': 'Thư viện FAQ',
  'Browse FAQ Library': 'Mở Thư viện FAQ',
  'Reset Default FAQs': 'Mặc định 5 câu',
  'Load 5 Default FAQs': 'Tải 5 câu FAQ mặc định',
  'Use & Edit': 'Chọn & Sửa',
  'Savings & Codes': 'Mã giảm giá & Tiết kiệm',
  'Quality & Value': 'Chất lượng & Giá trị',
  'Shipping & Service': 'Giao hàng & Hỗ trợ',
  'Balanced 4★': 'Đánh giá 4★ thực tế',
  'My Saved': 'Mẫu của tôi',
  'Promo & Checkout': 'Mã giảm giá & Thanh toán',
  'Shipping': 'Giao hàng',
  'Returns & Warranty': 'Đổi trả & Bảo hành',
  'Discounts': 'Ưu đãi thành viên',
  'Create Reusable Review Template': 'Tạo mẫu Review dùng lại',
  'Create Reusable FAQ Template': 'Tạo mẫu FAQ dùng lại',
  'Save Template': 'Lưu mẫu',
  'Search review templates...': 'Tìm kiếm mẫu review...',
  'Search FAQ templates...': 'Tìm kiếm mẫu câu hỏi FAQ...',
  'Use {brand} to auto-fill the current store name.': 'Dùng {brand} để tự động điền tên thương hiệu hiện tại.',
  'Choose realistic review templates and edit them freely for this store.': 'Chọn các mẫu review có sẵn và chỉnh sửa tự do cho thương hiệu này.',
  'Choose universal FAQ templates and edit them freely for this store.': 'Chọn các mẫu câu hỏi FAQ chung và chỉnh sửa tự do cho thương hiệu này.',
  'No matching review templates found.': 'Không tìm thấy mẫu review phù hợp.',
  'No matching FAQ templates found.': 'Không tìm thấy mẫu FAQ phù hợp.',
  'Edit Template': 'Sửa mẫu',
  'Update Template': 'Cập nhật mẫu',
  'Loading library...': 'Đang tải thư viện...',
  'Mark as default FAQ': 'Đặt làm FAQ mặc định',
  'Edit Reusable Review Template': 'Chỉnh sửa mẫu Review dùng chung',
  'Edit Reusable FAQ Template': 'Chỉnh sửa mẫu FAQ dùng chung',
  'Failed to save template': 'Không thể lưu mẫu vào máy chủ',
  'Updated template!': 'Đã cập nhật mẫu!',
  'Deleted template!': 'Đã xóa mẫu khỏi thư viện!',
  'Stored in Database': 'Lưu trong Database',
  'Add 3 from Library': 'Chèn nhanh 3 review từ thư viện',
  'Review library is empty. Create or save review templates first.': 'Thư viện review đang trống. Hãy tạo hoặc lưu mẫu review trước.',
  'No saved reviews in the library yet.': 'Chưa có mẫu review nào được lưu trong thư viện.',
  'Create a reusable review template or click "Save to Library" on any store review.': 'Tạo mẫu review dùng chung hoặc bấm "Lưu vào thư viện" ngay trên review của thương hiệu.',
  'Failed to load review library': 'Không thể tải thư viện review từ máy chủ',
  'Failed to load FAQ library': 'Không thể tải thư viện FAQ từ máy chủ',
  'Pin as Homepage Hero (Lead Story)': 'Ghim lên đầu Trang chủ (Bài tiêu điểm Hero)',
  'Displays this article in the main top Hero slot regardless of category (replaces previous Hero).': 'Hiển thị bài này ở khung lớn nhất đầu trang chủ (bất kỳ chuyên mục nào, tự thay bài Hero cũ).',
  "Add to Curated Desk · Editor's Picks": "Đưa vào Curated Desk · Editor's Picks",
  "Most recently ticked articles automatically appear at the top of Editor's Picks.": "Bài nào được tích gần nhất sẽ tự động lên đầu cột Editor's Picks.",
  'Please select an editorial category (or choose Other).': 'Vui lòng chọn ít nhất 1 chuyên mục (hoặc chọn Other / Khác).',
  'Every article must belong to at least 1 category. Pick "Other" if none of the specific categories fit.': 'Bài viết bắt buộc thuộc ít nhất 1 chuyên mục. Nếu chưa rõ chọn mục nào, hãy chọn "Other (Khác)".',

  // Order Matrix Modals, Live Previews, Settings, Tags & Media missing keys
  'Accounts are temporarily locked after reaching this number of sequential password failures.': 'Tài khoản sẽ bị tạm khóa sau khi nhập sai mật khẩu liên tiếp đúng số lần này.',
  'Active Banner': 'Bật Banner',
  'Add New Offer / Coupon': 'Thêm Mã Giảm Giá / Ưu Đãi Mới',
  'All system settings reset to factory defaults!': 'Đã khôi phục toàn bộ cấu hình hệ thống về mặc định gốc!',
  'All-time clicks': 'Tổng lượt nhấp từ trước tới nay',
  'Allows automated test suites and local development environments to authenticate using the static dev test code.': 'Cho phép bộ kiểm thử tự động và môi trường phát triển cục bộ đăng nhập bằng mã OTP thử nghiệm cố định.',
  'Arrange Order': 'Sắp xếp Thứ tự',
  'Arrange Articles by Category': 'Sắp xếp Bài viết theo Chuyên mục',
  'Arrange Category Order Matrix': 'Sắp xếp Thứ tự Chuyên mục',
  'Arrange Navigation Menu Order': 'Sắp xếp Thứ tự Menu Điều hướng',
  'Arrange Offer Order by Store': 'Sắp xếp Ưu đãi theo Thương hiệu',
  'Arrange Static Pages Order': 'Sắp xếp Thứ tự Trang Tĩnh',
  'Arrange Store Display Matrix': 'Sắp xếp Thứ tự Thương hiệu',
  'Block search engines (noindex)': 'Chặn công cụ tìm kiếm (noindex)',
  'Centralized tags (click to quick-add):': 'Thẻ tập trung (bấm để thêm nhanh):',
  'Centralized tags (click to select):': 'Thẻ tập trung (bấm để chọn):',
  'Click "x" to remove': 'Bấm "x" để gỡ',
  'Client Category Landing Page Preview': 'Xem trước Trang Chuyên mục trên Client',
  'Client Editorial Article Preview': 'Xem trước Bài viết & Đánh giá trên Client',
  'Client Store Offer & Coupon Popup Preview': 'Xem trước Thẻ Ưu đãi & Popup Mã giảm giá',
  'Configure the public FTC compliance disclosure displayed across reviews, buying guides, and coupon modals.': 'Cấu hình nội dung công bố tiếp thị liên kết (FTC) hiển thị trên bài đánh giá, cẩm nang mua sắm và popup mã giảm giá.',
  'Content of the "Dispatch" signup section at the bottom of the homepage. Signups are listed in': 'Nội dung khối đăng ký nhận bản tin ở cuối trang chủ. Danh sách đăng ký được lưu tại',
  'Cooldown window duration during which authentication requests from locked accounts are rejected.': 'Thời gian chờ khóa tạm thời mà mọi yêu cầu đăng nhập từ tài khoản bị khóa sẽ bị từ chối.',
  'Coupon Modal Popup Preview': 'Xem trước Popup Hiển thị Mã giảm giá',
  'Create Tag': 'Tạo Thẻ Mới',
  'Create a new taxonomy tag for posts & media': 'Tạo thẻ phân loại mới cho bài viết và thư viện media',
  'Custom domain': 'Tên miền hiển thị riêng',
  'Default 1200x630 image displayed when homepage and site links are shared on Facebook, X, and LinkedIn.': 'Ảnh mặc định 1200×630 hiển thị khi chia sẻ liên kết website lên Facebook, X và LinkedIn.',
  'Delete custom rule': 'Xóa quy tắc tùy chỉnh',
  'Desktop Header Live Preview (728x90)': 'Xem trước Banner Đầu trang Desktop (728×90)',
  'Drag and drop category cards into any slot (#1 → #N) to set navigation and directory display order.': 'Kéo thả các thẻ chuyên mục vào vị trí (#1 → #N) để đặt thứ tự hiển thị trên thanh điều hướng và danh bạ.',
  'Drag and drop static & legal pages into slots #1 → #N to control their display order.': 'Kéo thả các trang tĩnh & pháp lý vào vị trí #1 → #N để sắp xếp thứ tự hiển thị.',
  'Drag and drop store cards into any slot (#1 → #N) to set their display priority on the client directory.': 'Kéo thả các thẻ thương hiệu vào vị trí (#1 → #N) để thiết lập độ ưu tiên hiển thị ngoài trang khách hàng.',
  'Drag any card to swap position': 'Kéo bất kỳ thẻ nào để đổi vị trí',
  'Enable Dev 2FA Bypass': 'Bật chế độ bỏ qua 2FA cho Dev',
  'End date must be on or after start date.': 'Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.',
  'FTC Affiliate Disclosure': 'Công bố Tiếp thị Liên kết (FTC)',
  'Facebook URL': 'Liên kết Facebook',
  'Failed to load settings from database.': 'Không thể tải cấu hình hệ thống từ cơ sở dữ liệu.',
  'Failed to reset system settings': 'Không thể khôi phục cấu hình mặc định',
  'Failed to save offer.': 'Không thể lưu ưu đãi.',
  'Failed to save store.': 'Không thể lưu thương hiệu.',
  'Failed to update article order': 'Không thể cập nhật thứ tự bài viết',
  'Failed to update category order': 'Không thể cập nhật thứ tự chuyên mục',
  'Failed to update menu order': 'Không thể cập nhật thứ tự menu',
  'Failed to update offer order': 'Không thể cập nhật thứ tự ưu đãi',
  'Failed to update page order': 'Không thể cập nhật thứ tự trang tĩnh',
  'Failed to update store order': 'Không thể cập nhật thứ tự thương hiệu',
  'Filter by': 'Lọc theo',
  'Footer Links': 'Liên kết Chân trang',
  'Google Search Console Meta Tag': 'Thẻ Meta xác minh Google Search Console',
  'Header Main Nav': 'Menu Chính Đầu trang',
  'Highlight article by headline or slug...': 'Tìm nhanh bài viết theo tiêu đề hoặc slug...',
  'Highlight category by name...': 'Tìm nhanh chuyên mục theo tên...',
  'Highlight menu item...': 'Tìm nhanh mục menu...',
  'Highlight offer by title or code...': 'Tìm nhanh ưu đãi theo tiêu đề hoặc mã...',
  'Highlight page by title or slug...': 'Tìm nhanh trang tĩnh theo tiêu đề hoặc slug...',
  'Highlight store by name...': 'Tìm nhanh thương hiệu theo tên...',
  'Label registered into user authenticator apps (e.g. Google Authenticator, 1Password).': 'Nhãn hiển thị trong ứng dụng xác thực của người dùng (ví dụ: Google Authenticator, 1Password).',
  'Loading articles...': 'Đang tải danh sách bài viết...',
  'Loading categories...': 'Đang tải danh sách chuyên mục...',
  'Loading menu items...': 'Đang tải danh sách menu...',
  'Loading pages...': 'Đang tải danh sách trang tĩnh...',
  'Loading store offers...': 'Đang tải danh sách ưu đãi của thương hiệu...',
  'Loading stores...': 'Đang tải danh sách thương hiệu...',
  'Loading system configuration from PostgreSQL...': 'Đang tải cấu hình hệ thống từ PostgreSQL...',
  'Manage All Tags': 'Quản lý tất cả Thẻ',
  'No categories available to arrange.': 'Chưa có chuyên mục nào để sắp xếp.',
  'No menu items in this placement.': 'Chưa có mục menu nào ở vị trí này.',
  'No static pages available to arrange.': 'Chưa có trang tĩnh nào để sắp xếp.',
  'No stores available to arrange.': 'Chưa có thương hiệu nào để sắp xếp.',
  'No tags found matching your filters.': 'Không tìm thấy thẻ nào khớp với bộ lọc.',
  'No telemetry data recorded for this time range.': 'Chưa có dữ liệu thống kê trong khoảng thời gian này.',
  'Number of 30-second time steps permitted for clock drift compensation between server and phone.': 'Số bước 30 giây cho phép để bù sai lệch đồng hồ giữa máy chủ và điện thoại.',
  'Order matches live category page.': 'Thứ tự khớp với trang chuyên mục thực tế.',
  'Order matches live navigation bar.': 'Thứ tự khớp với thanh điều hướng thực tế.',
  'Order matches live navigation.': 'Thứ tự khớp với menu điều hướng thực tế.',
  'Order matches live static pages.': 'Thứ tự khớp với danh sách trang tĩnh thực tế.',
  'Order matches live store directory.': 'Thứ tự khớp với danh bạ thương hiệu thực tế.',
  'Order matches live store page.': 'Thứ tự khớp với trang thương hiệu thực tế.',
  'Pages': 'Trang tĩnh',
  'Pick Header or Footer placement, then drag & drop menu items into slots #1 → #N.': 'Chọn vị trí Đầu trang hoặc Chân trang, sau đó kéo thả mục menu vào vị trí #1 → #N.',
  'Pick a category, then drag & drop articles into slots #1 → #N to control display order.': 'Chọn chuyên mục, sau đó kéo thả bài viết vào các ô #1 → #N để sắp xếp thứ tự hiển thị.',
  'Pick a store, then drag & drop offers into slots #1 → #N (#1 gets the highlighted Top Offer CTA on the store page).': 'Chọn thương hiệu, sau đó kéo thả ưu đãi vào các ô #1 → #N (vị trí #1 có nút CTA nổi bật đầu trang).',
  'Public social profile URLs linked from the site header and footer.': 'Các liên kết mạng xã hội công khai hiển thị ở đầu và chân trang website.',
  'Real-time tracking': 'Theo dõi thời gian thực',
  'Remove tag': 'Gỡ thẻ',
  'Reset': 'Đặt lại',
  'Reset System Settings to Factory Defaults?': 'Khôi phục Cấu hình Hệ thống về Mặc định Gốc?',
  'Reset to Factory Baseline': 'Khôi phục Mặc định Gốc',
  'Reverted changes to saved database state': 'Đã hoàn tác thay đổi về trạng thái đã lưu trong cơ sở dữ liệu',
  'Role Name': 'Tên Vai trò',
  'Save Order': 'Lưu Thứ tự',
  'Scheduled publish time must be in the future.': 'Thời gian hẹn giờ xuất bản phải nằm trong tương lai.',
  'Search action, user, IP, target...': 'Tìm hành động, người dùng, IP, đối tượng...',
  'Search...': 'Tìm kiếm...',
  'Select a category above to arrange its articles.': 'Chọn một chuyên mục phía trên để sắp xếp bài viết.',
  'Select a store above to arrange its offers.': 'Chọn một thương hiệu phía trên để sắp xếp ưu đãi.',
  'Social Channels': 'Kênh Mạng xã hội',
  'Staff': 'Nhân sự',
  'Store': 'Thương hiệu',
  'Store Page Offer Card': 'Thẻ Ưu đãi trên Trang Thương hiệu',
  'Store Tags': 'Thẻ Thương hiệu',
  'Switch to Dark Mode': 'Chuyển sang Giao diện Tối',
  'Switch to Light Mode': 'Chuyển sang Giao diện Sáng',
  'System configuration updated successfully!': 'Cập nhật cấu hình hệ thống thành công!',
  'Tag created successfully': 'Tạo thẻ thành công',
  'Tag deleted successfully': 'Đã xóa thẻ thành công',
  'Tag updated successfully': 'Cập nhật thẻ thành công',
  'These verification tags are automatically injected into the public HTML <head> to certify ownership for Google and Bing.': 'Các thẻ xác minh này sẽ tự động được chèn vào thẻ <head> công khai để chứng thực quyền sở hữu với Google và Bing.',
  'This category has no articles yet.': 'Chuyên mục này chưa có bài viết nào.',
  'This store has no offers yet.': 'Thương hiệu này chưa có ưu đãi nào.',
  'This will restore all 50 global settings in PostgreSQL back to factory baseline defaults. Custom domain IDs, meta tags, and ads will be restored. Continue?': 'Thao tác này sẽ khôi phục toàn bộ 50 cấu hình hệ thống trong PostgreSQL về mặc định gốc. Các mã theo dõi, thẻ meta và cấu hình quảng cáo tùy chỉnh sẽ bị ghi đè. Tiếp tục?',
  'TikTok URL': 'Liên kết TikTok',
  'Twitter / X URL': 'Liên kết Twitter / X',
  'Unsaved order changes — click Save Order to apply.': 'Có thay đổi thứ tự chưa lưu — bấm Lưu Thứ tự để áp dụng.',
  'Updated article display order!': 'Đã cập nhật thứ tự hiển thị bài viết!',
  'Updated category display order!': 'Đã cập nhật thứ tự hiển thị chuyên mục!',
  'Updated menu display order!': 'Đã cập nhật thứ tự hiển thị menu!',
  'Updated offer display order!': 'Đã cập nhật thứ tự hiển thị ưu đãi!',
  'Updated page display order!': 'Đã cập nhật thứ tự hiển thị trang tĩnh!',
  'Updated store display order!': 'Đã cập nhật thứ tự hiển thị thương hiệu!',
  'Verified Buyer': 'Người mua đã xác thực',
  'View': 'Xem',
  'YouTube URL': 'Liên kết YouTube',
  'Dynamic Sitemap XML': 'Sitemap XML Tự động',
  'Dynamic Robots.txt': 'Robots.txt Tự động',
  'Real-time Auto-Sync': 'Tự đồng bộ thời gian thực',
  'Crawler Ready': 'Sẵn sàng cho Googlebot',
  'Automatically updates whenever Stores, Articles, Categories, Tags, or Static Pages change.': 'Tự động cập nhật ngay khi thêm/sửa Thương hiệu, Bài viết, Chuyên mục, Thẻ hoặc Trang tĩnh.',
  'Automatically synced with your Search Engine Indexing toggle and Canonical URL.': 'Tự động đồng bộ theo công tắc Chặn công cụ tìm kiếm và URL chính tắc (Canonical URL).',
  'Copied URL to clipboard!': 'Đã sao chép đường dẫn vào bộ nhớ tạm!',
  'Open in new tab': 'Mở trong tab mới',
  'Click Attribution by Source': 'Phân bổ Lượt nhấp theo Nguồn',
  'Breakdown of outbound clicks by source page (Store, Review, Homepage)': 'Thống kê lượt nhấp affiliate theo nguồn trang (Trang Thương hiệu, Bài Review, Trang chủ)',
  'Top Converting Articles & SubIDs': 'Bài viết & SubID Ra Click Nhiều Nhất',
  'Track which review articles and subid placements generate the most affiliate clicks': 'Theo dõi chính xác bài viết đánh giá và mã subid nào mang lại nhiều lượt nhấp affiliate nhất',
  'Top Articles': 'Top Bài viết',
  'Top SubIDs': 'Top SubID',
  'Store Page': 'Trang Thương hiệu',
  'Review Articles': 'Bài viết & Đánh giá',
  'Homepage': 'Trang chủ',
  'Category Pages': 'Trang Chuyên mục',
  'Tag Pages': 'Trang Thẻ',
  'Search Results': 'Kết quả Tìm kiếm',
  'Coupon Popup': 'Popup Mã giảm giá',
  'Direct / Untracked': 'Trực tiếp / Khác',
  'Last 30 days': '30 ngày qua',
  'No attributed clicks recorded yet.': 'Chưa có lượt nhấp theo nguồn nào được ghi nhận.',
  'Outbound clicks from Store pages, Review articles, and Homepage are tracked automatically.': 'Các lượt nhấp từ Trang Thương hiệu, Bài Review và Trang chủ sẽ được tự động ghi nhận tại đây.',
  'No review article clicks recorded yet.': 'Chưa có lượt nhấp nào từ bài viết đánh giá.',
  'Clicks from /post/[slug] links will appear here with conversion CTR.': 'Lượt nhấp từ các bài viết /post/[slug] sẽ hiển thị tại đây kèm tỷ lệ chuyển đổi CTR.',
  'No SubID click tags recorded yet.': 'Chưa có thẻ SubID nào được ghi nhận.',
  'SubID & utm_content parameters are automatically attached to every coupon and deal button.': 'Tham số subid và utm_content được tự động gắn vào mọi nút mã giảm giá và ưu đãi.',
  'Paste': 'Dán ảnh',
  'Click to upload, drag & drop, or paste (Ctrl+V / Cmd+V)': 'Bấm để tải lên, kéo thả hoặc dán ảnh (Ctrl+V / Cmd+V)',
  'Hover over this upload box and press Cmd+V / Ctrl+V to paste your copied image.': 'Di chuột vào khung tải ảnh và nhấn Cmd+V / Ctrl+V để dán ảnh vừa sao chép.',
  'No image found in clipboard. Copy an image first, then paste.': 'Không tìm thấy ảnh trong bộ nhớ tạm. Hãy sao chép (Copy Image) trước rồi dán lại.',
  'Category Tags (Minimum 1 required)': 'Thẻ phân loại (Tối thiểu 1 thẻ)',
  'Tags are required to categorize and search for images in the library.': 'Bắt buộc gắn thẻ để phân loại và tìm kiếm nhanh ảnh trong thư viện.',
  'Image will be automatically saved to the Media Library with these tags.': 'Ảnh sẽ được tự động lưu vào Thư viện Media cùng với các thẻ này.',
  'available': 'có sẵn',
  'tag': 'thẻ',
  'tags': 'thẻ',

  // ============================================================================
  // FULL PROJECT I18N AUDIT ADDITIONS (AI, AUTO-SORT, MEDIA, EDITOR, MODALS)
  // ============================================================================
  'Balanced helper for all tasks': 'Hỗ trợ cân bằng cho mọi tác vụ CMS',
  'Wirecutter-style honest reviews': 'Đánh giá trung thực chuẩn Wirecutter',
  'CTR titles, meta & keywords': 'Tiêu đề tăng CTR, thẻ meta & từ khóa',
  'Fast newsroom articles': 'Viết bài tin tức nhanh chuẩn tòa soạn',
  'Natural editorial translation': 'Dịch thuật mượt mà tự nhiên chuẩn báo chí',
  'Code, SQL & debugging': 'Hỗ trợ mã nguồn, SQL & gỡ lỗi',
  'Structured SEO review with pros/cons & FAQs': 'Bài đánh giá chuẩn SEO có bảng ưu/nhược điểm & FAQ',
  '5 high-CTR titles (<60 chars) & meta descriptions': '5 tiêu đề tăng CTR (<60 ký tự) & mô tả meta chuẩn SEO',
  'Fresh journalistic rewrite with Key Takeaways': 'Viết lại tin mới chuẩn báo chí kèm mục Điểm nổi bật',
  'Side-by-side comparison table & winner verdict': 'Bảng so sánh trực quan & kết luận sản phẩm thắng cuộc',
  '6 concise FAQ Q&As ready for schema markup': '6 cặp hỏi đáp ngắn gọn tối ưu hiển thị Google Snippet',
  'Natural editorial translation preserving Markdown': 'Dịch thuật tự nhiên giữ nguyên định dạng Markdown',
  'Weekly mix of Reviews & News with keywords': 'Lịch đăng bài kết hợp Review & Tin tức kèm từ khóa',
  'OpenRouter (All-in-One Gateway)': 'OpenRouter (Cổng AI Đa năng)',
  'Ollama (Local / Self-Hosted)': 'Ollama (Chạy Nội bộ / Tự host)',
  'Custom OpenAI-Compatible Endpoint': 'Endpoint Tương thích OpenAI Tùy chỉnh',
  '(Not required for local Ollama)': '(Không bắt buộc với Ollama chạy nội bộ)',
  'Editorial & Objective': 'Khách quan & Chuyên sâu',
  'Wirecutter / Consumer Reports style': 'Phong cách đánh giá chuẩn Wirecutter / Consumer Reports',
  'Journalistic Newsroom': 'Báo chí & Tin tức Nhanh',
  'Reuters / CNN news style': 'Phong cách tin tức súc tích chuẩn tòa soạn',
  'Friendly Buyer Guide': 'Cẩm nang Mua sắm Thân thiện',
  'Helpful shopping & coupon advice': 'Tư vấn mua sắm & mẹo săn mã giảm giá hữu ích',
  'Save as DRAFT': 'Lưu thành BẢN NHÁP',
  'Review before publishing': 'Kiểm duyệt lại trước khi xuất bản',
  'Auto-PUBLISH Immediately': 'Tự động XUẤT BẢN ngay',
  'Auto-Publish Immediately': 'Tự động xuất bản ngay',
  'Go live right after AI writes': 'Hiển thị công khai ngay sau khi AI viết xong',
  'Customer Inquiries Triage': 'Tóm tắt & Phản hồi Độc giả',
  'Language': 'Ngôn ngữ',
  'Please select a Store or enter a review topic first.': 'Vui lòng chọn một Cửa hàng hoặc nhập chủ đề đánh giá trước.',
  'Select a Store to attach DB profile & live coupons...': 'Chọn Cửa hàng để đính kèm hồ sơ & mã giảm giá thật...',
  'Search store...': 'Tìm cửa hàng...',
  'Failed to rename chat.': 'Đổi tên cuộc trò chuyện thất bại.',
  'Failed to update pin status.': 'Cập nhật trạng thái ghim thất bại.',
  'File must be smaller than 4MB.': 'Dung lượng tệp phải nhỏ hơn 4MB.',
  'Spring AI Engine': 'Lõi Spring AI',
  'AI Autopilot pipeline verified & ready!': 'Quy trình AI Tự động đã sẵn sàng hoạt động!',
  'Configure your AI Provider API Key in Settings → AI Writer to run live automation.': 'Hãy cấu hình API Key trong mục Cài đặt → AI Writer để kích hoạt chạy tự động.',
  'Use AI Assistant to import & enrich store profiles!': 'Sử dụng Trợ lý AI để quét & làm giàu thông tin thương hiệu!',
  'AI Autopilot generated': 'AI Tự động đã tạo',
  'AI Brand Scanner ready for': 'AI Quét Brand đã sẵn sàng cho',
  'article(s)': 'bài viết',
  'AI Provider Config': 'Cấu hình Nhà cung cấp AI',
  'AI Model (Optional)': 'Model AI (Tùy chọn)',
  'Product Review (/reviews)': 'Bài Đánh giá (/reviews)',
  'News Article (/news)': 'Bài Tin tức (/news)',
  'Target Length': 'Độ dài mục tiêu',
  'Select a Store to pull real details & coupons...': 'Chọn Cửa hàng để lấy thông tin & mã giảm giá thật...',
  'Select saved AI config...': 'Chọn cấu hình AI đã lưu...',
  'Search live models or type any model ID...': 'Tìm model trực tuyến hoặc nhập mã model bất kỳ...',
  'Search saved AI config (DeepSeek, OpenRouter, Ollama)...': 'Tìm cấu hình AI đã lưu (DeepSeek, OpenRouter, Ollama)...',
  'Please paste a Source URL or enter a News topic.': 'Vui lòng dán link nguồn tin hoặc nhập chủ đề tin tức.',
  'Please pick a Store or enter a review topic.': 'Vui lòng chọn một Cửa hàng hoặc nhập chủ đề review.',
  'AI Auto-Write': 'AI Tự viết bài',
  'Generate Review or News article using AI': 'Tự động viết bài Review hoặc Tin tức bằng AI',
  'Failed to auto-sort store coupons.': 'Tự động sắp xếp mã giảm giá thất bại.',
  'Need at least 2 offers to auto-sort.': 'Cần ít nhất 2 ưu đãi để sắp xếp tự động.',
  'Updated offer priority inside store!': 'Đã cập nhật thứ tự ưu tiên mã giảm giá trong cửa hàng!',
  'Failed to load store offers': 'Tải danh sách ưu đãi của cửa hàng thất bại',
  'Loading coupons & deals from PostgreSQL...': 'Đang tải mã giảm giá & ưu đãi từ cơ sở dữ liệu...',
  'Re-uploaded image successfully! All articles, stores & banners using this URL have been restored.': 'Đã upload lại ảnh thành công! Tất cả bài viết, Store & Banner gắn link ảnh này đã tự động hiện lại ảnh.',
  'Replaced image at the exact same URL! Every place using this image has been updated.': 'Đã thay thế ảnh tại đúng URL cũ! Mọi nơi đang dùng ảnh này đã tự động cập nhật.',
  'Failed to replace image.': 'Thay thế ảnh thất bại.',
  'Where This Image Is Used': 'Nơi đang dùng ảnh',
  'Where Used': 'Nơi đang dùng',
  'No articles, stores, offers, pages, or banners are currently referencing this image URL.': 'Hiện không có bài viết, Store, Offer, Page hay Banner nào đang gắn link ảnh này.',
  'Permanently Delete from Trash?': 'Xóa vĩnh viễn khỏi Thùng rác?',
  'Once permanently deleted, you can no longer re-upload an image into this original URL.': 'Sau khi xóa vĩnh viễn, bạn sẽ không thể upload đè lại vào đường dẫn URL cũ của ảnh này nữa.',
  'Delete Permanently': 'Xóa vĩnh viễn',
  'Permanently deleted image record.': 'Đã xóa vĩnh viễn bản ghi ảnh.',
  'Failed to permanently delete image.': 'Không thể xóa vĩnh viễn ảnh.',
  'Viewing: Deleted Images (Re-upload)': 'Đang xem: Ảnh đã xóa (Upload lại)',
  'Deleted Images (Re-upload)': 'Ảnh đã xóa (Upload lại)',
  'Deleted File': 'File đã xóa',
  'Inspect where this image is used': 'Kiểm tra các nơi đang dùng ảnh này',
  'Re-upload image to original URL': 'Upload lại ảnh vào đúng URL cũ',
  'Replace image (keep original URL)': 'Thay thế ảnh (giữ nguyên URL cũ)',
  'Re-upload': 'Upload lại',
  'Replacing image...': 'Đang thay ảnh...',
  'Re-upload Image (Restore URL)': 'Upload lại ảnh (Khôi phục URL)',
  'Replace Image (Keep URL)': 'Thay ảnh (Giữ nguyên URL)',
  'Are you sure you want to delete this image permanently? You can re-upload the same image anytime.': 'Bạn có chắc chắn muốn xóa ảnh này? Bạn luôn có thể tải lại ảnh vào URL cũ bất cứ lúc nào.',
  'Delete Anyway': 'Vẫn xóa ảnh',
  'If you delete it, those places will show a broken image until updated. You can re-upload the same image anytime.': 'Nếu xóa, các vị trí đang gắn link sẽ tạm mất ảnh cho đến khi bạn bấm Upload lại.',
  'Image Is Currently In Use': 'Ảnh đang được sử dụng',
  'This image is currently referenced in': 'Ảnh này hiện đang được gắn tại',
  'place(s)': 'vị trí',
  'Search tag...': 'Tìm thẻ tag...',
  'CDN / Public URL': 'Đường dẫn CDN / Công khai',
  'Centralized tag suggestions (click to quick-add):': 'Gợi ý thẻ tập trung (bấm để gắn nhanh):',
  'Dimensions:': 'Kích thước:',
  'File Details': 'Chi tiết tệp tin',
  'Filename:': 'Tên tệp:',
  'Format:': 'Định dạng:',
  'Loading media assets...': 'Đang tải thư viện ảnh...',
  'No matching images found': 'Không tìm thấy ảnh phù hợp',
  'No tags assigned': 'Chưa gắn thẻ nào',
  'Select an image to view details and tags': 'Chọn một ảnh để xem chi tiết và thẻ phân loại',
  'Tag New Image': 'Gắn thẻ cho ảnh mới',
  'Tags are required so this asset can be searched and filtered later.': 'Cần gắn thẻ để dễ dàng tìm kiếm và lọc lại ảnh sau này.',
  'Add new tag...': 'Thêm thẻ mới...',
  'Search by filename, tag (#review, #apple, #tech)...': 'Tìm theo tên file, thẻ (#review, #apple, #tech)...',
  'Type a tag and press Enter (e.g., smartphone, anker, review...)': 'Nhập thẻ và nhấn Enter (VD: smartphone, anker, review...)',
  'Image deleted from Media Library.': 'Đã xóa ảnh khỏi Thư viện Media.',
  'Image uploaded and saved to library!': 'Đã tải lên và lưu ảnh vào thư viện!',
  'Please enter at least 1 tag for the image before uploading!': 'Vui lòng nhập ít nhất 1 thẻ phân loại cho ảnh trước khi tải lên!',
  'Please enter at least 1 tag to save the image to the library!': 'Vui lòng nhập ít nhất 1 thẻ để lưu ảnh vào thư viện!',
  'Image uploaded and linked successfully!': 'Tải ảnh lên và gắn liên kết thành công!',
  'Image Preview Unavailable': 'Không thể hiển thị xem trước ảnh',
  'Uploading & cataloging with tags...': 'Đang tải lên & phân loại thẻ...',
  'PNG, JPG, WEBP or GIF (Max 10MB). High resolution recommended.': 'Hỗ trợ PNG, JPG, WEBP hoặc GIF (Tối đa 10MB). Khuyên dùng ảnh độ phân giải cao.',
  'Featured Image / Cover': 'Ảnh đại diện / Ảnh bìa',
  'Paste copied image from clipboard': 'Dán ảnh vừa sao chép từ bộ nhớ tạm',
  'Type a tag and press Enter (e.g., cover, apple, anker...)': 'Nhập thẻ và nhấn Enter (VD: cover, apple, anker...)',
  'Type a tag or click one below (e.g., review, tech, m3...)': 'Nhập thẻ hoặc bấm chọn bên dưới (VD: review, tech, m3...)',
  'Remove': 'Gỡ bỏ',
  'Upload': 'Tải lên',
  'Choose avatar from Media Library': 'Chọn avatar từ Thư viện ảnh',
  'Image must be smaller than 10MB': 'Dung lượng ảnh phải nhỏ hơn 10MB',
  'Remove avatar': 'Xóa avatar',
  'Searching saved reviewers...': 'Đang tìm người review đã lưu...',
  'Select': 'Chọn',
  'Update': 'Cập nhật',
  'Add Another Review': 'Thêm đánh giá khác',
  'Add Review': 'Thêm đánh giá',
  'Best Offer:': 'Ưu đãi tốt nhất:',
  'Coupon Codes:': 'Mã giảm giá:',
  'Daily sync': 'Đồng bộ mỗi ngày',
  'Date Label': 'Nhãn thời gian',
  'Direct Links': 'Liên kết trực tiếp',
  'Editorial': 'Biên tập',
  'Get Coupon Alert': 'Nhận thông báo mã mới',
  'Hand-Tested': 'Kiểm chứng thủ công',
  'Hand-tested & verified': 'Đã kiểm tra & xác thực thủ công',
  'Live Audited': 'Kiểm duyệt trực tiếp',
  'Merchant overview and coupon verification details.': 'Tổng quan thương hiệu và thông tin xác thực mã giảm giá.',
  'Official offers': 'Ưu đãi chính hãng',
  'Review Comment *': 'Nội dung đánh giá *',
  'Reviewer Name *': 'Tên người đánh giá *',
  'Star Rating (1 - 5)': 'Số sao đánh giá (1 - 5)',
  'Star Rating Breakdown (%)': 'Phân bổ tỷ lệ đánh giá sao (%)',
  'Verified carts': 'Giỏ hàng đã kiểm chứng',
  'Zero fake codes': 'Không có mã ảo',
  '✓ Verified': '✓ Đã xác minh',
  'Customize shopper rating breakdown percentages and individual customer review cards displayed on the store page.': 'Tùy chỉnh tỷ lệ phần trăm đánh giá sao và danh sách thẻ nhận xét khách hàng trên trang thương hiệu.',
  'Customer Reviews & Rating Breakdown': 'Đánh giá Khách hàng & Phân bổ Sao',
  'Remove Review': 'Xóa đánh giá này',
  'Banner URL must not exceed 500 characters.': 'Đường dẫn Banner không được vượt quá 500 ký tự.',
  'Banner image failed to upload to server. Please re-upload or select from Media Library.': 'Tải ảnh Banner lên máy chủ thất bại. Vui lòng tải lại hoặc chọn từ Thư viện ảnh.',
  'Logo URL must not exceed 500 characters.': 'Đường dẫn Logo không được vượt quá 500 ký tự.',
  'Logo image failed to upload to server. Please re-upload or select from Media Library.': 'Tải ảnh Logo lên máy chủ thất bại. Vui lòng tải lại hoặc chọn từ Thư viện ảnh.',
  'Short description must not exceed 500 characters.': 'Mô tả ngắn không được vượt quá 500 ký tự.',
  'URL Slug must not exceed 150 characters.': 'Đường dẫn tĩnh (Slug) không được vượt quá 150 ký tự.',
  'Template title (e.g. Membership Discount)': 'Tên mẫu FAQ (VD: Ưu đãi thành viên)',
  'Reviewer Name * (e.g. Alex T.)': 'Tên người review * (VD: Minh Anh)',
  'Template title (e.g. Fast delivery)': 'Tiêu đề mẫu (VD: Giao hàng nhanh)',
  'e.g. 3 days ago': 'VD: 3 ngày trước',
  'e.g. 2 days ago, 1 week ago': 'VD: 2 ngày trước, 1 tuần trước',
  'e.g. 25% Off': 'VD: Giảm 25%',
  'e.g. Jessica L.': 'VD: Minh Anh',
  'Failed to load stores for ordering': 'Không thể tải danh sách cửa hàng để sắp xếp',
  'Stores & Merchants': 'Thương hiệu & Cửa hàng',
  'Failed to clone store.': 'Nhân bản cửa hàng thất bại.',
  'Failed to delete store.': 'Xóa cửa hàng thất bại.',
  'Failed to toggle store status.': 'Cập nhật trạng thái cửa hàng thất bại.',
  'Enable News Side Banners': 'Bật Banner Dọc 2 Bên Trang Tin Tức',
  'Automatically shown on the left & right sides of News articles (posts without a linked Store) on Desktop.': 'Tự động hiển thị dọc 2 bên trái & phải của các bài Tin tức (bài không gắn Store) trên màn hình máy tính.',
  'Left Side Banner (Recommended 160×600 or 300×600 px)': 'Banner Lề Trái (Khuyên dùng 160×600 hoặc 300×600 px)',
  'Right Side Banner (Recommended 160×600 or 300×600 px)': 'Banner Lề Phải (Khuyên dùng 160×600 hoặc 300×600 px)',
  'Left Banner Image': 'Ảnh Banner Bên Trái',
  'Right Banner Image': 'Ảnh Banner Bên Phải',
  'Left Banner Destination URL': 'Link Đích Banner Trái',
  'Right Banner Destination URL': 'Link Đích Banner Phải',
  'Left Banner Alt / Title': 'Tiêu đề / Alt Banner Trái',
  'Right Banner Alt / Title': 'Tiêu đề / Alt Banner Phải',
  'Upload, paste (Cmd+V), or select a vertical banner image for the left side of News pages.': 'Tải lên, dán (Cmd+V) hoặc chọn ảnh banner dọc hiển thị bên lề trái trang Tin tức.',
  'Upload, paste (Cmd+V), or select a vertical banner image for the right side of News pages.': 'Tải lên, dán (Cmd+V) hoặc chọn ảnh banner dọc hiển thị bên lề phải trang Tin tức.',
  'Automatically scans RSS feeds for News and unreviewed Stores on a schedule (every 4 hours), creating fresh SEO articles.': 'Tự động quét nguồn tin RSS cho mục Tin tức và các Store chưa có bài đánh giá theo lịch (mỗi 4 giờ) để tạo bài viết SEO mới.',
  'RSS News Feed URLs (One URL per line — auto-routed to /news)': 'Danh sách URL RSS Tin tức (Mỗi dòng 1 URL — tự động đăng vào /news)',
  'Run 1 article immediately to verify your Auto-Publisher pipeline end-to-end.': 'Chạy thử ngay 1 bài viết để kiểm tra toàn bộ quy trình đăng bài tự động.',
  'Failed to fetch live model list.': 'Không thể tải danh sách model trực tuyến.',
  'No live model list returned (enter API key or type any model ID directly).': 'Không có danh sách model trả về (hãy nhập API Key hoặc gõ trực tiếp mã model).',
  'Please click "Save Changes" first before running Auto-Publisher.': 'Vui lòng bấm "Lưu thay đổi" trước khi chạy thử Auto-Publisher.',
  'Search provider...': 'Tìm nhà cung cấp...',
  'Configured & Active': 'Đã cấu hình & Sẵn sàng',
  'Load latest models from this provider': 'Tải danh sách model mới nhất từ nhà cung cấp này',
  'Needs attention': 'Cần kiểm tra cấu hình',
  'Dev Bypass Active': 'Đang bật chế độ Bypass Dev',
  'Disabled (Strict)': 'Đã tắt (Bảo mật nghiêm ngặt)',
  'Primary Brand Color Picker': 'Chọn màu chủ đạo thương hiệu',
  'Hover Brand Color Picker': 'Chọn màu hiệu ứng di chuột (Hover)',
  'Start Mo': 'Tháng BĐ',
  'Start Day': 'Ngày BĐ',
  'End Mo': 'Tháng KT',
  'End Day': 'Ngày KT',
  'Leave blank to use default theme banner': 'Để trống để dùng banner mặc định của giao diện lễ hội',
  'Added custom rule (click Save Changes to persist).': 'Đã thêm quy tắc lễ hội (bấm Lưu thay đổi để hoàn tất).',
  'Failed to load holiday settings from database.': 'Không thể tải cấu hình sự kiện lễ hội từ cơ sở dữ liệu.',
  'Failed to save holiday configuration.': 'Lưu cấu hình sự kiện lễ hội thất bại.',
  'Please enter a rule name.': 'Vui lòng nhập tên sự kiện / quy tắc.',
  'Select at least one target market.': 'Vui lòng chọn ít nhất một thị trường mục tiêu.',
  'Failed to delete inquiry': 'Xóa liên hệ thất bại',
  'Failed to update inquiry status': 'Cập nhật trạng thái liên hệ thất bại',
  'Inquiry deleted successfully': 'Đã xóa liên hệ thành công',
  'Failed to update subscriber status': 'Cập nhật trạng thái người đăng ký thất bại',
  'Subscriber deleted': 'Đã xóa người đăng ký',
  'Subscriber marked as unsubscribed': 'Đã chuyển sang trạng thái hủy đăng ký',
  'Subscriber re-activated': 'Đã kích hoạt lại người đăng ký',
  'Other': 'Khác',
  'Cannot delete the default "Other" category.': 'Không thể xóa chuyên mục mặc định "Khác".',
  'Create First Article': 'Tạo bài viết đầu tiên',
  'Loading articles from database...': 'Đang tải bài viết từ cơ sở dữ liệu...',
  'Close modal': 'Đóng cửa sổ',
  'Search articles by title, author, keyword...': 'Tìm bài viết theo tiêu đề, tác giả, từ khóa...',
  'Explore Full Editorial Archive': 'Khám phá toàn bộ kho bài viết',
  'Home': 'Trang chủ',
  'Category name must not exceed 150 characters.': 'Tên chuyên mục không được vượt quá 150 ký tự.',
  'Image URL must not exceed 500 characters.': 'Đường dẫn ảnh không được vượt quá 500 ký tự.',
  'Image cannot be a raw base64 string — please upload via the Upload button.': 'Ảnh không được để dạng chuỗi base64 thô — vui lòng tải lên bằng nút Tải lên.',
  'URL Slug must not exceed 160 characters.': 'Đường dẫn tĩnh (Slug) không được vượt quá 160 ký tự.',
  'URL Slug must not exceed 255 characters.': 'Đường dẫn tĩnh (Slug) không được vượt quá 255 ký tự.',
  'Failed to load categories for ordering': 'Không thể tải chuyên mục để sắp xếp',
  'Central taxonomy tags (click to toggle):': 'Thẻ phân loại tập trung (bấm để chọn/bỏ):',
  'Taxonomy Tags': 'Thẻ phân loại (Tags)',
  'Headline / Title (*), Editorial Category (*), and Article Body Content (*) are required. URL Slug is generated automatically; pick Other if no specific category fits.': 'Tiêu đề (*), Chuyên mục (*) và Nội dung bài viết (*) là bắt buộc. Đường dẫn Slug được tạo tự động; chọn Khác nếu chưa có chuyên mục phù hợp.',
  'Filter central tags (e.g. google, ai, tech, deals)...': 'Lọc thẻ tập trung (VD: google, ai, tech, deals)...',
  'Select Editorial Category...': 'Chọn chuyên mục bài viết...',
  'Search category...': 'Tìm chuyên mục...',
  'Search partner store...': 'Tìm cửa hàng đối tác...',
  'Article headline must not exceed 255 characters.': 'Tiêu đề bài viết không được vượt quá 255 ký tự.',
  'Cover image URL must not exceed 500 characters.': 'Đường dẫn ảnh bìa không được vượt quá 500 ký tự.',
  'Cover image cannot be a raw base64 string — please upload via the Upload button.': 'Ảnh bìa không được là chuỗi base64 thô — vui lòng tải ảnh lên qua nút Tải lên.',
  'Failed to load category articles': 'Không thể tải bài viết của chuyên mục',
  'Editor\'s Pick': 'Biên tập viên khuyên dùng',
  'No store linked → Routed to /news with side banners': 'Không gắn cửa hàng → Tự động chuyển vào mục /news kèm banner 2 bên',
  'Article deleted successfully': 'Đã xóa bài viết thành công',
  'Failed to clone article': 'Nhân bản bài viết thất bại',
  'Failed to delete article': 'Xóa bài viết thất bại',
  'Exclusive': 'Độc quyền',
  'Feedback & coupon invalid alert': 'Cảnh báo góp ý & báo mã lỗi',
  'Date Range': 'Khoảng thời gian',
  'Display publicly in store directory': 'Hiển thị công khai trên trang cửa hàng',
  'Editor Verified Badge': 'Nhãn Đã xác minh bởi Biên tập viên',
  'From Date': 'Từ ngày',
  'To Date': 'Đến ngày',
  'Highlight as exclusive partner deal': 'Làm nổi bật là ưu đãi độc quyền đối tác',
  'No Expiration': 'Không giới hạn ngày hết hạn',
  'Attach centralized tags (e.g. #deals, #black-friday, #tech) for unified discovery across review articles and store pages.': 'Gắn các thẻ tập trung (VD: #deals, #black-friday, #tech) để đồng bộ tìm kiếm giữa bài review và trang thương hiệu.',
  'Auto-selected from Store logo. Upload or pick a custom image to override.': 'Tự động lấy từ Logo cửa hàng. Có thể tải lên hoặc chọn ảnh riêng để thay thế.',
  'Runs indefinitely or within a custom date range.': 'Chạy vô thời hạn hoặc theo khoảng ngày bắt đầu – kết thúc tùy chọn.',
  'Offer Tags': 'Thẻ phân loại Ưu đãi',
  'Select a Merchant Store': 'Chọn Thương hiệu / Cửa hàng',
  'Offer Expiration': 'Thời hạn Ưu đãi',
  'Offer Status & Flags': 'Trạng thái & Nhãn Ưu đãi',
  'Offer Taxonomy & Tags': 'Phân loại & Thẻ Tag Ưu đãi',
  'Coupon code must not exceed 100 characters.': 'Mã giảm giá không được vượt quá 100 ký tự.',
  'Destination URL must not exceed 500 characters.': 'Đường dẫn đích không được vượt quá 500 ký tự.',
  'Offer image URL must not exceed 500 characters.': 'Đường dẫn ảnh ưu đãi không được vượt quá 500 ký tự.',
  'Offer image cannot be a raw base64 string — please upload via the Upload button.': 'Ảnh ưu đãi không được là chuỗi base64 thô — vui lòng tải lên bằng nút Tải lên.',
  'Offer title must not exceed 255 characters.': 'Tiêu đề ưu đãi không được vượt quá 255 ký tự.',
  'Search sort...': 'Tìm kiểu sắp xếp...',
  'Failed to clone offer.': 'Nhân bản ưu đãi thất bại.',
  'Failed to delete offer.': 'Xóa ưu đãi thất bại.',
  'Failed to toggle offer status.': 'Cập nhật trạng thái ưu đãi thất bại.',
  'Failed to update verification status.': 'Cập nhật trạng thái xác minh thất bại.',
  'Offer deleted successfully': 'Đã xóa ưu đãi thành công',
  'Destination target must not exceed 500 characters.': 'Đường dẫn đích không được vượt quá 500 ký tự.',
  'Menu title must not exceed 150 characters.': 'Tiêu đề menu không được vượt quá 150 ký tự.',
  'Failed to load navigation menus': 'Không thể tải danh sách menu điều hướng',
  'Failed to delete menu item': 'Xóa mục menu thất bại',
  'Menu item deleted successfully': 'Đã xóa mục menu thành công',
  'Page Title must not exceed 200 characters.': 'Tiêu đề trang không được vượt quá 200 ký tự.',
  'Failed to load static pages': 'Không thể tải danh sách trang tĩnh',
  'Failed to delete page': 'Xóa trang tĩnh thất bại',
  'Page deleted successfully': 'Đã xóa trang tĩnh thành công',
  'Page content is being updated...': 'Nội dung trang đang được cập nhật...',
  'Short description for SEO and taxonomy classification...': 'Mô tả ngắn phục vụ SEO và phân loại chủ đề...',
  'Show less': 'Thu gọn',
  'Suggested Central Tags:': 'Gợi ý thẻ có sẵn:',
  'Search central tags...': 'Tìm thẻ phân loại...',
  'Cellular Phone Verification': 'Xác thực qua Số điện thoại',
  'Enter Account Password *': 'Nhập mật khẩu tài khoản *',
  'Generating Secret...': 'Đang tạo khóa bảo mật...',
  'Registered Verification Email': 'Email xác thực đã đăng ký',
  'Search timezone...': 'Tìm múi giờ...',
  'Account password updated successfully in PostgreSQL!': 'Đã cập nhật mật khẩu tài khoản thành công!',
  'Backup recovery codes copied to clipboard': 'Đã sao chép mã khôi phục dự phòng',
  'Backup recovery codes downloaded to text file': 'Đã tải tệp mã khôi phục dự phòng',
  'Device session revoked successfully.': 'Đã thu hồi phiên đăng nhập thiết bị thành công.',
  'Emergency lockdown complete. All other remote sessions terminated.': 'Đã khóa khẩn cấp và đăng xuất toàn bộ các phiên từ xa khác.',
  'Failed to connect to backend 2FA service.': 'Không thể kết nối dịch vụ bảo mật 2FA.',
  'Generated 8 new single-use recovery backup codes in PostgreSQL.': 'Đã tạo mới 8 mã khôi phục dự phòng dùng một lần.',
  'New password and confirmation do not match.': 'Mật khẩu mới và mật khẩu xác nhận không khớp.',
  'Notification preferences saved successfully to database!': 'Đã lưu tùy chọn thông báo thành công!',
  'Password management unlocked.': 'Đã mở khóa quản lý mật khẩu.',
  'Password must be at least 8 characters long.': 'Mật khẩu phải có ít nhất 8 ký tự.',
  'Please enter a valid 6-digit confirmation code.': 'Vui lòng nhập mã xác nhận 6 chữ số hợp lệ.',
  'Profile details updated successfully!': 'Cập nhật thông tin hồ sơ thành công!',
  'TOTP Secret key copied to clipboard': 'Đã sao chép khóa bí mật TOTP',
  'Two-Factor Authentication (TOTP) activated successfully!': 'Đã kích hoạt Xác thực 2 lớp (2FA) thành công!',
  'Two-Factor Authentication has been disabled for this account.': 'Đã tắt Xác thực 2 lớp (2FA) cho tài khoản này.',
  'Two-factor authentication settings unlocked.': 'Đã mở khóa cài đặt xác thực 2 lớp.',
  'Configurable Operational Role': 'Vai trò vận hành tùy chỉnh',
  'Full Superuser Authorization (Immutable)': 'Toàn quyền Quản trị Tối cao (Cố định)',
  'No permissions match your filter query': 'Không có quyền hạn nào khớp với bộ lọc',
  'Search module...': 'Tìm phân hệ...',
  'Failed to delete role': 'Xóa vai trò thất bại',
  'Failed to save permissions': 'Lưu phân quyền thất bại',
  'Role deleted successfully': 'Đã xóa vai trò thành công',
  'System roles cannot be deleted.': 'Không thể xóa vai trò mặc định của hệ thống.',
  'Assigned Role:': 'Vai trò đảm nhiệm:',
  'Field': 'Trường dữ liệu',
  'IP Address:': 'Địa chỉ IP:',
  'IP Address': 'Địa chỉ IP',
  'Location:': 'Vị trí:',
  'Location': 'Vị trí',
  'None': 'Không có',
  'Platform / OS:': 'Nền tảng / Hệ điều hành:',
  'Device / OS': 'Thiết bị / Hệ điều hành',
  'Device & IP': 'Thiết bị & IP',
  'Details': 'Chi tiết',
  'Loading audit trail...': 'Đang tải nhật ký hệ thống...',
  'Module & Target': 'Phân hệ & Đối tượng',
  'No matching audit records found': 'Không tìm thấy bản ghi nhật ký phù hợp',
  'Action Tracing & Audit Trail': 'Nhật ký Truy vết & Kiểm toán Hệ thống',
  'Copied event JSON to clipboard': 'Đã sao chép dữ liệu JSON sự kiện',
  'Failed to export audit report': 'Xuất báo cáo nhật ký thất bại',
  'Preparing full audit trail report for export...': 'Đang chuẩn bị xuất báo cáo nhật ký hệ thống...',
  'Allow login to ProCMS': 'Cho phép đăng nhập vào hệ thống quản trị',
  'Assigned Role': 'Vai trò phân công',
  'Loading records from database...': 'Đang tải dữ liệu từ cơ sở dữ liệu...',
  'Chronological audit trail of sign-in timestamps, IP addresses, browser devices, and authentication methods recorded directly in PostgreSQL.': 'Nhật ký chi tiết thời gian đăng nhập, địa chỉ IP, trình duyệt/thiết bị và phương thức xác thực được lưu trực tiếp trong PostgreSQL.',
  'Search role...': 'Tìm vai trò...',
  'Privilege Scope': 'Phạm vi quyền hạn',
  'Failed to reset password.': 'Đặt lại mật khẩu thất bại.',
  'Failed to update password.': 'Cập nhật mật khẩu thất bại.',
  'Login record removed.': 'Đã xóa bản ghi đăng nhập.',
  'Login record updated.': 'Đã cập nhật bản ghi đăng nhập.',
  'No staff accounts found': 'Không tìm thấy tài khoản nhân sự nào',
  'Failed to delete staff account.': 'Xóa tài khoản nhân sự thất bại.',
  'Failed to update 2FA configuration.': 'Cập nhật cấu hình 2FA thất bại.',
  'Failed to update account status.': 'Cập nhật trạng thái tài khoản thất bại.',
  'Loading real login records from database...': 'Đang tải lịch sử đăng nhập từ cơ sở dữ liệu...',
  'Loading staff accounts...': 'Đang tải danh sách nhân sự...',
  'Login record deleted.': 'Đã xóa lịch sử đăng nhập.',
  'Login record updated successfully.': 'Cập nhật lịch sử đăng nhập thành công.',
  'The record may have been deleted or the link is invalid.': 'Bản ghi có thể đã bị xóa hoặc đường dẫn không hợp lệ.',
  'Select an option...': 'Chọn một mục...',
  'Select...': 'Chọn...',
  'Enter a valid URL Slug first': 'Vui lòng nhập đường dẫn Slug hợp lệ trước',
  'Display Position': 'Vị trí hiển thị',
  'Access Restricted': 'Giới hạn quyền truy cập',
  'this restricted administrative section': 'phân hệ quản trị giới hạn quyền này',
  '+ CTA Button': '+ Nút CTA',
  '+ Insert Promo Deal Box': '+ Chèn Hộp Ưu đãi / Deal',
  'Affiliate Blocks': 'Khối Tiếp thị Liên kết',
  'Alignment': 'Căn lề',
  'Apply & Insert into Article': 'Áp dụng & Chèn vào Bài viết',
  'Back': 'Quay lại',
  'Badge Label': 'Nhãn huy hiệu',
  'Block Style': 'Kiểu khung hiển thị',
  'Button CTA Text': 'Chữ trên nút CTA',
  'Button Destination Link (Affiliate / Checkout URL) *': 'Link đích của nút (URL Affiliate / Thanh toán) *',
  'Button Display Text *': 'Chữ hiển thị trên nút *',
  'Button Label *': 'Nhãn nút bấm *',
  'Button Style': 'Kiểu nút bấm',
  'Caption (optional)': 'Chú thích ảnh (tùy chọn)',
  'Characters:': 'Ký tự:',
  'Choose from Media Library': 'Chọn từ Thư viện Media',
  'Columns': 'Số cột',
  'Customize': 'Tùy chỉnh',
  'Deal Price *': 'Giá ưu đãi *',
  'Delete Block': 'Xóa khối',
  'Destination URL *': 'Đường dẫn đích (URL) *',
  'Divider': 'Đường kẻ phân cách',
  'Editorial & Affiliate Component Library': 'Thư viện Khối Nội dung & Tiếp thị Liên kết',
  'Feature Image *': 'Ảnh minh họa *',
  'Find': 'Tìm kiếm',
  'Frequently Asked Questions': 'Câu hỏi Thường gặp (FAQ)',
  'Full-Page Live Preview': 'Xem trước toàn trang',
  'Image Caption (Optional)': 'Chú thích ảnh (Tùy chọn)',
  'Insert': 'Chèn vào bài',
  'Insert Hyperlink': 'Chèn liên kết (Link)',
  'Insert Link': 'Chèn liên kết',
  'Insert New CTA Button': 'Chèn nút CTA mới',
  'Insert Table': 'Chèn bảng',
  'Insert Table Grid': 'Chèn lưới bảng',
  'Insert pre-designed SEO-ready content blocks with 1 click or customize their parameters.': 'Chèn nhanh các khối nội dung chuẩn SEO chỉ với 1 click hoặc tùy chỉnh thông số trước khi chèn.',
  'Key Specifications Card': 'Thẻ Thông số Kỹ thuật',
  'Layout & View': 'Bố cục & Chế độ xem',
  'Leave blank to display the raw URL.': 'Để trống để hiển thị nguyên đường dẫn URL.',
  'Live Website Preview': 'Xem trước Giao diện Website',
  'No content drafted yet...': 'Chưa có nội dung bài viết...',
  'Original List Price': 'Giá gốc niêm yết',
  'Our Lab Score': 'Điểm Đánh giá',
  'Product Name / Deal Title *': 'Tên sản phẩm / Tiêu đề Deal *',
  'Promo / Coupon Code': 'Mã giảm giá / Coupon',
  'Promo Code:': 'Mã giảm giá:',
  'Pros / Cons Grid': 'Bảng Ưu điểm / Nhược điểm',
  'Quick Insert': 'Chèn nhanh',
  'Quick Verdict:': 'Kết luận nhanh:',
  'Reading time:': 'Thời gian đọc:',
  'Rows': 'Số dòng',
  'Section Template Library': 'Thư viện Mẫu Bố cục Bài viết',
  'Select an image file from your computer': 'Chọn tệp ảnh từ máy tính của bạn',
  'Table of Contents': 'Mục lục bài viết',
  'Uploading image to server...': 'Đang tải ảnh lên máy chủ...',
  'Video': 'Video',
  'Width': 'Chiều rộng',
  'Words:': 'Số từ:',
  'Zoom:': 'Thu phóng:',
  'ℹ️ Key Takeaway Box': 'ℹ️ Khung Tóm tắt Điểm chính',
  '↺ Reset to Defaults': '↺ Khôi phục mặc định',
  '↻ Refresh TOC': '↻ Cập nhật Mục lục',
  '⚠️ Buyer Beware / Caveat': '⚠️ Lưu ý Quan trọng khi Mua',
  '✕ Delete': '✕ Xóa',
  '✕ Delete Card': '✕ Xóa thẻ',
  '✕ Delete FAQ': '✕ Xóa FAQ',
  '✕ Delete Gallery': '✕ Xóa bộ ảnh',
  '✕ Delete Grid': '✕ Xóa lưới',
  '💡 Editor\'s Testing Tip': '💡 Mẹo hay từ Biên tập viên',
  '📑 Full Review Outline (H1 → H3)': '📑 Dàn ý Bài Review Hoàn chỉnh (H1 → H3)',
  'Category Tags (Optional for upload indexing)': 'Thẻ phân loại ảnh (Tùy chọn khi tải lên)',
  'Image width percentage': 'Tỷ lệ chiều rộng ảnh (%)',
  'Display text...': 'Văn bản hiển thị...',
  'Edit raw HTML markup (or paste Markdown to auto-convert to HTML)...': 'Chỉnh sửa mã HTML trực tiếp (hoặc dán Markdown để tự chuyển sang HTML)...',
  'Paste image URL or choose from Media Library...': 'Dán URL ảnh hoặc chọn từ Thư viện Media...',
  'Search component templates...': 'Tìm mẫu khối nội dung...',
  'Write or paste your article review content here... Use the toolbar above for headings, images, quotes, and product test tables.': 'Nhập hoặc dán nội dung bài viết tại đây... Dùng thanh công cụ phía trên để định dạng tiêu đề, chèn ảnh, trích dẫn và bảng so sánh.',
  'Back to template list': 'Quay lại danh sách mẫu',
  'Decrease Font Size (A-)': 'Giảm cỡ chữ (A-)',
  'Increase Font Size (A+)': 'Tăng cỡ chữ (A+)',
  'Edit image URL, caption, alignment, frame': 'Sửa đường dẫn ảnh, chú thích, căn lề, khung viền',
  'Edit link': 'Sửa liên kết',
  'Find & Replace (Ctrl+F)': 'Tìm & Thay thế (Ctrl+F)',
  'Font Size': 'Cỡ chữ',
  'H1 — Article Main Title': 'H1 — Tiêu đề chính',
  'H2 — Major Section Heading': 'H2 — Tiêu đề mục lớn',
  'H3 — Sub-Section Heading': 'H3 — Tiêu đề mục con',
  'Insert Comparison / Specs Table': 'Chèn bảng so sánh / thông số',
  'Insert Single Image with Layout Options': 'Chèn ảnh đơn kèm tùy chọn bố cục',
  'Insert Tip, Warning, Key Takeaway, or Verdict Box': 'Chèn hộp Mẹo, Cảnh báo, Điểm chính hoặc Kết luận',
  'Open link in new tab': 'Mở liên kết trong tab mới',
  'Paste Markdown (.md) → Convert to HTML / README Preview': 'Dán Markdown (.md) → Chuyển sang HTML',
  'Preview article in real website layout (Desktop, Tablet, Mobile)': 'Xem trước bài viết theo giao diện thực tế (Máy tính, Tablet, Điện thoại)',
  'Remove link (keep text)': 'Gỡ liên kết (giữ lại chữ)',
  'Select Font Family': 'Chọn phông chữ',
  'Swap image from Media Library': 'Đổi ảnh khác từ Thư viện Media',
  'Toggle HTML Source Code Mode': 'Bật/tắt chế độ mã nguồn HTML',
  'Upload or insert image with custom layout': 'Tải lên hoặc chèn ảnh với bố cục tùy chỉnh',
  'Add at least one H2 or H3 heading first to generate a Table of Contents.': 'Hãy thêm ít nhất một tiêu đề H2 hoặc H3 trước khi tạo Mục lục.',
  'Button Destination Link is required': 'Đường dẫn đích của nút là bắt buộc',
  'Button Label is required': 'Nhãn hiển thị của nút là bắt buộc',
  'Converted pasted Markdown to clean HTML!': 'Đã chuyển đổi Markdown sang mã HTML chuẩn!',
  'Copied clean HTML!': 'Đã sao chép mã HTML!',
  'Copied link URL!': 'Đã sao chép đường dẫn liên kết!',
  'Destination URL is required': 'Đường dẫn đích (URL) là bắt buộc',
  'Highlight the text you want to convert case first.': 'Hãy bôi đen đoạn văn bản cần đổi kiểu chữ hoa/thường trước.',
  'Inserted formatted Markdown!': 'Đã chèn nội dung từ Markdown!',
  'Pasted Markdown from clipboard!': 'Đã dán Markdown từ bộ nhớ tạm!',
  'Please add at least 1 image URL or upload a photo.': 'Vui lòng thêm ít nhất 1 đường dẫn ảnh hoặc tải ảnh lên.',
  'Please click to select an article card or component inside the editor content to delete.': 'Vui lòng bấm chọn khối nội dung cần xóa bên trong trình soạn thảo.',
  'Please paste directly into the left box (Cmd+V / Ctrl+V).': 'Vui lòng dán trực tiếp vào ô bên trái (Cmd+V / Ctrl+V).',
  'Please provide an image for the 2-column Image + Text card.': 'Vui lòng chọn ảnh cho khối 2 cột Ảnh + Văn bản.',
  'Please upload, choose, or paste an image URL first.': 'Vui lòng tải lên, chọn từ thư viện hoặc dán URL ảnh trước.',
  'Product Name / Deal Title is required': 'Tên sản phẩm / Tiêu đề ưu đãi là bắt buộc',
  'Removed link': 'Đã gỡ liên kết',
  'Replaced 1 occurrence.': 'Đã thay thế 1 vị trí.',
  'Replaced article content from Markdown!': 'Đã thay thế nội dung bài viết từ Markdown!',
  'Replaced image cleanly!': 'Đã thay ảnh mới thành công!',
  'Updated link!': 'Đã cập nhật liên kết!',
  'Clear Formatting (Ctrl+\\)': 'Xóa định dạng (Ctrl+\\)',
  'Highlight': 'Tô sáng chữ',
  'Inline Code': 'Mã lệnh nội dòng',
  'Insert / Edit Link (Ctrl+K)': 'Chèn / Sửa liên kết (Ctrl+K)',
  'Turn into Heading 2': 'Chuyển thành Tiêu đề H2',
  'Turn into Heading 3': 'Chuyển thành Tiêu đề H3',
  'Find text...': 'Tìm văn bản...',
  'Replace with...': 'Thay thế bằng...',
  'Close Find & Replace (Esc)': 'Đóng Tìm & Thay thế (Esc)',
  'Match Case': 'Phân biệt chữ HOA/thường',
  'Esc Close': 'Esc Đóng',
  'Slash Commands': 'Lệnh nhanh (/)',
  '↑↓ Navigate · Enter Insert': '↑↓ Di chuyển · Enter Chèn',
  'Delete Current Column': 'Xóa cột hiện tại',
  'Delete Current Row': 'Xóa dòng hiện tại',
  'Delete Entire Table': 'Xóa toàn bộ bảng',
  'Insert Column Left': 'Chèn cột bên trái',
  'Insert Column Right': 'Chèn cột bên phải',
  'Insert Row Above': 'Chèn dòng phía trên',
  'Insert Row Below': 'Chèn dòng phía dưới',
  'Toggle First Row Header Style': 'Bật/tắt dòng tiêu đề bảng',
  'Browser WebAuthn prompt initialized. Connect YubiKey or touch Touch ID.': 'Đã khởi tạo xác thực WebAuthn trình duyệt. Hãy cắm YubiKey hoặc chạm Touch ID.',
  'Password Updated: Master password updated successfully in PostgreSQL!': 'Đã cập nhật mật khẩu tài khoản quản trị thành công!',
  'Enter category overview, buying guides, and editorial testing criteria...': 'Nhập tổng quan chuyên mục, hướng dẫn mua sắm và tiêu chí đánh giá...',
  'e.g. Technology & Computing': 'VD: Công nghệ & Máy tính',
  'e.g. Bastille Day Deals (France)': 'VD: Khuyến mãi Quốc khánh (2/9)',
  'e.g. /stores, /category/tech': 'VD: /stores, /category/tech',
  'e.g. Stores, Top Deals, Tech, About Us': 'VD: Thương hiệu, Top Deal, Công nghệ, Giới thiệu',
  'Type tag name and press Enter (e.g., deals, tech, apple, free-shipping...)': 'Nhập tên thẻ và nhấn Enter (VD: deals, tech, apple, free-shipping...)',
  'Type tag name and press Enter (e.g., tech, accessories, anker...)': 'Nhập tên thẻ và nhấn Enter (VD: tech, accessories, anker...)',
  'Type a tag name and press Enter (e.g., tech, apple, deals...)': 'Nhập tên thẻ và nhấn Enter (VD: tech, apple, deals...)',
  'Type a tag and press Enter (e.g., review, specs...)': 'Nhập thẻ và nhấn Enter (VD: review, specs...)',
  'Brief description for search engines...': 'Mô tả ngắn hiển thị trên công cụ tìm kiếm Google...',
  'Draft terms of service, privacy policy, or editorial about page content here...': 'Soạn thảo điều khoản dịch vụ, chính sách bảo mật hoặc trang giới thiệu tại đây...',
  'e.g. Editorial Guidelines & Policy': 'VD: Chính sách & Tiêu chuẩn Biên tập',
  'Every product reviewed is independently evaluated...': 'Mọi sản phẩm đánh giá đều được kiểm nghiệm độc lập thực tế...',
  'e.g. Limited-Time Spring Sale — Up to 40% Off': 'VD: Siêu Sale Mùa Xuân — Giảm tới 40%',
  'e.g. October 24, 2026 or Today': 'VD: Hôm nay hoặc 24/11/2026',
  'e.g. Tech, Reviews, Apple, Deals': 'VD: Công nghệ, Đánh giá, Apple, Khuyến mãi',
  'e.g. SEO Campaign Lead': 'VD: Trưởng nhóm Chiến dịch SEO',
  '6-digit OTP': 'Mã OTP 6 số',
  'Enter your email address...': 'Nhập địa chỉ email của bạn...',
  'e.g. Ollama Local, OpenRouter Free, OpenAI Pro...': 'VD: Ollama Nội bộ, OpenRouter Miễn phí, OpenAI Pro...',
  'Enter refund policies, shipping thresholds, and coupon stacking tips for this store...': 'Nhập chính sách hoàn tiền, điều kiện miễn phí vận chuyển và mẹo áp mã giảm giá...',
  'Saved big on my skincare routine with coupons. The code worked perfectly!': 'Tiết kiệm được kha khá nhờ mã giảm giá trên trang. Mã áp dụng thành công ngay lần đầu!',
  '2-Image Side-by-Side Comparison Grid': 'Lưới 2 ảnh đặt cạnh nhau',
  '3-Image Product Gallery Row': 'Hàng 3 ảnh trưng bày sản phẩm',
  'Choose image layout preset (Centered, Full Width, Float Left/Right, 2-Photo Grid, 3-Photo Row, Image+Text)': 'Chọn bố cục chèn ảnh (Căn giữa, Toàn chiều rộng, Trái/Phải, Lưới 2 ảnh, Hàng 3 ảnh, Ảnh + Chữ)',
  'Customize parameters for this component before inserting': 'Tùy chỉnh thông số khối nội dung trước khi chèn vào bài',
  'Embed Video (YouTube, TikTok, Vimeo, Facebook, Instagram, Loom, MP4, or <iframe>)': 'Nhúng Video (YouTube, TikTok, Vimeo, Facebook, Instagram, Loom, MP4 hoặc <iframe>)',
  'Image + Text 2-Column Block': 'Khối 2 cột Ảnh + Văn bản',
  'Preview article in real client website layout': 'Xem trước bài viết trên bố cục website thực tế',
  'Preview at Desktop article width (780px)': 'Xem trước theo khung bài viết Máy tính (780px)',
  'Preview at Mobile viewport width (375px)': 'Xem trước theo khung màn hình Điện thoại (375px)',
  'Quickly insert with default sample content': 'Chèn nhanh với nội dung mẫu mặc định',
  'Ready-to-use Editorial Formatting Styles': 'Các mẫu định dạng bài viết biên tập dựng sẵn',
  'Video preview': 'Xem trước Video',
  'A4 Paper Canvas (Word)': 'Khổ giấy A4 (Chuẩn Word)',
  'Full-Width Canvas (100%)': 'Khung soạn thảo Toàn chiều rộng (100%)',
  'Standard White Card': 'Thẻ nền trắng tiêu chuẩn',
  'Pro Emerald Card (Pros/Tip)': 'Thẻ xanh ngọc (Ưu điểm / Mẹo)',
  'Amber Caution Card (Note)': 'Thẻ vàng cảnh báo (Lưu ý)',
  'Premium Dark Card (Verdict)': 'Thẻ nền tối cao cấp (Kết luận)',
  'Minimal Borderless Section': 'Khung tối giản không viền',
  'Featured Deal Box (Red/Orange)': 'Hộp Ưu đãi Nổi bật (Đỏ/Cam)',
  '2-Image Comparison Grid': 'Lưới 2 ảnh so sánh',
  '3-Image Product Gallery': 'Bộ sưu tập 3 ảnh ngang',
  'Article Type, Brand Affiliate & Side Banners': 'Loại bài viết, Liên kết Brand & Banner 2 Bên',
  'Review articles attach a Partner Brand with direct affiliate CTA, shopper reviews & optional coupons; General/News articles attach Left & Right Side Banners (auto-popup on mobile)': 'Bài Review gắn Thương hiệu đối tác kèm nút CTA chuyển thẳng sang web hãng, đánh giá khách mua & tùy chọn ẩn/hiện mã giảm giá; Bài viết/Tin tức gắn Banner 2 bên lề (tự động thành Popup trên điện thoại)',
  'Review Brand Config': 'Cấu hình Brand Review',
  'Side Banners & Mobile Popup': 'Banner 2 Bên & Popup Mobile',
  'Article Format & Monetization Mode': 'Định dạng Bài viết & Chế độ Hiển thị',
  'Review Article (Attach Brand)': 'Bài Review (Gắn Thương hiệu / Brand)',
  'Direct affiliate CTA, reviews & optional codes': 'Link Affiliate sang thẳng web hãng, đánh giá & tùy chọn mã',
  'News / Article (2 Side Banners)': 'Bài viết / Tin tức (Gắn Banner 2 bên)',
  'Desktop left/right rails → Mobile popup': 'Banner dọc 2 bên máy tính → Popup trên điện thoại',
  'Newspaper 2-Side Banners (Desktop) → Automatic Popup (Mobile)': 'Banner 2 Bên Lề Báo Điện Tử (Máy tính) → Tự động thành Popup (Điện thoại)',
  'No store or coupon section is shown. Attached banners appear as sticky Left & Right side rails on Desktop and automatically convert into a dismissible Popup on Mobile phones.': 'Không hiển thị khối cửa hàng hay mã giảm giá. Banner được gắn sẽ nằm dọc 2 bên lề trên Máy tính và tự động biến thành Popup có nút đóng trên Điện thoại.',
  '1. Side Banners & Mobile Popup': '1. Banner 2 Bên & Popup Điện thoại',
  'Flanking left/right banners on Desktop; popup modal on Mobile.': 'Hiển thị dọc 2 bên lề trên Máy tính; tự hiện Popup trên Điện thoại.',
  'Recommends related articles below the story with thumbnails.': 'Gợi ý các bài viết liên quan bên dưới bài đọc kèm ảnh đại diện.',
  'Desktop Left + Popup': 'Lề Trái PC + Popup',
  'Desktop Right + Popup': 'Lề Phải PC + Popup',
  'Recommended vertical 160×600, 300×600 or 600×800 px.': 'Khuyên dùng ảnh khổ dọc 160×600, 300×600 hoặc 600×800 px.',
  'Left Banner Link URL': 'Link đích khi bấm Banner Trái',
  'Right Banner Link URL': 'Link đích khi bấm Banner Phải',
  'Left Banner Caption / Alt': 'Tiêu đề / Chú thích Banner Trái',
  'Right Banner Caption / Alt': 'Tiêu đề / Chú thích Banner Phải',
  'e.g. Spring Tech Event — Up to 40% Off': 'VD: Sự kiện Công nghệ Mùa Xuân — Ưu đãi tới 40%',
  'e.g. Exclusive Flash Sale': 'VD: Ưu đãi Độc quyền Hôm nay',
  'Target Partner Brand / Store': 'Thương hiệu / Cửa hàng Đối tác',
  'Select a partner brand to link...': 'Chọn thương hiệu đối tác để gắn vào bài review...',
  '★ Linked to Brand → CTA button opens Partner Brand Website directly (skips internal /store page).': '★ Đã gắn Brand → Nút CTA sẽ chuyển thẳng sang website đối tác (bỏ qua trang /store nội bộ).',
  '⚠ Select a Partner Brand above so this article routes to Product Reviews (/reviews).': '⚠ Hãy chọn một Thương hiệu đối tác ở trên để bài viết hiển thị ở mục Đánh giá (/reviews).',
  'Brand Display Name (Optional Override)': 'Tên hiển thị Thương hiệu (Tùy chọn ghi đè)',
  'Direct Affiliate / Partner CTA Link': 'Link Affiliate / Website Đối tác Trực tiếp (Nút CTA)',
  'Leave blank to auto-use the Brand\'s Affiliate / Website URL directly.': 'Để trống để hệ thống tự động lấy Link Affiliate / Website gốc của Brand.',
  'Short Brand Description': 'Mô tả ngắn giới thiệu Brand',
  'Supplementary Brand Highlights (Optional)': 'Điểm nổi bật / Mô tả bổ trợ thêm (Tùy chọn)',
  'e.g. Official Warranty • Free Shipping • 30-Day Returns': 'VD: Bảo hành chính hãng • Miễn phí vận chuyển • Đổi trả 30 ngày',
  'Right Sidebar Sections (Show / Hide)': 'Tùy chọn Hiện / Ẩn các mục Cột phải',
  '1. Brand Card & Direct Affiliate CTA': '1. Thẻ Thương hiệu & Nút CTA Affiliate',
  'Brand logo, rating, description, highlights & direct partner CTA button.': 'Logo thương hiệu, số sao, mô tả, điểm bổ trợ & nút chuyển thẳng sang web đối tác.',
  '2. Promo Codes Box (Optional)': '2. Khung Mã giảm giá (Tùy chọn Hiện / Ẩn)',
  'Hidden by default for brands that prefer direct affiliate links without coupon codes.': 'Mặc định ẨN với các brand không dùng mã giảm giá (tích chọn nếu muốn hiện mã).',
  '3. Shopper Reviews & Brand Notes': '3. Đánh giá Khách hàng & Thông tin Bổ trợ',
  'Displays verified buyer reviews and supplementary brand details.': 'Hiển thị nhận xét của người mua đã xác thực và thông tin bổ trợ thương hiệu.',
  '4. Related Lab Reviews': '4. Bài Review Liên quan',
  '5. Testing Guarantee & Tags': '5. Cam kết Kiểm định & Thẻ Tag',
  'Side Banners & Popup Preview': 'Xem trước Banner 2 Bên & Popup',
  'Desktop View (2 Side Rails)': 'Giao diện Máy tính (2 Banner 2 bên)',
  'Empty Left': 'Trống Trái',
  'Empty Right': 'Trống Phải',
  'Article Body': 'Nội dung bài báo',
  'Mobile View → Auto Popup': 'Giao diện Điện thoại → Tự thành Popup',
  '✕ Dismissible': '✕ Có nút đóng',
  'No Side Banners Attached': 'Chưa gắn Banner 2 bên',
  'Upload Left and/or Right banners on the left. On Mobile they automatically appear as a Popup!': 'Tải ảnh Banner Trái và/hoặc Phải ở cột trái. Trên điện thoại sẽ tự động hiện thành Popup!',
  'Side banners & mobile popup are currently disabled for this article.': 'Banner 2 bên & Popup điện thoại hiện đang tắt cho bài viết này.',
  'Official Brand Partner': 'Đối tác Thương hiệu Chính thức',
  'Verified Shopper Reviews': 'Đánh giá Người mua Xác thực',
  'Shopper Reviews': 'Đánh giá Khách hàng',
  'Preview Mobile Banner Popup': 'Xem thử Popup Banner Điện thoại',
  'Sponsored Popup': 'Popup Quảng cáo',

  // ============================================================================
  // GROWTH & AI HUBS (AI AUTOMATION, SOCIAL POSTIZ, ADS & S2S TRACKING)
  // ============================================================================
  'GROWTH & AI': 'TĂNG TRƯỞNG & AI',
  'AI Content & Credits': 'AI Viết Bài & Credit',
  'Social Publishing': 'Mạng Xã Hội',
  'Ads & S2S Tracking': 'Quảng Cáo & Tracking',
  'Auto-Share to Social (Postiz)': 'Tự động đăng Social (Postiz)',
  'Queues this article to all active channels with a First Comment containing': 'Đẩy bài viết này lên mọi kênh đang Active kèm First Comment chứa',
  'Auto-Queue Peak Slot': 'Vào khung giờ vàng',
  'Publish Immediately': 'Đăng ngay lập tức',
  'Storytelling Tone': 'Story kể chuyện',
  'Urgent Deal Alert': 'Săn Deal gấp',
  'Honest Review': 'Review thật',

  // Tracking Hub
  'Ads & S2S Affiliate Tracking': 'Quảng Cáo & S2S Tracking',
  'Connect Meta CAPI / TikTok EAPI, receive S2S affiliate postbacks, and detect broken landing-page tracking.': 'Gắn Meta CAPI / TikTok EAPI, nhận Postback từ Affiliate Network và tự cảnh báo nếu đứt track.js.',
  '1. Overview & Conversions': '1. Tổng Quan & Đơn Hàng',
  '2. Pixel Setup': '2. Cấu Hình Pixel',
  '3. Connection Guide & Postback': '3. Hướng Dẫn Kết Nối & Postback',
  'Clicks 24h / Total': 'Clicks 24h / Tổng',
  'Approved Payout': 'Hoa hồng Approved',
  'CAPI Sent': 'CAPI Đã Bắn',
  'CAPI Failed': 'CAPI Lỗi',
  'Network / Order': 'Network / Đơn hàng',
  'Order Status': 'Trạng thái đơn',
  'No postback conversions recorded yet.': 'Chưa có đơn hàng Postback nào.',
  'Need help finding Pixel ID, Access Token & Test Code? Click for step-by-step guide': 'Chưa biết lấy Pixel ID, Access Token & Test Code ở đâu? Bấm xem hướng dẫn chi tiết',
  'A. Meta Pixel & CAPI (Facebook / Instagram / Threads)': 'A. Meta Pixel & CAPI (Facebook / Instagram / Threads)',
  'B. TikTok Events API (EAPI v1.3)': 'B. TikTok Events API (EAPI v1.3)',
  'Pixel Name': 'Tên Pixel',
  'Test Code (optional)': 'Test Code (tùy chọn)',
  'Access Token (Meta CAPI / TikTok)': 'Access Token (Meta CAPI / TikTok)',
  'Add Pixel': 'Thêm Pixel',
  '1-Click Test': 'Test 1-Click',
  'Pixel added successfully!': 'Đã thêm Pixel thành công!',
  'Copied to clipboard!': 'Đã copy vào clipboard!',
  '3-Step Tracking Setup (Beginner-Friendly):': 'Sơ đồ kết nối Tracking trong 3 bước (dễ làm cho người mới):',
  'Step 1: External Landing Page Script (Webcake / LadiPage)': 'Bước 1: Mã nhúng cho Landing Page ngoài (Webcake / LadiPage)',
  'Step 2: Paste S2S Postback URLs into Affiliate Networks': 'Bước 2: Dán Postback URL lên Affiliate Network',

  // Social Hub
  'Social Publishing (Postiz)': 'Mạng Xã Hội (Postiz)',
  'Compose once for 4 platforms (FB, Threads, IG, TikTok) with auto First Comment & sp_id revenue attribution.': 'Soạn 1 lần đăng 4 kênh (FB, Threads, IG, TikTok), tự thả First Comment gắn sp_id đo doanh thu.',
  'Social Revenue': 'Doanh thu Social',
  '1. Compose (AI 4 Tones)': '1. Soạn Bài (AI 4 Văn Phong)',
  '2. Queue & Revenue': '2. Lịch Đăng & Doanh Thu',
  '3. Postiz Setup': '3. Cài Đặt Postiz',
  'Quick pick existing article:': 'Chọn nhanh bài viết có sẵn:',
  '-- Pick an article to auto-fill Title, Link & Image --': '-- Chọn 1 bài viết để tự điền Tiêu đề, Link & Ảnh --',
  '1-Click: AI Write & Queue Now': '1-Click: AI Viết & Lên Lịch Ngay',
  'Running 1-Click...': 'Đang chạy 1-Click...',
  'AI Write 4 Tones': 'AI Tạo 4 Văn Phong',
  'AI Writing...': 'AI đang viết...',
  'Article / Deal Title *': 'Tiêu đề bài viết / Deal *',
  'Article URL (auto-appends ?sp_id=...)': 'Link bài viết trên web (tự gắn ?sp_id=...)',
  'Short summary (optional)...': 'Ý chính ngắn (tùy chọn)...',
  'Image URL (optional)': 'URL ảnh (tùy chọn)',
  'First Comment with {link}': 'First Comment chứa {link}',
  'Publish': 'Xuất bản',
  'Revenue (sp_id)': 'Doanh thu (sp_id)',
  'Total Clicks': 'Tổng Clicks',
  'Total Posts': 'Tổng bài đăng',
  'Active Channels': 'Kênh Active',
  'Step-by-step Postiz Connection Guide (1-time setup per site):': 'Hướng dẫn kết nối Postiz chi tiết (chỉ làm 1 lần cho mỗi website):',
  'Open Postiz Dashboard': 'Mở bảng điều khiển Postiz',
  'Save Connection': 'Lưu Kết Nối',
  'Sync Postiz Channels': 'Đồng Bộ Kênh Postiz',
  'Postiz connection saved!': 'Đã lưu kết nối Postiz!',
  'Postiz channels synced successfully!': 'Đồng bộ kênh Postiz thành công!',
  'Sync failed — verify Postiz API URL & API Key.': 'Đồng bộ thất bại — kiểm tra lại Postiz URL & API Key.',
  'Platform': 'Nền tảng',
  'Channel Name': 'Tên kênh',

  // AI Automation Hub
  'AI Content Factory & Credit Wallet': 'AI Viết Bài & Ví Credit',
  'All-in-one hub: Brand Reviews, US News Rewrites, Excel Batch Queue & Core Hub AI Credits.': 'Tất cả trong 1 màn hình: Tạo Review Brand/SP, Xào Tin Báo Mỹ, chạy hàng loạt Excel & quản lý Credit AI.',
  '1. Quick Create AI': '1. Tạo Bài AI (Nhanh)',
  '2. Queue & Errors': '2. Hàng Đợi & Lỗi',
  '3. Credits & Billing': '3. Ví Credit & Gia Hạn',
  '4. Voice & Rules': '4. Cài Đặt Giọng Văn',
  'Brand / Product Review': 'Viết Review Brand / Sản phẩm',
  'Rewrite US News (1 URL)': 'Xào Tin Báo Mỹ (1 URL)',
  'Batch Upload (Excel / CSV)': 'Chạy Hàng Loạt (Excel / CSV)',
  'Brand / Product Name *': 'Tên Brand / Sản phẩm *',
  'Homepage / Affiliate URL *': 'Link Trang Chủ / Link Affiliate *',
  'Target SEO Keyword (optional)': 'Từ khóa SEO (tùy chọn)',
  'Auto-infer if left blank': 'Tự suy ra nếu để trống',
  'Writing Outline Rule': 'Dàn ý bài viết',
  'Auto-select default outline': 'Tự động chọn dàn ý chuẩn',
  'Coupons to generate': 'Số Coupon kèm theo',
  'Run AI Research & Write Now (~7-9 Credits)': 'Chạy AI Research & Viết Bài Ngay (~7-9 Credits)',
  'Paste US News URL *': 'Dán URL bài báo Mỹ *',
  'Angle / Suggested Title (optional)': 'Góc viết / Tiêu đề gợi ý (tùy chọn)',
  'Rewrite US News Now (~4-6 Credits)': 'Xào Tin Báo Mỹ Ngay (~4-6 Credits)',
  'Download Template (Excel / CSV)': 'Tải File Mẫu (Excel / CSV)',
  'Click to select Excel (.xlsx) or CSV (.csv) file': 'Bấm để chọn file Excel (.xlsx) hoặc CSV (.csv)',
  'Or quick copy-paste directly from Excel / Google Sheets (optional)': 'Hoặc copy-paste nhanh trực tiếp từ Excel / Google Sheets (tùy chọn)',
  'Credits Used': 'Credit đã dùng',
  'Total Jobs': 'Tổng Jobs',
  'Completed': 'Hoàn tất',
  'Failed / Paused': 'Lỗi / Tạm dừng',
  'Show only Failed / Out-of-Credits jobs': 'Chỉ hiển thị Job lỗi / hết Credit',
  'Open Post': 'Mở bài',
  'Post Social': 'Đăng Social',
  'Retry': 'Chạy lại',
  'Core Hub & AI Provider Connection Guide (for admins)': 'Hướng dẫn kết nối Ví Credit Core Hub & Cấu hình AI Provider (nếu chưa rõ)',
  'Open Core Hub Admin': 'Mở Core Hub Admin',
  'Save Voice & Rules': 'Lưu cấu hình giọng văn',
  'Testing...': 'Đang kiểm tra...',
  'Publishing...': 'Đang xuất bản...',
  'Syncing...': 'Đang đồng bộ...',
  'Submitting...': 'Đang gửi...',
  'Failed to save Pixel. Please check your inputs.': 'Lưu Pixel thất bại. Vui lòng kiểm tra lại thông tin.',
  'Test CAPI request failed.': 'Gửi yêu cầu Test CAPI thất bại.',
  'Please select at least 1 active social channel first.': 'Vui lòng chọn ít nhất 1 kênh mạng xã hội đang hoạt động.',
  'Post added to multi-channel publishing queue!': 'Đã đưa bài vào hàng đợi đăng đa kênh!',
  'Failed to publish social post. Please try again.': 'Đăng bài Social thất bại. Vui lòng thử lại.',
  'Target Channels:': 'Kênh sẽ đăng:',
  'No social channels connected yet.': 'Chưa kết nối kênh mạng xã hội nào.',
  'Open Postiz Setup →': 'Mở Cài Đặt Postiz →',
  'Queued for AI Research & Writing! Track live progress in the Queue tab.': 'Đã đẩy vào AI Research & Viết bài! Xem tiến trình trực tiếp tại tab Hàng Đợi.',
  'Failed to start AI job. Please check your connection & Credits.': 'Khởi chạy AI thất bại. Vui lòng kiểm tra kết nối & số dư Credit.',
  'News URL queued for SEO AI rewrite!': 'Đã đưa link báo Mỹ vào hàng đợi AI viết lại chuẩn SEO!',
  'Failed to start news rewrite job.': 'Không thể tạo job xào tin báo Mỹ.',
  'After AI finishes:': 'Sau khi AI viết xong:',
  'Use Site Default Policy': 'Dùng cấu hình mặc định của Website',
  'Save as DRAFT (Require Approval)': 'Lưu DRAFT (Chờ phê duyệt thủ công)',
  'Auto-Publish to Website': 'Tự động xuất bản lên Website',
  'Full Auto: Publish Web + Auto-Post Social': 'Tự động 100%: Xuất bản Web + Tự đăng Social',
  'Default AI Publishing & Social Policy': 'Chính sách mặc định: Phê duyệt hay Tự đăng Social',
  'When AI Finishes Writing': 'Khi AI hoàn tất bài viết',
  'Auto-Social Schedule Mode': 'Chế độ đẩy Social tự động',
  'Download Styled Excel (.xlsx)': 'Tải File Mẫu Excel Đẹp (.xlsx)',
  'Option A: Import directly from Google Sheets Link': 'Cách 1: Import trực tiếp từ Link Google Sheets',
  'Load Google Sheet': 'Tải Google Sheet',
  'Importing...': 'Đang tải...',
  'Google Sheet has no valid Brand rows.': 'Google Sheet không có dòng Brand hợp lệ nào.',
  'Failed to import Google Sheet. Check sharing permission (Anyone with link -> Viewer).': 'Không đọc được Google Sheet. Kiểm tra quyền chia sẻ (Bất kỳ ai có đường liên kết → Người xem).',
  'Available AI Credit Balance': 'Số dư Credit AI khả dụng',
  'Monthly Quota Left': 'Hạn mức gói tháng còn lại',
  '90-Day Bonus Top-up': 'Credit mua thêm (90 ngày)',
  'Monthly Usage': 'Đã dùng trong tháng',
  'Refresh Balance': 'Làm mới số dư',
  'Payment Confirmed': 'Thanh toán thành công',
  'Waiting for Transfer...': 'Đang chờ chuyển khoản...',
  'Transfer Memo (Required Exact Match)': 'Nội dung chuyển khoản (nhập chính xác)',
  'Exact Transfer Amount': 'Số tiền chuyển khoản',
  'Account / Payment Address': 'Số tài khoản / Ví nhận',
  'Most Popular': 'Phổ biến nhất',
  'Top-up Pack': 'Gói nạp thêm',
  'Monthly Plan': 'Gói thuê bao tháng',
  'Pay via VietQR': 'Thanh toán VietQR',
  'Generating QR...': 'Đang tạo mã QR...',
  'Pay via USDT': 'Thanh toán USDT',
  'Creating...': 'Đang tạo đơn...',
  'Show QR': 'Hiện mã QR',
  'Current Plan': 'Đang sử dụng',
  'Renew (+30 days)': 'Gia hạn (+30 ngày)',
  'Upgrade (Keep Credits)': 'Nâng cấp (giữ credit dư)',
  'Top-up via VietQR': 'Nạp thêm qua VietQR',
  'Available after current plan expires': 'Khả dụng sau khi hết hạn gói hiện tại',
  'Order History': 'Lịch sử đơn hàng',
  'Show cancelled': 'Hiện đơn đã hủy',
  'Hide cancelled': 'Ẩn đơn đã hủy',
  'Cancel Order': 'Hủy đơn',
  'Cancelling...': 'Đang hủy...',
  'Order cancelled.': 'Đã hủy đơn hàng.',
  'Failed to cancel order.': 'Không thể hủy đơn hàng.',
  'No active or paid orders yet.': 'Chưa có đơn hàng nào đang chờ hoặc đã thanh toán.',
  'Payment confirmed! Credits have been added to your wallet.': 'Thanh toán thành công! Credit đã tự động cộng vào ví.',
  'Payment QR generated! Scan with your banking app to complete.': 'Đã tạo mã VietQR! Quét bằng app ngân hàng để thanh toán.',
  'Failed to create payment order. Please check Core Hub connection.': 'Không thể tạo đơn thanh toán. Vui lòng kiểm tra kết nối Core Hub.',
};

/** Reverse Vietnamese -> English lookup map */
const EXACT_EN_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(EXACT_VI_MAP).map(([en, vi]) => [vi, en])
);

const ITEM_NAME_VI: Record<string, string> = {
  results: 'kết quả',
  stores: 'thương hiệu',
  offers: 'ưu đãi',
  articles: 'bài viết',
  categories: 'chuyên mục',
  'menu items': 'mục menu',
  pages: 'trang tĩnh',
  inquiries: 'liên hệ',
  subscribers: 'người đăng ký',
  users: 'nhân sự',
  records: 'bản ghi',
  media: 'tệp media',
  'media files': 'tệp media',
};

/** Pattern-based dynamic string translation (English -> Vietnamese) */
export function translateAdminStringToVi(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return raw;

  // Direct exact match
  if (EXACT_VI_MAP[trimmed]) {
    return raw.replace(trimmed, EXACT_VI_MAP[trimmed]);
  }

  let m: RegExpMatchArray | null = null;

  // Dynamic Create/Edit Page Titles & Modals
  if ((m = trimmed.match(/^Edit Offer:\s*(.+)$/i))) return `Sửa ưu đãi: ${m[1]}`;
  if ((m = trimmed.match(/^Edit Store:\s*(.+)$/i))) return `Sửa thương hiệu: ${m[1]}`;
  if ((m = trimmed.match(/^Edit Article:\s*(.+)$/i))) return `Sửa bài viết: ${m[1]}`;
  if ((m = trimmed.match(/^Edit Category:\s*(.+)$/i))) return `Sửa chuyên mục: ${m[1]}`;
  if ((m = trimmed.match(/^Edit Menu Item:\s*(.+)$/i))) return `Sửa mục menu: ${m[1]}`;
  if ((m = trimmed.match(/^Edit Page:\s*(.+)$/i))) return `Sửa trang tĩnh: ${m[1]}`;
  if ((m = trimmed.match(/^Edit Staff Account:\s*(.+)$/i))) return `Sửa tài khoản nhân sự: ${m[1]}`;
  if ((m = trimmed.match(/^Edit Staff Profile & Account:\s*(.+)$/i))) {
    return `Chỉnh sửa Hồ sơ & Tài khoản Nhân sự: ${m[1]}`;
  }
  if ((m = trimmed.match(/^Login History & Session Trace:\s*(.+)$/i))) {
    return `Lịch sử Đăng nhập & Truy vết Phiên: ${m[1]}`;
  }
  if ((m = trimmed.match(/^Trace\s*\((\d+)\)$/i))) {
    return `Truy vết (${m[1]})`;
  }
  if ((m = trimmed.match(/^(\d+)\s+sessions\s+recorded$/i))) {
    return `Đã ghi nhận ${m[1]} phiên đăng nhập`;
  }
  if ((m = trimmed.match(/^(\d+)\s+sessions$/i))) {
    return `${m[1]} phiên`;
  }
  if ((m = trimmed.match(/^Recorded new login timestamp for "(.+)"\.$/i))) {
    return `Đã ghi nhận thời điểm đăng nhập mới cho "${m[1]}".`;
  }
  if ((m = trimmed.match(/^Default Password\s*\((.+)\)$/i))) {
    return `Mật khẩu Mặc định (${m[1]})`;
  }
  if ((m = trimmed.match(/^Password reset to default:\s*(.+)$/i))) {
    return `Đã đặt lại về mật khẩu mặc định: ${m[1]}`;
  }
  if ((m = trimmed.match(/^Custom password applied:\s*(.+)$/i))) {
    return `Đã áp dụng mật khẩu tùy chỉnh: ${m[1]}`;
  }
  if ((m = trimmed.match(/^Initial password set to default\s*\((.+)\)$/i))) {
    return `Đã đặt mật khẩu khởi tạo về mặc định (${m[1]})`;
  }
  if ((m = trimmed.match(/^Reset password for "(.+)" \((.+)\) back to the system default password \((.+)\)\?$/i))) {
    return `Bạn có chắc muốn đặt lại mật khẩu của "${m[1]}" (${m[2]}) về mật khẩu mặc định hệ thống (${m[3]}) không?`;
  }
  if ((m = trimmed.match(/^Update password for "(.+)" \((.+)\) to your custom password\?$/i))) {
    return `Bạn có chắc muốn cập nhật mật khẩu của "${m[1]}" (${m[2]}) sang mật khẩu tùy chỉnh vừa nhập không?`;
  }
  if ((m = trimmed.match(/^Password for "(.+)" has been reset to default \((.+)\)\.$/i))) {
    return `Mật khẩu của "${m[1]}" đã được đặt lại về mặc định (${m[2]}).`;
  }
  if ((m = trimmed.match(/^Password for "(.+)" reset to default \((.+)\) and copied to clipboard!$/i))) {
    return `Mật khẩu của "${m[1]}" đã đặt về mặc định (${m[2]}) và sao chép vào bộ nhớ tạm!`;
  }
  if ((m = trimmed.match(/^Custom password updated for "(.+)"\.$/i))) {
    return `Đã cập nhật mật khẩu tùy chỉnh cho "${m[1]}".`;
  }
  if ((m = trimmed.match(/^Saved profile & account settings for "(.+)"\.$/i))) {
    return `Đã lưu thông tin hồ sơ & tài khoản cho "${m[1]}".`;
  }
  if ((m = trimmed.match(/^Created staff account "(.+)"\.$/i))) {
    return `Đã tạo tài khoản nhân sự "${m[1]}".`;
  }
  if ((m = trimmed.match(/^Account "(.+)" reactivated successfully!$/i))) {
    return `Đã kích hoạt lại tài khoản "${m[1]}" thành công!`;
  }
  if ((m = trimmed.match(/^Account "(.+)" has been deactivated\.$/i))) {
    return `Tài khoản "${m[1]}" đã bị tạm khóa.`;
  }
  if ((m = trimmed.match(/^2FA enabled for "(.+)"!$/i))) {
    return `Đã bật xác thực 2 lớp (2FA) cho "${m[1]}"!`;
  }
  if ((m = trimmed.match(/^2FA disabled for "(.+)"\.$/i))) {
    return `Đã tắt xác thực 2 lớp (2FA) cho "${m[1]}".`;
  }
  if ((m = trimmed.match(/^Account "(.+)" permanently deleted!$/i))) {
    return `Đã xóa vĩnh viễn tài khoản "${m[1]}"!`;
  }
  if ((m = trimmed.match(/^Role "(.+)" has been deleted\.$/i))) {
    return `Đã xóa vai trò "${m[1]}".`;
  }
  if ((m = trimmed.match(/^Saved permission matrix for role "(.+)"!$/i))) {
    return `Đã lưu ma trận phân quyền cho vai trò "${m[1]}"!`;
  }
  if ((m = trimmed.match(/^Reset (.+) to default permissions\.$/i))) {
    return `Đã khôi phục quyền mặc định cho vai trò ${m[1]}.`;
  }
  if ((m = trimmed.match(/^Switched active test role to:\s*(.+)$/i))) {
    return `Đã chuyển vai trò kiểm thử sang: ${m[1]}`;
  }
  if ((m = trimmed.match(/^Cannot delete "(.+)" because (\d+) staff account\(s\) are currently assigned to this role\.$/i))) {
    return `Không thể xóa vai trò "${m[1]}" vì đang có ${m[2]} tài khoản nhân sự giữ vai trò này.`;
  }
  if ((m = trimmed.match(/^Are you sure you want to delete the custom role "(.+)"\? This action cannot be undone\.$/i))) {
    return `Bạn có chắc chắn muốn xóa vai trò tùy chỉnh "${m[1]}"? Thao tác này không thể hoàn tác.`;
  }
  if ((m = trimmed.match(/^Uploaded (\d+) file\(s\) to Media Library$/i))) {
    return `Đã tải lên ${m[1]} tệp vào Thư viện Media`;
  }
  if ((m = trimmed.match(/^Exported (\d+) subscriber\(s\) to CSV$/i))) {
    return `Đã xuất ${m[1]} người đăng ký ra tệp CSV`;
  }
  if ((m = trimmed.match(/^Remove\s+(.+)\s+from the newsletter list\?$/i))) {
    return `Xóa ${m[1]} khỏi danh sách đăng ký bản tin?`;
  }
  if ((m = trimmed.match(/^Delete\s+"(.+)"\s+from Media Library\?$/i))) {
    return `Xóa tệp "${m[1]}" khỏi Thư viện Media?`;
  }
  if ((m = trimmed.match(/^Coupons, Promo Codes & Deals in\s+(.+)$/i))) {
    return `Mã giảm giá & Ưu đãi của ${m[1]}`;
  }
  if ((m = trimmed.match(/^Articles in\s+"(.+)"\s*\((\d+)\)$/i))) {
    return `Bài viết trong chuyên mục "${m[1]}" (${m[2]})`;
  }
  if ((m = trimmed.match(/^Question\s*#(\d+)$/i))) return `Câu hỏi #${m[1]}`;
  if ((m = trimmed.match(/^Preview:\s*(.+)$/i))) return `Xem trước: ${m[1]}`;
  if ((m = trimmed.match(/^Up to\s+(.+)$/i))) return `Giảm tới ${m[1]}`;
  if ((m = trimmed.match(/^Active\s+(.+)\s+Codes$/i))) return `Mã giảm giá ${m[1]} đang mở`;
  if ((m = trimmed.match(/^Selected\s+(\d+)\s+permissions\s+for\s+this\s+role\.$/i))) {
    return `Đã chọn ${m[1]} quyền hạn cho vai trò này.`;
  }
  if ((m = trimmed.match(/^(\d+)\s+of\s+(\d+)\s+active$/i))) {
    return `Đang bật ${m[1]} / ${m[2]} quyền`;
  }
  if ((m = trimmed.match(/^(\d+)\s+chars$/i))) return `${m[1]} ký tự`;
  if ((m = trimmed.match(/^💡 Leave blank to automatically generate 7 standard search keywords based on the store name \((.+)\)\.$/i))) {
    return `💡 Để trống để hệ thống tự động tạo 7 từ khóa tìm kiếm chuẩn theo tên thương hiệu (${m[1]}).`;
  }
  if ((m = trimmed.match(/^💡 Defaults to the store brand name \((.+)\)\. Add more keywords separated by commas if needed\.$/i))) {
    return `💡 Mặc định tự lấy theo tên thương hiệu (${m[1]}). Bạn có thể nhập thêm từ khóa khác cách nhau bởi dấu phẩy.`;
  }
  if ((m = trimmed.match(/^Add Selected Reviews \((\d+)\)$/i))) {
    return `Thêm ${m[1]} review đã chọn`;
  }
  if ((m = trimmed.match(/^Add Selected FAQs \((\d+)\)$/i))) {
    return `Thêm ${m[1]} câu FAQ đã chọn`;
  }
  if ((m = trimmed.match(/^(.+)\s+not found\.$/i))) return `Không tìm thấy ${m[1]}.`;

  // Header & Card Badges
  if ((m = trimmed.match(/^(\d+)\s+Offers\s+Total$/i))) return `Tổng ${m[1]} ưu đãi`;
  if ((m = trimmed.match(/^(\d+)\s+Stores\s+Total$/i))) return `Tổng ${m[1]} thương hiệu`;
  if ((m = trimmed.match(/^(\d+)\s+Articles\s+Total$/i))) return `Tổng ${m[1]} bài viết`;
  if ((m = trimmed.match(/^(\d+)\s+Categories\s+Total$/i))) return `Tổng ${m[1]} chuyên mục`;
  if ((m = trimmed.match(/^(\d+)\s+Subscribers\s+Total$/i))) return `Tổng ${m[1]} người đăng ký`;
  if ((m = trimmed.match(/^(\d+)\s+Media\s+Files$/i))) return `${m[1]} tệp Media`;
  if ((m = trimmed.match(/^(\d+)\s+Links\s+Total$/i))) return `Tổng ${m[1]} liên kết`;
  if ((m = trimmed.match(/^(\d+)\s+Pages\s+Total$/i))) return `Tổng ${m[1]} trang tĩnh`;
  if ((m = trimmed.match(/^(\d+)\s+Inquiries\s+Total$/i))) return `Tổng ${m[1]} liên hệ`;
  if ((m = trimmed.match(/^(\d+)\s+Users\s+Total$/i))) return `Tổng ${m[1]} nhân sự`;
  if ((m = trimmed.match(/^(\d+)\s+Roles\s+Configured$/i))) return `${m[1]} vai trò đã cấu hình`;
  if ((m = trimmed.match(/^(\d+)\s+Roles$/i))) return `${m[1]} vai trò`;
  if ((m = trimmed.match(/^(\d+)\s+Events\s+Logged$/i))) return `${m[1]} sự kiện đã ghi`;
  if ((m = trimmed.match(/^(\d+)\s+Active$/i))) return `${m[1]} đang hoạt động`;
  if ((m = trimmed.match(/^(\d+)\s+active$/i))) return `${m[1]} đang hoạt động`;
  if ((m = trimmed.match(/^(\d+)\s+featured$/i))) return `${m[1]} nổi bật`;
  if ((m = trimmed.match(/^(\d+)\s+partner\s+brands$/i))) return `${m[1]} thương hiệu đối tác`;
  if ((m = trimmed.match(/^Across\s+(\d+)\s+stores$/i))) return `Trên ${m[1]} thương hiệu`;
  if ((m = trimmed.match(/^(\d+)\s+subscribers$/i))) return `${m[1]} người đăng ký`;
  if ((m = trimmed.match(/^(\d+)\s+categories$/i))) return `${m[1]} chuyên mục`;
  if ((m = trimmed.match(/^(\d+)\s+reader\s+inquiries$/i))) return `${m[1]} liên hệ từ độc giả`;
  if ((m = trimmed.match(/^([\d,]+)\s+clicks\s+\((.+)\)$/i))) return `${m[1]} lượt click (${m[2]})`;
  if ((m = trimmed.match(/^(\d+)\s+Offers$/i))) return `${m[1]} Ưu đãi`;
  if ((m = trimmed.match(/^(\d+)\s+New$/i))) return `${m[1]} Mới`;
  if ((m = trimmed.match(/^(\d+)\s+Staff$/i))) return `${m[1]} Nhân sự`;
  if ((m = trimmed.match(/^(\d+)\s+actions$/i))) return `${m[1]} quyền hạn`;
  if ((m = trimmed.match(/^(\d+)\s*\/\s*page$/i))) return `${m[1]} / trang`;

  // Filter Pills with counts
  if ((m = trimmed.match(/^All\s*\((\d+)\)$/i))) return `Tất cả (${m[1]})`;
  if ((m = trimmed.match(/^Promo Codes\s*\((\d+)\)$/i))) return `Mã giảm giá (${m[1]})`;
  if ((m = trimmed.match(/^Deals\s*\((\d+)\)$/i))) return `Khuyến mãi (${m[1]})`;
  if ((m = trimmed.match(/^★\s*Exclusive\s*\((\d+)\)$/i))) return `★ Độc quyền (${m[1]})`;
  if ((m = trimmed.match(/^All Placements\s*\((\d+)\)$/i))) return `Tất cả vị trí (${m[1]})`;
  if ((m = trimmed.match(/^Header Main Nav\s*\((\d+)\)$/i))) return `Menu Đầu trang (${m[1]})`;
  if ((m = trimmed.match(/^Footer Links\s*\((\d+)\)$/i))) return `Menu Chân trang (${m[1]})`;
  if ((m = trimmed.match(/^All Pages\s*\((\d+)\)$/i))) return `Tất cả trang (${m[1]})`;
  if ((m = trimmed.match(/^Published\s*\((\d+)\)$/i))) return `Đã xuất bản (${m[1]})`;
  if ((m = trimmed.match(/^Drafts\s*\((\d+)\)$/i))) return `Bản nháp (${m[1]})`;
  if ((m = trimmed.match(/^All Messages\s*\((\d+)\)$/i))) return `Tất cả tin nhắn (${m[1]})`;
  if ((m = trimmed.match(/^All Staff\s*\((\d+)\)$/i))) return `Tất cả nhân sự (${m[1]})`;
  if ((m = trimmed.match(/^Active\s*\((\d+)\)$/i))) return `Đang hoạt động (${m[1]})`;
  if ((m = trimmed.match(/^2FA Protected\s*\((\d+)\)$/i))) return `Đã bật 2FA (${m[1]})`;
  if ((m = trimmed.match(/^All Assets\s*\((\d+)\)$/i))) return `Tất cả ảnh (${m[1]})`;
  if ((m = trimmed.match(/^Stores\s*\((\d+)\)$/i))) return `Thương hiệu (${m[1]})`;
  if ((m = trimmed.match(/^Articles\s*\((\d+)\)$/i))) return `Bài viết (${m[1]})`;
  if ((m = trimmed.match(/^Banners\s*\((\d+)\)$/i))) return `Banner (${m[1]})`;
  if ((m = trimmed.match(/^Icons\s*\((\d+)\)$/i))) return `Biểu tượng (${m[1]})`;
  if ((m = trimmed.match(/^All tags\s*\((\d+)\)$/i))) return `Tất cả thẻ (${m[1]})`;
  if ((m = trimmed.match(/^All Functional Modules\s*\((\d+)\)$/i))) return `Tất cả phân hệ chức năng (${m[1]})`;

  if ((m = trimmed.match(/^([\d,]+)\s+uses$/i))) return `${m[1]} lượt dùng`;
  if ((m = trimmed.match(/^([\d,]+)\s+views$/i))) return `${m[1]} lượt xem`;
  if ((m = trimmed.match(/^(\d+)\s+min\s+read$/i))) return `${m[1]} phút đọc`;

  // Search & Form Input Placeholders
  if (/^Search title, voucher code, store/i.test(trimmed)) {
    return 'Tìm tiêu đề, mã voucher, thương hiệu...';
  }
  if (/^Search by offer title, promo code, discount/i.test(trimmed)) {
    return 'Tìm theo tiêu đề ưu đãi, mã giảm giá, mức giảm...';
  }
  if (/^Search store name, slug, domain/i.test(trimmed) || /^Search stores/i.test(trimmed)) {
    return 'Tìm kiếm tên thương hiệu, đường dẫn, tên miền...';
  }
  if (/^Search headline, author, tag, slug/i.test(trimmed) || /^Search articles/i.test(trimmed)) {
    return 'Tìm kiếm tiêu đề bài viết, tác giả, thẻ, đường dẫn...';
  }
  if (/^Search categories by name, slug/i.test(trimmed)) {
    return 'Tìm chuyên mục theo tên, đường dẫn...';
  }
  if (/^Search by label or URL/i.test(trimmed)) {
    return 'Tìm theo nhãn menu hoặc đường dẫn URL...';
  }
  if (/^Search pages by title, slug, or content/i.test(trimmed)) {
    return 'Tìm trang tĩnh theo tiêu đề, đường dẫn hoặc nội dung...';
  }
  if (/^Search inquiries by sender, email, phone/i.test(trimmed)) {
    return 'Tìm liên hệ theo tên người gửi, email, số điện thoại...';
  }
  if (/^Search by email/i.test(trimmed)) {
    return 'Tìm kiếm theo địa chỉ email...';
  }
  if (/^Search by name or email/i.test(trimmed)) {
    return 'Tìm kiếm theo họ tên hoặc email...';
  }
  if (/^Filter roles by name/i.test(trimmed)) {
    return 'Lọc vai trò theo tên...';
  }
  if (/^Search actions \(e\.g\. view, create, delete\)/i.test(trimmed)) {
    return 'Tìm quyền hạn (VD: xem, tạo, xóa)...';
  }
  if (/^Search action, user, IP, target/i.test(trimmed)) {
    return 'Tìm thao tác, người dùng, IP, đối tượng...';
  }
  if (/^e\.g\.\s+Anker\s+Innovations/i.test(trimmed)) {
    return 'VD: Anker Innovations';
  }
  if (/^e\.g\.\s+Leading tech accessories/i.test(trimmed)) {
    return 'VD: Thương hiệu phụ kiện công nghệ và trạm sạc nhanh GaN hàng đầu. Cập nhật mã giảm giá 15% - 40% mỗi ngày...';
  }
  if (/^e\.g\.\s+Anker coupon code/i.test(trimmed)) {
    return 'VD: mã giảm giá Anker, voucher Anker, khuyến mãi Anker, freeship Anker...';
  }
  if (/^Enter a helpful answer for shoppers/i.test(trimmed)) {
    return 'Nhập câu trả lời chi tiết hướng dẫn khách mua hàng...';
  }
  if (/^e\.g\.\s+How do I apply a\s+(.+)\s+promo code at checkout\?$/i.test(trimmed)) {
    return 'VD: Làm thế nào để áp dụng mã giảm giá khi thanh toán?';
  }
  if (/^e\.g\.\s+15% Off Sitewide/i.test(trimmed)) {
    return 'VD: Giảm 15% toàn bộ đơn hàng đèn LED Nilight';
  }
  if (/^Valid on regular priced items only/i.test(trimmed)) {
    return 'Áp dụng cho sản phẩm nguyên giá. Không áp dụng đồng thời với chương trình xả kho...';
  }
  if (/^Concise 1-2 sentence executive summary/i.test(trimmed)) {
    return 'Tóm tắt ngắn gọn 1–2 câu hiển thị trên thẻ bài viết và dưới tiêu đề chính...';
  }
  if (/^Describe what types of articles/i.test(trimmed)) {
    return 'Mô tả các chủ đề bài viết và đánh giá thuộc chuyên mục này...';
  }
  if (/^Brief subtitle displayed under the page heading/i.test(trimmed)) {
    return 'Tiêu đề phụ ngắn gọn hiển thị ngay dưới tiêu đề chính của trang...';
  }
  if (/^Describe the responsibilities and scope of this role/i.test(trimmed)) {
    return 'Mô tả phạm vi công việc và trách nhiệm của vai trò này...';
  }
  if (/^Write a concise professional bio describing this team member/i.test(trimmed)) {
    return 'Nhập tiểu sử chuyên môn ngắn gọn giới thiệu lĩnh vực đánh giá và kinh nghiệm của nhân sự...';
  }
  if (/^Enter custom password \(min\. 6 characters\)/i.test(trimmed)) {
    return 'Nhập mật khẩu tùy chỉnh (tối thiểu 6 ký tự)...';
  }
  if (/^e\.g\.\s+Senior Consumer Tech Reviewer/i.test(trimmed)) {
    return 'VD: Biên tập viên Đánh giá Công nghệ Cao cấp';
  }
  if (/^e\.g\.\s+Elena Croft/i.test(trimmed)) {
    return 'VD: Nguyễn Minh Anh';
  }

  // Media Library dynamic patterns
  if ((m = trimmed.match(/^All Assets\s*\((\d+)\)$/i))) {
    return `Tất cả tài nguyên (${m[1]})`;
  }
  if ((m = trimmed.match(/^All tags\s*\((\d+)\)$/i))) {
    return `Tất cả thẻ (${m[1]})`;
  }
  if ((m = trimmed.match(/^Complete Upload & Save\s*\((.+)\)$/i))) {
    return `Hoàn tất tải lên & Lưu (${m[1]})`;
  }
  if ((m = trimmed.match(/^Manage Search Tags\s*\((\d+)\)$/i))) {
    return `Quản lý thẻ tìm kiếm (${m[1]})`;
  }
  if ((m = trimmed.match(/^Added tag #(.+)$/i))) {
    return `Đã thêm thẻ #${m[1]}`;
  }
  if ((m = trimmed.match(/^Removed tag #(.+)$/i))) {
    return `Đã xóa thẻ #${m[1]}`;
  }
  if ((m = trimmed.match(/^Filter by #(.+)$/i))) {
    return `Lọc theo thẻ #${m[1]}`;
  }
  if ((m = trimmed.match(/^Remove tag #(.+)$/i))) {
    return `Xóa thẻ #${m[1]}`;
  }
  if ((m = trimmed.match(/^Remove #(.+)$/i))) {
    return `Xóa #${m[1]}`;
  }
  if ((m = trimmed.match(/^Articles in "(.+)" \((.+)\)$/i))) {
    return `Bài viết trong "${m[1]}" (${m[2]})`;
  }

  if ((m = trimmed.match(/^Re-ordered (\d+) offers \((.+)\) — click Save Order to apply!$/i))) {
    return `Đã sắp xếp lại ${m[1]} ưu đãi (${translateAdminStringToVi(m[2])}) — bấm Lưu Thứ tự để áp dụng!`;
  }
  if ((m = trimmed.match(/^Auto-sorted (\d+) coupons \((.+)\)!$/i))) {
    return `Đã tự động sắp xếp ${m[1]} mã giảm giá (${translateAdminStringToVi(m[2])})!`;
  }
  if ((m = trimmed.match(/^Linked to store:\s*(.+)\s*→\s*Routed to \/reviews$/i))) {
    return `Đã gắn cửa hàng: ${m[1]} → Tự động hiển thị tại /reviews`;
  }
  if ((m = trimmed.match(/^(.+)\s*•\s*(\d+)\s+codes$/i))) {
    return `${m[1]} • ${m[2]} mã`;
  }
  if ((m = trimmed.match(/^(\d+)\s+stories$/i))) {
    return `${m[1]} bài viết`;
  }
  if ((m = trimmed.match(/^Slot\s*#(\d+)$/i))) {
    return `Vị trí #${m[1]}`;
  }
  if ((m = trimmed.match(/^Saved "(.+)" successfully!$/i))) {
    return `Đã lưu "${m[1]}" thành công!`;
  }
  if ((m = trimmed.match(/^Published "(.+)" successfully!$/i))) {
    return `Đã xuất bản "${m[1]}" thành công!`;
  }
  if ((m = trimmed.match(/^Replaced (\d+) occurrence\(s\)\.$/i))) {
    return `Đã thay thế ${m[1]} vị trí.`;
  }
  if ((m = trimmed.match(/^Authorized Device Sessions\s*\((\d+)\)$/i))) {
    return `Phiên Thiết bị Đã xác thực (${m[1]})`;
  }
  if ((m = trimmed.match(/^Where This Image Is Used \((\d+)\)$/i))) {
    return `Nơi đang dùng ảnh (${m[1]})`;
  }

  return raw;
}

export function translateItemNameToVi(itemName: string): string {
  const key = itemName.trim().toLowerCase();
  return ITEM_NAME_VI[key] || itemName;
}

const AdminI18nContext = createContext<AdminI18nContextValue>({
  locale: 'en',
  setLocale: () => {},
  toggleLocale: () => {},
  t: (text) => text,
});

interface TextNodeCache {
  en: string;
  vi: string;
}

const origTextMap = new WeakMap<Text, TextNodeCache>();
const origPlaceholderMap = new WeakMap<Element, TextNodeCache>();
const origTitleMap = new WeakMap<Element, TextNodeCache>();

function shouldSkipTextNodeParent(el: Element | null): boolean {
  if (!el) return true;
  const tag = el.tagName;
  if (
    tag === 'SCRIPT' ||
    tag === 'STYLE' ||
    tag === 'TEXTAREA' ||
    tag === 'CODE' ||
    tag === 'PRE'
  ) {
    return true;
  }
  if (el.getAttribute('contenteditable') === 'true') return true;
  if (el.closest('[contenteditable="true"], [data-no-i18n="true"]')) return true;
  return false;
}

function shouldSkipAttributeElement(el: Element | null): boolean {
  if (!el) return true;
  const tag = el.tagName;
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'CODE' || tag === 'PRE') {
    return true;
  }
  if (el.getAttribute('contenteditable') === 'true') return true;
  if (el.closest('[contenteditable="true"], [data-no-i18n="true"]')) return true;
  return false;
}

function applyDomTranslations(root: HTMLElement, locale: AdminLocale) {
  // 1. Walk Text nodes
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    const parent = node.parentElement;
    if (!shouldSkipTextNodeParent(parent)) {
      const currentVal = node.nodeValue || '';
      const trimmedVal = currentVal.trim();
      const existing = origTextMap.get(node);

      // Re-compute cache if this is a new text node OR if React updated its text content dynamically
      if (!existing || (currentVal !== existing.en && currentVal !== existing.vi)) {
        const englishBase =
          trimmedVal && EXACT_EN_MAP[trimmedVal]
            ? currentVal.replace(trimmedVal, EXACT_EN_MAP[trimmedVal])
            : currentVal;
        const viTranslated = translateAdminStringToVi(englishBase);
        origTextMap.set(node, { en: englishBase, vi: viTranslated });
      }

      const cached = origTextMap.get(node)!;
      const targetVal = locale === 'vi' ? cached.vi : cached.en;
      if (node.nodeValue !== targetVal) {
        node.nodeValue = targetVal;
      }
    }
    node = walker.nextNode() as Text | null;
  }

  // 2. Translate placeholder & title attributes (including <textarea> and <input>)
  const elements = root.querySelectorAll<HTMLElement>('[placeholder], [title]');
  elements.forEach((el) => {
    if (shouldSkipAttributeElement(el)) return;

    if (el.hasAttribute('placeholder')) {
      const currentPh = el.getAttribute('placeholder') || '';
      const existingPh = origPlaceholderMap.get(el);
      if (!existingPh || (currentPh !== existingPh.en && currentPh !== existingPh.vi)) {
        const enPh = EXACT_EN_MAP[currentPh.trim()] || currentPh;
        const viPh = translateAdminStringToVi(enPh);
        origPlaceholderMap.set(el, { en: enPh, vi: viPh });
      }
      const cachedPh = origPlaceholderMap.get(el)!;
      const nextPh = locale === 'vi' ? cachedPh.vi : cachedPh.en;
      if (currentPh !== nextPh) {
        el.setAttribute('placeholder', nextPh);
      }
    }

    if (el.hasAttribute('title')) {
      const currentTitle = el.getAttribute('title') || '';
      const existingTitle = origTitleMap.get(el);
      if (!existingTitle || (currentTitle !== existingTitle.en && currentTitle !== existingTitle.vi)) {
        const enTitle = EXACT_EN_MAP[currentTitle.trim()] || currentTitle;
        const viTitle = translateAdminStringToVi(enTitle);
        origTitleMap.set(el, { en: enTitle, vi: viTitle });
      }
      const cachedTitle = origTitleMap.get(el)!;
      const nextTitle = locale === 'vi' ? cachedTitle.vi : cachedTitle.en;
      if (currentTitle !== nextTitle) {
        el.setAttribute('title', nextTitle);
      }
    }
  });
}

export function AdminI18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<AdminLocale>('en');
  const localeRef = useRef<AdminLocale>('en');
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    localeRef.current = locale;
  }, [locale]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as AdminLocale | null;
      if (saved === 'vi' || saved === 'en') {
        localeRef.current = saved;
        setLocaleState(saved);
      }
    } catch {
      // ignore
    }

    let active = true;
    const syncFromServer = async (force = false) => {
      const prefs = await userPreferenceService.fetchPreferences(force);
      if (!active || !prefs) return;
      localeRef.current = prefs.locale;
      setLocaleState(prefs.locale);
      try {
        window.localStorage.setItem(STORAGE_KEY, prefs.locale);
      } catch {
        // ignore
      }
    };

    void syncFromServer(false);

    const onAuthChanged = (e: Event) => {
      const detail = (e as CustomEvent<{ authenticated?: boolean }>).detail;
      if (detail?.authenticated) {
        void syncFromServer(true);
      }
    };

    window.addEventListener(AUTH_SESSION_CHANGED_EVENT, onAuthChanged);
    return () => {
      active = false;
      window.removeEventListener(AUTH_SESSION_CHANGED_EVENT, onAuthChanged);
    };
  }, []);

  const setLocale = useCallback((next: AdminLocale) => {
    localeRef.current = next;
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
    void userPreferenceService.updatePreferences({ locale: next });
  }, []);

  const toggleLocale = useCallback(() => {
    const next: AdminLocale = localeRef.current === 'en' ? 'vi' : 'en';
    setLocale(next);
  }, [setLocale]);

  const t = useCallback(
    (text: string): string => {
      if (!text || locale === 'en') return text;
      return translateAdminStringToVi(text);
    },
    [locale]
  );

  // Sync DOM translations whenever locale, pathname, or Admin DOM changes (including document.body portals!)
  useEffect(() => {
    const targetRoot = typeof document !== 'undefined' ? document.body : rootRef.current;
    if (!targetRoot) return;

    let isApplying = false;
    const run = () => {
      if (isApplying) return;
      isApplying = true;
      try {
        applyDomTranslations(targetRoot, locale);
      } finally {
        isApplying = false;
      }
    };

    run();
    const rafId = window.requestAnimationFrame(run);
    const timerId = window.setTimeout(run, 120);

    const observer = new MutationObserver(() => {
      run();
    });

    observer.observe(targetRoot, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      observer.disconnect();
    };
  }, [locale, pathname]);

  return (
    <AdminI18nContext.Provider value={{ locale, setLocale, toggleLocale, t }}>
      <div ref={rootRef} data-admin-i18n-root="true" className="contents">
        {children}
      </div>
    </AdminI18nContext.Provider>
  );
}

export function useAdminI18n() {
  return useContext(AdminI18nContext);
}
