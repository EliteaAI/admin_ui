import { memo, useCallback } from 'react';

import { Alert, Box, MenuItem, Select, Typography } from '@mui/material';

import {
  DEFAULT_PLACEMENT,
  NON_DISMISSIBLE_CENTER_WARNING,
} from '@/pages/ConfigurationPage/components/SurveysSection/constants/surveys.constants';
import { PLACEMENT_OPTIONS } from '@/pages/ConfigurationPage/constants/placement.constants';

const PlacementField = memo(props => {
  const { placement, dismissible, onChange } = props;

  const styles = placementFieldStyles();

  const handleChange = useCallback(
    event => {
      onChange(event.target.value);
    },
    [onChange],
  );

  return (
    <Box sx={styles.root}>
      <Typography
        variant="body2"
        sx={styles.label}
      >
        Placement
      </Typography>
      <Select
        size="small"
        value={placement || DEFAULT_PLACEMENT}
        onChange={handleChange}
        sx={styles.select}
        data-testid="survey-form-placement-select"
      >
        {PLACEMENT_OPTIONS.map(option => (
          <MenuItem
            key={option.value}
            value={option.value}
          >
            {option.label}
          </MenuItem>
        ))}
      </Select>
      {placement === 'center' && !dismissible && (
        <Alert
          severity="warning"
          sx={styles.alert}
        >
          {NON_DISMISSIBLE_CENTER_WARNING}
        </Alert>
      )}
    </Box>
  );
});

PlacementField.displayName = 'PlacementField';

/** @type {MuiSx} */
const placementFieldStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  label: ({ palette }) => ({
    fontWeight: 600,
    fontSize: '0.8125rem',
    color: palette.text.secondary,
  }),
  select: {
    fontSize: '0.8125rem',
    maxWidth: '20rem',
  },
  alert: {
    fontSize: '0.8125rem',
  },
});

export default PlacementField;
