import { memo } from 'react';

import { Box, Tooltip, Typography } from '@mui/material';

import IndexerHealthChip from './IndexerHealthChip';

const IndexerMemoryChips = memo(props => {
  const { memory, unreported = [] } = props;
  const styles = indexerMemoryChipsStyles();

  if (!memory) return null;
  const nodes = memory.nodes || [];

  return (
    <Box sx={styles.row}>
      {nodes.map(report => (
        <IndexerHealthChip
          key={report.pylon_id}
          report={report}
        />
      ))}
      {nodes.length === 0 && (
        <Tooltip title="No indexer has reported memory in the last 2 minutes (it may be down or restarting).">
          <Box
            sx={styles.chip}
            data-testid="indexer-health-none"
          >
            <Box sx={styles.dot} />
            <Typography sx={styles.muted}>No report</Typography>
            <Typography sx={styles.text}>indexer memory</Typography>
          </Box>
        </Tooltip>
      )}
      {unreported.length > 0 && nodes.length > 0 && (
        <Tooltip title={`No memory report covers these task runners: ${unreported.join(', ')}`}>
          <Box sx={styles.chip}>
            <Typography sx={styles.text}>
              memory not reported for {unreported.length} runner{unreported.length !== 1 ? 's' : ''}
            </Typography>
          </Box>
        </Tooltip>
      )}
    </Box>
  );
});

IndexerMemoryChips.displayName = 'IndexerMemoryChips';

/** @type {MuiSx} */
const indexerMemoryChipsStyles = () => ({
  row: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '0.375rem',
    alignItems: 'center',
  },
  chip: ({ palette }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    height: '1.375rem',
    padding: '0 0.5rem',
    borderRadius: '1rem',
    border: `0.0625rem dashed ${palette.border.lines}`,
    whiteSpace: 'nowrap',
  }),
  dot: ({ palette }) => ({
    width: '0.5rem',
    height: '0.5rem',
    borderRadius: '50%',
    backgroundColor: palette.text.disabled,
  }),
  muted: ({ palette }) => ({
    fontSize: '0.6875rem',
    fontWeight: 600,
    color: palette.text.disabled,
  }),
  text: ({ palette }) => ({
    fontSize: '0.6875rem',
    color: palette.text.secondary,
  }),
});

export default IndexerMemoryChips;
