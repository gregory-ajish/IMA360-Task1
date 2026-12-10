// HandsontableSheet.jsx
// ============================================================================
// PURPOSE:
//   A global, reusable enterprise data grid component wrapping Handsontable
//   and a background Web Worker (tableWorker.js) for high-performance
//   large dataset sorting, filtering, virtualization, and lazy loading.
// ============================================================================

import React, {
  forwardRef,
  useRef,
  useState,
  useEffect,
  useCallback,
  useImperativeHandle,
} from 'react';
import { Box, Typography, CircularProgress } from '@mui/material';
import { HotTable } from '@handsontable/react-wrapper';
import { registerAllModules } from 'handsontable/registry';
import { registerCellType } from 'handsontable/cellTypes';
import { Filters } from 'handsontable/plugins/filters';
import { TrimRows } from 'handsontable/plugins/trimRows';
import 'handsontable/styles/handsontable.min.css';
import 'handsontable/styles/ht-theme-main.min.css';
import { blcColors, typographyTokens } from '../../theme';
import { WidgetErrorBoundary } from '../common';
import { actionsColumnRenderer } from './actionsColumn';

// Register all Handsontable modules globally
registerAllModules();

try {
  registerCellType('actions', {
    renderer: actionsColumnRenderer,
    readOnly: true,
    editor: false,
  });
} catch {
  // Guard if already registered
}

// ── Web Worker Compatibility Safeguard ───────────────────────────────────────
// When using a background Web Worker to filter/trim rows, Handsontable's internal
// plugins can throw null-pointer errors if state is destroyed during rapid re-renders.
// These defensive stubs ensure the Web Worker pipeline operates smoothly without UI crashes.
const SAFE_FILTERING_STATES_STUB = Object.freeze({
  getEntries: () => [],
  getValueAtIndex: () => undefined,
  setValueAtIndex: () => { },
  clearValue: () => { },
  clear: () => { },
  init: () => { },
  getLength: () => 0,
});

if (TrimRows && TrimRows.prototype && !TrimRows.prototype.__patchedForNullMap) {
  TrimRows.prototype.__patchedForNullMap = true;

  const origIsTrimmed = TrimRows.prototype.isTrimmed;
  TrimRows.prototype.isTrimmed = function (physicalRow) {
    if (!this.trimmedRowsMap || typeof this.trimmedRowsMap.getValueAtIndex !== 'function') {
      return false;
    }
    return origIsTrimmed.call(this, physicalRow);
  };

  const origGetTrimmedRows = TrimRows.prototype.getTrimmedRows;
  TrimRows.prototype.getTrimmedRows = function () {
    if (!this.trimmedRowsMap || typeof this.trimmedRowsMap.getTrimmedIndexes !== 'function') {
      return [];
    }
    return origGetTrimmedRows.call(this);
  };
}

if (Filters && Filters.prototype && !Filters.prototype.__patchedForNullEntries) {
  Filters.prototype.__patchedForNullEntries = true;

  const origEnable = Filters.prototype.enablePlugin;
  Filters.prototype.enablePlugin = function () {
    const res = origEnable.call(this);
    if (this.conditionCollection?.constructor?.prototype && !this.conditionCollection.constructor.prototype.__destroyPatched) {
      const ccProto = this.conditionCollection.constructor.prototype;
      ccProto.__destroyPatched = true;

      const origDestroy = ccProto.destroy;
      ccProto.destroy = function () {
        origDestroy.call(this);
        if (this.filteringStates === null) {
          this.filteringStates = SAFE_FILTERING_STATES_STUB;
        }
      };
    }
    return res;
  };
}

// Re-export custom renderers and actions column helpers for convenience
export { deleteButtonRenderer } from './renderers';
export { createActionsColumn, actionsColumnRenderer } from './actionsColumn';

const DEFAULT_LICENSE_KEY =
  import.meta.env.VITE_HANDSONTABLE_LICENSE_KEY || 'non-commercial-and-evaluation';

