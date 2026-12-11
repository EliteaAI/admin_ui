import { memo, useCallback, useEffect, useMemo, useState } from 'react';

import { useNavigate } from 'react-router-dom';

import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { Alert, Box, Button, ButtonBase, CircularProgress, Snackbar, Typography } from '@mui/material';

import {
  useConfigRestartMutation,
  useConfigSchemasQuery,
  useConfigValuesSaveMutation,
} from '@/api/configuration.api';
import { DrawerPage } from '@/components/DrawerPage';
import { DrawerPageHeader } from '@/components/DrawerPageHeader';
import { FieldErrorsContext } from '@/components/SchemaForm';
import { RouteDefinitions } from '@/constants/routes.constants';
import { useFieldErrors } from '@/hooks/useFieldErrors.hooks';
import { usePageTitle } from '@/hooks/usePageTitle.hooks';

import { CapabilityDiscoverySection } from './components/CapabilityDiscoverySection';
import { ChatConfigurationSection } from './components/ChatConfigurationSection';
import { CostBudgetsSection } from './components/CostBudgetsSection';
import McpConfigurationSection from './components/McpConfigurationSection';
import { NotificationsSection } from './components/NotificationsSection';
import PublishingSection from './components/PublishingSection';
import { RunHistorySection } from './components/RunHistorySection';
import { SchedulesSection } from './components/SchedulesSection';
import { SkillsConfigurationSection } from './components/SkillsConfigurationSection';
import { WebhooksSection } from './components/WebhooksSection';
import {
  FEATURES_SECTIONS,
  LEGACY_SECTION_REDIRECTS,
  MOVED_TO_CONFIGURATION,
} from './constants/features.constants';
import {
  cleanValuesForSave,
  mergeRequiredRestarts,
  resolveMovedSection,
  resolveSectionFromHash,
} from './helpers/features.helpers';
import { useConfigSectionDraft } from './hooks/useConfigSectionDraft.hooks';

