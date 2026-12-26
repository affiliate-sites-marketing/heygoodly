'use client';

import { Users } from 'lucide-react';
import { useAdminI18n } from '@/context/AdminI18nContext';

/** Displayed when the filtered users list is empty */
export default function UserTableEmptyState() {
  const { locale } = useAdminI18n();
  const isVi = locale === 'vi';
  return (
    <tr>
      <td colSpan={6} className="py-12 text-center text-slate-400">
        <Users className="mx-auto text-slate-300 mb-2" size={32} />
        <p className="font-semibold text-slate-600">
          {isVi ? 'Không tìm thấy tài khoản nhân sự nào' : 'No staff accounts found'}
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5">
          {isVi
            ? 'Thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc bảo mật.'
            : 'Try adjusting your keyword search or security filters.'}
        </p>
      </td>
    </tr>
  );
}
