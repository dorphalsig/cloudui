import { TextField } from '@mui/material';
import { useTranslation } from 'react-i18next';
import type { ClaudeSettings } from '../../types';

type ClaudeAdvancedSettingsProps = {
  settings: ClaudeSettings;
  onSettingsChange: (settings: ClaudeSettings) => void;
};

export default function ClaudeAdvancedSettings({
  settings,
  onSettingsChange,
}: ClaudeAdvancedSettingsProps) {
  const { t } = useTranslation('settings');

  const handleChange = (key: keyof ClaudeSettings) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    onSettingsChange({
      ...settings,
      [key]: event.target.value,
    });
  };

  const sharedTextFieldSx = {
    '& .MuiInputLabel-root': {
      color: (theme: { palette: { mode: 'light' | 'dark' } }) =>
        theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.6)',
    },
    '& .MuiOutlinedInput-input': {
      color: (theme: { palette: { text: { primary: string } } }) => theme.palette.text.primary,
    },
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TextField
          label={t('agents.claude.baseUrl')}
          value={settings.baseUrl || ''}
          onChange={handleChange('baseUrl')}
          fullWidth
          variant="outlined"
          size="small"
          sx={sharedTextFieldSx}
        />
        <TextField
          label={t('agents.claude.authToken')}
          value={settings.authToken || ''}
          onChange={handleChange('authToken')}
          type="password"
          fullWidth
          variant="outlined"
          size="small"
          sx={sharedTextFieldSx}
        />
        <TextField
          label={t('agents.claude.apiKey')}
          value={settings.apiKey || ''}
          onChange={handleChange('apiKey')}
          type="password"
          fullWidth
          variant="outlined"
          size="small"
          sx={sharedTextFieldSx}
        />
      </div>

      <div className="space-y-4">
        <h4 className="text-sm font-medium text-foreground">
          {t('agents.claude.modelOverrides')}
        </h4>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <TextField
            label={t('agents.claude.opusModel')}
            value={settings.opusModel || ''}
            onChange={handleChange('opusModel')}
            fullWidth
            variant="outlined"
            size="small"
            sx={sharedTextFieldSx}
          />
          <TextField
            label={t('agents.claude.sonnetModel')}
            value={settings.sonnetModel || ''}
            onChange={handleChange('sonnetModel')}
            fullWidth
            variant="outlined"
            size="small"
            sx={sharedTextFieldSx}
          />
          <TextField
            label={t('agents.claude.haikuModel')}
            value={settings.haikuModel || ''}
            onChange={handleChange('haikuModel')}
            fullWidth
            variant="outlined"
            size="small"
            sx={sharedTextFieldSx}
          />
        </div>
      </div>
    </div>
  );
}
