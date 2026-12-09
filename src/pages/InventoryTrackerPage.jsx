// InventoryTrackerPage.jsx
// ============================================================================
// PURPOSE:
//   Inventory Tracker interactive spreadsheet page at /inventory-tracker
//   powered by Handsontable with 4 core data columns (text, numeric, date,
//   dropdown) plus Sl No, soft-delete checkbox, and Actions view column.
// ============================================================================

import React, { useRef, useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Paper,
  Typography,
  Divider,
  Chip,
} from '@mui/material';
import { toast } from 'react-toastify';

import { TableChartIcon, ResetIcon } from '../icons';
import { blcColors, typographyTokens } from '../theme';
import { useAuth } from '../context/AuthContext';
import { Navbar } from '../components/dashboard/Navbar';
import {
  PageHeader,
  AppButton,
  AppTextField,
  AppSelect,
  AppDatePicker,
  AppFormActions,
} from '../components/common';
import { HandsontableSheet, DataTableToolbar, createActionsColumn } from '../components/tables';

const STORAGE_KEYS = {
  dataset: 'inventory_tracker_dataset',
  visibleCols: 'inventory_tracker_visible_columns',
  hiddenCols: 'inventory_tracker_hidden_columns',
};

const STATUS_OPTIONS = ['In Stock', 'Low Stock', 'On Order', 'Discontinued'];
const DROPDOWN_MENU_OPTIONS = ['filter_by_condition', 'filter_by_value', 'filter_action_bar'];

const SL_NO_COL_INDEX = 0;
const DELETE_COL_INDEX = 5;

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
    id: 'productName',
    label: 'Product Name',
    dataIndex: 1,
    type: 'text',
    width: 360,
    className: 'htMiddle',
  },
  {
    id: 'stockQty',
    label: 'Stock Qty',
    dataIndex: 2,
    type: 'numeric',
    numericFormat: { maximumFractionDigits: 0 },
    width: 90,
    className: 'htRight htMiddle',
  },
  {
    id: 'lastRestocked',
    label: 'Last Restocked',
    dataIndex: 3,
    type: 'date',
    dateFormat: { year: 'numeric', month: '2-digit', day: '2-digit' },
    width: 160,
    className: 'htCenter htMiddle',
  },
  {
    id: 'status',
    label: 'Status',
    dataIndex: 4,
    type: 'dropdown',
    source: STATUS_OPTIONS,
    width: 160,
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
  [1, 'Enterprise Switch 48-Port', 42, '2026-11-18', 'In Stock', false],
  [2, 'Rackmount Server R750', 14, '2026-11-10', 'In Stock', false],
  [3, 'NVMe SSD Array 8TB', 8, '2026-10-29', 'Low Stock', false],
  [4, '4K UltraWide Monitor 34"', 65, '2026-11-22', 'In Stock', false],
  [5, 'Firewall Appliance Pro', 5, '2026-10-14', 'Low Stock', false],
  [6, 'Endpoint Security Suite (Yr)', 320, '2026-12-01', 'In Stock', false],
  [7, 'Wi-Fi 7 Access Point', 0, '2026-09-30', 'On Order', false],
  [8, 'Workstation Laptop 16"', 27, '2026-11-25', 'In Stock', false],
  [9, 'Mechanical Keyboard Pro', 110, '2026-11-12', 'In Stock', false],
  [10, 'NAS Backup Enclosure 4-Bay', 11, '2026-11-03', 'In Stock', false],
  [11, 'Cloud Backup License (1TB)', 180, '2026-11-28', 'In Stock', false],
  [12, 'USB-C Thunderbolt Dock', 6, '2026-10-20', 'Low Stock', false],
  [13, 'UPS Battery Backup 1500VA', 19, '2026-11-08', 'In Stock', false],
  [14, 'Fiber Optic Transceiver Pack', 0, '2026-09-18', 'On Order', false],
  [15, 'Legacy Tape Drive LTO-7', 2, '2026-08-05', 'Discontinued', false],
  [16, 'Ergonomic Wireless Mouse', 94, '2026-11-19', 'In Stock', false],
  [17, 'Database Analytics Seat', 75, '2026-11-30', 'In Stock', false],
  [18, 'Blade Server Chassis', 3, '2026-10-11', 'Low Stock', false],
];

const DEFAULT_COL_BY_ID = new Map(DEFAULT_INVENTORY_COLUMNS.map((col) => [col.id, col]));
const syncStoredColumns = (cols) =>
  cols.map((col) => DEFAULT_COL_BY_ID.get(col.id) || col);

const cloneInitialRows = () => INITIAL_INVENTORY_DATA.map((row) => [...row]);

