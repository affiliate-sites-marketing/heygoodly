import Link from 'next/link';
import { BookOpen, ArrowLeft } from 'lucide-react';
import { ROUTES } from '@/constants/routes';

export default function PostNotFound() {
  return (
    <div className="bg-[#f8fafc] min-h-screen py-20">
      <div className="max-w-xl mx-auto px-4 text-center space-y-5 bg-white border border-slate-200 rounded-3xl p-10 shadow-xs">
        <BookOpen size={44} className="mx-auto text-slate-300" />
        <h1 className="text-2xl font-black text-slate-950 tracking-tight">
          Article Not Found
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          The review or editorial article you are looking for does not exist or is no longer published.
        </p>
        <div className="pt-2">
          <Link
            href={ROUTES.PUBLIC.POSTS}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-brand-primary hover:bg-brand-primary-hover text-white text-xs font-bold rounded-xl transition"
          >
            <ArrowLeft size={14} />
            <span>Browse Editorial Archive</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

