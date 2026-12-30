import { memo, useCallback, useEffect, useState } from 'react';

import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';

import { formatLimit, formatMoney } from '@/pages/BudgetsPage/helpers/budgetFormat.helpers';
import { formatPeriodEnd, formatPeriodLabel } from '@/pages/BudgetsPage/helpers/budgetPeriod.helpers';

const getValidationError = (value, normalLimit, currency) => {
  if (value.trim() === '') return 'Enter a limit.';
  if (!Number.isFinite(Number(value))) return 'Limit must be a number.';
  if (Number(value) <= normalLimit)
    return `Enter more than the normal limit of ${formatMoney(normalLimit, currency)}.`;
  return '';
};

/** Raise a project's limit for the current month only; the normal limit is never changed here. */
const TemporaryBudgetDialog = memo(props => {
  const { open, onClose, onSave, target, period, isSaving } = props;

  const styles = temporaryBudgetDialogStyles();

  const [limit, setLimit] = useState('');
  const [error, setError] = useState('');

  const currency = target?.currency;
  const spend = Number(target?.spend || 0);
  const normalLimit = target?.normal_limit ?? null;
  const hasOverride = target?.temporary_limit !== null && target?.temporary_limit !== undefined;
  const isActive = target?.limit_source === 'temporary';
  const isUnlimited = normalLimit === null;

  useEffect(() => {
    if (!open || !target) return;
    setError('');
    setLimit(hasOverride ? String(target.temporary_limit) : '');
  }, [open, target, hasOverride]);

  const validationError = isUnlimited ? '' : getValidationError(limit, normalLimit, currency);
  const staysBlocked = !isUnlimited && !validationError && spend >= Number(limit);

  const submit = useCallback(
    async value => {
      setError('');
      try {
        await onSave(value);
        onClose();
      } catch (err) {
        setError(err?.data?.error ?? err?.error ?? 'Failed to save the temporary budget.');
      }
    },
    [onSave, onClose],
  );

  const handleSave = useCallback(() => submit(Number(limit)), [submit, limit]);
  const handleRemove = useCallback(() => submit(null), [submit]);

  const facts = [
    { label: 'Spent this month', value: formatMoney(spend, currency) },
    { label: 'Normal limit', value: formatLimit(normalLimit, currency) },
    {
      label: 'Active limit',
      value: `${formatLimit(target?.effective_limit, currency)}${isActive ? ' (temporary)' : ''}`,
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle>Temporary budget for {formatPeriodLabel(period)}</DialogTitle>

      <DialogContent>
        <Box sx={styles.content}>
          <Typography
            variant="bodyMedium"
            color="text.secondary"
          >
            {target?.display_name || target?.name}
          </Typography>

          {facts.map(fact => (
            <Box
              key={fact.label}
              sx={styles.factRow}
            >
              <Typography
                variant="bodySmall"
                color="text.secondary"
              >
                {fact.label}
              </Typography>
              <Typography variant="bodyMedium">{fact.value}</Typography>
            </Box>
          ))}

          {isUnlimited ? (
            <Alert severity="info">This project is unlimited, so a temporary budget has no effect now.</Alert>
          ) : (
            <TextField
              label="Limit for this month (USD)"
              value={limit}
              onChange={event => setLimit(event.target.value)}
              type="number"
              size="small"
              fullWidth
              sx={styles.limitField}
              inputProps={{ min: 0, step: '0.01', inputMode: 'decimal' }}
              error={!!validationError && limit.trim() !== ''}
              helperText={
                (limit.trim() !== '' && validationError) ||
                `Ends ${formatPeriodEnd(period)} (UTC), then the normal limit applies again.`
              }
            />
          )}

          {!isUnlimited && !target?.is_personal && (
            <Typography
              variant="bodySmall"
              color="text.secondary"
            >
              Member limits still apply, including the default member limit.
            </Typography>
          )}

          {staysBlocked && (
            <Alert severity="warning">
              {formatMoney(spend, currency)} is already spent, so shared-model calls stay blocked with this
              limit.
            </Alert>
          )}

          {error && <Alert severity="error">{error}</Alert>}
        </Box>
      </DialogContent>

      <DialogActions>
        {hasOverride && (
          <Button
            onClick={handleRemove}
            disabled={isSaving}
            sx={styles.removeButton}
          >
            Remove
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
          disabled={isSaving || isUnlimited || !!validationError}
        >
          Save
        </Button>
      </DialogActions>
    </Dialog>
  );
});

TemporaryBudgetDialog.displayName = 'TemporaryBudgetDialog';

/** @type {MuiSx} */
const temporaryBudgetDialogStyles = () => ({
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    paddingTop: '0.5rem',
  },
  factRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  removeButton: {
    marginRight: 'auto',
  },
  // Native number spinners clash with the dark theme, as in BudgetEditDialog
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

export default TemporaryBudgetDialog;
