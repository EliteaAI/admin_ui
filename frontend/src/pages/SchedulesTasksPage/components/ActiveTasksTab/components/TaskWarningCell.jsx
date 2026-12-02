import { memo } from 'react';

import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import { Box, Tooltip, Typography } from '@mui/material';

const TaskWarningCell = memo(props => {
  const { text, tooltip, warning = false, muted = false, testId } = props;
  const styles = taskWarningCellStyles(warning, muted);

  return (
    <Tooltip title={tooltip || ''}>
      <Box
        sx={styles.root}
        data-testid={testId}
        data-warning={warning ? 'true' : 'false'}
      >
        {warning && <WarningAmberOutlined sx={styles.icon} />}
        <Typography
          variant="bodyMedium"
          sx={styles.text}
        >
          {text}
        </Typography>
      </Box>
    </Tooltip>
  );
});

TaskWarningCell.displayName = 'TaskWarningCell';

/** @type {MuiSx} */
const taskWarningCellStyles = (warning, muted) => ({
  root: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
    minWidth: 0,
  },
  icon: ({ palette }) => ({
    fontSize: '1rem',
    flexShrink: 0,
    color: palette.warning.main,
  }),
  text: ({ palette }) => ({
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontWeight: warning ? 600 : undefined,
    color: warning ? palette.warning.main : muted ? palette.text.disabled : palette.text.secondary,
  }),
});

export default TaskWarningCell;
