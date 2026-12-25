import { useEffect } from 'react';

import { getSettingsStatus } from '../ipc/commands';
import { onSettingsStatusChanged } from '../ipc/events';
import type { SettingsStatus } from '../types/settings';
import { useMessageStore } from './useMessageStore';
import type { Message } from './useMessageStore';

type Words = Pick<Message, 'title' | 'text'>;

/**
 * Says where the damaged file is, so that the user can look into it. Without a copy the
 * engine leaves the file alone and saves nothing.
 */
const describeBackup = (status: SettingsStatus): string =>
  status.backup_path === null
    ? `The damaged file could not be copied, so Luminos leaves it alone, and your changes are lost when it quits. Move ${status.path} somewhere else, then start Luminos again.`
    : `The old file is kept as ${status.backup_path}.`;

/**
 * Says in plain words what went wrong when the settings were read, and what the user
 * can do (NFR-06, A11Y-04.2).
 * @returns The message, or `null` when nothing went wrong.
 */
export const describeLoadProblem = (status: SettingsStatus): Words | null => {
  switch (status.load_problem) {
    case null:
      return null;
    case 'AllReplaced':
      return {
        title: 'Your settings file was damaged',
        text: `All settings are back to their defaults, so please set them again. ${describeBackup(status)}`,
      };
    case 'SomeReplaced':
      return {
        title: 'Some settings could not be read and are back to their defaults',
        text: `The others are as you left them. Please check your settings. ${describeBackup(status)}`,
      };
    case 'NotReadable':
      return {
        title: `Luminos cannot read its settings file, ${status.path}`,
        text: 'It uses the default settings, and your changes are lost when it quits. Check that it is an ordinary, small file that you may read, or move it somewhere else. Then start Luminos again.',
      };
    case 'NoDirectory':
      return {
        title: 'Luminos found no home folder to keep your settings in',
        text: 'It uses the default settings, and your changes are lost when it quits. Check that HOME names your home folder, then start Luminos again.',
      };
  }
};

/** Says that changes cannot be saved, and what the user can do. */
export const describeSaveFailure = (status: SettingsStatus): Words => ({
  title: 'Luminos cannot save your settings',
  text: `Your changes are lost when it quits. Check that the disk is not full and that you may write to ${status.path}.`,
});

/**
 * Tells the user when the settings could not be read at the start, when they cannot be
 * saved, and when they can again.
 *
 * It listens, and then asks once, because the engine reads the settings before this page
 * can listen.
 */
export const useSettingsStatus = (): void => {
  const show = useMessageStore((state) => state.show);

  useEffect(() => {
    let isActive = true;
    let isSaveFailing = false;
    let hasHeardEvent = false;

    const tellAboutSaving = (status: SettingsStatus): void => {
      if (!isActive || status.is_save_failing === isSaveFailing) {
        return;
      }
      isSaveFailing = status.is_save_failing;
      if (isSaveFailing) {
        const { title, text } = describeSaveFailure(status);
        show('problem', title, text);
      } else {
        show('information', 'Your settings are saved again');
      }
    };

    const listening = onSettingsStatusChanged((status) => {
      hasHeardEvent = true;
      tellAboutSaving(status);
    });

    const askOnce = async (): Promise<void> => {
      try {
        await listening;
        const status = await getSettingsStatus();
        const problem = describeLoadProblem(status);
        if (isActive && problem !== null) {
          show('problem', problem.title, problem.text);
        }
        // An event that came meanwhile is newer than this answer.
        if (!hasHeardEvent) {
          tellAboutSaving(status);
        }
      } catch {
        if (isActive) {
          show('problem', 'Luminos cannot tell whether your settings are saved');
        }
      }
    };
    void askOnce();

    return () => {
      isActive = false;
      // Without a subscription there is nothing to end, and `askOnce` has told the user.
      void listening.then(
        (unlisten) => unlisten(),
        () => undefined
      );
    };
  }, [show]);
};
