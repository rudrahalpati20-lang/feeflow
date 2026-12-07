import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  limit: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  limit,
  onPageChange,
}) => {
  if (totalPages <= 1) return null;

  const startItem = (currentPage - 1) * limit + 1;
  const endItem = Math.min(currentPage * limit, totalItems);

  const visiblePages: Array<number | '...'> = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) visiblePages.push(i);
  } else {
    visiblePages.push(1);
    if (currentPage > 3) visiblePages.push('...');
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) visiblePages.push(i);
    if (currentPage < totalPages - 2) visiblePages.push('...');
    visiblePages.push(totalPages);
  }

  return (
    <div className="flex items-center justify-between px-4 py-3.5 bg-[#FFFDF9] border-t border-[#EAE1D3] sm:px-6">
      <div className="hidden sm:flex items-center text-xs text-[#6E655D]">
        Showing <span className="font-bold text-[#181512] mx-1">{startItem}</span> to{' '}
        <span className="font-bold text-[#181512] mx-1">{endItem}</span> of{' '}
        <span className="font-bold text-[#181512] mx-1">{totalItems}</span> entries
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1}
          className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-[#181512] bg-[#FFFDF9] border border-[#EAE1D3] rounded-full hover:bg-[#F3ECE1] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Previous
        </button>

        <div className="flex items-center gap-1 text-xs">
          {visiblePages.map((p, idx) =>
            p === '...' ? (
              <span key={`ell-${idx}`} className="px-1.5 text-[#857B70]">
                ...
              </span>
            ) : (
              <button
                key={p}
                onClick={() => onPageChange(p)}
                className={`w-7 h-7 rounded-full font-bold transition-colors cursor-pointer ${
                  p === currentPage
                    ? 'bg-orange-500 text-white shadow-xs'
                    : 'text-[#575049] hover:bg-orange-50 hover:text-orange-600'
                }`}
              >
                {p}
              </button>
            )
          )}
        </div>

        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages}
          className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-[#181512] bg-[#FFFDF9] border border-[#EAE1D3] rounded-full hover:bg-[#F3ECE1] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
