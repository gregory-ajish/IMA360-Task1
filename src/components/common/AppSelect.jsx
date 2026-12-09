// AppSelect.jsx
// ============================================================================
// PURPOSE:
//   Standardized, theme-aware dropdown component wrapping MUI FormControl + Select.
//   Accepts primitive string/number options or { value, label, disabled } objects.
//   Supports top caption labels (default) or floating MUI InputLabel.
// ============================================================================

import React, { useId } from 'react';
import {
  Box,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';

const normalizeOption = (option) => {
  if (option !== null && typeof option === 'object') {
    return {
      value: option.value,
      label: option.label ?? String(option.value ?? ''),
      disabled: Boolean(option.disabled),
    };
  }
  return {
    value: option,
    label: String(option ?? ''),
    disabled: false,
  };
};

/**
 * Reusable AppSelect Dropdown Component
 *
 * @param {object} props
 * @param {string} [props.label] - Field label text
 * @param {'top'|'floating'} [props.labelMode='top'] - Renders caption above or floating InputLabel
 * @param {string} [props.labelId] - Optional custom label id for floating InputLabel
 * @param {string|number} [props.value] - Controlled selected value
 * @param {function} [props.onChange] - Selection change handler
 * @param {Array<string|number|{value: any, label: string, disabled?: boolean}>} [props.options=[]] - Dropdown options
 * @param {boolean} [props.disabled=false] - Disables dropdown interaction
 * @param {boolean} [props.readOnly=false] - Makes dropdown read-only
 * @param {'small'|'medium'} [props.size='small'] - MUI FormControl size
 * @param {boolean} [props.fullWidth=true] - Expands dropdown to full container width
 * @param {boolean} [props.isDark] - Optional dark-mode override
 * @param {object} [props.containerSx] - Custom sx for outer wrapper when labelMode='top'
 * @param {object} [props.labelSx] - Custom sx for top caption label
 * @param {object} [props.formControlSx] - Custom sx merged onto MUI FormControl
 * @param {object} [props.sx] - Custom sx merged onto MUI Select
 */
export const AppSelect = ({
  label,
  labelMode = 'top',
  labelId,
  value,
  onChange,
  options = [],
  disabled = false,
  readOnly = false,
  size = 'small',
  fullWidth = true,
  isDark: forcedIsDark,
  containerSx,
  labelSx,
  formControlSx,
  sx,
  ...rest
}) => {
  const theme = useTheme();
  const isDark = forcedIsDark !== undefined ? forcedIsDark : theme.palette.mode === 'dark';
  const generatedId = useId();
  const resolvedLabelId = labelId || `app-select-label-${generatedId}`;

  const isMuted = readOnly || disabled;
  const fieldBgColor = isMuted
    ? isDark
      ? 'rgba(255,255,255,0.02)'
      : '#f8fafc'
    : isDark
      ? 'rgba(255,255,255,0.03)'
      : '#ffffff';

  const normalizedOptions = options.map(normalizeOption);
  const isFloating = labelMode === 'floating' && Boolean(label);

  const selectControl = (
    <FormControl
      fullWidth={fullWidth}
      size={size}
      disabled={disabled}
      sx={formControlSx}
    >
      {isFloating && <InputLabel id={resolvedLabelId}>{label}</InputLabel>}
      <Select
        labelId={isFloating ? resolvedLabelId : undefined}
        label={isFloating ? label : undefined}
        value={value}
        onChange={onChange}
        readOnly={readOnly}
        sx={{
          bgcolor: fieldBgColor,
          borderRadius: '8px',
          ...sx,
        }}
        {...rest}
      >
        {normalizedOptions.map((opt) => (
          <MenuItem key={String(opt.value)} value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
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
        {selectControl}
      </Box>
    );
  }

  return selectControl;
};

export default AppSelect;
