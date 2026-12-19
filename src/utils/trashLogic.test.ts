import test from 'node:test';
import assert from 'node:assert/strict';
import type { AlbumPhoto, EventAlbum, NgoProject } from '../types';
import {
  buildAlbumTrashItem,
  buildPhotoTrashItem,
  buildProjectTrashItem,
  computeRestoreTrashState,
} from './trashLogic';

const sampleProject: NgoProject = {
  id: 'prj_wap',
  ownerId: 'u1',
  name: 'Water Access',
  code: 'WAP',
  lead: 'Mr. Monyrath',
  coordinatorRole: 'WASH Lead',
  location: 'Preah Vihear',
  status: 'Active',
  targetBeneficiaries: 3500,
  description: 'Clean water bores',
  teamMembers: [{ id: 'tm_1', name: 'Sokha', role: 'Engineer', area: 'Kulen' }],
  communityFocalPeople: [
    {
      id: 'fp_1',
      name: 'Bopha',
      role: 'Water Chair',
      community: 'Kulen',
      mentorshipFocus: 'Daily pump maintenance',
      status: 'Active Mentor',
    },
  ],
};

const sampleAlbum: EventAlbum = {
  id: 'alb_1',
  ownerId: 'u1',
  title: 'Water Pump Handover',
  description: 'Village borehole opening',
  eventDate: '2026-06-15',
  place: 'Preah Vihear',
  program: 'Water Access',
  beneficiariesCount: 150,
  returningParticipants: 10,
  driveFolderId: 'fld_1',
  photoCount: 2,
  coverPhotoUrl: 'https://example.org/p1.jpg',
};

const samplePhotos: AlbumPhoto[] = [
  {
    id: 'p1',
    ownerId: 'u1',
    albumId: 'alb_1',
    caption: 'Well pump ceremony',
    takenDate: '2026-06-15',
    place: 'Preah Vihear',
    imageUrl: 'https://example.org/p1.jpg',
    driveFileId: 'df_1',
    driveWebViewLink: '',
    fileName: 'p1.jpg',
    mimeType: 'image/jpeg',
    isSharedPublic: false,
  },
  {
    id: 'p2',
    ownerId: 'u1',
    albumId: 'alb_1',
    caption: 'Water quality test',
    takenDate: '2026-06-15',
    place: 'Preah Vihear',
    imageUrl: 'https://example.org/p2.jpg',
    driveFileId: 'df_2',
    driveWebViewLink: '',
    fileName: 'p2.jpg',
    mimeType: 'image/jpeg',
    isSharedPublic: false,
  },
];

test('soft-deleting an album captures child photos and restores everything intact', () => {
  const { trashItem, childPhotos } = buildAlbumTrashItem(sampleAlbum, samplePhotos, 'u1');
  assert.equal(trashItem.kind, 'album');
  assert.equal(childPhotos.length, 2);
  assert.equal(trashItem.photos?.length, 2);

  const restored = computeRestoreTrashState({
    item: trashItem,
    projects: [sampleProject],
    albums: [],
    photos: [],
    trashItems: [trashItem],
    ownerId: 'u1',
  });

  assert.equal(restored.nextAlbums.length, 1);
  assert.equal(restored.nextAlbums[0].id, 'alb_1');
  assert.equal(restored.nextPhotos.length, 2);
  assert.equal(restored.nextTrash.length, 0);
});

test('deleting and restoring a cover photo updates and repairs parent album cover and photoCount', () => {
  const deleted = buildPhotoTrashItem(samplePhotos[0], [sampleAlbum], samplePhotos, 'u1');
  assert.equal(deleted.nextPhotos.length, 1);
  assert.equal(deleted.nextAlbums[0].photoCount, 1);
  assert.equal(deleted.nextAlbums[0].coverPhotoUrl, 'https://example.org/p2.jpg');

  // If parent album has no cover later and photo is restored
  const albumWithoutCover: EventAlbum = {
    ...deleted.nextAlbums[0],
    coverPhotoUrl: '',
  };
  const restored = computeRestoreTrashState({
    item: deleted.trashItem,
    projects: [sampleProject],
    albums: [albumWithoutCover],
    photos: deleted.nextPhotos,
    trashItems: [deleted.trashItem],
    ownerId: 'u1',
  });
  assert.equal(restored.nextPhotos.length, 2);
  assert.equal(restored.nextAlbums[0].photoCount, 2);
  assert.equal(restored.nextAlbums[0].coverPhotoUrl, 'https://example.org/p1.jpg');
});

test('restoring a photo whose parent album is also in Trash automatically restores the parent album', () => {
  const { trashItem: photoTrash } = buildPhotoTrashItem(
    samplePhotos[0],
    [sampleAlbum],
    samplePhotos,
    'u1'
  );
  const { trashItem: albumTrash } = buildAlbumTrashItem(sampleAlbum, [], 'u1');

  const restored = computeRestoreTrashState({
    item: photoTrash,
    projects: [sampleProject],
    albums: [],
    photos: [],
    trashItems: [photoTrash, albumTrash],
    ownerId: 'u1',
  });

  assert.equal(restored.nextAlbums.length, 1);
  assert.equal(restored.nextAlbums[0].id, 'alb_1');
  assert.equal(restored.nextPhotos.length, 1);
  assert.equal(restored.restoredParentAlbum?.id, 'alb_1');
  assert.deepEqual(restored.alsoDeleteTrashIds, [albumTrash.id]);
  assert.equal(restored.nextTrash.length, 0);
});

test('deleting and restoring a project preserves team members and community focal leaders', () => {
  const projTrash = buildProjectTrashItem(sampleProject, 'u1');
  assert.equal(projTrash.kind, 'project');
  assert.match(projTrash.subtitle, /Mr\. Monyrath/);

  const restored = computeRestoreTrashState({
    item: projTrash,
    projects: [],
    albums: [sampleAlbum],
    photos: samplePhotos,
    trashItems: [projTrash],
    ownerId: 'u1',
  });

  assert.equal(restored.nextProjects.length, 1);
  assert.equal(restored.nextProjects[0].teamMembers?.length, 1);
  assert.equal(restored.nextProjects[0].communityFocalPeople?.length, 1);
  assert.equal(restored.nextTrash.length, 0);
});
