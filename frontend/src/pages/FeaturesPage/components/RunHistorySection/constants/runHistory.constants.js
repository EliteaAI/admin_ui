import ManageHistoryOutlinedIcon from '@mui/icons-material/ManageHistoryOutlined';

// The backend section holds the fields in schema order, so this list decides what the card shows
export const RUN_HISTORY_CARD = {
  id: 'api_mcp_runs',
  title: 'API & MCP Runs',
  icon: ManageHistoryOutlinedIcon,
  fieldKeys: ['record_api_runs', 'record_api_runs_retention_days'],
};
