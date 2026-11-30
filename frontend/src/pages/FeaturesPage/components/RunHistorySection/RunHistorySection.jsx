import { memo, useMemo } from 'react';

import { Box } from '@mui/material';

import { CollapsibleSection } from '@/components/CollapsibleSection';
import { GuardrailsSection } from '@/components/SchemaForm';
import { useExpandedBlocks } from '@/hooks/useExpandedBlocks.hooks';

import { RUN_HISTORY_CARD } from './constants/runHistory.constants';

const RunHistorySection = memo(props => {
  const { runHistoryDraft, runHistoryFields, initialBlock } = props;

  const styles = runHistorySectionStyles();

  const { expanded, toggle } = useExpandedBlocks(initialBlock);

  const fields = useMemo(
    () => RUN_HISTORY_CARD.fieldKeys.map(key => runHistoryFields.find(f => f.key === key)).filter(Boolean),
    [runHistoryFields],
  );

  return (
    <Box sx={styles.root}>
      <CollapsibleSection
        icon={RUN_HISTORY_CARD.icon}
        title={RUN_HISTORY_CARD.title}
        count={fields.length}
        expanded={!!expanded[RUN_HISTORY_CARD.id]}
        sectionId={RUN_HISTORY_CARD.id}
        onToggle={toggle}
        keepMounted
      >
        <GuardrailsSection
          fields={fields}
          values={runHistoryDraft.values}
          onChange={runHistoryDraft.onChange}
        />
      </CollapsibleSection>
    </Box>
  );
});

RunHistorySection.displayName = 'RunHistorySection';

/** @type {MuiSx} */
const runHistorySectionStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    padding: '1.5rem',
  },
});

export default RunHistorySection;
