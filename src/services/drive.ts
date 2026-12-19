import { hashImageFile } from '../utils/photoDuplicateLogic';

export interface DriveUploadResult {
  driveFileId: string;
  driveWebViewLink: string;
  imageUrl: string;
  fileName: string;
  mimeType: string;
}

const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

/** Hashes the original Drive file bytes for exact (not visual) duplicate checks. */
export async function hashDriveImageContent(accessToken: string, driveFileId: string): Promise<string> {
  const response = await fetch(
    `${DRIVE_FILES_API}/${encodeURIComponent(driveFileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!response.ok) {
    throw new Error(`Could not read image for duplicate check (${response.status}).`);
  }
  return hashImageFile(await response.blob());
}

function escapeDriveQuery(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function ensureDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<string> {
  const safeName = escapeDriveQuery(folderName);
  const qParts = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${safeName}'`,
    `trashed = false`,
  ];
  if (parentId) {
    qParts.push(`'${escapeDriveQuery(parentId)}' in parents`);
  }

  const searchUrl = `${DRIVE_FILES_API}?q=${encodeURIComponent(qParts.join(' and '))}&fields=files(id,name)&pageSize=5`;
  const searchRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!searchRes.ok) {
    const errText = await searchRes.text();
    throw new Error(`Google Drive folder lookup failed (${searchRes.status}): ${errText}`);
  }

  const searchData = (await searchRes.json()) as { files?: Array<{ id: string; name: string }> };
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id;
  }

  const metadata: { name: string; mimeType: string; parents?: string[] } = {
    name: folderName,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const createRes = await fetch(`${DRIVE_FILES_API}?fields=id`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(metadata),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Google Drive folder creation failed (${createRes.status}): ${errText}`);
  }

  const created = (await createRes.json()) as { id: string };
  return created.id;
}

export async function uploadPhotoToDrive(
  accessToken: string,
  file: File,
  eventFolderId: string,
  onProgress?: (fraction: number) => void
): Promise<DriveUploadResult> {
  const metadata = {
    name: file.name,
    parents: [eventFolderId],
  };

  const formData = new FormData();
  formData.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  formData.append('file', file);

  const uploadUrl = `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,mimeType,webViewLink,thumbnailLink`;

  let uploaded: {
    id: string;
    name: string;
    mimeType?: string;
    webViewLink?: string;
    thumbnailLink?: string;
  };

  if (onProgress && typeof XMLHttpRequest !== 'undefined') {
    uploaded = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', uploadUrl, true);
      xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.max(0, Math.min(1, event.loaded / event.total)));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const parsed = JSON.parse(xhr.responseText) as typeof uploaded;
            onProgress(1);
            resolve(parsed);
          } catch {
            reject(new Error('Google Drive returned an unexpected response after upload.'));
          }
        } else {
          reject(
            new Error(
              `Google Drive upload failed (${xhr.status}): ${xhr.responseText || xhr.statusText}`
            )
          );
        }
      };

      xhr.onerror = () => {
        reject(new Error('Network error while uploading photo to Google Drive.'));
      };
      xhr.onabort = () => {
        reject(new Error('Google Drive upload was cancelled.'));
      };

      xhr.send(formData);
    });
  } else {
    const uploadRes = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(`Google Drive upload failed (${uploadRes.status}): ${errText}`);
    }

    uploaded = (await uploadRes.json()) as typeof uploaded;
  }

  return {
    driveFileId: uploaded.id,
    driveWebViewLink:
      uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
    imageUrl: `https://lh3.googleusercontent.com/d/${uploaded.id}=w1600`,
    fileName: uploaded.name || file.name,
    mimeType: uploaded.mimeType || file.type || 'image/jpeg',
  };
}

