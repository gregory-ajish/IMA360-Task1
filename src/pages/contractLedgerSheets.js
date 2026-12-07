// contractLedgerSheets.js
// ============================================================================
// PURPOSE:
//   Shared workbook sheet schemas, default rows, and localStorage helpers
//   for the Contract Ledger Details Handsontable SheetsBar integration.
// ============================================================================

export const PAYMENT_SCHEDULE_COL_HEADERS = [
  'Milestone',
  'Due Date',
  'Amount ($)',
  'Invoice #',
  'Payment Status',
];

export const buildPaymentScheduleColumns = (readOnly = false) => [
  { data: 0, title: 'Milestone', type: 'text', width: 200, className: 'htMiddle', readOnly },
  {
    data: 1,
    title: 'Due Date',
    type: readOnly ? 'text' : 'date',
    ...(readOnly ? {} : { dateFormat: 'YYYY-MM-DD', correctFormat: true }),
    width: 130,
    className: 'htCenter htMiddle',
    readOnly,
  },
  {
    data: 2,
    title: 'Amount ($)',
    type: 'numeric',
    numericFormat: { pattern: '$0,0' },
    width: 130,
    className: 'htRight htMiddle',
    readOnly,
  },
  { data: 3, title: 'Invoice #', type: 'text', width: 130, className: 'htCenter htMiddle', readOnly },
  {
    data: 4,
    title: 'Payment Status',
    type: readOnly ? 'text' : 'dropdown',
    ...(readOnly ? {} : { source: ['Paid', 'Scheduled', 'Pending', 'Overdue'] }),
    width: 140,
    className: 'htCenter htMiddle',
    readOnly,
  },
];

export const INITIAL_PAYMENT_SCHEDULE_ROWS = [
  ['Initial Onboarding & Setup', '2026-01-15', 32000, 'INV-1041', 'Paid'],
  ['Q1 Platform License', '2026-03-01', 32000, 'INV-1088', 'Paid'],
  ['Q2 Expansion Milestone', '2026-06-01', 32000, 'INV-1142', 'Scheduled'],
  ['Q3 Annual Renewal Tranche', '2026-09-01', 32000, 'INV-1205', 'Pending'],
];

export const SLA_COL_HEADERS = [
  'Deliverable',
  'Target SLA',
  'Owner',
  'Compliance',
];

export const buildSlaColumns = (readOnly = false) => [
  { data: 0, title: 'Deliverable', type: 'text', width: 240, className: 'htMiddle', readOnly },
  { data: 1, title: 'Target SLA', type: 'text', width: 160, className: 'htCenter htMiddle', readOnly },
  { data: 2, title: 'Owner', type: 'text', width: 160, className: 'htCenter htMiddle', readOnly },
  {
    data: 3,
    title: 'Compliance',
    type: readOnly ? 'text' : 'dropdown',
    ...(readOnly ? {} : { source: ['Met', 'At Risk', 'In Progress', 'Pending'] }),
    width: 140,
    className: 'htCenter htMiddle',
    readOnly,
  },
];

export const INITIAL_SLA_ROWS = [
  ['99.95% Uptime Guarantee', '99.95% Monthly', 'Cloud Ops', 'Met'],
  ['Priority Incident Response', '< 15 Minutes', 'Support Lead', 'Met'],
  ['Quarterly Executive Review', 'Every 90 Days', 'Account Exec', 'In Progress'],
  ['SOC 2 Compliance Attestation', 'Annual Audit', 'Security Team', 'Met'],
];

/**
 * Creates a clean 2D array of empty rows sized to a sheet's column count.
 */
export const createEmptySheetRows = (colCount = 5, rowCount = 5) =>
  Array.from({ length: rowCount }, () => Array.from({ length: colCount }, () => null));

/**
 * Resolves per-sheet Handsontable settings overrides by sheet name or template name.
 */
export const getContractSheetSettings = (sheetName, { readOnly = false } = {}) => {
  if (sheetName === 'Payment Schedule') {
    return {
      columns: buildPaymentScheduleColumns(readOnly),
      colHeaders: PAYMENT_SCHEDULE_COL_HEADERS,
      readOnly,
    };
  }
  if (sheetName === 'SLA & Deliverables') {
    return {
      columns: buildSlaColumns(readOnly),
      colHeaders: SLA_COL_HEADERS,
      readOnly,
    };
  }
  return undefined;
};

/**
 * Loads or initializes the mutable workbook sheets array for a contract record.
 */
export const loadContractWorkbookSheets = (
  contractNumber,
  initialDetailsRows,
  { readOnly = false, padDetailsRows } = {}
) => {
  let savedWorkbook = null;
  try {
    const raw = localStorage.getItem(`contract_sheets_${contractNumber}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        savedWorkbook = parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to parse contract workbook sheets:', e);
  }

  if (savedWorkbook) {
    return savedWorkbook.map((sheet) => {
      const name = sheet.name || 'Sheet';
      const template = sheet.template || name;
      let rows = Array.isArray(sheet.data) ? sheet.data.map((r) => (Array.isArray(r) ? [...r] : r)) : [];
      if (name === 'Details' && typeof padDetailsRows === 'function') {
        rows = padDetailsRows(rows);
      }
      const settings = getContractSheetSettings(template, { readOnly });
      return settings
        ? { name, template, data: rows, settings }
        : { name, template, data: rows };
    });
  }

  const detailsCopy = initialDetailsRows.map((r) => (Array.isArray(r) ? [...r] : r));
  return [
    {
      name: 'Details',
      template: 'Details',
      data: detailsCopy,
    },
    {
      name: 'Payment Schedule',
      template: 'Payment Schedule',
      data: INITIAL_PAYMENT_SCHEDULE_ROWS.map((r) => [...r]),
      settings: getContractSheetSettings('Payment Schedule', { readOnly }),
    },
    {
      name: 'SLA & Deliverables',
      template: 'SLA & Deliverables',
      data: INITIAL_SLA_ROWS.map((r) => [...r]),
      settings: getContractSheetSettings('SLA & Deliverables', { readOnly }),
    },
  ];
};
