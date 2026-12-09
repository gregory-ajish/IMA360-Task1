// AppDatePicker.jsx
// ============================================================================
// PURPOSE:
//   Standardized, theme-aware date input built on top of AppTextField.
//   Ensures native calendar icon adapts cleanly to dark mode and floating
//   labels remain shrunk when used in modals.
// ============================================================================

import React from 'react';
import { useTheme } from '@mui/material/styles';
import { AppTextField } from './AppTextField';

/**
 * Reusable AppDatePicker Component
 *
 * @param {object} props - Supports all AppTextField props with type locked to "date"
 */
export const AppDatePicker = ({
  labelMode = 'top',
  isDark: forcedIsDark,
  slotProps,
  sx,
  ...rest
}) => {
  const theme = useTheme();
  const isDark = forcedIsDark !== undefined ? forcedIsDark : theme.palette.mode === 'dark';

  const mergedSlotProps =
    labelMode === 'floating'
      ? {
          ...slotProps,
          inputLabel: {
            shrink: true,
            ...slotProps?.inputLabel,
          },
        }
      : slotProps;

  return (
    <AppTextField
      type="date"
      labelMode={labelMode}
      isDark={isDark}
      slotProps={mergedSlotProps}
      sx={{
        '& input': {
          colorScheme: isDark ? 'dark' : 'light',
        },
        ...sx,
      }}
      {...rest}
    />
  );
};

export default AppDatePicker;
