// InventoryTrackerPage.jsx
// ============================================================================
// PURPOSE:
//   Inventory Tracker interactive spreadsheet page at /inventory-tracker
//   powered by Handsontable with 7 columns, demo data, toolbar controls,
//   and localStorage persistence.
// ============================================================================

import React, { useRef, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Container, Paper } from '@mui/material';
import { toast } from 'react-toastify';

import { TableChartIcon, ResetIcon, SaveIcon } from '../icons';
import { blcColors } from '../theme';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/dashboard/Navbar';
import { PageHeader, AppButton } from '../components/common';
import { HandsontableSheet, DataTableToolbar } from '../components/tables';

const STORAGE_KEYS = {
  dataset: 'inventory_tracker_dataset',
  visibleCols: 'inventory_tracker_visible_columns',
  hiddenCols: 'inventory_tracker_hidden_columns',
};

const CATEGORIES = ['Networking', 'Hardware', 'Storage', 'Peripherals', 'Software'];
const STATUS_OPTIONS = ['In Stock', 'Low Stock', 'On Order', 'Discontinued'];
const DROPDOWN_MENU_OPTIONS = ['filter_by_condition', 'filter_by_value', 'filter_action_bar'];

const SL_NO_COL_INDEX = 0;
const DELETE_COL_INDEX = 8;

