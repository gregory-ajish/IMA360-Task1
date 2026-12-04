# Handsontable SheetBar (`SheetsBar`) Documentation

## 1. Overview (Handsontable v19.0.0 — November 26, 2026)

**Handsontable v19.0.0** (released November 26, 2026) introduced the **`SheetsBar`** plugin (`sheetsBar`), adding multi-sheet workbook tabs directly inside a Handsontable grid.

Key capabilities added in v19.0.0:
- **Multi-sheet workbook tabs:** Renders an interactive tab bar at the bottom or top of the grid (or in a custom external `uiContainer`).
- **Per-sheet state isolation:** Each sheet maintains its own data, settings overrides (`columns`, `colHeaders`, `readOnly`, etc.), and view state (sort order, filters, frozen panes, selection, and scroll position).
- **Tab operations:** Users can switch, add (`+`), rename, duplicate, drag-reorder, and delete sheets via mouse/menu or keyboard.
- **Cross-sheet formulas & per-sheet server loading:** Supports shared `HyperFormula` engines across sheets and per-sheet `settings.dataProvider` configuration.

Other notable v19.0.0 additions:
- **`FormulaBuilder`:** Formula bar and inline formula editor with colored cell/range/header references, point-and-click reference picking, autocomplete, and function help.
- **`ImportFile` & Built-in XLSX Engine:** Native `.xlsx` workbook import/export without external libraries like ExcelJS.
- **`rowSelection` Checkboxes:** Native row and select-all header selection checkboxes synchronized across sorting, filtering, and pagination.
- **`ViewState` Plugin:** Captures and restores view state (sort, filters, scroll, selection) as JSON.

---

## 2. Project Integration Architecture

In **IMA360 (Task 1)**, `SheetsBar` is enabled on the **Contract Ledger Details** Handsontable grid:

| File | Role |
| :--- | :--- |
| `src/components/tables/HandsontableSheet.jsx` | Shared grid wrapper using `HotTable` from `@handsontable/react-wrapper` (`^19.0.0`). Accepts `sheetsBar`, disables single-dataset `tableWorker.js` (`effectiveUseWorker = useWorker && !sheetsBar`), and omits top-level `data` when `sheetsBar.sheets` declares a workbook. |
| `src/pages/contractLedgerSheets.js` | Shared sheet schemas (`Payment Schedule`, `SLA & Deliverables`), default rows, and `loadContractWorkbookSheets()` helper. |
| `src/pages/ContractLedgerEditPage.jsx` | Editable Contract Ledger Details grid (`/contract-ledger/edit/:rowId`) with `controls: true` (add, rename, duplicate, reorder, delete tabs) and workbook persistence to `localStorage` (`contract_details_<id>` & `contract_sheets_<id>`). |
| `src/pages/ContractLedgerViewPage.jsx` | Read-only Contract Ledger Details grid (`/contract-ledger/view/:rowId`) with `controls: false` and `readOnly: true` per sheet. |

---

## 3. Configuration Options (`sheetsBar`)

Pass `sheetsBar={true}` for defaults or a configuration object:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `sheets` | `Array<{ name?, data?, settings? }> \| null` | `null` | Workbook sheet entries. When omitted, Handsontable wraps top-level `data` as `Sheet1` (or reads sheets from a `HyperFormula` engine). |
| `activeSheet` | `number` | `0` | Zero-based index of the initial active sheet. |
| `controls` | `boolean` | `true` | Shows/hides the add-sheet (`+`) and all-sheets menu controls. |
| `paging` | `boolean` | `true` | Shows/hides tab-scrolling controls when tabs overflow the bar width. |
| `position` | `'top' \| 'bottom'` | `'bottom'` | Edge of the grid where the tab bar renders. |
| `uiContainer` | `HTMLElement \| null` | `null` | Optional external DOM container for rendering the bar outside the grid edge. |
| `animation` | `boolean \| SheetsBarAnimationSettings` | `true` | Controls tab transition animations (`switch`, `add`, `remove`). |

---

## 4. Programmatic API (`hot.getPlugin('sheetsBar')`)

Retrieve the plugin instance from a `HandsontableSheet` ref via `hotRef.current?.hotInstance?.getPlugin('sheetsBar')`:

