// AppTextField.jsx
// ============================================================================
// PURPOSE:
//   Standardized, theme-aware text/numeric input wrapping MUI TextField.
//   Supports either a top caption label (default, matching page header/edit
//   forms) or a floating MUI label (for modals/compact toolbars).
// ============================================================================

import React from 'react';
import { Box, Typography, TextField } from '@mui/material';
import { useTheme } from '@mui/material/styles';

/**
 * Reusable AppTextField Component
 *
 * @param {object} props
 * @param {string} [props.label] - Field label text
 * @param {'top'|'floating'} [props.labelMode='top'] - Renders caption above or floating MUI label
 * @param {string|number} [props.value] - Controlled field value
 * @param {function} [props.onChange] - Change handler
 * @param {string} [props.type='text'] - HTML input type ('text', 'number', etc.)
 * @param {string} [props.placeholder] - Placeholder text
 * @param {boolean} [props.disabled=false] - Disables input interaction
 * @param {boolean} [props.readOnly=false] - Makes input read-only with muted background
 * @param {'small'|'medium'} [props.size='small'] - MUI input size
 * @param {boolean} [props.fullWidth=true] - Expands field to full container width
 * @param {boolean} [props.isDark] - Optional dark-mode override
 * @param {object} [props.containerSx] - Custom sx for outer wrapper when labelMode='top'
 * @param {object} [props.labelSx] - Custom sx for top caption label
 * @param {object} [props.sx] - Custom sx merged onto MUI TextField
 * @param {object} [props.slotProps] - Custom MUI slotProps merged safely with readOnly
 */
export const AppTextField = ({
  label,
  labelMode = 'top',
  value,
  onChange,
  type = 'text',
  placeholder,
  disabled = false,
  readOnly = false,
  size = 'small',
  fullWidth = true,
  isDark: forcedIsDark,
  containerSx,
  labelSx,
  sx,
  slotProps,
  ...rest
}) => {
  const theme = useTheme();
  const isDark = forcedIsDark !== undefined ? forcedIsDark : theme.palette.mode === 'dark';

  const isMuted = readOnly || disabled;
  const fieldBgColor = isMuted
    ? isDark
      ? 'rgba(255,255,255,0.02)'
      : '#f8fafc'
    : isDark
      ? 'rgba(255,255,255,0.03)'
      : '#ffffff';

  const mergedSlotProps = readOnly
    ? {
        ...slotProps,
        input: {
          readOnly: true,
          ...slotProps?.input,
        },
      }
    : slotProps;

  const textField = (
    <TextField
      type={type}
      size={size}
      fullWidth={fullWidth}
      label={labelMode === 'floating' ? label : undefined}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
      slotProps={mergedSlotProps}
      sx={{
        bgcolor: fieldBgColor,
        '& .MuiOutlinedInput-root': { borderRadius: '8px' },
        ...sx,
      }}
      {...rest}
    />
  );

  if (label && labelMode === 'top') {
    return (
      <Box sx={{ width: fullWidth ? '100%' : 'auto', minWidth: 0, ...containerSx }}>
        <Typography
          variant="caption"
          sx={{
            display: 'block',
            fontWeight: 600,
            color: isDark ? '#94a3b8' : '#334155',
            mb: 0.75,
            ...labelSx,
          }}
        >
          {label}
        </Typography>
        {textField}
      </Box>
    );
  }

  return textField;
};

export default AppTextField;
