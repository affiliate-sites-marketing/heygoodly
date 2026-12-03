import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import AdminLayoutClient from './_components/AdminLayoutClient';

export const metadata: Metadata = {
  title: 'Admin Console',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <AdminLayoutClient>{children}</AdminLayoutClient>;
}
