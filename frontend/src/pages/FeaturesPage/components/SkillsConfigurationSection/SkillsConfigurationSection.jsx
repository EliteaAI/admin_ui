import { memo, useMemo } from 'react';

import TravelExploreOutlinedIcon from '@mui/icons-material/TravelExploreOutlined';
import TuneOutlinedIcon from '@mui/icons-material/TuneOutlined';
import { Box } from '@mui/material';

import { CollapsibleSection } from '@/components/CollapsibleSection';
import { GuardrailsSection } from '@/components/SchemaForm';
import { useExpandedBlocks } from '@/hooks/useExpandedBlocks.hooks';

import { SKILL_LIMIT_FIELD_KEYS } from './constants/skillsConfiguration.constants';

const SkillsConfigurationSection = memo(props => {
  const { skillsDraft, skillsFields, initialBlock } = props;

  const styles = skillsConfigurationSectionStyles();

  const { expanded, toggle } = useExpandedBlocks(initialBlock);

  const limitFields = useMemo(
    () => SKILL_LIMIT_FIELD_KEYS.map(key => skillsFields.find(f => f.key === key)).filter(Boolean),
    [skillsFields],
  );

  const discoveryFields = useMemo(
    () => skillsFields.filter(f => f.path?.startsWith('capability_discovery.')),
    [skillsFields],
  );

  const blocks = useMemo(
    () => [
      {
        id: 'capability_discovery',
        title: 'Capability Discovery',
        icon: TravelExploreOutlinedIcon,
        count: discoveryFields.length,
        content: (
          <GuardrailsSection
            fields={discoveryFields}
            values={skillsDraft.values}
            onChange={skillsDraft.onChange}
          />
        ),
      },
      {
        id: 'skill_limits',
        title: 'Skill Limits',
        icon: TuneOutlinedIcon,
        count: limitFields.length,
        content: (
          <GuardrailsSection
            fields={limitFields}
            values={skillsDraft.values}
            onChange={skillsDraft.onChange}
          />
        ),
      },
    ],
    [skillsDraft, discoveryFields, limitFields],
  );

  return (
    <Box sx={styles.root}>
      {blocks.map(block => (
        <CollapsibleSection
          key={block.id}
          icon={block.icon}
          title={block.title}
          count={block.count}
          expanded={!!expanded[block.id]}
          sectionId={block.id}
          onToggle={toggle}
          keepMounted
        >
          {block.content}
        </CollapsibleSection>
      ))}
    </Box>
  );
});

SkillsConfigurationSection.displayName = 'SkillsConfigurationSection';

/** @type {MuiSx} */
const skillsConfigurationSectionStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    padding: '1.5rem',
  },
});

export default SkillsConfigurationSection;
