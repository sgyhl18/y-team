import React from 'react';

interface PaginationProps {
  page: number;
  totalPages: number;
  totalElements: number;
  onPageChange: (page: number) => void;
}

const Pagination: React.FC<PaginationProps> = ({ page, totalPages, totalElements, onPageChange }) => {
  if (totalPages <= 1) return null;

  const currentPage = Math.max(page, 1);
  const canPrev = currentPage > 1;
  const canNext = currentPage < totalPages;
  const buttonCls = 'px-3 py-1.5 rounded-lg border text-sm transition-colors';

  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-gray-100 bg-gray-50">
      <div className="text-sm text-gray-500">
        第 <span className="font-semibold text-gray-800">{currentPage}</span> / {totalPages} 页 · 共 {totalElements} 条
      </div>
      <div className="flex items-center gap-2">
        <button
          className={`${buttonCls} ${canPrev ? 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100' : 'bg-gray-100 border-gray-100 text-gray-300 cursor-not-allowed'}`}
          disabled={!canPrev}
          onClick={() => onPageChange(1)}
        >
          首页
        </button>
        <button
          className={`${buttonCls} ${canPrev ? 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100' : 'bg-gray-100 border-gray-100 text-gray-300 cursor-not-allowed'}`}
          disabled={!canPrev}
          onClick={() => onPageChange(currentPage - 1)}
        >
          上一页
        </button>
        <button
          className={`${buttonCls} ${canNext ? 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100' : 'bg-gray-100 border-gray-100 text-gray-300 cursor-not-allowed'}`}
          disabled={!canNext}
          onClick={() => onPageChange(currentPage + 1)}
        >
          下一页
        </button>
        <button
          className={`${buttonCls} ${canNext ? 'bg-white border-gray-200 text-gray-700 hover:bg-gray-100' : 'bg-gray-100 border-gray-100 text-gray-300 cursor-not-allowed'}`}
          disabled={!canNext}
          onClick={() => onPageChange(totalPages)}
        >
          末页
        </button>
      </div>
    </div>
  );
};

export default Pagination;