/** Return the folder AppSheet uses for native Image values beside its Sheet. */
export async function ensureAppSheetPhotosFolder(
  accessToken: string,
  spreadsheetId: string
): Promise<string> {
  const res = await fetch(
    `${DRIVE_FILES_API}/${encodeURIComponent(spreadsheetId)}?fields=parents`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Could not locate the linked Google Sheet folder (${res.status}): ${errText}`);
  }
  const data = (await res.json()) as { parents?: string[] };
  return ensureDriveFolder(accessToken, 'Photos_Images', data.parents?.[0]);
}

/**
 * Make one private AppSheet-compatible copy of an existing Drive image. The
 * deterministic destination name makes reruns safe: existing copies are reused.
 */
export async function ensureDriveImageCopy(
  accessToken: string,
  sourceFileId: string,
  destinationFolderId: string,
  destinationName: string
): Promise<DriveUploadResult> {
  const q = [
    `name = '${escapeDriveQuery(destinationName)}'`,
    `'${escapeDriveQuery(destinationFolderId)}' in parents`,
    `trashed = false`,
  ].join(' and ');
  const existingRes = await fetch(
    `${DRIVE_FILES_API}?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,webViewLink)&pageSize=1`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!existingRes.ok) {
    const errText = await existingRes.text();
    throw new Error(`Could not inspect AppSheet image storage (${existingRes.status}): ${errText}`);
  }
  const existing = ((await existingRes.json()) as {
    files?: Array<{ id: string; name: string; mimeType?: string; webViewLink?: string }>;
  }).files?.[0];
  const copied = existing ?? await (async () => {
    const copyRes = await fetch(
      `${DRIVE_FILES_API}/${encodeURIComponent(sourceFileId)}/copy?fields=id,name,mimeType,webViewLink`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: destinationName, parents: [destinationFolderId] }),
      }
    );
    if (!copyRes.ok) {
      const errText = await copyRes.text();
      throw new Error(`Could not create an AppSheet image copy (${copyRes.status}): ${errText}`);
    }
    return (await copyRes.json()) as { id: string; name: string; mimeType?: string; webViewLink?: string };
  })();

  return {
    driveFileId: copied.id,
    driveWebViewLink: copied.webViewLink || `https://drive.google.com/file/d/${copied.id}/view`,
    imageUrl: `https://lh3.googleusercontent.com/d/${copied.id}=w1600`,
    fileName: copied.name || destinationName,
    mimeType: copied.mimeType || 'image/jpeg',
  };
}

export async function fetchDriveImageObjectUrl(
  accessToken: string,
  driveFileId: string
): Promise<string | null> {
  try {
    const res = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(driveFileId)}?alt=media`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

interface DrivePermission {
  id: string;
  type: string;
  emailAddress?: string;
}

export function extractDriveFileIdFromUrl(value: string | undefined): string {
  if (!value) return '';
  const lh3Match = value.match(/\/d\/([^=/?]+)/);
  if (lh3Match?.[1]) return lh3Match[1];
  const fileMatch = value.match(/\/file\/d\/([^/?]+)/);
  if (fileMatch?.[1]) return fileMatch[1];
  const queryMatch = value.match(/[?&]id=([^&]+)/);
  return queryMatch?.[1] ? decodeURIComponent(queryMatch[1]) : '';
}

/**
 * AppSheet Image columns store the file's relative path in the linked Sheet,
 * such as "Photos_Images/abc-photo.jpg". Resolve that path to the Drive file
 * so the website can use the same protected-image flow as its own uploads.
 */
export async function resolveAppSheetImageFile(
  accessToken: string,
  imageReference: string
): Promise<DriveUploadResult | null> {
  const normalizedReference = imageReference.trim();
  if (!normalizedReference || /^(https?:|data:|blob:)/i.test(normalizedReference)) {
    return null;
  }

  const finalPathPart = normalizedReference.replace(/\\/g, '/').split('/').pop() ?? '';
  const fileName = decodeURIComponent(finalPathPart.split('?')[0]).trim();
  if (!fileName) return null;

  const q = `name = '${escapeDriveQuery(fileName)}' and trashed = false`;
  const res = await fetch(
    `${DRIVE_FILES_API}?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,webViewLink,createdTime)&orderBy=createdTime desc&pageSize=10`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Drive image lookup failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    files?: Array<{ id: string; name: string; mimeType?: string; webViewLink?: string }>;
  };
  const imageFile = data.files?.find((file) => file.mimeType?.startsWith('image/'));
  if (!imageFile) return null;

  return {
    driveFileId: imageFile.id,
    driveWebViewLink:
      imageFile.webViewLink || `https://drive.google.com/file/d/${imageFile.id}/view`,
    imageUrl: `https://lh3.googleusercontent.com/d/${imageFile.id}=w1600`,
    fileName: imageFile.name || fileName,
    mimeType: imageFile.mimeType || 'image/jpeg',
  };
}

