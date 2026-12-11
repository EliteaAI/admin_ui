import { memo, useCallback, useMemo, useState } from 'react';

import { Link as RouterLink } from 'react-router-dom';

import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  Chip,
  Link,
  Skeleton,
  Snackbar,
  Typography,
} from '@mui/material';

import { useEvalAutoItemsQuery, useEvalAutoRunNowMutation } from '@/api/evalAuto.api';
import { useScheduleListQuery } from '@/api/schedules.api';
import { PERMISSIONS } from '@/constants/permissions.constants';
import { RouteDefinitions } from '@/constants/routes.constants';
import { useCheckPermission } from '@/hooks/useCheckPermission.hooks';
import {
  ITEM_MODE_OPTIONS,
  STATUS_CONFIG,
  STATUS_OPTIONS,
  describeCron,
  formatDate,
  modeLabel,
} from '@/pages/AgentEvaluationPage/helpers/evalAuto.helpers';

import HistoryConsentsSection from './HistoryConsentsSection';

const RUN_SCHEDULE = 'eval_auto_run';
// Why a run-now was refused; any other reason is shown as the backend sent it.
const REFUSAL_MESSAGES = {
  maintenance: 'The platform is in maintenance mode, so no evaluation can start.',
  // Listing the agents outlasted the request; the job may already be running.
  timeout: 'Still listing agents; the job may have started. Reload in a minute.',
};

// A Run now that added no agent: answered 200 when nothing was wrong, 409 when the job was full
const nothingAddedMessage = result => {
  if (result.reason === 'already_in_job') return `Every due agent is already in job ${result.job_id}.`;
  if (result.reason === 'nothing_due') return `Nothing new is due; job ${result.job_id} is still running.`;
  if (result.reason === 'job_full')
    return `Job ${result.job_id} is full: ${result.deferred?.length ?? 0} agent(s) will wait for the next run.`;
  return null;
};

