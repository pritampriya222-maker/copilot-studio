'use client';

import React from 'react';

interface PaginationProps {
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
  onPageChange: (newPage: number) => void;
  onPageSizeChange?: (newSize: number) => void;
  pageSizeOptions?: number[];
}

export const Pagination: React.FC<PaginationProps> = ({
  pageNumber,
  pageSize,
  totalCount,
  totalPages,
  hasPreviousPage,
  hasNextPage,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
}) => {
  if (totalCount === 0) return null;

  const startItem = (pageNumber - 1) * pageSize + 1;
  const endItem = Math.min(pageNumber * pageSize, totalCount);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 'var(--space-3) var(--space-4)',
        borderTop: '1px solid var(--color-border-subtle)',
        fontSize: 'var(--font-size-xs)',
        color: 'var(--color-text-secondary)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
        <span>
          Showing <strong>{startItem}</strong>–<strong>{endItem}</strong> of <strong>{totalCount}</strong> items
        </span>
        {onPageSizeChange && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <span>Rows per page:</span>
            <select
              className="form-control"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              style={{
                padding: '2px 8px',
                fontSize: 'var(--font-size-xs)',
                width: 'auto',
                height: 28,
              }}
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        <span>
          Page <strong>{pageNumber}</strong> of <strong>{Math.max(totalPages, 1)}</strong>
        </span>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => onPageChange(pageNumber - 1)}
          disabled={!hasPreviousPage}
          style={{ padding: '4px 10px', height: 28 }}
        >
          Previous
        </button>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => onPageChange(pageNumber + 1)}
          disabled={!hasNextPage}
          style={{ padding: '4px 10px', height: 28 }}
        >
          Next
        </button>
      </div>
    </div>
  );
};
