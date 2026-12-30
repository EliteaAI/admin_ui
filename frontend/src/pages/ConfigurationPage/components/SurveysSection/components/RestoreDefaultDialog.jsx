import { memo } from 'react';

import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';

const RestoreDefaultDialog = memo(props => {
  const { open, onClose, onConfirm } = props;

  const styles = restoreDefaultDialogStyles();

  return (
    <Dialog
      open={open}
      onClose={onClose}
    >
      <DialogTitle>Restore default survey</DialogTitle>
      <DialogContent>
        <DialogContentText>
          This brings back the default name, description, settings and questions, and turns the survey off.
          Answers to questions that you added are deleted when you save.
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={styles.actions}>
        <Button
          variant="text"
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={onConfirm}
          data-testid="survey-restore-confirm-button"
        >
          Restore
        </Button>
      </DialogActions>
    </Dialog>
  );
});

RestoreDefaultDialog.displayName = 'RestoreDefaultDialog';

/** @type {MuiSx} */
const restoreDefaultDialogStyles = () => ({
  actions: {
    paddingLeft: '1.5rem',
    paddingRight: '1.5rem',
    paddingBottom: '1rem',
  },
});

export default RestoreDefaultDialog;