const FeaturesPage = memo(() => {
  const styles = featuresPageStyles();
  const navigate = useNavigate();

  // Old links to sections that moved to Configuration open them there. Replace, so Back doesn't return here.
  const [movedSection] = useState(() =>
    resolveMovedSection(window.location.hash.slice(1), MOVED_TO_CONFIGURATION),
  );
  useEffect(() => {
    if (movedSection) navigate(`${RouteDefinitions.Configuration}#${movedSection}`, { replace: true });
  }, [movedSection, navigate]);

  // Old links to sections that are now blocks open the parent page with that block expanded
  const [initialTarget] = useState(() =>
    resolveSectionFromHash(window.location.hash.slice(1), FEATURES_SECTIONS, LEGACY_SECTION_REDIRECTS),
  );
  const [activeSection, setActiveSection] = useState(initialTarget.page);
  const [deepLinkBlock, setDeepLinkBlock] = useState(initialTarget.block);

  const [pendingRestarts, setPendingRestarts] = useState([]);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: '',
    severity: 'success',
  });

  const activeDef = useMemo(
    () => FEATURES_SECTIONS.find(s => s.id === activeSection) ?? FEATURES_SECTIONS[0],
    [activeSection],
  );

  const { data: schemasData } = useConfigSchemasQuery();

  // One draft per backend config section; only the sections the active page edits are fetched
  const usesSection = sectionId => !movedSection && activeDef.backendSectionIds.includes(sectionId);
  const guardrailsDraft = useConfigSectionDraft('guardrails', { skip: !usesSection('guardrails') });
  const voiceDraft = useConfigSectionDraft('voice_features', { skip: !usesSection('voice_features') });
  const mentionsDraft = useConfigSectionDraft('chat_mentions', { skip: !usesSection('chat_mentions') });
  const sharingDraft = useConfigSectionDraft('chat_sharing', { skip: !usesSection('chat_sharing') });
  const budgetsDraft = useConfigSectionDraft('cost_budgets', { skip: !usesSection('cost_budgets') });
  const toolSpendDraft = useConfigSectionDraft('tool_spend', { skip: !usesSection('tool_spend') });
  const toolPricingDraft = useConfigSectionDraft('tool_pricing', { skip: !usesSection('tool_pricing') });
  const usageDraft = useConfigSectionDraft('Usage', { skip: !usesSection('Usage') });
  const skillsDraft = useConfigSectionDraft('skills', { skip: !usesSection('skills') });
  const capabilityDiscoveryDraft = useConfigSectionDraft('capability_discovery', {
    skip: !usesSection('capability_discovery'),
  });
  const notificationsDraft = useConfigSectionDraft('notifications', {
    skip: !usesSection('notifications'),
  });
  const schedulesDraft = useConfigSectionDraft('schedules', { skip: !usesSection('schedules') });
  const webhooksDraft = useConfigSectionDraft('webhooks', { skip: !usesSection('webhooks') });
  const runHistoryDraft = useConfigSectionDraft('run_history', { skip: !usesSection('run_history') });

  const allDrafts = useMemo(
    () => [
      guardrailsDraft,
      voiceDraft,
      mentionsDraft,
      sharingDraft,
      budgetsDraft,
      toolSpendDraft,
      toolPricingDraft,
      usageDraft,
      skillsDraft,
      capabilityDiscoveryDraft,
      notificationsDraft,
      schedulesDraft,
      webhooksDraft,
      runHistoryDraft,
    ],
    [
      guardrailsDraft,
      voiceDraft,
      mentionsDraft,
      sharingDraft,
      budgetsDraft,
      toolSpendDraft,
      toolPricingDraft,
      usageDraft,
      skillsDraft,
      capabilityDiscoveryDraft,
      notificationsDraft,
      schedulesDraft,
      webhooksDraft,
      runHistoryDraft,
    ],
  );
  const activeDrafts = useMemo(
    () => allDrafts.filter(draft => activeDef.backendSectionIds.includes(draft.sectionId)),
    [allDrafts, activeDef],
  );

  const isDirty = activeDrafts.some(draft => draft.isDirty);
  const isLoading = activeDrafts.some(draft => draft.isLoading);

  // While redirecting to Configuration, the hash must stay on the target, not be overwritten with a Features section
  useEffect(() => {
    if (!movedSection) window.location.hash = activeSection;
  }, [activeSection, movedSection]);

  const [saveValues, { isLoading: saving }] = useConfigValuesSaveMutation();
  const [restartPylon, { isLoading: restarting }] = useConfigRestartMutation();

  const pageTitle = `Features: ${activeDef.title}`;
  usePageTitle(pageTitle);

  const guardrailsFields = useMemo(() => {
    const guardrailsSchema = schemasData?.sections?.find(s => s.id === 'guardrails');
    return guardrailsSchema?.fields || [];
  }, [schemasData]);
  const toolSpendFields = useMemo(
    () => schemasData?.sections?.find(s => s.id === 'tool_spend')?.fields || [],
    [schemasData],
  );
  const toolPricingFields = useMemo(
    () => schemasData?.sections?.find(s => s.id === 'tool_pricing')?.fields || [],
    [schemasData],
  );
  // Missing when the usage plugin is not running: Cost & Usage then has no Usage blocks
  const usageFields = useMemo(
    () => schemasData?.sections?.find(s => s.id === 'Usage')?.fields,
    [schemasData],
  );
  const skillsFields = useMemo(
    () => schemasData?.sections?.find(s => s.id === 'skills')?.fields || [],
    [schemasData],
  );
  const capabilityDiscoveryFields = useMemo(
    () => schemasData?.sections?.find(s => s.id === 'capability_discovery')?.fields || [],
    [schemasData],
  );
  const schedulesFields = useMemo(
    () => schemasData?.sections?.find(s => s.id === 'schedules')?.fields || [],
    [schemasData],
  );
  const notificationsFields = useMemo(
    () => schemasData?.sections?.find(s => s.id === 'notifications')?.fields || [],
    [schemasData],
  );
  const webhooksFields = useMemo(
    () => schemasData?.sections?.find(s => s.id === 'webhooks')?.fields || [],
    [schemasData],
  );
  const runHistoryFields = useMemo(
    () => schemasData?.sections?.find(s => s.id === 'run_history')?.fields || [],
    [schemasData],
  );

  // Sections with their own field validation report upwards so Save can block
  const [sectionValid, setSectionValid] = useState(true);
  const { hasFieldErrors, reportFieldError } = useFieldErrors();

  const handleSectionChange = useCallback(
    sectionId => {
      if (isDirty) {
        const confirmed = window.confirm('You have unsaved changes. Discard them?');
        if (!confirmed) return;
      }
      // Drafts outlive the page (guardrails is shared by several), so unsaved edits are dropped here
      allDrafts.forEach(draft => draft.discard());
      setActiveSection(sectionId);
      setDeepLinkBlock(null);
      setPendingRestarts([]);
      // The unmounting section's validity must not keep blocking Save here
      setSectionValid(true);
    },
    [isDirty, allDrafts],
  );

  const handleDiscard = useCallback(() => {
    activeDrafts.forEach(draft => draft.discard());
  }, [activeDrafts]);

  const showRestarts = useCallback(restarts => {
    setPendingRestarts(restarts);
    if (!restarts.length) return false;

    const summary = restarts
      .map(r => (r.plugins?.length ? `${r.plugins.join(', ')} on ${r.pylon_id}` : r.pylon_id))
      .join('; ');
    setSnackbar({
      open: true,
      message: `Configuration saved. Reload required: ${summary}`,
      severity: 'warning',
    });
    return true;
  }, []);

  // Each backend section with unsaved changes is saved by its own request, as before the grouping
  const handleSave = useCallback(async () => {
    const restarts = [];
    const dirtyDrafts = activeDrafts.filter(draft => draft.isDirty);

    try {
      // Sections are saved one by one. If a later save fails, the ones before it stay saved and
      // are marked clean; only the failed section keeps its unsaved edits (and Discard resets just that one).
      for (const draft of dirtyDrafts) {
        const cleanedValues = cleanValuesForSave(draft.values);

        const result = await saveValues({
          sectionId: draft.sectionId,
          values: cleanedValues,
        }).unwrap();

        draft.markSaved(cleanedValues);
        restarts.push(...(result.requires_restart ?? []));
      }

      if (!showRestarts(mergeRequiredRestarts(restarts))) {
        setSnackbar({
          open: true,
          message: 'Configuration saved successfully',
          severity: 'success',
        });
      }
    } catch (err) {
      // Sections saved before the failure stay saved, so their reloads are still offered
      setPendingRestarts(mergeRequiredRestarts(restarts));
      setSnackbar({
        open: true,
        message: `Failed to save: ${err?.data?.error || err?.message || 'Unknown error'}`,
        severity: 'error',
      });
    }
  }, [activeDrafts, saveValues, showRestarts]);

  const handleReload = useCallback(
    async (pylonId, plugins) => {
      try {
        await restartPylon({ pylonId, plugins }).unwrap();
        setPendingRestarts(prev => prev.filter(r => r.pylon_id !== pylonId));
        const label = plugins?.length
          ? `Reload signal sent for ${plugins.join(', ')} on ${pylonId}`
          : `Restart signal sent to ${pylonId}`;
        setSnackbar({ open: true, message: label, severity: 'info' });
      } catch (err) {
        setSnackbar({
          open: true,
          message: `Reload failed: ${err?.message || 'Unknown error'}`,
          severity: 'error',
        });
      }
    },
    [restartPylon],
  );

  const handleCloseSnackbar = useCallback(() => {
    setSnackbar(prev => ({ ...prev, open: false }));
  }, []);

  const renderContent = () => {
    // Only the first load blocks the page: a refetch after Save must not remount the blocks
    // and collapse whatever the admin had open
    if (isLoading)
      return (
        <Box sx={styles.loadingContainer}>
          <CircularProgress size={24} />
        </Box>
      );

    switch (activeSection) {
      case 'mcp_configuration':
        return (
          <Box sx={styles.formScroll}>
            <McpConfigurationSection
              guardrailsDraft={guardrailsDraft}
              guardrailsFields={guardrailsFields}
            />
          </Box>
        );
      case 'chat_configuration':
        return (
          <Box sx={styles.formScroll}>
            <ChatConfigurationSection
              voiceDraft={voiceDraft}
              mentionsDraft={mentionsDraft}
              sharingDraft={sharingDraft}
              guardrailsDraft={guardrailsDraft}
              guardrailsFields={guardrailsFields}
              initialBlock={deepLinkBlock}
            />
          </Box>
        );
      case 'publishing':
        return (
          <Box sx={styles.formScroll}>
            <PublishingSection
              guardrailsDraft={guardrailsDraft}
              guardrailsFields={guardrailsFields}
              initialBlock={deepLinkBlock}
            />
          </Box>
        );
      case 'cost_budgets':
        return (
          <Box sx={styles.formScroll}>
            <CostBudgetsSection
              budgetsDraft={budgetsDraft}
              toolSpendDraft={toolSpendDraft}
              toolPricingDraft={toolPricingDraft}
              toolSpendFields={toolSpendFields}
              toolPricingFields={toolPricingFields}
              usageDraft={usageDraft}
              usageFields={usageFields}
              onValidityChange={setSectionValid}
              initialBlock={deepLinkBlock}
            />
          </Box>
        );
      case 'skills':
        return (
          <Box sx={styles.formScroll}>
            <SkillsConfigurationSection
              skillsDraft={skillsDraft}
              skillsFields={skillsFields}
              initialBlock={deepLinkBlock}
            />
          </Box>
        );
      case 'capability_discovery':
        return (
          <Box sx={styles.formScroll}>
            <CapabilityDiscoverySection
              capabilityDiscoveryDraft={capabilityDiscoveryDraft}
              capabilityDiscoveryFields={capabilityDiscoveryFields}
              initialBlock={deepLinkBlock}
            />
          </Box>
        );
      case 'notifications':
        return (
          <Box sx={styles.formScroll}>
            <NotificationsSection
              notificationsDraft={notificationsDraft}
              notificationsFields={notificationsFields}
              initialBlock={deepLinkBlock}
            />
          </Box>
        );
      case 'schedules':
        return (
          <Box sx={styles.formScroll}>
            <SchedulesSection
              schedulesDraft={schedulesDraft}
              schedulesFields={schedulesFields}
              initialBlock={deepLinkBlock}
            />
          </Box>
        );
      case 'webhooks':
        return (
          <Box sx={styles.formScroll}>
            <WebhooksSection
              webhooksDraft={webhooksDraft}
              webhooksFields={webhooksFields}
              initialBlock={deepLinkBlock}
            />
          </Box>
        );
      case 'run_history':
        return (
          <Box sx={styles.formScroll}>
            <RunHistorySection
              runHistoryDraft={runHistoryDraft}
              runHistoryFields={runHistoryFields}
              initialBlock={deepLinkBlock}
            />
          </Box>
        );
      default:
        return null;
    }
  };

  // Redirecting to Configuration: render nothing for this one commit
  if (movedSection) return null;

  return (
    <DrawerPage sx={{ overflow: 'hidden' }}>
      <DrawerPageHeader
        title="Features"
        showBorder
      />

      <Box sx={styles.content}>
        <Box sx={styles.sectionSidebar}>
          {FEATURES_SECTIONS.map(section => {
            const IconComponent = section.icon;
            const isActive = activeSection === section.id;
            return (
              <ButtonBase
                key={section.id}
                onClick={() => handleSectionChange(section.id)}
                aria-current={isActive ? 'page' : undefined}
                sx={styles.sectionItem(isActive)}
              >
                <IconComponent sx={{ fontSize: '1rem' }} />
                <Typography
                  variant="body2"
                  sx={styles.sectionItemText(isActive)}
                >
                  {section.title}
                </Typography>
              </ButtonBase>
            );
          })}
        </Box>

        <Box sx={styles.formArea}>
          <FieldErrorsContext.Provider value={reportFieldError}>
            {renderContent()}
          </FieldErrorsContext.Provider>

          <Box sx={styles.actionBar}>
            <Box sx={styles.actionButtons}>
              <Button
                size="small"
                variant="outlined"
                onClick={handleDiscard}
                disabled={!isDirty || saving}
                sx={styles.discardButton}
              >
                Discard
              </Button>
              <Button
                size="small"
                variant="contained"
                onClick={handleSave}
                disabled={!isDirty || saving || !sectionValid || hasFieldErrors}
                sx={styles.saveButton}
              >
                {saving ? 'Saving...' : 'Save'}
              </Button>
            </Box>

            {pendingRestarts.length > 0 && (
              <Box sx={styles.restartBar}>
                <Typography
                  variant="caption"
                  sx={styles.restartLabel}
                >
                  Reload required:
                </Typography>
                {pendingRestarts.map(entry => (
                  <Button
                    key={entry.pylon_id}
                    size="small"
                    variant="outlined"
                    color="warning"
                    startIcon={<RestartAltIcon sx={{ fontSize: '0.875rem' }} />}
                    onClick={() => handleReload(entry.pylon_id, entry.plugins)}
                    disabled={restarting}
                    sx={styles.restartButton}
                  >
                    {entry.plugins?.length ? entry.plugins.join(', ') : entry.pylon_id}
                  </Button>
                ))}
              </Box>
            )}
          </Box>
        </Box>
      </Box>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={5000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: '100%' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </DrawerPage>
  );
});

