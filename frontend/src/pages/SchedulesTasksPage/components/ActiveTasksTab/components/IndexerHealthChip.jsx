import { Fragment, memo, useMemo } from 'react';

import { Box, Tooltip, Typography } from '@mui/material';

import { formatBytes } from '@/pages/SchedulesTasksPage/components/ActiveTasksTab/helpers/activeTasks.helpers';
import {
  HEALTH_LABEL,
  HEALTH_PALETTE_KEY,
  formatAge,
  indexerHealth,
  shortPylonId,
} from '@/pages/SchedulesTasksPage/components/ActiveTasksTab/helpers/indexerHealth.helpers';

import IndexerHealthTooltip from './IndexerHealthTooltip';

const IndexerHealthChip = memo(props => {
  const { report } = props;
  const health = useMemo(() => indexerHealth(report), [report]);
  const styles = indexerHealthChipStyles(health.state);
  const { memory, pressure, age } = health.signals;

  if (health.state === 'error') {
    return (
      <Tooltip title={report.error}>
        <Box
          sx={styles.chip}
          data-testid="indexer-health-chip"
        >
          <Box sx={styles.dot} />
          <Typography sx={styles.state}>{HEALTH_LABEL.error}</Typography>
          <Typography sx={styles.segment}>{shortPylonId(report.pylon_id)}</Typography>
        </Box>
      </Tooltip>
    );
  }

  const segments = [
    {
      key: 'memory',
      text: `${formatBytes(report.used_net_bytes)} / ${report.limit_bytes ? formatBytes(report.limit_bytes) : 'no limit'}`,
      level: memory.level,
    },
    pressure.value != null && {
      key: 'pressure',
      text: `pressure ${pressure.value.toFixed(0)}%`,
      level: pressure.level,
    },
    { key: 'age', text: formatAge(age.value), level: age.level },
  ].filter(Boolean);

  return (
    <Tooltip
      title={
        <IndexerHealthTooltip
          report={report}
          health={health}
        />
      }
    >
      <Box
        sx={styles.chip}
        data-testid="indexer-health-chip"
        data-state={health.state}
      >
        <Box sx={styles.dot} />
        <Typography sx={styles.state}>{HEALTH_LABEL[health.state]}</Typography>
        <Typography sx={styles.segment}>{shortPylonId(report.pylon_id)}</Typography>
        {segments.map(seg => {
          const flagged = seg.level && seg.level !== 'ok';
          const lastKnown = health.lastKnown && seg.key !== 'age';
          return (
            <Fragment key={seg.key}>
              <Typography sx={styles.separator}>{'·'}</Typography>
              <Typography
                sx={[styles.segment, flagged && styles.flagged(seg.level), lastKnown && styles.lastKnown]}
                data-testid={`indexer-health-${seg.key}`}
                data-level={seg.level || ''}
              >
                {lastKnown ? `last ${seg.text}` : seg.text}
              </Typography>
            </Fragment>
          );
        })}
      </Box>
    </Tooltip>
  );
});

IndexerHealthChip.displayName = 'IndexerHealthChip';

/** @type {MuiSx} */
const indexerHealthChipStyles = state => ({
  chip: ({ palette }) => ({
    display: 'inline-flex',
    alignItems: 'center',
    gap: '0.3rem',
    height: '1.375rem',
    padding: '0 0.5rem',
    borderRadius: '1rem',
    border: `0.0625rem solid ${state === 'ok' ? palette.border.lines : palette[HEALTH_PALETTE_KEY[state]].main}`,
    cursor: 'default',
    whiteSpace: 'nowrap',
  }),
  dot: ({ palette }) => ({
    width: '0.5rem',
    height: '0.5rem',
    borderRadius: '50%',
    flexShrink: 0,
    backgroundColor: palette[HEALTH_PALETTE_KEY[state]].main,
  }),
  state: ({ palette }) => ({
    fontSize: '0.6875rem',
    fontWeight: 600,
    color: palette[HEALTH_PALETTE_KEY[state]].main,
  }),
  segment: ({ palette }) => ({
    fontSize: '0.6875rem',
    color: palette.text.secondary,
  }),
  separator: ({ palette }) => ({
    fontSize: '0.6875rem',
    color: palette.text.disabled,
  }),
  flagged:
    level =>
    ({ palette }) => ({
      fontWeight: 600,
      color: palette[HEALTH_PALETTE_KEY[level]].main,
    }),
  lastKnown: {
    fontStyle: 'italic',
    opacity: 0.75,
  },
});

export default IndexerHealthChip;
