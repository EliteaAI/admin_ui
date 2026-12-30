import { memo, useCallback } from 'react';

import { Box, Switch, Typography } from '@mui/material';

import {
  NPS_LAYOUT_HINT,
  NPS_MUST_BE_FIRST_ERROR,
} from '@/pages/ConfigurationPage/components/SurveysSection/constants/surveys.constants';

const NpsLayoutSwitch = memo(props => {
  const { checked, hasOrderError, onToggle } = props;

  const styles = npsLayoutSwitchStyles();

  const handleChange = useCallback(
    event => {
      onToggle(event.target.checked);
    },
    [onToggle],
  );

  return (
    <Box sx={styles.root}>
      <Box sx={styles.row}>
        <Switch
          size="small"
          checked={checked}
          onChange={handleChange}
          slotProps={{ input: { 'data-testid': 'survey-form-nps-layout-switch' } }}
        />
        <Box sx={styles.texts}>
          <Typography
            variant="body2"
            sx={styles.label}
          >
            NPS layout
          </Typography>
          <Typography
            variant="caption"
            sx={styles.hint}
          >
            {NPS_LAYOUT_HINT}
          </Typography>
        </Box>
      </Box>
      {hasOrderError && (
        <Typography
          variant="caption"
          color="error"
          data-testid="survey-form-nps-order-error"
        >
          {NPS_MUST_BE_FIRST_ERROR}
        </Typography>
      )}
    </Box>
  );
});

NpsLayoutSwitch.displayName = 'NpsLayoutSwitch';

/** @type {MuiSx} */
const npsLayoutSwitchStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    paddingLeft: '0.5rem',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
  texts: {
    display: 'flex',
    flexDirection: 'column',
  },
  label: ({ palette }) => ({
    fontSize: '0.8125rem',
    color: palette.text.secondary,
  }),
  hint: ({ palette }) => ({
    color: palette.text.metrics,
  }),
});

export default NpsLayoutSwitch;
