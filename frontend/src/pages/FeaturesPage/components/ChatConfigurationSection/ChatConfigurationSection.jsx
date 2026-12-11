import { memo, useMemo } from 'react';

import AlternateEmailIcon from '@mui/icons-material/AlternateEmailOutlined';
import CodeOutlinedIcon from '@mui/icons-material/CodeOutlined';
import DataUsageOutlinedIcon from '@mui/icons-material/DataUsageOutlined';
import FolderOpenOutlinedIcon from '@mui/icons-material/FolderOpenOutlined';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import NotesOutlinedIcon from '@mui/icons-material/NotesOutlined';
import QuickreplyOutlinedIcon from '@mui/icons-material/QuickreplyOutlined';
import RecordVoiceOverOutlinedIcon from '@mui/icons-material/RecordVoiceOverOutlined';
import ShareOutlinedIcon from '@mui/icons-material/ShareOutlined';
import { Box } from '@mui/material';

import { CollapsibleSection } from '@/components/CollapsibleSection';
import { ModelIcon } from '@/components/Icons';
import { GuardrailsSection } from '@/components/SchemaForm';
import { useExpandedBlocks } from '@/hooks/useExpandedBlocks.hooks';
import { isFieldVisible } from '@/helpers/schemaForm.helpers';

import AutoRoutingSettings from './components/AutoRoutingSettings';
import ChatMentions from './components/ChatMentions';
import ChatSharing from './components/ChatSharing';
import ManualContextTokensSettings from './components/ManualContextTokensSettings';
import VoiceFeatures from './components/VoiceFeatures';
import { TRIGGER_FIELDS } from './constants/chatConfiguration.constants';

// Fixed cards, not schema-driven: "Make Auto available on this platform",
// "Enable Auto by default for projects" and "Fallback classifier"
const AUTO_ROUTING_SETTINGS_COUNT = 3;
// Fixed toggle cards, not schema-driven: "Voice Features Enabled" and "Temporarily Disable Voice Features"
const VOICE_FEATURES_SETTINGS_COUNT = 2;
const MANUAL_CONTEXT_TOKENS_SETTINGS_COUNT = 1;
// Fixed toggle card: "Enable External Chat Sharing"
const CHAT_SHARING_SETTINGS_COUNT = 1;

