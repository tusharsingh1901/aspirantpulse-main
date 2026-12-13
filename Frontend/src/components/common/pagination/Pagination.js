import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const Pagination = ({ currentPage, totalPages, onPageChange, disabled = false }) => {
    const getPageRange = () => {
        const pageRange = 2;
        let start = Math.max(1, currentPage - pageRange);
        let end = Math.min(totalPages, currentPage + pageRange);

        if (currentPage <= pageRange) {
            end = Math.min(totalPages, 5);
        }
        if (currentPage > totalPages - pageRange) {
            start = Math.max(1, totalPages - 4);
        }

        return Array.from({ length: end - start + 1 }, (_, i) => start + i);
    };

    const pages = getPageRange();

    const pageBtn = (active) =>
        `btn btn--sm fig min-w-[36px] ${active ? 'btn--ink' : 'btn--ghost'}`;

    return (
        <nav className="flex items-center justify-center gap-1 py-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Pagination">
            <button
                type="button"
                onClick={() => onPageChange(currentPage - 1)}
                disabled={disabled || currentPage === 1}
                className="icon-btn"
                aria-label="Previous page"
            >
                <ChevronLeft size={18} aria-hidden />
            </button>

            <div className="flex items-center gap-1">
                {currentPage > 3 && (
                    <>
                        <button type="button" onClick={() => onPageChange(1)} disabled={disabled} className={pageBtn(false)}>
                            1
                        </button>
                        {currentPage > 4 && <span className="px-1 text-muted text-sm" aria-hidden>…</span>}
                    </>
                )}

                {pages.map(page => (
                    <button
                        type="button"
                        key={page}
                        onClick={() => onPageChange(page)}
                        disabled={disabled}
                        aria-current={currentPage === page ? 'page' : undefined}
                        className={pageBtn(currentPage === page)}
                    >
                        {page}
                    </button>
                ))}

                {currentPage < totalPages - 2 && (
                    <>
                        {currentPage < totalPages - 3 && <span className="px-1 text-muted text-sm" aria-hidden>…</span>}
                        <button type="button" onClick={() => onPageChange(totalPages)} disabled={disabled} className={pageBtn(false)}>
                            {totalPages}
                        </button>
                    </>
                )}
            </div>

            <button
                type="button"
                onClick={() => onPageChange(currentPage + 1)}
                disabled={disabled || currentPage === totalPages}
                className="icon-btn"
                aria-label="Next page"
            >
                <ChevronRight size={18} aria-hidden />
            </button>
        </nav>
    );
};

export default Pagination;