| Method | Signature | Description |
| :--- | :--- | :--- |
| `getSheets()` | `() => SheetDescriptor[]` | Returns descriptors `{ id, name, isActive }` for all sheets in tab order. |
| `getSheetData()` | `(idOrName: number \| string) => unknown[] \| null` | Returns a sheet's source data array without switching to it (`null` if missing or bar is off). |
| `addSheet()` | `(name?, data?, settings?, source?) => SheetDescriptor \| null` | Appends a new sheet. Without `data`, initializes an empty sheet (`Sheet{n}`). |
| `duplicateSheet()` | `(id: number, source?) => SheetDescriptor \| null` | Deep-clones a sheet's data and settings immediately after the original. |
| `renameSheet()` | `(id: number, name: string, source?) => boolean` | Renames a sheet (trimmed, max 50 chars, unique case-insensitively). |
| `removeSheet()` | `(id: number, source?) => boolean` | Removes a sheet (cannot remove the last remaining sheet). |
| `setActiveSheet()` | `(idOrName: number \| string, source?) => boolean` | Switches the visible sheet by ID or name. |
| `moveSheetToIndex()` | `(id: number, to: number, source?) => boolean` | Reorders a sheet in tab order. |
| `updateSheetSettings()` | `(idOrName: number \| string, settings: object) => boolean` | Merges per-sheet settings while `SheetsBar` is active (use this instead of `hot.updateSettings()` for sheet-specific options). |
| `enablePlugin()` / `disablePlugin()` / `updatePlugin()` | — | Standard plugin lifecycle controls. |

---

## 5. Lifecycle Hooks

Handsontable exposes the following hooks as `<HandsontableSheet>` / `<HotTable>` props:

- **Switch:** `beforeSheetTabChange(oldSheetId, newSheetId, source)`, `afterSheetTabChange(oldSheetId, newSheetId, source)`
- **Add / Duplicate:** `beforeSheetTabAdd`, `afterSheetTabAdd`
- **Remove:** `beforeSheetTabRemove`, `afterSheetTabRemove`
- **Rename:** `beforeSheetTabRename`, `afterSheetTabRename`
- **Reorder:** `beforeSheetTabMove`, `afterSheetTabMove`
- **State Persistence:** `afterSheetTabStateCapture`, `afterSheetTabStateRestore`

---

## 6. React Usage Rules & Pitfalls

1. **Keep `sheets` Mutable and Reference-Stable:**
   Handsontable mutates the `sheets` array and its entries in place when tabs are added, renamed, duplicated, reordered, or removed. Initialize the array once via lazy `useState` (without calling a setter) and memoize the `sheetsBar` object with `useMemo`:
   ```jsx
   const [workbookSheets] = useState(() => [
     { name: 'Details', data: initialRows },
     { name: 'Payment Schedule', data: paymentRows, settings: { columns, colHeaders } },
   ]);

   const sheetsBarConfig = useMemo(
     () => ({
       sheets: workbookSheets,
       activeSheet: 0,
       controls: true,
       paging: true,
       position: 'bottom',
     }),
     [workbookSheets]
   );
   ```
   Do **not** pass frozen arrays (`Object.freeze`) or recreate the `sheets` array on every React render (recreating the array rebuilds the workbook).

2. **Do Not Pass Top-Level `data` Alongside `sheetsBar.sheets`:**
   When `sheetsBar.sheets` declares a workbook, Handsontable ignores top-level `data` and logs a warning. `HandsontableSheet.jsx` automatically omits `data` from `<HotTable>` whenever `Array.isArray(sheetsBar?.sheets)` is true.

3. **Web Worker (`tableWorker.js`) Interaction:**
   `HandsontableSheet.jsx` automatically disables `tableWorker.js` (`effectiveUseWorker = useWorker && !sheetsBar`) when `sheetsBar` is enabled, because grid-level `dataProvider` / worker batching is incompatible with `SheetsBar` (per-sheet async loading belongs in `sheet.settings.dataProvider`).

4. **Per-Sheet `afterChange` Handlers:**
   If an `afterChange` callback assumes a specific column count (such as `Details` 7-column upward row compaction in `ContractLedgerEditPage.jsx`), check the active sheet name via `hot.getPlugin('sheetsBar').getSheets().find((s) => s.isActive)` before mutating rows.

---

## 7. v19.0.0 Upgrade & Licensing Notes

- **React Wrapper:** Upgraded from deprecated `@handsontable/react` (`16.2.0`) to `@handsontable/react-wrapper` (`19.0.0`).
- **License Key (`VITE_HANDSONTABLE_LICENSE_KEY`):**
  Handsontable **19.0.0** removed the legacy `'non-commercial-and-evaluation'` key (passing it triggers a blocking license modal, and `SheetsBar` declares `capability: 'feat:sheets_bar'` under the `professional` tier). Set a valid v19 license key in `.env`:
  ```env
  VITE_HANDSONTABLE_LICENSE_KEY=your_handsontable_v19_license_key
  ```
  `HandsontableSheet.jsx` reads `import.meta.env.VITE_HANDSONTABLE_LICENSE_KEY` automatically.
- **v19 Breaking Changes to Keep in Mind:**
  - `rowHeights` strictly enforces row height rather than acting as a minimum floor (use `minRowHeights` for floor sizing).
  - `afterChange` passes `AppliedCellChange` rows in visual coordinates (`null` if filtered/trimmed out).
  - Minimum browser versions: Chrome/Edge 130+, Firefox 132+, Safari 18.2+.
