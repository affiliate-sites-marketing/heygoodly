import Link from 'next/link';
import { Layers, ArrowLeft, ArrowRight } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export default function CategoryNotFound() {
  return (
    <div className="bg-[#f4f5f7] min-h-screen py-20">
      <div className="max-w-xl mx-auto px-4 text-center space-y-5 bg-white border border-slate-200 rounded-3xl p-10 shadow-xs">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
          <Layers size={26} />
        </div>
        <h1 className="text-2xl font-black text-slate-900">Category Not Found</h1>
        <p className="text-sm text-slate-500">
          This category may have been moved or does not exist. Explore all active categories and verified stores below.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href={ROUTES.PUBLIC.CATEGORIES}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-primary text-white text-sm font-bold hover:opacity-90 transition"
          >
            <ArrowLeft size={15} />
            <span>All Categories</span>
          </Link>
          <Link
            href={ROUTES.PUBLIC.STORES}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50 transition"
          >
            <span>Browse Stores</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}