const OverviewTab = memo(props => {
  const { onOpenAgents } = props;

  const styles = overviewTabStyles();

  const { hasPermission } = useCheckPermission();
  const canRun = hasPermission(PERMISSIONS.evalAuto.run);
  const canSeeSchedules = hasPermission(PERMISSIONS.scheduling.view);
  // The Features page is gated by the runtime plugins permission
  const canOpenSchedules = hasPermission(PERMISSIONS.runtime.plugins);

  // One page per status gives the counters without fetching every agent.
  const passed = useEvalAutoItemsQuery({ status: 'passed', limit: 1, offset: 0 });
  const warning = useEvalAutoItemsQuery({ status: 'warning', limit: 1, offset: 0 });
  const failed = useEvalAutoItemsQuery({ status: 'failed', limit: 1, offset: 0 });
  const notEvaluated = useEvalAutoItemsQuery({ status: 'not_evaluated', limit: 1, offset: 0 });
  const live = useEvalAutoItemsQuery({ mode: 'live', limit: 1, offset: 0 });
  const history = useEvalAutoItemsQuery({ mode: 'history', limit: 1, offset: 0 });
  const { data: schedules, isLoading: schedulesLoading } = useScheduleListQuery(undefined, {
    skip: !canSeeSchedules,
  });
  const [runNow, { isLoading: isStarting }] = useEvalAutoRunNowMutation();
  const [notice, setNotice] = useState(null);

  const counts = useMemo(
    () => ({
      passed: passed.data?.total,
      warning: warning.data?.total,
      failed: failed.data?.total,
      not_evaluated: notEvaluated.data?.total,
    }),
    [passed.data, warning.data, failed.data, notEvaluated.data],
  );
  const modeCounts = useMemo(
    () => ({ live: live.data?.total, history: history.data?.total }),
    [live.data, history.data],
  );
  const job = passed.data?.job;
  const schedule = useMemo(() => (schedules?.rows ?? []).find(row => row.name === RUN_SCHEDULE), [schedules]);

  const handleRunNow = useCallback(async () => {
    try {
      const result = await runNow().unwrap();
      const queued = result.counters?.queued ?? 0;
      if (!result.started && !result.joined) {
        setNotice({ severity: 'info', message: nothingAddedMessage(result) ?? 'No agent was added.' });
        return;
      }
      setNotice({
        severity: 'success',
        // A project's monitoring Run now may have opened the job first; the environment's agents join it
        message: result.joined
          ? `${queued} agent(s) added to job ${result.job_id}, which was already running. The counters update as agents finish; reload to see them.`
          : `Job ${result.job_id} started: ${queued} agent(s) queued. The counters update as agents finish; reload to see them.`,
      });
    } catch (err) {
      const reason = err?.data?.reason;
      const message =
        reason === 'job_running'
          ? `Job ${err.data.job_id} is still running.`
          : (nothingAddedMessage(err?.data ?? {}) ??
            REFUSAL_MESSAGES[reason] ??
            err?.data?.error ??
            reason ??
            'Failed to start the evaluation.');
      setNotice({ severity: 'warning', message });
    }
  }, [runNow]);

  if (schedulesLoading) {
    return (
      <Box sx={styles.container}>
        <Skeleton
          variant="rectangular"
          height="8rem"
        />
      </Box>
    );
  }

  return (
    <Box
      sx={styles.container}
      data-testid="eval-auto-overview"
    >
      <Box sx={styles.headerRow}>
        <Box sx={styles.scheduleInfo}>
          <Box sx={styles.inline}>
            <Typography variant="headingSmall">Scheduled evaluation</Typography>
            {schedule && (
              <Chip
                size="small"
                variant="outlined"
                label={schedule.active ? 'On' : 'Off'}
                color={schedule.active ? 'primary' : 'default'}
                data-testid="eval-auto-enabled-chip"
              />
            )}
          </Box>
          {/* On/off and the cadence are set in Features → Schedules; this page only shows them. */}
          {canOpenSchedules ? (
            <Link
              component={RouterLink}
              to={`${RouteDefinitions.Features}#agent_evaluation`}
              variant="bodySmall"
              data-testid="eval-auto-schedules-link"
            >
              Turn on or off, and set the schedule, in Features → Schedules
            </Link>
          ) : (
            <Typography
              variant="bodySmall"
              color="text.secondary"
            >
              Turned on or off, and scheduled, in Features → Schedules
            </Typography>
          )}
          {schedule && (
            <Typography
              variant="bodySmall"
              color="text.secondary"
              data-testid="eval-auto-cron"
            >
              {schedule.active ? describeCron(schedule.cron) : 'The schedule is off'} · last tick{' '}
              {formatDate(schedule.last_run)}
            </Typography>
          )}
          <Typography
            variant="bodySmall"
            color="text.secondary"
            data-testid="eval-auto-last-job"
          >
            {job
              ? `Last job ${job.id} (${job.trigger}) started ${formatDate(job.started_at)}, ${
                  job.finished_at ? `finished ${formatDate(job.finished_at)}` : 'still running'
                } · queued ${job.counters?.queued ?? 0}, carried forward ${job.counters?.carried_forward ?? 0}, deferred ${
                  job.counters?.deferred ?? 0
                }, blocked ${job.counters?.blocked ?? 0}`
              : 'No job has run yet.'}
          </Typography>
        </Box>
        {canRun && (
          <Button
            variant="contained"
            startIcon={<PlayArrowRounded />}
            disabled={isStarting}
            onClick={handleRunNow}
            data-testid="eval-auto-run-now"
          >
            Run now
          </Button>
        )}
      </Box>

      <Box sx={styles.cards}>
        {STATUS_OPTIONS.map(status => (
          <Card
            key={status}
            variant="outlined"
            sx={styles.card}
          >
            <CardActionArea
              sx={styles.cardAction}
              onClick={() => onOpenAgents(status)}
              data-testid={`eval-auto-count-${status}`}
            >
              <Typography variant="headingLarge">{counts[status] ?? '-'}</Typography>
              <Typography
                variant="bodySmall"
                color={
                  STATUS_CONFIG[status].color === 'default'
                    ? 'text.secondary'
                    : `${STATUS_CONFIG[status].color}.main`
                }
              >
                {STATUS_CONFIG[status].label}
              </Typography>
            </CardActionArea>
          </Card>
        ))}
      </Box>

      <Box sx={styles.modeSection}>
        <Typography variant="headingSmall">By mode</Typography>
        <Box sx={styles.cards}>
          {ITEM_MODE_OPTIONS.map(mode => (
            <Card
              key={mode}
              variant="outlined"
              sx={styles.card}
            >
              <CardActionArea
                sx={styles.cardAction}
                onClick={() => onOpenAgents(null, mode)}
                data-testid={`eval-auto-mode-count-${mode}`}
              >
                <Typography variant="headingLarge">{modeCounts[mode] ?? '-'}</Typography>
                <Typography
                  variant="bodySmall"
                  color="text.secondary"
                >
                  {modeLabel(mode)}
                </Typography>
              </CardActionArea>
            </Card>
          ))}
        </Box>
      </Box>

      <HistoryConsentsSection />

      <Snackbar
        open={!!notice}
        autoHideDuration={6000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          severity={notice?.severity ?? 'info'}
          onClose={() => setNotice(null)}
          data-testid="eval-auto-notice"
        >
          {notice?.message}
        </Alert>
      </Snackbar>
    </Box>
  );
});

OverviewTab.displayName = 'OverviewTab';

/** @type {MuiSx} */
const overviewTabStyles = () => ({
  container: {
    padding: '1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
    overflow: 'auto',
  },
  headerRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '1rem',
  },
  scheduleInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  inline: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  cards: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(12rem, 1fr))',
    gap: '1rem',
  },
  modeSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
  },
  card: {
    borderRadius: '0.5rem',
  },
  cardAction: {
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '0.25rem',
  },
});

export default OverviewTab;
