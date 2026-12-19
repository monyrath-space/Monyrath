import type {
  AlbumPhoto,
  EventAlbum,
  NgoProject,
  TrashItem,
} from '../types';
import { generateSafeId } from './reportLogic';

export function buildAlbumTrashItem(
  album: EventAlbum,
  allPhotos: AlbumPhoto[],
  ownerId: string
): { trashItem: TrashItem; childPhotos: AlbumPhoto[] } {
  const childPhotos = allPhotos.filter((p) => p.albumId === album.id);
  const trashItem: TrashItem = {
    id: generateSafeId('trs'),
    ownerId: ownerId || album.ownerId || 'local',
    kind: 'album',
    title: album.title,
    subtitle: `${album.eventDate} · ${album.place} · ${album.program}`,
    deletedAt: new Date().toISOString(),
    album,
    photos: childPhotos,
  };
  return { trashItem, childPhotos };
}

export function buildPhotoTrashItem(
  photo: AlbumPhoto,
  albums: EventAlbum[],
  allPhotos: AlbumPhoto[],
  ownerId: string
): {
  trashItem: TrashItem;
  nextAlbums: EventAlbum[];
  nextPhotos: AlbumPhoto[];
  patchedParentAlbum?: EventAlbum;
} {
  const nextPhotos = allPhotos.filter((p) => p.id !== photo.id);
  const remainingInParent = nextPhotos.filter((p) => p.albumId === photo.albumId);
  const parentAlbum = albums.find((a) => a.id === photo.albumId);
  let patchedParentAlbum: EventAlbum | undefined;
  let nextAlbums = albums;

  if (parentAlbum) {
    const nextCover =
      parentAlbum.coverPhotoUrl === photo.imageUrl
        ? remainingInParent[0]?.imageUrl ?? ''
        : parentAlbum.coverPhotoUrl;
    patchedParentAlbum = {
      ...parentAlbum,
      photoCount: remainingInParent.length,
      coverPhotoUrl: nextCover,
    };
    nextAlbums = albums.map((a) =>
      a.id === parentAlbum.id ? patchedParentAlbum! : a
    );
  }

  const trashItem: TrashItem = {
    id: generateSafeId('trs'),
    ownerId: ownerId || photo.ownerId || 'local',
    kind: 'photo',
    title: photo.caption || photo.fileName,
    subtitle: parentAlbum
      ? `From album "${parentAlbum.title}" · ${photo.takenDate}`
      : photo.takenDate,
    deletedAt: new Date().toISOString(),
    photo,
    parentAlbumTitle: parentAlbum?.title,
  };

  return { trashItem, nextAlbums, nextPhotos, patchedParentAlbum };
}

export function buildProjectTrashItem(
  project: NgoProject,
  ownerId: string
): TrashItem {
  return {
    id: generateSafeId('trs'),
    ownerId: ownerId || project.ownerId || 'local',
    kind: 'project',
    title: project.name,
    subtitle: [
      project.code,
      project.lead ? `Coordinator: ${project.lead}` : '',
      project.location,
    ]
      .filter(Boolean)
      .join(' · '),
    deletedAt: new Date().toISOString(),
    project,
  };
}

export function computeRestoreTrashState(input: {
  item: TrashItem;
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  trashItems: TrashItem[];
  ownerId: string;
  fallbackLocation?: string;
}): {
  nextProjects: NgoProject[];
  nextAlbums: EventAlbum[];
  nextPhotos: AlbumPhoto[];
  nextTrash: TrashItem[];
  patchedParentAlbum?: EventAlbum;
  restoredParentAlbum?: EventAlbum;
  alsoDeleteTrashIds: string[];
} {
  const {
    item,
    projects,
    albums,
    photos,
    trashItems,
    ownerId,
    fallbackLocation = 'Field Location',
  } = input;

  let nextProjects = projects;
  let nextAlbums = albums;
  let nextPhotos = photos;
  let nextTrash = trashItems.filter((t) => t.id !== item.id);
  let patchedParentAlbum: EventAlbum | undefined;
  let restoredParentAlbum: EventAlbum | undefined;
  const alsoDeleteTrashIds: string[] = [];

  if (item.kind === 'album' && item.album) {
    const albumToRestore = item.album;
    const photosToRestore = item.photos ?? [];
    nextAlbums = [
      albumToRestore,
      ...albums.filter((a) => a.id !== albumToRestore.id),
    ];
    const restoredPhotoIds = new Set(photosToRestore.map((p) => p.id));
    nextPhotos = [
      ...photosToRestore,
      ...photos.filter((p) => !restoredPhotoIds.has(p.id)),
    ];
  } else if (item.kind === 'photo' && item.photo) {
    const photoToRestore = item.photo;
    const existingParent = albums.find((a) => a.id === photoToRestore.albumId);

    if (existingParent) {
      const siblingCount = photos.filter(
        (p) => p.albumId === existingParent.id && p.id !== photoToRestore.id
      ).length;
      patchedParentAlbum = {
        ...existingParent,
        photoCount: siblingCount + 1,
        coverPhotoUrl: existingParent.coverPhotoUrl || photoToRestore.imageUrl,
      };
      nextAlbums = albums.map((a) =>
        a.id === existingParent.id ? patchedParentAlbum! : a
      );
    } else {
      const trashedParentEntry = trashItems.find(
        (t) => t.kind === 'album' && t.album?.id === photoToRestore.albumId
      );
      if (trashedParentEntry?.album) {
        restoredParentAlbum = {
          ...trashedParentEntry.album,
          photoCount: 1,
          coverPhotoUrl:
            trashedParentEntry.album.coverPhotoUrl || photoToRestore.imageUrl,
        };
        alsoDeleteTrashIds.push(trashedParentEntry.id);
        nextTrash = nextTrash.filter((t) => t.id !== trashedParentEntry.id);
      } else {
        restoredParentAlbum = {
          id: photoToRestore.albumId,
          ownerId: ownerId || photoToRestore.ownerId || 'local',
          title: item.parentAlbumTitle || 'Restored Field Event',
          description: 'Restored parent event album for recovered photo.',
          eventDate: photoToRestore.takenDate || new Date().toISOString().slice(0, 10),
          place: photoToRestore.place || fallbackLocation,
          program: projects[0]?.name || 'General Initiative',
          beneficiariesCount: 0,
          returningParticipants: 0,
          driveFolderId: '',
          photoCount: 1,
          coverPhotoUrl: photoToRestore.imageUrl,
        };
      }
      nextAlbums = [restoredParentAlbum, ...albums];
    }

    nextPhotos = [
      photoToRestore,
      ...photos.filter((p) => p.id !== photoToRestore.id),
    ];
  } else if (item.kind === 'project' && item.project) {
    const projectToRestore = item.project;
    nextProjects = [
      ...projects.filter((p) => p.id !== projectToRestore.id),
      projectToRestore,
    ];
  }

  return {
    nextProjects,
    nextAlbums,
    nextPhotos,
    nextTrash,
    patchedParentAlbum,
    restoredParentAlbum,
    alsoDeleteTrashIds,
  };
}
