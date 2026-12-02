import { memo } from 'react';

import { Box, Typography } from '@mui/material';

import { formatBytes } from '@/pages/SchedulesTasksPage/components/ActiveTasksTab/helpers/activeTasks.helpers';
import {
  HEALTH_LABEL,
  HEALTH_THRESHOLDS,
  LEVEL_TEXT,
  formatAge,
} from '@/pages/SchedulesTasksPage/components/ActiveTasksTab/helpers/indexerHealth.helpers';

const IndexerHealthTooltip = memo(props => {
  const { report, health } = props;
  const { memory, pressure, age } = health.signals;
  const t = HEALTH_THRESHOLDS;
  const hostLimit = report.limit_source === 'host';
  const limitName = hostLimit ? 'host RAM' : 'limit';
  const styles = indexerHealthTooltipStyles();

  const rows = [
    {
      name: 'Memory',
      text:
        memory.value != null
          ? `${memory.value.toFixed(0)}% of ${limitName} (${formatBytes(report.used_net_bytes)} / ${formatBytes(report.limit_bytes)})` +
            (hostLimit ? '; no container memory limit is set, so the host RAM is used' : '')
          : 'no memory limit available',
      level: memory.level,
      lines: `amber ${t.memoryPct.degraded}%, red ${t.memoryPct.critical}%`,
    },
    {
      name: 'Pressure',
      text:
        pressure.value != null
          ? `${pressure.value.toFixed(1)}% of the last 10 s stalled on memory`
          : 'not available',
      level: pressure.level,
      lines: `amber ${t.pressurePct.degraded}%, red ${t.pressurePct.critical}%`,
    },
    {
      name: 'Last report',
      text:
        `${formatAge(age.value)} (sent every ${report.interval || 5}s` +
        (report.collect_seconds != null ? `, collected in ${report.collect_seconds.toFixed(1)}s)` : ')'),
      level: age.level,
      lines: `amber ${t.ageSeconds.degraded}s, red ${t.ageSeconds.critical}s`,
    },
  ];

  return (
    <Box sx={styles.root}>
      <Typography sx={styles.title}>
        {report.pylon_id}: {HEALTH_LABEL[health.state]}
      </Typography>
      {rows.map(row => (
        <Typography
          key={row.name}
          sx={styles.line}
        >
          <Box
            component="span"
            sx={styles.name}
          >
            {row.name}
          </Box>
          : {row.text}
          {row.level ? ` — ${LEVEL_TEXT[row.level]}` : ''}{' '}
          <Box
            component="span"
            sx={styles.muted}
          >
            ({row.lines})
          </Box>
        </Typography>
      ))}
      {health.lastKnown && (
        <Typography sx={[styles.line, styles.block]}>
          No fresh report: memory and pressure are the last known values, not current. The indexer is likely
          too busy or short of memory to report.
        </Typography>
      )}
      <Typography sx={[styles.line, styles.block, styles.muted]}>
        Memory = how full the container is. Pressure = how much tasks are slowed down waiting for memory. Task
        warning threshold: {report.warn_mb ? `${report.warn_mb} MB` : 'off'}.
      </Typography>
    </Box>
  );
});

IndexerHealthTooltip.displayName = 'IndexerHealthTooltip';

/** @type {MuiSx} */
const indexerHealthTooltipStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.125rem',
  },
  title: {
    fontSize: '0.75rem',
    fontWeight: 600,
    marginBottom: '0.25rem',
  },
  line: {
    fontSize: '0.75rem',
    lineHeight: 1.5,
  },
  block: {
    marginTop: '0.25rem',
  },
  name: {
    fontWeight: 600,
  },
  muted: {
    opacity: 0.7,
  },
});

export default IndexerHealthTooltip;
