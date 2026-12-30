import { memo, useEffect, useMemo, useState } from 'react';

import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
  Typography,
} from '@mui/material';

import { formatLimit, formatMoney } from '@/pages/BudgetsPage/helpers/budgetFormat.helpers';
import { formatPeriodEnd, getCurrentPeriod } from '@/pages/BudgetsPage/helpers/budgetPeriod.helpers';

// An inherited limit isn't set here, so where it came from decides where to change it
const INHERITED_SUFFIX = {
  default: ' (platform default)',
  project_default: ' (project member default)',
  temporary: ' (temporary, this month only)',
};

/**
 * Edit a project or member monthly limit.
 *
 * Current spend is shown next to the input because lowering a limit below what
 * has already been spent blocks the scope immediately.
 */
// feature_enabled on a project row: null inherits the platform team/personal default
const FEATURE_ENABLED_OPTIONS = [
  { value: 'default', label: 'Default' },
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];

const toFeatureEnabled = value => (value === 'default' ? null : value === 'on');

const fromFeatureEnabled = value => {
  if (value === null || value === undefined) return 'default';
  return value ? 'on' : 'off';
};

const BudgetEditDialog = memo(props => {
  const { open, onClose, onSave, onReset, target, isSaving, featureLabel } = props;

  const styles = budgetEditDialogStyles();

  const [unlimited, setUnlimited] = useState(false);
  const [limit, setLimit] = useState('');
  const [memberDefault, setMemberDefault] = useState('');
  const [featureEnabled, setFeatureEnabled] = useState('default');
  const [error, setError] = useState('');

  const isFeature = !!featureLabel;
  const isProject = !target?.user_id;
  // A personal project has one member, so a "default for members" is a second way to set
  // that one person's limit — and it is not enforced there
  const showsMemberDefault = isProject && !target?.is_personal;
  const hasProjectDefault =
    target?.project_member_default !== null && target?.project_member_default !== undefined;

  useEffect(() => {
    if (!open || !target) return;
    setError('');
    setUnlimited(target.monthly_limit === null || target.monthly_limit === undefined);
    setLimit(
      target.monthly_limit === null || target.monthly_limit === undefined ? '' : String(target.monthly_limit),
    );
    setMemberDefault(
      target.member_default_limit === null || target.member_default_limit === undefined
        ? ''
        : String(target.member_default_limit),
    );
    setFeatureEnabled(fromFeatureEnabled(target.feature_enabled));
  }, [open, target]);

  const spend = Number(target?.spend || 0);
  const parsed = limit.trim() === '' ? null : Number(limit);
  const parsedMemberDefault = memberDefault.trim() === '' ? null : Number(memberDefault);

  const memberDefaultError =
    showsMemberDefault &&
    parsedMemberDefault !== null &&
    (Number.isNaN(parsedMemberDefault) || parsedMemberDefault < 0);

  const validationError = useMemo(() => {
    // Only when the field is on screen: a hidden value is never sent, so it must not
    // block Save
    if (memberDefaultError) return 'Member default must be zero or more.';
    if (unlimited) return '';
    if (limit.trim() === '') return 'Enter a limit or switch to unlimited.';
    if (Number.isNaN(parsed)) return 'Limit must be a number.';
    if (parsed < 0) return 'Limit must be zero or more.';
    return '';
  }, [unlimited, limit, parsed, memberDefaultError]);

  // A temporary budget keeps the project running even when its normal limit is already spent
  const temporaryLimit = Number(target?.temporary_limit || 0);
  const staysRaised = !unlimited && !validationError && parsed !== null && temporaryLimit > parsed;
  const willBlockNow =
    !unlimited && !validationError && parsed !== null && spend > Math.max(parsed, temporaryLimit);

  const handleSave = async () => {
    if (validationError) {
      setError(validationError);
      return;
    }

    setError('');

    try {
      await onSave({
        monthly_limit: unlimited ? null : parsed,
        enabled: !unlimited,
        // Omitted when the field is hidden, so saving a personal project cannot clear a
        // value it never showed
        ...(showsMemberDefault && { member_default_limit: parsedMemberDefault }),
        ...(isFeature && isProject && { feature_enabled: toFeatureEnabled(featureEnabled) }),
      });
      onClose();
    } catch (err) {
      setError(err?.data?.error ?? err?.error ?? 'Failed to save the budget.');
    }
  };

  const handleReset = async () => {
    setError('');
    try {
      await onReset();
      onClose();
    } catch (err) {
      setError(err?.data?.error ?? err?.error ?? 'Failed to reset the limit.');
    }
  };

  const scopeLabel = target?.user_id
    ? `${target?.name || `User ${target.user_id}`}`
    : `${target?.name || `Project ${target?.project_id}`}`;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle>
        {isFeature
          ? `${featureLabel}: ${target?.user_id ? 'member limit' : 'project limit'}`
          : target?.user_id
            ? 'Edit member budget'
            : 'Edit project budget'}
      </DialogTitle>

      <DialogContent>
        <Box sx={styles.content}>
          <Typography
            variant="bodyMedium"
            color="text.secondary"
          >
            {scopeLabel}
          </Typography>

          <Box sx={styles.factRow}>
            <Typography
              variant="bodySmall"
              color="text.secondary"
            >
              Spent this month
            </Typography>
            <Typography variant="bodyMedium">{formatMoney(spend, target?.currency)}</Typography>
          </Box>

          <Box sx={styles.factRow}>
            <Typography
              variant="bodySmall"
              color="text.secondary"
            >
              Current limit
            </Typography>
            <Typography variant="bodyMedium">
              {formatLimit(target?.effective_limit, target?.currency)}
              {INHERITED_SUFFIX[target?.limit_source] || ''}
            </Typography>
          </Box>

          {isFeature && isProject && (
            <TextField
              select
              label={`${featureLabel} enabled`}
              value={featureEnabled}
              onChange={event => setFeatureEnabled(event.target.value)}
              size="small"
              fullWidth
              helperText="Default follows the platform setting for team or personal projects."
            >
              {FEATURE_ENABLED_OPTIONS.map(option => (
                <MenuItem
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
          )}

          <FormControlLabel
            control={
              <Switch
                checked={unlimited}
                onChange={event => setUnlimited(event.target.checked)}
              />
            }
            label={
              isProject
                ? 'Unlimited (exempt from platform defaults)'
                : 'Unlimited (exempt from the platform default)'
            }
          />

          {!isProject && unlimited && hasProjectDefault && (
            <Alert severity="info">
              This project sets a default of {formatMoney(target.project_member_default, target?.currency)}{' '}
              for members with no limit of their own, and it still applies here. Enter a limit above to
              override it for this member.
            </Alert>
          )}

          <TextField
            label="Monthly limit (USD)"
            value={limit}
            onChange={event => setLimit(event.target.value)}
            disabled={unlimited}
            type="number"
            size="small"
            fullWidth
            sx={styles.limitField}
            inputProps={{ min: 0, step: '0.01', inputMode: 'decimal' }}
            error={!!validationError && limit.trim() !== ''}
            helperText={
              unlimited
                ? 'No limit will be enforced for this scope.'
                : validationError ||
                  (isFeature
                    ? `Set 0 to block ${featureLabel.toLowerCase()} on the platform key.`
                    : 'Set 0 to block all shared-model usage.')
            }
          />

          {showsMemberDefault && (
            <TextField
              label="Member default limit (USD)"
              value={memberDefault}
              onChange={event => setMemberDefault(event.target.value)}
              type="number"
              size="small"
              fullWidth
              sx={styles.limitField}
              inputProps={{ min: 0, step: '0.01', inputMode: 'decimal' }}
              error={memberDefaultError}
              helperText="Applies to every member with no limit of their own, now and in future. Members with their own limit are unaffected, and this applies even when the project is unlimited. Leave blank for none."
            />
          )}

          {staysRaised && (
            <Alert severity="info">
              A temporary budget of {formatMoney(temporaryLimit, target?.currency)} stays active until{' '}
              {formatPeriodEnd(getCurrentPeriod())} (UTC). Remove it if this lower limit must apply now.
            </Alert>
          )}

          {willBlockNow && (
            <Alert severity="warning">
              This limit is below the {formatMoney(spend, target?.currency)} already spent, so{' '}
              {isFeature ? featureLabel.toLowerCase() : 'shared-model'} calls will be blocked immediately.
            </Alert>
          )}

          {error && <Alert severity="error">{error}</Alert>}
        </Box>
      </DialogContent>

      <DialogActions>
        {isFeature && onReset && (
          <Button
            onClick={handleReset}
            disabled={isSaving}
            sx={styles.resetButton}
          >
            Reset to default
          </Button>
        )}
        <Button
          onClick={onClose}
          disabled={isSaving}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
          disabled={isSaving || !!validationError}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
});

BudgetEditDialog.displayName = 'BudgetEditDialog';

/** @type {MuiSx} */
const budgetEditDialogStyles = () => ({
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    paddingTop: '0.5rem',
  },
  resetButton: {
    marginRight: 'auto',
  },
  factRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // Native number spinners render unstyled and clash with the dark theme
  limitField: {
    '& input[type=number]': {
      MozAppearance: 'textfield',
    },
    '& input[type=number]::-webkit-outer-spin-button, & input[type=number]::-webkit-inner-spin-button': {
      WebkitAppearance: 'none',
      margin: 0,
    },
  },
});

export default BudgetEditDialog;