FeaturesPage.displayName = 'FeaturesPage';

/** @type {MuiSx} */
const featuresPageStyles = () => ({
  content: {
    display: 'flex',
    flex: 1,
    overflow: 'hidden',
  },
  sectionSidebar: ({ palette }) => ({
    width: '13rem',
    minWidth: '13rem',
    borderRight: `0.0625rem solid ${palette.border.table}`,
    padding: '0.75rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
    overflowY: 'auto',
  }),
  sectionItem:
    isActive =>
    ({ palette }) => ({
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem',
      padding: '0.5rem 0.75rem',
      borderRadius: '0.375rem',
      width: '100%',
      justifyContent: 'flex-start',
      textAlign: 'left',
      cursor: 'pointer',
      transition: 'all 0.15s ease',
      backgroundColor: isActive ? palette.background.userInputBackgroundActive : 'transparent',
      color: isActive ? palette.text.secondary : palette.text.metrics,
      '&:hover': {
        backgroundColor: isActive
          ? palette.background.userInputBackgroundActive
          : palette.background.conversation?.hover || palette.action.hover,
      },
    }),
  sectionItemText:
    isActive =>
    ({ palette }) => ({
      fontSize: '0.8125rem',
      fontWeight: isActive ? 600 : 400,
      color: isActive ? palette.text.secondary : palette.text.metrics,
    }),
  formArea: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  formScroll: {
    flex: 1,
    overflowY: 'auto',
    padding: '1.5rem',
  },
  loadingContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  actionBar: ({ palette }) => ({
    borderTop: `0.0625rem solid ${palette.border.table}`,
    padding: '0.75rem 1.5rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '1rem',
    flexWrap: 'wrap',
  }),
  actionButtons: {
    display: 'flex',
    gap: '0.5rem',
  },
  discardButton: {
    textTransform: 'none',
    fontSize: '0.8125rem',
  },
  saveButton: {
    textTransform: 'none',
    fontSize: '0.8125rem',
  },
  restartBar: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  restartLabel: ({ palette }) => ({
    color: palette.warning?.main || palette.text.metrics,
    fontWeight: 500,
  }),
  restartButton: {
    textTransform: 'none',
    fontSize: '0.75rem',
  },
});

export default FeaturesPage;