const ChatConfigurationSection = memo(props => {
  const { voiceDraft, mentionsDraft, sharingDraft, guardrailsDraft, guardrailsFields, initialBlock } = props;

  const styles = chatConfigurationSectionStyles();

  const { expanded, toggle } = useExpandedBlocks(initialBlock);

  const midturnFields = useMemo(
    () => guardrailsFields.filter(f => f.path?.startsWith('midturn_injection_guardrail.')),
    [guardrailsFields],
  );
  const nextInputFields = useMemo(
    () => guardrailsFields.filter(f => f.path?.startsWith('next_input_suggestion_guardrail.')),
    [guardrailsFields],
  );
  const chatRecapFields = useMemo(
    () => guardrailsFields.filter(f => f.path?.startsWith('chat_recap_guardrail.')),
    [guardrailsFields],
  );
  const codeModeFields = useMemo(
    () => guardrailsFields.filter(f => f.path?.startsWith('code_mode_experimental.')),
    [guardrailsFields],
  );
  const conversationStartersFields = useMemo(
    () => guardrailsFields.filter(f => f.path?.startsWith('conversation_starters_guardrail.')),
    [guardrailsFields],
  );

  const artifactFilesFields = useMemo(
    () => guardrailsFields.filter(f => f.path?.startsWith('artifact_files.')),
    [guardrailsFields],
  );

  const blocks = useMemo(
    () => [
      {
        id: 'auto_routing',
        title: 'Auto Model Selection',
        icon: ModelIcon,
        count: AUTO_ROUTING_SETTINGS_COUNT,
        content: <AutoRoutingSettings />,
      },
      {
        id: 'voice_features',
        title: 'Voice Features',
        icon: RecordVoiceOverOutlinedIcon,
        count: VOICE_FEATURES_SETTINGS_COUNT,
        content: (
          <VoiceFeatures
            values={voiceDraft.values}
            onChange={voiceDraft.onChange}
          />
        ),
      },
      {
        id: 'chat_mentions',
        title: 'Chat Mentions',
        icon: AlternateEmailIcon,
        count: TRIGGER_FIELDS.length,
        content: (
          <ChatMentions
            values={mentionsDraft.values}
            onChange={mentionsDraft.onChange}
          />
        ),
      },
      {
        id: 'chat_sharing',
        title: 'Chat Sharing',
        icon: ShareOutlinedIcon,
        count: CHAT_SHARING_SETTINGS_COUNT,
        content: (
          <ChatSharing
            values={sharingDraft.values}
            onChange={sharingDraft.onChange}
          />
        ),
      },
      {
        id: 'manual_context_tokens',
        title: 'Summarization Testing',
        icon: DataUsageOutlinedIcon,
        count: MANUAL_CONTEXT_TOKENS_SETTINGS_COUNT,
        content: <ManualContextTokensSettings />,
      },
      {
        id: 'midturn_injection',
        title: 'Mid-turn Input',
        icon: ForumOutlinedIcon,
        count: midturnFields.filter(f => isFieldVisible(f, guardrailsDraft.values)).length,
        content: (
          <GuardrailsSection
            fields={midturnFields}
            values={guardrailsDraft.values}
            onChange={guardrailsDraft.onChange}
          />
        ),
      },
      {
        id: 'next_input_suggestion',
        title: 'Next-input Suggestions',
        icon: LightbulbOutlinedIcon,
        count: nextInputFields.filter(f => isFieldVisible(f, guardrailsDraft.values)).length,
        content: (
          <GuardrailsSection
            fields={nextInputFields}
            values={guardrailsDraft.values}
            onChange={guardrailsDraft.onChange}
          />
        ),
      },
      {
        id: 'chat_recap',
        title: 'Chat Recap',
        icon: NotesOutlinedIcon,
        count: chatRecapFields.filter(f => isFieldVisible(f, guardrailsDraft.values)).length,
        content: (
          <GuardrailsSection
            fields={chatRecapFields}
            values={guardrailsDraft.values}
            onChange={guardrailsDraft.onChange}
          />
        ),
      },
      {
        id: 'conversation_starters',
        title: 'Chat Starters',
        icon: QuickreplyOutlinedIcon,
        count: conversationStartersFields.filter(f => isFieldVisible(f, guardrailsDraft.values)).length,
        content: (
          <GuardrailsSection
            fields={conversationStartersFields}
            values={guardrailsDraft.values}
            restoreToDefault
            onChange={guardrailsDraft.onChange}
          />
        ),
      },
      {
        id: 'artifact_files',
        title: 'Artifact Files',
        icon: FolderOpenOutlinedIcon,
        count: artifactFilesFields.length,
        content: (
          <GuardrailsSection
            fields={artifactFilesFields}
            values={guardrailsDraft.values}
            restoreToDefault
            onChange={guardrailsDraft.onChange}
          />
        ),
      },
      {
        id: 'code_mode',
        title: 'Code Mode (beta)',
        icon: CodeOutlinedIcon,
        count: codeModeFields.filter(f => isFieldVisible(f, guardrailsDraft.values)).length,
        content: (
          <GuardrailsSection
            fields={codeModeFields}
            values={guardrailsDraft.values}
            onChange={guardrailsDraft.onChange}
          />
        ),
      },
    ],
    [
      voiceDraft,
      mentionsDraft,
      sharingDraft,
      guardrailsDraft,
      midturnFields,
      nextInputFields,
      chatRecapFields,
      conversationStartersFields,
      artifactFilesFields,
      codeModeFields,
    ],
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

ChatConfigurationSection.displayName = 'ChatConfigurationSection';

/** @type {MuiSx} */
const chatConfigurationSectionStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    padding: '1.5rem',
  },
});

export default ChatConfigurationSection;
