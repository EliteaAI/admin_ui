import { memo } from 'react';

import TravelExploreOutlinedIcon from '@mui/icons-material/TravelExploreOutlined';
import { Box } from '@mui/material';

import { CollapsibleSection } from '@/components/CollapsibleSection';
import { GuardrailsSection } from '@/components/SchemaForm';
import { useExpandedBlocks } from '@/hooks/useExpandedBlocks.hooks';

const CapabilityDiscoverySection = memo(props => {
  const { capabilityDiscoveryDraft, capabilityDiscoveryFields, initialBlock } = props;

  const styles = capabilityDiscoverySectionStyles();

  const { expanded, toggle } = useExpandedBlocks(initialBlock);

  return (
    <Box sx={styles.root}>
      <CollapsibleSection
        icon={TravelExploreOutlinedIcon}
        title="Capability Discovery"
        count={capabilityDiscoveryFields.length}
        expanded={!!expanded.capability_discovery}
        sectionId="capability_discovery"
        onToggle={toggle}
        keepMounted
      >
        <GuardrailsSection
          fields={capabilityDiscoveryFields}
          values={capabilityDiscoveryDraft.values}
          onChange={capabilityDiscoveryDraft.onChange}
        />
      </CollapsibleSection>
    </Box>
  );
});

CapabilityDiscoverySection.displayName = 'CapabilityDiscoverySection';

/** @type {MuiSx} */
const capabilityDiscoverySectionStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    padding: '1.5rem',
  },
});

export default CapabilityDiscoverySection;
