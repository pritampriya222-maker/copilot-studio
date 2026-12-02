'use client';

import React from 'react';

import { Icons } from './icons';

export interface ColumnDef<T> {
  key: string;
  header: string;
  width?: string;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  render?: (item: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  keyExtractor: (item: T, index: number) => string | number;
  loading?: boolean;
  emptyMessage?: string;
  emptyIcon?: React.ReactNode;
  sortColumn?: string;
  sortDirection?: 'asc' | 'desc';
  onSort?: (columnKey: string) => void;
  onRowClick?: (item: T) => void;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  loading = false,
  emptyMessage = 'No records found matching current criteria.',
  emptyIcon,
  sortColumn,
  sortDirection = 'asc',
  onSort,
  onRowClick,
  className = '',
}: DataTableProps<T>) {
  return (
    <div className={`table-container ${className}`} style={{ border: '1px solid var(--color-border-subtle)', borderRadius: 'var(--radius-md)', overflowX: 'auto', backgroundColor: 'var(--color-bg-surface)' }}>
      <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 'var(--font-size-sm)' }}>
        <thead>
          <tr style={{ backgroundColor: 'var(--color-bg-subtle)', borderBottom: '1px solid var(--color-border-default)' }}>
            {columns.map((col) => {
              const isSorted = sortColumn === col.key;
              const isSortable = !!col.sortable && !!onSort;

              return (
                <th
                  key={col.key}
                  style={{
                    width: col.width,
                    textAlign: col.align || 'left',
                    padding: '10px 14px',
                    fontWeight: 600,
                    color: 'var(--color-text-secondary)',
                    fontSize: 'var(--font-size-xs)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    cursor: isSortable ? 'pointer' : 'default',
                    userSelect: 'none',
                    whiteSpace: 'nowrap',
                  }}
                  onClick={() => isSortable && onSort(col.key)}
                >
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <span>{col.header}</span>
                    {isSortable && (
                      <span style={{ fontSize: '10px', color: isSorted ? 'var(--color-primary)' : 'var(--color-text-muted)' }}>
                        {isSorted ? (sortDirection === 'asc' ? '▲' : '▼') : '↕'}
                      </span>
                    )}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {loading ? (
            Array.from({ length: 5 }).map((_, rIdx) => (
              <tr key={`skeleton-${rIdx}`} style={{ borderBottom: '1px solid var(--color-border-subtle)' }}>
                {columns.map((col, cIdx) => (
                  <td key={`skeleton-col-${cIdx}`} style={{ padding: '14px' }}>
                    <div
                      style={{
                        height: '14px',
                        width: col.width || (cIdx === 0 ? '60%' : '80%'),
                        backgroundColor: 'var(--color-bg-inset)',
                        borderRadius: 'var(--radius-sm)',
                        animation: 'pulse 1.5s infinite ease-in-out',
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                style={{
                  padding: 'var(--space-8) var(--space-4)',
                  textAlign: 'center',
                  color: 'var(--color-text-muted)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 'var(--space-2)', color: 'var(--color-text-muted)' }}>
                  {emptyIcon || <Icons.Audit size={32} />}
                </div>
                <div style={{ fontWeight: 500 }}>{emptyMessage}</div>
              </td>
            </tr>
          ) : (
            data.map((item, idx) => (
              <tr
                key={keyExtractor(item, idx)}
                onClick={() => onRowClick && onRowClick(item)}
                style={{
                  borderBottom: '1px solid var(--color-border-subtle)',
                  cursor: onRowClick ? 'pointer' : 'default',
                  transition: 'background-color 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  if (onRowClick) e.currentTarget.style.backgroundColor = 'var(--color-bg-surface-hover)';
                }}
                onMouseLeave={(e) => {
                  if (onRowClick) e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    style={{
                      padding: '12px 14px',
                      textAlign: col.align || 'left',
                      verticalAlign: 'middle',
                      color: 'var(--color-text-primary)',
                    }}
                  >
                    {col.render ? col.render(item, idx) : (item as any)[col.key]?.toString() ?? '—'}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
