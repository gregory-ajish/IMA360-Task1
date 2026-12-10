// AppFormActions.jsx
// ============================================================================
// PURPOSE:
//   Standardized action bar for Save / Apply and Cancel buttons across pages,
//   inline forms, and dialogs. Supports sticky floating footer positioning and
//   elevated page-level button styling out of the box.
// ============================================================================

import React from 'react';
import { Box } from '@mui/material';
import { useTheme } from '@mui/material/styles';

import { SaveIcon, ResetIcon } from '../../icons';
import { blcColors } from '../../theme';
import { AppButton } from './AppButton';

/**
 * Reusable AppFormActions Button Bar
 *
 * @param {object} props
 * @param {function} [props.onSave] - Primary action handler (Save / Apply)
 * @param {function} [props.onCancel] - Secondary action handler (Cancel)
 * @param {string} [props.saveLabel='Save'] - Label for primary button
 * @param {string} [props.cancelLabel='Cancel'] - Label for cancel button
 * @param {React.ReactNode} [props.saveIcon] - Icon for primary button (defaults to SaveIcon; pass null to hide)
 * @param {React.ReactNode} [props.cancelIcon] - Icon for cancel button (defaults to ResetIcon; pass null to hide)
 * @param {boolean} [props.showSave=true] - Whether to render the primary button
 * @param {boolean} [props.showCancel=true] - Whether to render the cancel button
 * @param {boolean} [props.saveDisabled=false] - Disables the primary button
 * @param {boolean} [props.saveLoading=false] - Shows loading spinner on the primary button
 * @param {boolean} [props.cancelDisabled=false] - Disables the cancel button
 * @param {'save-first'|'cancel-first'} [props.saveOrder='save-first'] - Button ordering
 * @param {boolean} [props.sticky=false] - Pins action bar near bottom of viewport while scrolling
 * @param {boolean} [props.elevated=true] - Applies page-level elevated pill/shadow button styling
 * @param {React.ReactNode} [props.startSlot] - Optional node aligned on the left side of the bar
 * @param {boolean} [props.isDark] - Optional dark-mode override
 * @param {object} [props.sx] - Custom sx for outer container
 * @param {object} [props.saveButtonSx] - Custom sx for primary button
 * @param {object} [props.cancelButtonSx] - Custom sx for cancel button
 */
export const AppFormActions = ({
  onSave,
  onCancel,
  saveLabel = 'Save',
  cancelLabel = 'Cancel',
  saveIcon = <SaveIcon />,
  cancelIcon = <ResetIcon />,
  showSave = true,
  showCancel = true,
  saveDisabled = false,
  saveLoading = false,
  cancelDisabled = false,
  saveOrder = 'save-first',
  sticky = false,
  elevated = true,
  startSlot,
  isDark: forcedIsDark,
  sx,
  saveButtonSx,
  cancelButtonSx,
}) => {
  const theme = useTheme();
  const isDark = forcedIsDark !== undefined ? forcedIsDark : theme.palette.mode === 'dark';

  const saveButton =
    showSave && onSave ? (
      <AppButton
        key="save"
        variant="primary"
        onClick={onSave}
        disabled={saveDisabled}
        loading={saveLoading}
        startIcon={saveIcon || undefined}
        sx={{
          ...(elevated
            ? {
                px: 3.5,
                py: 1,
                borderRadius: '8px',
                bgcolor: blcColors.navyAccent,
                fontWeight: 600,
                boxShadow: '0 4px 16px rgba(0, 0, 0, 0.25)',
                '&:hover': { bgcolor: '#1d4ed8' },
              }
            : {}),
          ...saveButtonSx,
        }}
      >
        {saveLabel}
      </AppButton>
    ) : null;

  const cancelButton =
    showCancel && onCancel ? (
      <AppButton
        key="cancel"
        variant="ghost"
        onClick={onCancel}
        disabled={cancelDisabled}
        startIcon={cancelIcon || undefined}
        sx={{
          ...(elevated
            ? {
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
              }
            : {}),
          ...cancelButtonSx,
        }}
      >
        {cancelLabel}
      </AppButton>
    ) : null;

  const orderedButtons =
    saveOrder === 'cancel-first' ? [cancelButton, saveButton] : [saveButton, cancelButton];

  return (
    <Box
      sx={{
        ...(sticky
          ? {
              position: 'sticky',
              bottom: 24,
              zIndex: 100,
              pointerEvents: 'none',
              '& > *': {
                pointerEvents: 'auto',
              },
            }
          : {}),
        display: 'flex',
        justifyContent: startSlot ? 'space-between' : 'flex-end',
        alignItems: 'center',
        width: '100%',
        gap: 1.5,
        mt: elevated ? 3 : 0,
        pb: elevated ? 1 : 0,
        ...sx,
      }}
    >
      {startSlot ? <Box>{startSlot}</Box> : null}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>{orderedButtons}</Box>
    </Box>
  );
};

export default AppFormActions;
