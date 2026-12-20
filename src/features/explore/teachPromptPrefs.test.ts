import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  dismissTeachPrompt,
  loadTeachPromptDismissed,
  TEACH_PROMPT_DISMISSED_KEY,
} from './teachPromptPrefs';

describe('teach prompt dismissal', () => {
  beforeEach(() => AsyncStorage.clear());

  it('shows the card until it is closed', async () => {
    await expect(loadTeachPromptDismissed()).resolves.toBe(false);
  });

  it('remembers on the device that it was closed', async () => {
    await dismissTeachPrompt();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(TEACH_PROMPT_DISMISSED_KEY, '1');
    await expect(loadTeachPromptDismissed()).resolves.toBe(true);
  });
});