const DEFAULT_INVENTORY_COLUMNS = [
  {
    id: 'slNo',
    label: 'Sl No',
    dataIndex: SL_NO_COL_INDEX,
    type: 'numeric',
    readOnly: true,
    width: 75,
    className: 'htCenter htMiddle',
  },
  {
    id: 'itemCode',
    label: 'Item Code',
    dataIndex: 1,
    type: 'text',
    width: 120,
    className: 'htCenter htMiddle',
  },
  {
    id: 'productName',
    label: 'Product Name',
    dataIndex: 2,
    type: 'text',
    width: 240,
    className: 'htMiddle',
  },
  {
    id: 'category',
    label: 'Category',
    dataIndex: 3,
    type: 'dropdown',
    source: CATEGORIES,
    width: 150,
    className: 'htCenter htMiddle',
  },
  {
    id: 'stockQty',
    label: 'Stock Qty',
    dataIndex: 4,
    type: 'numeric',
    numericFormat: { maximumFractionDigits: 0 },
    width: 120,
    className: 'htRight htMiddle',
  },
  {
    id: 'unitPrice',
    label: 'Unit Price ($)',
    dataIndex: 5,
    type: 'numeric',
    numericFormat: {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
    width: 140,
    className: 'htRight htMiddle',
  },
  {
    id: 'lastRestocked',
    label: 'Last Restocked',
    dataIndex: 6,
    type: 'date',
    dateFormat: { year: 'numeric', month: '2-digit', day: '2-digit' },
    width: 150,
    className: 'htCenter htMiddle',
  },
  {
    id: 'status',
    label: 'Status',
    dataIndex: 7,
    type: 'dropdown',
    source: STATUS_OPTIONS,
    width: 140,
    className: 'htCenter htMiddle',
  },
  {
    id: 'deleteFlag',
    label: 'Delete',
    dataIndex: DELETE_COL_INDEX,
    type: 'checkbox',
    width: 85,
    className: 'htCenter htMiddle',
  },
];

const INITIAL_INVENTORY_DATA = [
  [1, 'INV-1001', 'Enterprise Switch 48-Port', 'Networking', 42, 1299.0, '2026-11-18', 'In Stock', false],
  [2, 'INV-1002', 'Rackmount Server R750', 'Hardware', 14, 4850.0, '2026-11-10', 'In Stock', false],
  [3, 'INV-1003', 'NVMe SSD Array 8TB', 'Storage', 8, 920.5, '2026-10-29', 'Low Stock', false],
  [4, 'INV-1004', '4K UltraWide Monitor 34"', 'Peripherals', 65, 579.99, '2026-11-22', 'In Stock', false],
  [5, 'INV-1005', 'Firewall Appliance Pro', 'Networking', 5, 2450.0, '2026-10-14', 'Low Stock', false],
  [6, 'INV-1006', 'Endpoint Security Suite (Yr)', 'Software', 320, 48.0, '2026-12-01', 'In Stock', false],
  [7, 'INV-1007', 'Wi-Fi 7 Access Point', 'Networking', 0, 389.0, '2026-09-30', 'On Order', false],
  [8, 'INV-1008', 'Workstation Laptop 16"', 'Hardware', 27, 2199.0, '2026-11-25', 'In Stock', false],
  [9, 'INV-1009', 'Mechanical Keyboard Pro', 'Peripherals', 110, 149.5, '2026-11-12', 'In Stock', false],
  [10, 'INV-1010', 'NAS Backup Enclosure 4-Bay', 'Storage', 11, 780.0, '2026-11-03', 'In Stock', false],
  [11, 'INV-1011', 'Cloud Backup License (1TB)', 'Software', 180, 95.0, '2026-11-28', 'In Stock', false],
  [12, 'INV-1012', 'USB-C Thunderbolt Dock', 'Peripherals', 6, 265.0, '2026-10-20', 'Low Stock', false],
  [13, 'INV-1013', 'UPS Battery Backup 1500VA', 'Hardware', 19, 340.0, '2026-11-08', 'In Stock', false],
  [14, 'INV-1014', 'Fiber Optic Transceiver Pack', 'Networking', 0, 210.0, '2026-09-18', 'On Order', false],
  [15, 'INV-1015', 'Legacy Tape Drive LTO-7', 'Storage', 2, 1650.0, '2026-08-05', 'Discontinued', false],
  [16, 'INV-1016', 'Ergonomic Wireless Mouse', 'Peripherals', 94, 89.99, '2026-11-19', 'In Stock', false],
  [17, 'INV-1017', 'Database Analytics Seat', 'Software', 75, 199.0, '2026-11-30', 'In Stock', false],
  [18, 'INV-1018', 'Blade Server Chassis', 'Hardware', 3, 6400.0, '2026-10-11', 'Low Stock', false],
];

const cloneInitialRows = () => INITIAL_INVENTORY_DATA.map((row) => [...row]);

const normalizeInventoryRows = (rows) =>
  rows.map((row, idx) => {
    if (!Array.isArray(row)) return [idx + 1, '', '', 'Hardware', 0, 0, '2026-12-01', 'In Stock', false];
    // Upgrade legacy 7-column stored rows to [slNo, ...7 cols, deleteFlag=false]
    if (row.length === 7) {
      return [idx + 1, ...row, false];
    }
    const normalized = [...row];
    if (normalized[SL_NO_COL_INDEX] === undefined || normalized[SL_NO_COL_INDEX] === null) {
      normalized[SL_NO_COL_INDEX] = idx + 1;
    }
    normalized[DELETE_COL_INDEX] = false;
    return normalized;
  });

const loadStoredJson = (key, fallback, validator) => {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (validator(parsed)) return parsed;
    }
  } catch (err) {
    console.warn(`Failed to parse ${key} from localStorage:`, err);
  }
  return fallback;
};

const saveStoredJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed to save ${key} to localStorage:`, err);
  }
};

/**
 * InventoryTrackerPage Component
 */
export const InventoryTrackerPage = ({ mode, toggleMode }) => {
  const { currentUser, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const isDark = mode === 'dark';

  const hotRef = useRef(null);
  const deleteRef = useRef(null);
  const editedRowsRef = useRef(new Set());
  const deletedRowsRef = useRef(new Set());
  const expandToFullRowRef = useRef(false);
  const isExpandingSelectionRef = useRef(false);

  const [dataset, setDataset] = useState(() => {
    const stored = loadStoredJson(
      STORAGE_KEYS.dataset,
      null,
      (val) => Array.isArray(val) && val.length > 0
    );
    return stored ? normalizeInventoryRows(stored) : cloneInitialRows();
  });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [visibleColumns, setVisibleColumns] = useState(() =>
    loadStoredJson(
      STORAGE_KEYS.visibleCols,
      DEFAULT_INVENTORY_COLUMNS,
      (val) =>
        Array.isArray(val) &&
        val.some((c) => c.id === 'slNo') &&
        val.some((c) => c.id === 'deleteFlag')
    )
  );

  const [hiddenColumns, setHiddenColumns] = useState(() => {
    const validIds = new Set(DEFAULT_INVENTORY_COLUMNS.map((c) => c.id));
    const loaded = loadStoredJson(STORAGE_KEYS.hiddenCols, [], (val) => Array.isArray(val));
    return loaded.filter((c) => validIds.has(c.id));
  });

  const columns = useMemo(
    () =>
      visibleColumns.map((col) => {
        const colDef = {
          data: col.dataIndex,
          title: col.label,
          type: col.type || 'text',
        };
        if (col.readOnly !== undefined) colDef.readOnly = col.readOnly;
        if (col.source) colDef.source = col.source;
        if (col.numericFormat) colDef.numericFormat = col.numericFormat;
        if (col.dateFormat) colDef.dateFormat = col.dateFormat;
        if (col.className) colDef.className = col.className;
        if (col.width) colDef.width = col.width;
        return colDef;
      }),
    [visibleColumns]
  );

  const bulkUpdateColumns = useMemo(
    () => columns.filter((col) => col.data !== SL_NO_COL_INDEX && col.data !== DELETE_COL_INDEX),
    [columns]
  );

  const colHeaders = useMemo(
    () => visibleColumns.map((col) => col.label),
    [visibleColumns]
  );

  const handleColumnsChange = (newVisible, newHidden) => {
    setVisibleColumns(newVisible);
    setHiddenColumns(newHidden);
    saveStoredJson(STORAGE_KEYS.visibleCols, newVisible);
    saveStoredJson(STORAGE_KEYS.hiddenCols, newHidden);
  };

  const handleResetColumns = () => {
    setVisibleColumns(DEFAULT_INVENTORY_COLUMNS);
    setHiddenColumns([]);
    localStorage.removeItem(STORAGE_KEYS.visibleCols);
    localStorage.removeItem(STORAGE_KEYS.hiddenCols);
    toast.info('Columns reset to default view.');
  };

  const syncRowReadOnlyMeta = useCallback((hot, physicalRow, isReadOnly) => {
    if (!hot) return;
    const visualRow = hot.toVisualRow ? hot.toVisualRow(physicalRow) : physicalRow;
    if (visualRow === null || visualRow === undefined || visualRow < 0) return;

    const colCount = hot.countCols ? hot.countCols() : 0;
    for (let c = 0; c < colCount; c++) {
      const prop = hot.colToProp ? hot.colToProp(c) : c;
      if (prop === SL_NO_COL_INDEX || prop === DELETE_COL_INDEX) continue;
      hot.setCellMeta(visualRow, c, 'readOnly', isReadOnly);
    }
  }, []);

  const handleBeforeChange = useCallback((changes, source) => {
    if (!changes || changes.length === 0 || source === 'loadData') return true;
    const hot = hotRef.current?.hotInstance;
    // Block edits/pastes/clears to data cells on rows marked for deletion (recycle bin)
    for (let i = changes.length - 1; i >= 0; i--) {
      const [visualRow, prop] = changes[i];
      if (prop === DELETE_COL_INDEX) continue;
      const physicalRow = hot?.toPhysicalRow ? hot.toPhysicalRow(visualRow) : visualRow;
      if (deletedRowsRef.current.has(physicalRow)) {
        changes.splice(i, 1);
      }
    }
    return changes.length > 0;
  }, []);

  const handleAfterChange = useCallback(
    (changes, source) => {
      if (!changes || changes.length === 0) return;
      if (source === 'loadData') return;

      const hot = hotRef.current?.hotInstance;
      let shouldRender = false;

      changes.forEach(([visualRow, prop, oldVal, newVal]) => {
        if (oldVal === newVal) return;
        const physicalRow = hot?.toPhysicalRow ? hot.toPhysicalRow(visualRow) : visualRow;
        if (physicalRow === null || physicalRow === undefined || physicalRow < 0) return;

        if (prop === DELETE_COL_INDEX) {
          const isDeleted = Boolean(newVal);
          if (isDeleted) {
            deletedRowsRef.current.add(physicalRow);
          } else {
            deletedRowsRef.current.delete(physicalRow);
          }
          syncRowReadOnlyMeta(hot, physicalRow, isDeleted);
          shouldRender = true;
        } else if (!deletedRowsRef.current.has(physicalRow)) {
          editedRowsRef.current.add(physicalRow);
          shouldRender = true;
        }
      });

      if (shouldRender) {
        setHasUnsavedChanges(
          editedRowsRef.current.size > 0 || deletedRowsRef.current.size > 0
        );
        if (hot) {
          requestAnimationFrame(() => hot.render());
        }
      }
    },
    [syncRowReadOnlyMeta]
  );

  const handleCellClick = useCallback(
    (event, coords) => {
      if (!coords || coords.row < 0 || coords.col < 0) {
        expandToFullRowRef.current = false;
        return;
      }
      const clickedCol = columns[coords.col];
      const isSlNoCell = clickedCol?.data === SL_NO_COL_INDEX;
      const isCtrlOrCmd = Boolean(event?.ctrlKey || event?.metaKey);
      expandToFullRowRef.current = isSlNoCell || isCtrlOrCmd;
    },
    [columns]
  );

  const handleAfterSelectionEnd = useCallback(() => {
    const hot = hotRef.current?.hotInstance;
    if (hot && expandToFullRowRef.current && !isExpandingSelectionRef.current) {
      expandToFullRowRef.current = false;
      const ranges = hot.getSelected?.();
      const lastCol = (hot.countCols?.() ?? 1) - 1;

      if (Array.isArray(ranges) && ranges.length > 0 && lastCol >= 0) {
        const needsExpand = ranges.some(
          ([r1, c1, r2, c2]) => r1 >= 0 && r2 >= 0 && (Math.min(c1, c2) !== 0 || Math.max(c1, c2) !== lastCol)
        );
        if (needsExpand) {
          const expandedRanges = ranges
            .filter(([r1, , r2]) => r1 >= 0 && r2 >= 0)
            .map(([r1, , r2]) => [r1, 0, r2, lastCol]);
          if (expandedRanges.length > 0) {
            isExpandingSelectionRef.current = true;
            try {
              hot.selectCells(expandedRanges);
            } finally {
              isExpandingSelectionRef.current = false;
            }
          }
        }
      }
    }

    deleteRef.current?.handleAfterSelectionEnd?.();
  }, []);

  // Soft-delete: marks selected rows as Delete=true & highlights them red until Save Changes is clicked
  const handleDeleteRows = (indicesToDelete) => {
    if (!indicesToDelete || indicesToDelete.length === 0) return;
    const indicesSet = new Set(indicesToDelete);
    const hot = hotRef.current?.hotInstance;
    const liveRows = hot
      ? (hot.getSourceData ? hot.getSourceData() : hot.getData()).map((r) => [...r])
      : dataset.map((r) => [...r]);

    const nextRows = liveRows.map((row, idx) => {
      if (!indicesSet.has(idx)) return row;
      deletedRowsRef.current.add(idx);
      const updated = [...row];
      updated[DELETE_COL_INDEX] = true;
      return updated;
    });

    setDataset(nextRows);
    setHasUnsavedChanges(true);
    if (hot) {
      requestAnimationFrame(() => {
        indicesToDelete.forEach((physIdx) => syncRowReadOnlyMeta(hot, physIdx, true));
        hot.render();
      });
    }
    toast.info(
      `Marked ${indicesToDelete.length} row${indicesToDelete.length === 1 ? '' : 's'} for deletion. Click Save Changes to permanently remove.`
    );
  };

  const handleApplyBulkUpdate = (updates) => {
    if (!updates || updates.length === 0) return;
    setDataset((prev) =>
      prev.map((row, idx) => {
        if (deletedRowsRef.current.has(idx) || row?.[DELETE_COL_INDEX] === true) {
          return row;
        }
        const isBlank =
          !row || row.every((c) => c === null || c === undefined || String(c).trim() === '');
        if (isBlank) return row;
        editedRowsRef.current.add(idx);
        const newRow = [...row];
        updates.forEach(({ colIndex, val }) => {
          newRow[colIndex] = val;
        });
        return newRow;
      })
    );
    setHasUnsavedChanges(true);
    toast.success(`Bulk updated ${updates.map((u) => u.label).join(' & ')} across inventory items!`);
  };

  const handleSave = () => {
    const hot = hotRef.current?.hotInstance;
    const currentRows = hot
      ? (hot.getSourceData ? hot.getSourceData() : hot.getData()).map((r) => [...r])
      : dataset.map((r) => [...r]);

    const deletedCount = currentRows.filter(
      (row, idx) => deletedRowsRef.current.has(idx) || row[DELETE_COL_INDEX] === true
    ).length;

    // Permanently remove rows marked for deletion (preserving remaining rows' persistent Sl No IDs)
    const remainingRows = currentRows
      .filter((row, idx) => !deletedRowsRef.current.has(idx) && row[DELETE_COL_INDEX] !== true)
      .map((row) => {
        const cleanRow = [...row];
        cleanRow[DELETE_COL_INDEX] = false;
        return cleanRow;
      });

    editedRowsRef.current = new Set();
    deletedRowsRef.current = new Set();
    setDataset(remainingRows);
    saveStoredJson(STORAGE_KEYS.dataset, remainingRows);
    setHasUnsavedChanges(false);
    if (hot) {
      requestAnimationFrame(() => {
        remainingRows.forEach((_, idx) => syncRowReadOnlyMeta(hot, idx, false));
        hot.render();
      });
    }
    toast.success(
      deletedCount > 0
        ? `Saved changes and permanently deleted ${deletedCount} row${deletedCount === 1 ? '' : 's'}.`
        : 'Inventory changes saved successfully!'
    );
  };

  const handleCancel = () => {
    editedRowsRef.current = new Set();
    deletedRowsRef.current = new Set();
    if (hasUnsavedChanges) {
      toast.info('Unsaved inventory changes discarded.');
    }
    navigate('/home');
  };

  const handleResetData = () => {
    const freshRows = cloneInitialRows();
    editedRowsRef.current = new Set();
    deletedRowsRef.current = new Set();
    setDataset(freshRows);
    localStorage.removeItem(STORAGE_KEYS.dataset);
    setHasUnsavedChanges(false);
    const hot = hotRef.current?.hotInstance;
    if (hot) {
      requestAnimationFrame(() => {
        freshRows.forEach((_, idx) => syncRowReadOnlyMeta(hot, idx, false));
        hot.render();
      });
    }
    toast.info('Inventory demo data restored to defaults.');
  };

  const getCellProperties = useCallback((row, _col, prop) => {
    if (prop === SL_NO_COL_INDEX) return { readOnly: true };
    if (prop === DELETE_COL_INDEX) return { readOnly: false };
    return { readOnly: deletedRowsRef.current.has(row) };
  }, []);

  const handleAfterRenderer = useCallback((TD, row) => {
    if (!TD) return;
    const hot = hotRef.current?.hotInstance;
    const physicalRow = hot?.toPhysicalRow ? hot.toPhysicalRow(row) : row;
    if (deletedRowsRef.current.has(physicalRow)) {
      TD.classList.add('inv-deleted-row');
      TD.classList.remove('inv-edited-row');
    } else if (editedRowsRef.current.has(physicalRow)) {
      TD.classList.add('inv-edited-row');
      TD.classList.remove('inv-deleted-row');
    } else {
      TD.classList.remove('inv-edited-row', 'inv-deleted-row');
    }
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        bgcolor: isDark ? blcColors.darkBg : blcColors.cream,
        pb: 6,
        transition: 'background-color 0.3s ease',
      }}
    >
      <Navbar
        mode={mode}
        toggleMode={toggleMode}
        currentUser={currentUser}
        onLogout={handleLogout}
        onExternalLinkClick={() => {}}
      />

      <Container maxWidth={false} sx={{ mt: 3, px: { xs: 2, sm: 3, md: 4 } }}>
        <PageHeader
          icon={<TableChartIcon />}
          title="Inventory Tracker"
          breadcrumb="Inventory Tracker"
          isDark={isDark}
          actions={
            <AppButton
              onClick={handleResetData}
              size="medium"
              variant="secondary"
              startIcon={<ResetIcon />}
            >
              Reset Data
            </AppButton>
          }
        />

        <Paper
          elevation={0}
          sx={{
            p: 3,
            borderRadius: '12px',
            bgcolor: isDark ? blcColors.darkCard : '#ffffff',
            border: `1px solid ${isDark ? blcColors.darkBorder : '#e2e8f0'}`,
            boxShadow: isDark
              ? '0 12px 48px rgba(0,0,0,0.5)'
              : '0 8px 32px rgba(30,58,138,0.08)',
          }}
        >
          <DataTableToolbar
            hotRef={hotRef}
            deleteRef={deleteRef}
            dataset={dataset}
            onDelete={handleDeleteRows}
            itemLabel="inventory item"
            columns={bulkUpdateColumns}
            onApplyBulkUpdate={handleApplyBulkUpdate}
            visibleColumns={visibleColumns}
            hiddenColumns={hiddenColumns}
            onColumnsChange={handleColumnsChange}
            onResetColumns={handleResetColumns}
            pageKey="inventory_tracker"
            deleteProps={{
              showToast: false,
              title: (count) =>
                count > 1 ? 'Mark Rows for Deletion' : 'Mark Row for Deletion',
              message: (count) =>
                count > 1
                  ? `Mark ${count} selected inventory items for deletion? They will remain visible in red until you click Save Changes.`
                  : 'Mark this inventory item for deletion? It will remain visible in red until you click Save Changes.',
            }}
            isDark={isDark}
          />

          <HandsontableSheet
            ref={hotRef}
            dataset={dataset}
            totalRows={dataset.length}
            columns={columns}
            colHeaders={colHeaders}
            visibleColumnsList={visibleColumns}
            rowHeaders={false}
            height={540}
            width="100%"
            stretchH="all"
            renderAllRows={true}
            useWorker={false}
            columnSorting={true}
            filters={true}
            dropdownMenu={DROPDOWN_MENU_OPTIONS}
            manualColumnResize={true}
            manualRowResize={true}
            autoWrapRow={true}
            autoWrapCol={true}
            beforeChange={handleBeforeChange}
            afterChange={handleAfterChange}
            onCellClick={handleCellClick}
            afterSelectionEnd={handleAfterSelectionEnd}
            cells={getCellProperties}
            afterRenderer={handleAfterRenderer}
            sx={{
              '& .handsontable td.inv-edited-row': {
                backgroundColor: isDark
                  ? 'rgba(234, 179, 8, 0.20) !important'
                  : '#fef9c3 !important',
              },
              '& .handsontable td.inv-deleted-row': {
                backgroundColor: isDark
                  ? 'rgba(239, 68, 68, 0.24) !important'
                  : '#fee2e2 !important',
              },
            }}
            isDark={isDark}
            isAdmin={isAdmin}
          />
        </Paper>

        {/* ── STICKY SAVE CHANGES AND CANCEL BUTTONS ── */}
        <Box
          sx={{
            position: 'sticky',
            bottom: 24,
            zIndex: 100,
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            gap: 1.5,
            mt: 3,
            pb: 1,
            pointerEvents: 'none',
            '& > *': {
              pointerEvents: 'auto',
            },
          }}
        >
          <AppButton
            variant="primary"
            onClick={handleSave}
            startIcon={<SaveIcon />}
            sx={{
              px: 3.5,
              py: 1,
              borderRadius: '8px',
              bgcolor: blcColors.navyAccent,
              fontWeight: 600,
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)',
              '&:hover': { bgcolor: '#1d4ed8' },
            }}
          >
            Save Changes
          </AppButton>
          <AppButton
            variant="ghost"
            onClick={handleCancel}
            startIcon={<ResetIcon />}
            sx={{
              px: 3,
              py: 1,
              borderRadius: '8px',
              border: `1px solid ${isDark ? blcColors.darkBorder : '#cbd5e1'}`,
              color: isDark ? '#e2e8f0' : '#475569',
              bgcolor: isDark ? blcColors.darkCard : '#ffffff',
              boxShadow: '0 4px 16px rgba(0, 0, 0, 0.12)',
              '&:hover': {
                bgcolor: isDark ? 'rgba(255,255,255,0.08)' : '#f8fafc',
              },
            }}
          >
            Cancel
          </AppButton>
        </Box>
      </Container>
    </Box>
  );
};

export default InventoryTrackerPage;