async function listDrivePermissions(
  accessToken: string,
  driveFileId: string
): Promise<DrivePermission[]> {
  const res = await fetch(
    `${DRIVE_FILES_API}/${encodeURIComponent(driveFileId)}/permissions?fields=permissions(id,type,emailAddress)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Could not inspect Drive sharing (${res.status}): ${errText}`);
  }
  const data = (await res.json()) as { permissions?: DrivePermission[] };
  return data.permissions ?? [];
}

async function deleteDrivePermission(
  accessToken: string,
  driveFileId: string,
  permissionId: string
): Promise<void> {
  const res = await fetch(
    `${DRIVE_FILES_API}/${encodeURIComponent(driveFileId)}/permissions/${encodeURIComponent(permissionId)}`,
    { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(`Could not update Drive sharing (${res.status}): ${errText}`);
  }
}

export async function grantDriveFileReader(
  accessToken: string,
  driveFileId: string,
  email: string
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail) return;
  const permissions = await listDrivePermissions(accessToken, driveFileId);
  if (
    permissions.some(
      (permission) =>
        permission.type === 'user' && permission.emailAddress?.toLowerCase() === normalizedEmail
    )
  ) {
    return;
  }

  const res = await fetch(
    `${DRIVE_FILES_API}/${encodeURIComponent(driveFileId)}/permissions?sendNotificationEmail=false`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'reader', type: 'user', emailAddress: normalizedEmail }),
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Could not grant Drive access (${res.status}): ${errText}`);
  }
}

export async function removeDriveFileReader(
  accessToken: string,
  driveFileId: string,
  email: string
): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  const permissions = await listDrivePermissions(accessToken, driveFileId);
  const matchingPermissions = permissions.filter(
    (permission) =>
      permission.type === 'user' && permission.emailAddress?.toLowerCase() === normalizedEmail
  );
  await Promise.all(
    matchingPermissions.map((permission) =>
      deleteDrivePermission(accessToken, driveFileId, permission.id)
    )
  );
}

export async function removeDriveFilePublicAccess(
  accessToken: string,
  driveFileId: string
): Promise<void> {
  const permissions = await listDrivePermissions(accessToken, driveFileId);
  await Promise.all(
    permissions
      .filter((permission) => permission.type === 'anyone')
      .map((permission) => deleteDrivePermission(accessToken, driveFileId, permission.id))
  );
}

export async function trashDriveFile(
  accessToken: string,
  driveFileId: string,
  trashed: boolean = true
): Promise<void> {
  const res = await fetch(
    `${DRIVE_FILES_API}/${encodeURIComponent(driveFileId)}?supportsAllDrives=true`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ trashed }),
    }
  );
  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(
      `Could not ${trashed ? 'move Drive file to Trash' : 'restore Drive file from Trash'} (${res.status}): ${errText}`
    );
  }
}

export async function deleteDriveFile(
  accessToken: string,
  driveFileId: string
): Promise<void> {
  const res = await fetch(
    `${DRIVE_FILES_API}/${encodeURIComponent(driveFileId)}?supportsAllDrives=true`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!res.ok && res.status !== 404) {
    const errText = await res.text();
    throw new Error(`Could not delete Drive file (${res.status}): ${errText}`);
  }
}