// Reference-stable defaults prevent infinite useEffect loops when optional props are omitted
const EMPTY_ARRAY = [];
const EMPTY_OBJECT = {};

// Deselect cells on outside clicks unless clicking toolbar actions or open MUI modals/popovers
const defaultOutsideClickDeselects = (target) => {
  if (
    target &&
    typeof target.closest === 'function' &&
    target.closest('[data-hot-keep-selection="true"], .MuiModal-root, .MuiPopover-root')
  ) {
    return false;
  }
  return true;
};

export const HandsontableSheet = forwardRef(function HandsontableSheet(
  {
    dataset = EMPTY_ARRAY,
    totalRows = 0,
    columns,
    colHeaders,
    visibleColumnsList = EMPTY_ARRAY,
    rowHeaders = true,
    height = 550,
    width = '100%',
    stretchH = 'all',
    isLoading: externalIsLoading,
    loadingText = 'Loading data grid...',
    isDark = false,
    isAdmin = false,
    batchSize = 100,
    renderAllRows = false,
    viewportRowRenderingOffset = 30,
    renderAllColumns = false,
    viewportColumnRenderingOffset = 3,
    rowHeights = 32,
    autoRowSize = false,
    autoColumnSize = false,
    columnSorting = true,
    filters = true,
    dropdownMenu = [
      'filter_by_condition',
      'filter_by_value',
      'filter_action_bar',
    ],
    contextMenu = false,
    manualColumnResize = true,
    manualRowResize = true,
    autoWrapRow = true,
    autoWrapCol = true,
    licenseKey = DEFAULT_LICENSE_KEY,
    actions = EMPTY_ARRAY,
    onAction,
    onActionClick,
    onViewRow,
    onEditRow,
    onDeleteRow,
    onCellClick,
    onRowClick,
    afterScrollVertically: customAfterScrollVertically,
    beforeColumnSort: customBeforeColumnSort,
    beforeFilter: customBeforeFilter,
    afterChange: customAfterChange,
    actionColumnIndex,
    outsideClickDeselects = defaultOutsideClickDeselects,
    selectionMode = 'multiple',
    useWorker = true,
    sheetsBar,
    onFilterComplete,
    onSortComplete,
    onDataLoaded,
    sx = EMPTY_OBJECT,
    ...restProps
  },
  ref
) {
  const hasSheetsBar = Boolean(sheetsBar);
  const hasDeclaredWorkbook = Boolean(
    sheetsBar && typeof sheetsBar === 'object' && Array.isArray(sheetsBar.sheets)
  );
  const effectiveUseWorker = Boolean(useWorker && !hasSheetsBar);
  const innerHotRef = useRef(null);
  useImperativeHandle(ref, () => innerHotRef.current);
  const workerRef = useRef(null);
  const [data, setData] = useState(() => (effectiveUseWorker ? [] : dataset));
  const [isLoading, setIsLoading] = useState(() =>
    externalIsLoading !== undefined ? externalIsLoading : effectiveUseWorker
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [_hasMore, setHasMore] = useState(true);
  const hasMoreRef = useRef(true);
  const isFetchingRef = useRef(false);

  const [_totalFilteredRows, setTotalFilteredRows] = useState(totalRows || dataset.length);
  const totalFilteredRowsRef = useRef(totalRows || dataset.length);

  const [activeSort, setActiveSort] = useState({ columnId: null, direction: 'none' });
  const activeSortRef = useRef({ columnId: null, direction: 'none' });

  // Sync external loading state if provided
  useEffect(() => {
    if (externalIsLoading !== undefined) {
      setIsLoading(externalIsLoading);
    }
  }, [externalIsLoading]);

  // ──────────────────────────────────────────────────────────────────────────
  // Web Worker Management
  // ──────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!effectiveUseWorker) {
      setData(dataset);
      setIsLoading(false);
      setTotalFilteredRows(totalRows || dataset.length);
      setHasMore(false);
      return;
    }

    let worker;
    try {
      worker = new Worker(new URL('./tableWorker.js', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;

      worker.onmessage = (e) => {
        const { type, rows, totalCount, columnId, direction } = e.data;

        if (type === 'INIT_COMPLETE' || type === 'DATASET_UPDATED') {
          setData(rows);
          setTotalFilteredRows(totalCount);
          totalFilteredRowsRef.current = totalCount;
          setIsLoading(false);
          setHasMore(rows.length < totalCount);
          hasMoreRef.current = rows.length < totalCount;
          if (onDataLoaded) {
            onDataLoaded(rows, totalCount);
          }
        } else if (type === 'ROWS_LOADED') {
          setData((prev) => {
            const next = [...prev, ...rows];
            if (next.length >= totalCount) {
              setHasMore(false);
              hasMoreRef.current = false;
            }
            return next;
          });
          isFetchingRef.current = false;
        } else if (type === 'SORT_COMPLETE' || type === 'FILTER_COMPLETE') {
          setData(rows);
          setTotalFilteredRows(totalCount);
          totalFilteredRowsRef.current = totalCount;
          if (type === 'SORT_COMPLETE') {
            setActiveSort({ columnId, direction });
            activeSortRef.current = { columnId, direction };
            if (onSortComplete) {
              onSortComplete(rows, totalCount);
            }
          }
          if (type === 'FILTER_COMPLETE') {
            if (onFilterComplete) {
              onFilterComplete(rows, totalCount);
            }
          }
          setIsProcessing(false);
          setHasMore(rows.length < totalCount);
          hasMoreRef.current = rows.length < totalCount;
          isFetchingRef.current = false;
          try {
            innerHotRef.current?.hotInstance?.scrollViewportTo({ row: 0, col: 0 });
          } catch {
            // Ignore scroll error if row 0 is hidden
          }
        } else if (type === 'RESET_COMPLETE') {
          setData(rows);
          setTotalFilteredRows(totalCount);
          totalFilteredRowsRef.current = totalCount;
          setActiveSort({ columnId: null, direction: 'none' });
          activeSortRef.current = { columnId: null, direction: 'none' };
          setIsProcessing(false);
          setHasMore(rows.length < totalCount);
          hasMoreRef.current = rows.length < totalCount;
          isFetchingRef.current = false;
          try {
            innerHotRef.current?.hotInstance?.scrollViewportTo({ row: 0, col: 0 });
          } catch {
            // Ignore scroll error
          }
        }
      };

      // Initialize worker with dataset
      if (Array.isArray(dataset) && dataset.length > 0) {
        worker.postMessage({
          type: 'INIT',
          payload: {
            rows: dataset,
            totalCount: totalRows || dataset.length,
            count: batchSize,
          },
        });
      }
    } catch (err) {
      console.warn('DataTable Web Worker initialization fallback:', err);
      setData(dataset.slice(0, batchSize));
      setIsLoading(false);
    }

    return () => {
      if (worker) worker.terminate();
    };
  }, [effectiveUseWorker]);

  // Update worker dataset if parent changes dataset or totalRows
  useEffect(() => {
    if (hasDeclaredWorkbook) return;
    if (!effectiveUseWorker) {
      setData((prev) => (prev === dataset ? prev : dataset));
      return;
    }
    if (workerRef.current && Array.isArray(dataset) && dataset.length > 0) {
      workerRef.current.postMessage({
        type: 'SET_DATASET',
        payload: {
          rows: dataset,
          totalCount: totalRows || dataset.length,
          count: batchSize,
        },
      });
    } else if (!workerRef.current && Array.isArray(dataset)) {
      setData(dataset.slice(0, batchSize));
    }
  }, [dataset, totalRows, batchSize, effectiveUseWorker, hasDeclaredWorkbook]);

  // ──────────────────────────────────────────────────────────────────────────
  // Cell Change Handler (syncs live cell edits to Web Worker)
  // ──────────────────────────────────────────────────────────────────────────
  const handleAfterChange = useCallback(
    (changes, source) => {
      // 1. Run custom compaction / change hooks first
      if (customAfterChange) {
        customAfterChange(changes, source);
      }

      // 2. Sync settled data to Web Worker asynchronously
      if (effectiveUseWorker && workerRef.current && changes && changes.length > 0) {
        if (source !== 'loadData' && source !== 'worker') {
          setTimeout(() => {
            const hot = innerHotRef.current?.hotInstance;
            if (renderAllRows && hot && activeSortRef.current.direction === 'none') {
              const currentRows = hot.getData();
              workerRef.current?.postMessage({
                type: 'SYNC_DATASET',
                payload: { rows: currentRows, totalCount: currentRows.length },
              });
            } else {
              workerRef.current?.postMessage({
                type: 'UPDATE_CELLS',
                payload: { changes },
              });
            }
          }, 0);
        }
      }
    },
    [effectiveUseWorker, customAfterChange, renderAllRows]
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Sorting Handler
  // ──────────────────────────────────────────────────────────────────────────
  const handleBeforeColumnSort = useCallback(
    (currentSortConfig, destinationSortConfigs) => {
      if (customBeforeColumnSort) {
        const customResult = customBeforeColumnSort(currentSortConfig, destinationSortConfigs);
        if (customResult === false) return false;
      }

      if (
        destinationSortConfigs &&
        destinationSortConfigs.some((cfg) => {
          const colDef = visibleColumnsList?.[cfg.column] ?? columns?.[cfg.column];
          return (
            (colDef && (colDef.type === 'actions' || colDef.id === 'actions' || colDef.actions)) ||
            (cfg.column === (columns ? columns.length - 1 : -1) && (isAdmin || onDeleteRow))
          );
        })
      ) {
        return false;
      }

      if (!effectiveUseWorker) {
        return true;
      }

      setTimeout(() => {
        if (!destinationSortConfigs || destinationSortConfigs.length === 0) {
          activeSortRef.current = { columnId: null, direction: 'none' };
          setActiveSort({ columnId: null, direction: 'none' });
          if (workerRef.current) {
            setIsProcessing(true);
            workerRef.current.postMessage({
              type: 'SORT',
              payload: {
                columnId: null,
                dataIndex: null,
                direction: 'none',
                type: 'text',
                count: batchSize,
              },
            });
          }
          return;
        }

        const dest = destinationSortConfigs[0];
        const colDef = visibleColumnsList?.[dest.column] ?? columns?.[dest.column];

        if (colDef && workerRef.current) {
          const colId = colDef.id !== undefined ? colDef.id : colDef.data;
          let nextDir = 'asc';
          if (activeSortRef.current.columnId === colId) {
            if (activeSortRef.current.direction === 'asc') {
              nextDir = 'desc';
            } else if (activeSortRef.current.direction === 'desc') {
              nextDir = 'none';
            } else {
              nextDir = 'asc';
            }
          } else {
            nextDir = 'asc';
          }

          const dataIdx = colDef.dataIndex !== undefined ? colDef.dataIndex : (colDef.data !== undefined ? colDef.data : dest.column);
          const colType = colDef.type || 'text';

          setIsProcessing(true);
          workerRef.current.postMessage({
            type: 'SORT',
            payload: {
              columnId: nextDir === 'none' ? null : colId,
              dataIndex: nextDir === 'none' ? null : dataIdx,
              direction: nextDir,
              type: colType,
              count: batchSize,
            },
          });
        }
      }, 0);

      return false;
    },
    [columns, visibleColumnsList, isAdmin, batchSize, customBeforeColumnSort, effectiveUseWorker]
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Filter Handler
  // ──────────────────────────────────────────────────────────────────────────
  const handleBeforeFilter = useCallback(
    (conditionsStack) => {
      if (customBeforeFilter) {
        const customResult = customBeforeFilter(conditionsStack);
        if (customResult === false) return false;
      }

      if (!effectiveUseWorker) {
        return true;
      }

      if (workerRef.current) {
        setIsProcessing(true);
        workerRef.current.postMessage({
          type: 'FILTER',
          payload: {
            filters: { conditionsStack },
            count: batchSize,
          },
        });
      }
      return false;
    },
    [batchSize, effectiveUseWorker, customBeforeFilter]
  );

  // ──────────────────────────────────────────────────────────────────────────
  // Vertical Scroll Infinite Batch Loading Handler
  // ──────────────────────────────────────────────────────────────────────────
  const handleAfterScrollVertically = useCallback(() => {
    if (customAfterScrollVertically) {
      customAfterScrollVertically();
    }

    if (isFetchingRef.current || !hasMoreRef.current || isProcessing) return;
    const hot = innerHotRef.current?.hotInstance;
    if (!hot) return;

    let lastRow = -1;
    try {
      if (hot.view && hot.view.wt && hot.view.wt.wtTable) {
        lastRow = hot.view.wt.wtTable.getLastVisibleRow();
      }
    } catch {
      lastRow = -1;
    }

    if (lastRow === -1 || lastRow === undefined) {
      const holder = hot.rootElement?.querySelector('.wtHolder');
      if (holder) {
        const scrollBottom = holder.scrollTop + holder.clientHeight;
        const totalHeight = holder.scrollHeight;
        if (scrollBottom >= totalHeight - 140) {
          lastRow = hot.countRows() - 1;
        }
      }
    }

    const currentCount = hot.countRows();
    if (lastRow >= currentCount - 20) {
      if (currentCount >= totalFilteredRowsRef.current) {
        setHasMore(false);
        hasMoreRef.current = false;
        return;
      }

      isFetchingRef.current = true;
      if (workerRef.current) {
        workerRef.current.postMessage({
          type: 'GET_ROWS',
          payload: { startIndex: currentCount, count: batchSize },
        });
      }
    }
  }, [batchSize, isProcessing, customAfterScrollVertically]);

  // Centralized Cell Mouse Down Handler
  const handleCellMouseDown = (event, coords) => {
    if (!coords || coords.row < 0) return;

    const rowIndex = coords.row;
    const colIndex = coords.col;
    const rowData = data[rowIndex] ?? null;

    let cellValue = null;
    if (rowData) {
      if (Array.isArray(rowData)) {
        cellValue = rowData[colIndex];
      } else if (typeof rowData === 'object' && columns && columns[colIndex]) {
        cellValue = rowData[columns[colIndex].data];
      }
    }

    // ── 1. Check if user clicked an action button inside an Actions column ──
    const targetElement = event?.target;
    const actionBtn = targetElement && targetElement.closest
      ? targetElement.closest('[data-action], .action-btn, .rt-delete-btn')
      : null;

    if (actionBtn) {
      // Step A: Stop cell selection and prevent spreadsheet from entering edit mode
      if (event) {
        event.stopImmediatePropagation?.();
        event.preventDefault?.();
      }

      // Step B: Read the action name (e.g. "scale", "delete") from the button's data-action attribute
      const actionName =
        actionBtn.getAttribute('data-action') ||
        (actionBtn.classList.contains('action-scale-btn') ? 'scale' : null) ||
        (actionBtn.classList.contains('rt-delete-btn') ? 'delete' : 'click');

      // Step C: Send the event and row data to the Parent Page
      if (onActionClick) {
        onActionClick(actionName, rowData, rowIndex, event);
      }
      if (onAction) {
        onAction(actionName, rowData, rowIndex, event);
      }

      // Backward-compatible individual handler for delete
      if (actionName === 'delete' && onDeleteRow) {
        onDeleteRow(rowIndex, rowData);
      }

      return;
    }

    if (onCellClick) {
      onCellClick(event, coords, cellValue, rowData);
    }

    if (onRowClick) {
      onRowClick(event, coords, rowData);
    }
  };

  // Re-format colHeaders to include sort indicators ▲ / ▼
  const processedColHeaders = React.useMemo(() => {
    if (!colHeaders || !Array.isArray(colHeaders)) return colHeaders;
    return colHeaders.map((headerText, index) => {
      const colDef = visibleColumnsList?.[index] ?? columns?.[index];
      const colId = colDef ? (colDef.id !== undefined ? colDef.id : colDef.data) : index;
      if (colDef && colId === activeSort.columnId) {
        if (activeSort.direction === 'asc') return `${headerText} ▲`;
        if (activeSort.direction === 'desc') return `${headerText} ▼`;
      }
      return headerText;
    });
  }, [colHeaders, visibleColumnsList, columns, activeSort]);

  return (
    <Box
      sx={{
        borderRadius: '8px',
        overflow: 'hidden',
        border: `1px solid ${isDark ? '#334155' : '#cbd5e1'}`,
        height: height,
        minHeight: height,
        position: 'relative',
        bgcolor: isDark ? '#0f172a' : '#f8fafc',
        '& .handsontable': {
          fontFamily: typographyTokens.fontSans,
          fontSize: typographyTokens.fontSizeSm,
        },
        '& .htCore th': {
          bgcolor: isDark ? '#1e293b' : '#f8fafc',
          color: isDark ? '#94a3b8' : '#475569',
          fontWeight: typographyTokens.weightBold,
          fontFamily: typographyTokens.fontMono,
        },
        '& .handsontable td.area, & .handsontable td.current': {
          backgroundColor: isDark
            ? 'rgba(59, 130, 246, 0.22) !important'
            : 'rgba(30, 58, 138, 0.12) !important',
        },
        '& .handsontable th.ht__highlight': {
          backgroundColor: isDark ? '#334155 !important' : '#e2e8f0 !important',
        },
        ...sx,
      }}
    >
      <WidgetErrorBoundary name="Spreadsheet">
        {isLoading ? (
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              gap: 1.5,
              color: isDark ? '#94a3b8' : '#64748b',
            }}
          >
            <CircularProgress size={32} sx={{ color: blcColors.navyAccent }} />
            <Typography
              variant="body2"
              sx={{
                fontFamily: typographyTokens.fontMono,
                fontSize: '0.85rem',
              }}
            >
              {loadingText}
            </Typography>
          </Box>
        ) : (
          <>
            {Boolean(import.meta.env.DEV && typeof window !== 'undefined' && window.__TEST_WIDGET_CRASH__) && (
              (() => {
                throw new Error('Simulated Spreadsheet crash for testing');
              })()
            )}
            <HotTable
              ref={innerHotRef}
              {...(hasDeclaredWorkbook ? {} : { data })}
              {...(sheetsBar !== undefined ? { sheetsBar } : {})}
              columns={columns}
              colHeaders={processedColHeaders}
              rowHeaders={rowHeaders}
              height={height}
              width={width}
              stretchH={stretchH}
              renderAllRows={renderAllRows}
              viewportRowRenderingOffset={viewportRowRenderingOffset}
              renderAllColumns={renderAllColumns}
              viewportColumnRenderingOffset={viewportColumnRenderingOffset}
              rowHeights={rowHeights}
              autoRowSize={autoRowSize}
              autoColumnSize={autoColumnSize}
              className={isDark ? 'ht-theme-main-dark' : 'ht-theme-main'}
              themeName={isDark ? 'ht-theme-main-dark' : 'ht-theme-main'}
              columnSorting={columnSorting}
              filters={filters}
              dropdownMenu={dropdownMenu}
              contextMenu={contextMenu}
              manualColumnResize={manualColumnResize}
              manualRowResize={manualRowResize}
              autoWrapRow={autoWrapRow}
              autoWrapCol={autoWrapCol}
              licenseKey={licenseKey}
              outsideClickDeselects={outsideClickDeselects}
              selectionMode={selectionMode}
              beforeColumnSort={handleBeforeColumnSort}
              beforeFilter={handleBeforeFilter}
              afterChange={handleAfterChange}
              afterScrollVertically={handleAfterScrollVertically}
              afterOnCellMouseDown={handleCellMouseDown}
              {...restProps}
            />
          </>
        )}
      </WidgetErrorBoundary>
    </Box>
  );
});

// Aliases for backward compatibility & convenience
export const DataTable = HandsontableSheet;
export default HandsontableSheet;
