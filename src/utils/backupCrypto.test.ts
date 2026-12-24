import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKUP_ENCRYPTED_FORMAT,
  BACKUP_PLAIN_FORMAT,
  createArchiveBackupEnvelope,
  decryptAndVerifyArchiveBackup,
  encryptArchiveBackup,
  isEncryptedBackupText,
  type ArchiveBackupData,
} from './backupCrypto';

const sampleData: ArchiveBackupData = {
  page: {
    id: 'owner_1',
    ownerId: 'owner_1',
    name: 'Horizon Field Foundation',
    tagline: 'Community-led clean water',
    mission: 'Document field results.',
    headquarters: 'Phnom Penh',
    coverImageUrl: 'https://example.org/cover.jpg',
    driveRootFolderId: 'drv_root_1',
    shareId: 'share_12345678',
    isPublicShared: false,
    annualTargets: [],
  },
  projects: [
    {
      id: 'prj_1',
      ownerId: 'owner_1',
      name: 'Clean Water',
      code: 'CW',
      lead: 'Sokha',
      location: 'Siem Reap',
      status: 'Active',
      targetBeneficiaries: 500,
      description: 'Rural water wells.',
    },
  ],
  albums: [
    {
      id: 'alb_1',
      ownerId: 'owner_1',
      title: 'Village Well Handover',
      description: 'Handed over solar pump.',
      eventDate: '2026-04-12',
      place: 'Phum Thmey, Siem Reap',
      program: 'Clean Water',
      beneficiariesCount: 120,
      returningParticipants: 15,
      driveFolderId: 'drv_alb_1',
      photoCount: 1,
      coverPhotoUrl: 'https://example.org/p1.jpg',
      followUpStatus: 'Community Sustained',
      outcomeObserved: 'Committee collected maintenance fees for 6 months.',
    },
  ],
  photos: [
    {
      id: 'ph_1',
      ownerId: 'owner_1',
      albumId: 'alb_1',
      caption: 'Tapstand test',
      takenDate: '2026-04-12',
      place: 'Phum Thmey',
      imageUrl: 'https://example.org/p1.jpg',
      localPreviewUrl: 'blob:http://localhost:3000/temp-preview',
      driveFileId: 'drv_ph_1',
      driveWebViewLink: 'https://drive.google.com/file/d/drv_ph_1/view',
      fileName: 'well.jpg',
      mimeType: 'image/jpeg',
      isSharedPublic: false,
    },
  ],
  trashItems: [],
};

test('plain backup envelope computes checksum, strips ephemeral blob URLs, and verifies cleanly', async () => {
  const envelope = await createArchiveBackupEnvelope(sampleData, '2026-12-24T10:00:00.000Z');
  assert.equal(envelope.format, BACKUP_PLAIN_FORMAT);
  assert.equal(envelope.counts.albums, 1);
  assert.equal(envelope.counts.photos, 1);
  assert.equal(envelope.data.photos[0].localPreviewUrl, undefined);

  const raw = JSON.stringify(envelope);
  assert.equal(isEncryptedBackupText(raw), false);

  const verified = await decryptAndVerifyArchiveBackup(raw);
  assert.equal(verified.encrypted, false);
  assert.equal(verified.organizationName, 'Horizon Field Foundation');
  assert.equal(verified.data.albums[0].outcomeObserved, 'Committee collected maintenance fees for 6 months.');

  // Tampered backup must fail SHA-256 verification
  const tampered = JSON.parse(raw);
  tampered.data.albums[0].title = 'Altered Title';
  await assert.rejects(
    () => decryptAndVerifyArchiveBackup(JSON.stringify(tampered)),
    /integrity check failed/i
  );
});

test('AES-256-GCM encrypted backup round-trips with passphrase and rejects wrong passphrase', async () => {
  await assert.rejects(
    () => encryptArchiveBackup(sampleData, 'short'),
    /at least 8 characters/i
  );

  const encrypted = await encryptArchiveBackup(sampleData, 'StrongFieldPass!2026', '2026-12-24T10:00:00.000Z');
  assert.equal(encrypted.format, BACKUP_ENCRYPTED_FORMAT);
  assert.equal(encrypted.cipher, 'AES-256-GCM');
  const rawEncrypted = JSON.stringify(encrypted);
  assert.equal(isEncryptedBackupText(rawEncrypted), true);
  assert.equal(rawEncrypted.includes('Village Well Handover'), false);

  await assert.rejects(
    () => decryptAndVerifyArchiveBackup(rawEncrypted),
    /enter the passphrase/i
  );

  await assert.rejects(
    () => decryptAndVerifyArchiveBackup(rawEncrypted, 'WrongPassword!123'),
    /incorrect passphrase/i
  );

  const verified = await decryptAndVerifyArchiveBackup(rawEncrypted, 'StrongFieldPass!2026');
  assert.equal(verified.encrypted, true);
  assert.equal(verified.counts.projects, 1);
  assert.equal(verified.counts.albums, 1);
  assert.equal(verified.counts.photos, 1);
  assert.equal(verified.data.albums[0].title, 'Village Well Handover');
});
