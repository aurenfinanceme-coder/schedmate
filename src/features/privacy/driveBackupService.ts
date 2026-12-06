import {
  getConfiguredGoogleClientId,
  requestGoogleScopesToken,
} from '../classroom/googleAuthHelper';
import { exportFullUserBackup } from './dataManagementService';

const DRIVE_FILE_SCOPE = ['https://www.googleapis.com/auth/drive.file'] as const;

/**
 * Optional, user-initiated one-click backup to Google Drive using minimal drive.file scope.
 * Never runs automatically or in the background.
 */
export async function backupToGoogleDrive(
  userId: string,
  overrideClientId?: string
): Promise<{ fileName: string; fileId: string }> {
  const clientId = overrideClientId?.trim() || getConfiguredGoogleClientId();
  if (!clientId) {
    throw new Error(
      'Google OAuth Client ID is not configured yet (VITE_GOOGLE_CLIENT_ID). Use "Download Full JSON Backup" for offline local backup.'
    );
  }

  const token = await requestGoogleScopesToken(clientId, DRIVE_FILE_SCOPE);
  const payload = await exportFullUserBackup(userId);
  const fileName = `schedmate-backup-${new Date().toISOString().slice(0, 10)}.json`;

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
  };

  const boundary = 'schedmate_drive_boundary';
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${JSON.stringify(payload, null, 2)}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!res.ok) {
    throw new Error(`Google Drive upload failed (${res.status}).`);
  }

  const json = (await res.json()) as { id: string; name?: string };
  return { fileName: json.name ?? fileName, fileId: json.id };
}