const normalizeInventoryRows = (rows) =>
  rows.map((row, idx) => {
    if (!Array.isArray(row)) {
      return [idx + 1, '', 0, '2026-12-01', STATUS_OPTIONS[0], false];
    }
    // Migrate previous 9-column rows: [slNo, itemCode, productName, category, stockQty, unitPrice, lastRestocked, status, deleteFlag]
    if (row.length === 9) {
      return [row[0] ?? idx + 1, row[2] ?? '', row[4] ?? 0, row[6] ?? '2026-12-01', row[7] ?? STATUS_OPTIONS[0], false];
    }
    // Migrate legacy 7-column rows: [itemCode, productName, category, stockQty, unitPrice, lastRestocked, status]
    if (row.length === 7) {
      return [idx + 1, row[1] ?? '', row[3] ?? 0, row[5] ?? '2026-12-01', row[6] ?? STATUS_OPTIONS[0], false];
    }
    return [
      row[0] ?? idx + 1,
      row[1] ?? '',
      row[2] ?? 0,
      row[3] ?? '2026-12-01',
      row[4] ?? STATUS_OPTIONS[0],
      false,
    ];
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
  const [editingRow, setEditingRow] = useState(null);

  const [visibleColumns, setVisibleColumns] = useState(() => {
    const loaded = loadStoredJson(
      STORAGE_KEYS.visibleCols,
      DEFAULT_INVENTORY_COLUMNS,
      (val) =>
        Array.isArray(val) &&
        val.length > 0 &&
        val.every((c) => DEFAULT_COL_BY_ID.has(c.id)) &&
        val.some((c) => c.id === 'slNo') &&
        val.some((c) => c.id === 'deleteFlag')
    );
    return syncStoredColumns(loaded);
  });

  const [hiddenColumns, setHiddenColumns] = useState(() => {
    const loaded = loadStoredJson(STORAGE_KEYS.hiddenCols, [], (val) => Array.isArray(val));
    return syncStoredColumns(loaded.filter((c) => DEFAULT_COL_BY_ID.has(c.id)));
  });

  const columns = useMemo(() => {
    const tableColumns = visibleColumns.map((col) => {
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
    });

    tableColumns.push(
      createActionsColumn([
        {
          name: 'view',
          title: 'View Inventory Row',
          icon: 'view',
          color: '#0d9488',
        },
      ])
    );

    return tableColumns;
  }, [visibleColumns]);

  const bulkUpdateColumns = useMemo(
    () =>
      columns.filter(
        (col) =>
          !col.isActionsColumn &&
          col.data !== SL_NO_COL_INDEX &&
          col.data !== DELETE_COL_INDEX
      ),
    [columns]
  );

  const colHeaders = useMemo(() => {
    const headers = visibleColumns.map((col) => col.label);
    headers.push('Actions');
    return headers;
  }, [visibleColumns]);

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
      if (prop === null || prop === undefined || prop === SL_NO_COL_INDEX || prop === DELETE_COL_INDEX) {
        continue;
      }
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
    if (prop === null || prop === undefined || prop === SL_NO_COL_INDEX) {
      return { readOnly: true };
    }
    if (prop === DELETE_COL_INDEX) return { readOnly: false };
    return { readOnly: deletedRowsRef.current.has(row) };
  }, []);

  const handleAction = useCallback((actionName, rowData, rowIndex) => {
    if (actionName === 'view') {
      const hot = hotRef.current?.hotInstance;
      const physicalRow = hot?.toPhysicalRow ? hot.toPhysicalRow(rowIndex) : rowIndex;
      const liveRows = hot
        ? (hot.getSourceData ? hot.getSourceData() : hot.getData()).map((r) => [...r])
        : null;
      if (liveRows) {
        setDataset(liveRows);
      }

      const resolvedRow =
        (liveRows && liveRows[physicalRow]) ||
        (hot?.getSourceDataAtRow ? hot.getSourceDataAtRow(physicalRow) : null) ||
        rowData ||
        [];

      const isMarkedDeleted =
        deletedRowsRef.current.has(physicalRow) || resolvedRow[DELETE_COL_INDEX] === true;

      setEditingRow({
        rowIndex: physicalRow,
        slNo: resolvedRow[SL_NO_COL_INDEX] ?? physicalRow + 1,
        productName: resolvedRow[1] ?? '',
        stockQty: resolvedRow[2] ?? 0,
        lastRestocked: resolvedRow[3] ?? '',
        status: resolvedRow[4] ?? STATUS_OPTIONS[0],
        isMarkedDeleted,
      });
    }
  }, []);

  const handleFormFieldChange = (field, value) => {
    setEditingRow((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  const handleFormSave = () => {
    if (!editingRow || editingRow.isMarkedDeleted) return;
    const { rowIndex, slNo, productName, stockQty, lastRestocked, status } = editingRow;

    const updatedRow = [
      slNo,
      String(productName).trim(),
      Number(stockQty) || 0,
      lastRestocked,
      status,
      false,
    ];

    const existing = dataset[rowIndex] || [];
    const changed = updatedRow.some((val, idx) => val !== existing[idx]);
    if (changed) {
      editedRowsRef.current.add(rowIndex);
      setHasUnsavedChanges(true);
    }

    setDataset((prev) => {
      const next = [...prev];
      next[rowIndex] = updatedRow;
      return next;
    });

    setEditingRow(null);
    toast.success(`Updated item #${slNo}. Click Save Changes to persist.`);
  };

  const handleFormCancel = () => {
    setEditingRow(null);
  };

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
          title={editingRow ? `Inventory Item #${editingRow.slNo}` : 'Inventory Tracker'}
          breadcrumb={editingRow ? `Item #${editingRow.slNo}` : 'Inventory Tracker'}
          isDark={isDark}
          actions={
            !editingRow && (
              <AppButton
                onClick={handleResetData}
                size="medium"
                variant="secondary"
                startIcon={<ResetIcon />}
              >
                Reset Data
              </AppButton>
            )
          }
        />

        {editingRow ? (
          <>
            {/* ── INLINE ROW EDIT FORM (ContractLedgerEditPage Header Style) ── */}
            <Paper
              elevation={0}
              sx={{
                pt: 2,
                pb: 3,
                px: 3,
                borderRadius: '12px',
                bgcolor: isDark ? blcColors.darkCard : '#ffffff',
                border: `1px solid ${isDark ? blcColors.darkBorder : '#e2e8f0'}`,
                boxShadow: isDark
                  ? '0 12px 48px rgba(0,0,0,0.5)'
                  : '0 8px 32px rgba(30,58,138,0.08)',
              }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 1.5,
                  mb: 1.5,
                }}
              >
                <Typography
                  variant="h6"
                  sx={{
                    fontFamily: typographyTokens.fontMono,
                    fontWeight: typographyTokens.weightBold,
                    color: isDark ? '#f1f5f9' : blcColors.navyAccent,
                    letterSpacing: '0.01em',
                    fontSize: '1.15rem',
                  }}
                >
                  Inventory Item Details
                </Typography>

                {editingRow.isMarkedDeleted && (
                  <Chip
                    label="Recycle Bin — Uncheck Delete in table to edit"
                    size="small"
                    sx={{
                      fontFamily: typographyTokens.fontMono,
                      fontWeight: 600,
                      bgcolor: isDark ? 'rgba(239, 68, 68, 0.2)' : '#fee2e2',
                      color: isDark ? '#fca5a5' : '#dc2626',
                    }}
                  />
                )}
              </Box>

              <Divider sx={{ mb: 2.5, borderColor: isDark ? blcColors.darkBorder : '#f1f5f9' }} />

              {/* Single Row: Sl No, Product Name (text), Stock Qty (number), Last Restocked (date), Status (dropdown) */}
              <Box
                sx={{
                  display: 'flex',
                  flexDirection: { xs: 'column', md: 'row' },
                  alignItems: 'flex-start',
                  gap: 2.5,
                  width: '100%',
                }}
              >
                <AppTextField
                  label="Sl No"
                  value={editingRow.slNo}
                  disabled
                  isDark={isDark}
                  containerSx={{ flex: 0.6, width: { xs: '100%', md: 'auto' } }}
                />

                <AppTextField
                  label="Product Name"
                  disabled={editingRow.isMarkedDeleted}
                  value={editingRow.productName}
                  onChange={(e) => handleFormFieldChange('productName', e.target.value)}
                  placeholder="Enter product name"
                  isDark={isDark}
                  containerSx={{ flex: 2, width: { xs: '100%', md: 'auto' } }}
                />

                <AppTextField
                  label="Stock Qty"
                  type="number"
                  disabled={editingRow.isMarkedDeleted}
                  value={editingRow.stockQty}
                  onChange={(e) => handleFormFieldChange('stockQty', e.target.value)}
                  isDark={isDark}
                  containerSx={{ flex: 0.7, width: { xs: '100%', md: 'auto' } }}
                />

                <AppDatePicker
                  label="Last Restocked"
                  disabled={editingRow.isMarkedDeleted}
                  value={editingRow.lastRestocked}
                  onChange={(e) => handleFormFieldChange('lastRestocked', e.target.value)}
                  isDark={isDark}
                  containerSx={{ flex: 1.1, width: { xs: '100%', md: 'auto' } }}
                />

                <AppSelect
                  label="Status"
                  disabled={editingRow.isMarkedDeleted}
                  value={editingRow.status}
                  onChange={(e) => handleFormFieldChange('status', e.target.value)}
                  options={STATUS_OPTIONS}
                  isDark={isDark}
                  containerSx={{ flex: 1.1, width: { xs: '100%', md: 'auto' } }}
                />
              </Box>
            </Paper>

            {/* ── FORM SAVE AND CANCEL BUTTONS ── */}
            <AppFormActions
              saveLabel="Save"
              cancelLabel="Cancel"
              showSave={!editingRow.isMarkedDeleted}
              onSave={handleFormSave}
              onCancel={handleFormCancel}
              isDark={isDark}
            />
          </>
        ) : (
          <>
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
                onAction={handleAction}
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
            <AppFormActions
              sticky
              saveLabel="Save Changes"
              cancelLabel="Cancel"
              onSave={handleSave}
              onCancel={handleCancel}
              isDark={isDark}
            />
          </>
        )}
      </Container>
    </Box>
  );
};

export default InventoryTrackerPage;
