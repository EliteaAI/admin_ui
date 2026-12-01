import { memo, useCallback, useState } from 'react';

import CloudSyncOutlinedIcon from '@mui/icons-material/CloudSyncOutlined';
import MoreVertOutlined from '@mui/icons-material/MoreVertOutlined';
import RefreshOutlinedIcon from '@mui/icons-material/RefreshOutlined';
import { IconButton, ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material';

const PluginActionsMenu = memo(props => {
  const { pluginName, canRedownload = false, redownloadDisabled = false, onReload, onRedownload } = props;

  const [anchorEl, setAnchorEl] = useState(null);

  const handleOpen = useCallback(event => setAnchorEl(event.currentTarget), []);
  const handleClose = useCallback(() => setAnchorEl(null), []);

  const handleReload = useCallback(() => {
    setAnchorEl(null);
    onReload();
  }, [onReload]);

  const handleRedownload = useCallback(() => {
    setAnchorEl(null);
    onRedownload();
  }, [onRedownload]);

  const styles = pluginActionsMenuStyles();

  return (
    <>
      <IconButton
        size="small"
        onClick={handleOpen}
        aria-label={`More actions for ${pluginName}`}
        title="More actions"
        data-testid={`plugin-actions-${pluginName}`}
        sx={styles.trigger}
      >
        <MoreVertOutlined fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleClose}
      >
        <MenuItem
          disabled
          onClick={handleReload}
          data-testid="plugin-action-reload"
        >
          <ListItemIcon>
            <RefreshOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Reload</ListItemText>
        </MenuItem>
        {canRedownload && (
          <MenuItem
            disabled={redownloadDisabled}
            onClick={handleRedownload}
            title="Replace plugin files from the repository even if unchanged"
            data-testid="plugin-action-redownload"
          >
            <ListItemIcon>
              <CloudSyncOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>Redownload</ListItemText>
          </MenuItem>
        )}
      </Menu>
    </>
  );
});

PluginActionsMenu.displayName = 'PluginActionsMenu';

/** @type {MuiSx} */
const pluginActionsMenuStyles = () => ({
  trigger: {
    padding: '0.125rem',
  },
});

export default PluginActionsMenu;
