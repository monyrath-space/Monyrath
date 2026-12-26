import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type Query,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AnnualProjectTarget,
  AnnualTargetStatus,
  ActivityAction,
  ActivityEvent,
  ActivitySource,
  ActivityTargetType,
  AlbumPhoto,
  CommunityFocalPerson,
  EventAlbum,
  FocalPersonStatus,
  NgoPage,
  NgoProject,
  ProjectStatus,
  ProjectTeamMember,
  TrashItem,
  TrashItemKind,
} from '../types';
import {
  normalizeCoverImageUrls,
  normalizeFollowUpStatus,
  sanitizeProfilePhotoUrl,
} from '../utils/reportLogic';

export interface ViewerAccessRequest {
  userId: string;
  email: string;
  displayName: string;
}

export interface ViewerAccessConfig {
  allowedEmails: string[];
}

const VALID_ANNUAL_TARGET_STATUSES = new Set<AnnualTargetStatus>(['Approved', 'Draft']);

function sanitizeAnnualTargets(rawTargets: unknown): AnnualProjectTarget[] {
  if (!Array.isArray(rawTargets)) return [];
  const byProjectYear = new Map<string, AnnualProjectTarget>();
  for (const raw of rawTargets) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;
    const projectId = String(item.projectId ?? '').trim().slice(0, 128);
    const reportingYear = String(item.reportingYear ?? '').trim();
    if (!projectId || !/^(20\d{2}|21\d{2})$/.test(reportingYear)) continue;
    const status = String(item.status ?? 'Approved') as AnnualTargetStatus;
    const target: AnnualProjectTarget = {
      id: String(item.id ?? `${projectId}-${reportingYear}`).slice(0, 128),
      projectId,
      reportingYear,
      targetBeneficiaries: Math.max(0, Math.round(Number(item.targetBeneficiaries ?? 0) || 0)),
      status: VALID_ANNUAL_TARGET_STATUSES.has(status) ? status : 'Approved',
      notes: String(item.notes ?? '').trim().slice(0, 600),
      updatedBy: String(item.updatedBy ?? '').trim().toLowerCase().slice(0, 320),
      updatedAtIso: String(item.updatedAtIso ?? '').trim().slice(0, 64),
    };
    byProjectYear.set(`${projectId}\u0001${reportingYear}`, target);
  }
  return Array.from(byProjectYear.values()).sort(
    (a, b) => b.reportingYear.localeCompare(a.reportingYear) || a.projectId.localeCompare(b.projectId)
  );
}

function normalizeViewerEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isFirestorePermissionDeniedError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /permission[-_\s]?denied|missing or insufficient permissions/i.test(message);
}

export function isFirestoreQuotaError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /resource[-_\s]?exhausted|quota exceeded/i.test(message);
}

/** Check connectivity using the page document, without downloading its collections. */
export async function checkPageAvailable(pageId: string): Promise<boolean> {
  const snapshot = await getDocFromServer(doc(db, 'pages', pageId));
  return snapshot.exists();
}

function isFirestoreUnavailableOrOfflineError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /unavailable|offline|failed to get document because the client is offline/i.test(message);
}

async function readDocFresh(
  ref: DocumentReference<DocumentData>,
  preferServer: boolean
) {
  if (!preferServer) return getDoc(ref);
  try {
    return await getDocFromServer(ref);
  } catch (err) {
    if (isFirestorePermissionDeniedError(err) || !isFirestoreUnavailableOrOfflineError(err)) {
      throw err;
    }
    return getDoc(ref);
  }
}

async function readCollectionFresh(
  q: Query<DocumentData>,
  preferServer: boolean
) {
  if (!preferServer) return getDocs(q);
  try {
    return await getDocsFromServer(q);
  } catch (err) {
    if (isFirestorePermissionDeniedError(err) || !isFirestoreUnavailableOrOfflineError(err)) {
      throw err;
    }
    return getDocs(q);
  }
}

export async function getShareLinkInfo(
  shareId: string,
  options?: { preferServer?: boolean }
): Promise<{
  pageId: string;
  active: boolean;
} | null> {
  const sharePath = `shareLinks/${shareId}`;
  try {
    const shareSnap = await readDocFresh(
      doc(db, 'shareLinks', shareId),
      Boolean(options?.preferServer)
    );
    if (!shareSnap.exists()) return null;
    const shareData = shareSnap.data() as { pageId?: string; active?: boolean };
    if (!shareData.pageId) return null;
    return { pageId: shareData.pageId, active: Boolean(shareData.active) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, sharePath);
  }
}

export async function loadSharedPageByShareId(shareId: string): Promise<{
  page: NgoPage;
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
} | null> {
  const sharePath = `shareLinks/${shareId}`;
  try {
    const shareData = await getShareLinkInfo(shareId);
    if (!shareData?.active) return null;

    return await loadPageBundle(shareData.pageId);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, sharePath);
  }
}

export async function ensureViewerAccessConfig(pageId: string): Promise<ViewerAccessConfig> {
  const path = `pages/${pageId}/accessControl/config`;
  try {
    const ref = doc(db, 'pages', pageId, 'accessControl', 'config');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { allowedEmails: [], updatedAt: serverTimestamp() });
      return { allowedEmails: [] };
    }
    const data = snap.data();
    return {
      allowedEmails: Array.isArray(data.allowedEmails)
        ? data.allowedEmails.map((email) => String(email).toLowerCase())
        : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addViewerEmail(pageId: string, email: string): Promise<void> {
  const normalizedEmail = normalizeViewerEmail(email);
  const path = `pages/${pageId}/accessControl/config`;
  try {
    await setDoc(
      doc(db, 'pages', pageId, 'accessControl', 'config'),
      { allowedEmails: arrayUnion(normalizedEmail), updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeViewerEmail(pageId: string, email: string): Promise<void> {
  const normalizedEmail = normalizeViewerEmail(email);
  const path = `pages/${pageId}/accessControl/config`;
  try {
    await updateDoc(doc(db, 'pages', pageId, 'accessControl', 'config'), {
      allowedEmails: arrayRemove(normalizedEmail),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listViewerAccessRequests(pageId: string): Promise<ViewerAccessRequest[]> {
  const path = `pages/${pageId}/accessRequests`;
  try {
    const snapshot = await getDocs(
      query(collection(db, 'pages', pageId, 'accessRequests'), orderBy('requestedAt', 'desc'), limit(200))
    );
    return snapshot.docs.map((requestDoc) => {
      const data = requestDoc.data();
      return {
        userId: requestDoc.id,
        email: String(data.email ?? ''),
        displayName: String(data.displayName ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function requestViewerAccess(input: {
  pageId: string;
  userId: string;
  email: string;
  displayName: string;
}): Promise<void> {
  const path = `pages/${input.pageId}/accessRequests/${input.userId}`;
  try {
    await setDoc(doc(db, 'pages', input.pageId, 'accessRequests', input.userId), {
      userId: input.userId,
      email: normalizeViewerEmail(input.email),
      displayName: input.displayName.slice(0, 120),
      requestedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function hasViewerAccessRequest(pageId: string, userId: string): Promise<boolean> {
  const path = `pages/${pageId}/accessRequests/${userId}`;
  try {
    const snapshot = await getDoc(doc(db, 'pages', pageId, 'accessRequests', userId));
    return snapshot.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function approveViewerAccessRequest(pageId: string, request: ViewerAccessRequest): Promise<void> {
  const path = `pages/${pageId}/accessRequests/${request.userId}`;
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'pages', pageId, 'accessControl', 'config'),
      { allowedEmails: arrayUnion(normalizeViewerEmail(request.email)), updatedAt: serverTimestamp() },
      { merge: true }
    );
    batch.delete(doc(db, 'pages', pageId, 'accessRequests', request.userId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteViewerAccessRequest(pageId: string, userId: string): Promise<void> {
  const path = `pages/${pageId}/accessRequests/${userId}`;
  try {
    await deleteDoc(doc(db, 'pages', pageId, 'accessRequests', userId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadPageBundle(
  pageId: string,
  options?: { preferServer?: boolean }
): Promise<{
  page: NgoPage;
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
} | null> {
  const pagePath = `pages/${pageId}`;
  const preferServer = Boolean(options?.preferServer);
  try {
    const pageSnap = await readDocFresh(doc(db, 'pages', pageId), preferServer);
    if (!pageSnap.exists()) return null;
    const d = pageSnap.data() as Record<string, unknown>;
    const primaryCoverUrl = String(d.coverImageUrl ?? '');
    const coverImageUrls = normalizeCoverImageUrls(d.coverImageUrls, primaryCoverUrl);
    const page: NgoPage = {
      id: pageSnap.id,
      ownerId: String(d.ownerId),
      name: String(d.name),
      tagline: String(d.tagline ?? ''),
      mission: String(d.mission ?? ''),
      headquarters: String(d.headquarters ?? ''),
      coverImageUrl: coverImageUrls[0] ?? primaryCoverUrl,
      coverImageUrls,
      logoUrl: String(d.logoUrl ?? ''),
      driveRootFolderId: String(d.driveRootFolderId ?? ''),
      spreadsheetId: String(d.spreadsheetId ?? ''),
      spreadsheetTitle: String(d.spreadsheetTitle ?? ''),
      mapLayoutJson: String(d.mapLayoutJson ?? ''),
      shareId: String(d.shareId),
      isPublicShared: Boolean(d.isPublicShared),
      reportingNote: String(d.reportingNote ?? ''),
      annualTargets: sanitizeAnnualTargets(d.annualTargets),
    };

    const [projectsSnap, albumsSnap, photosSnap] = await Promise.all([
      readCollectionFresh(
        query(collection(db, 'pages', pageId, 'projects'), limit(500)),
        preferServer
      ),
      readCollectionFresh(
        query(collection(db, 'pages', pageId, 'albums'), orderBy('eventDate', 'desc'), limit(1000)),
        preferServer
      ),
      readCollectionFresh(
        query(collection(db, 'pages', pageId, 'photos'), limit(5000)),
        preferServer
      ),
    ]);

    const projects: NgoProject[] = projectsSnap.docs.map((docSnap) => {
      const p = docSnap.data();
      const rawTeam = Array.isArray(p.teamMembers) ? p.teamMembers : [];
      const rawFocal = Array.isArray(p.communityFocalPeople) ? p.communityFocalPeople : [];
      const teamMembers: ProjectTeamMember[] = rawTeam
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item, idx): ProjectTeamMember => ({
          id: String(item.id || `tm_${docSnap.id}_${idx}`),
          name: String(item.name ?? '').trim(),
          role: String(item.role ?? '').trim(),
          area: String(item.area ?? '').trim(),
          focusNote: String(item.focusNote ?? '').trim(),
          photoUrl: sanitizeProfilePhotoUrl(item.photoUrl as string | undefined),
        }))
        .filter((item) => item.name.length > 0);
      const validFocalStatuses = new Set<FocalPersonStatus>([
        'Active Mentor',
        'In Training',
        'Handover Complete',
      ]);
      const communityFocalPeople: CommunityFocalPerson[] = rawFocal
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item, idx): CommunityFocalPerson => {
          const st = String(item.status ?? 'Active Mentor') as FocalPersonStatus;
          return {
            id: String(item.id || `fp_${docSnap.id}_${idx}`),
            name: String(item.name ?? '').trim(),
            role: String(item.role ?? '').trim(),
            community: String(item.community ?? '').trim(),
            mentorshipFocus: String(item.mentorshipFocus ?? '').trim(),
            status: validFocalStatuses.has(st) ? st : 'Active Mentor',
            photoUrl: sanitizeProfilePhotoUrl(item.photoUrl as string | undefined),
          };
        })
        .filter((item) => item.name.length > 0);

      return {
        id: docSnap.id,
        ownerId: String(p.ownerId),
        name: String(p.name),
        code: String(p.code ?? ''),
        lead: String(p.lead ?? ''),
        coordinatorRole: String(p.coordinatorRole ?? ''),
        coordinatorNote: String(p.coordinatorNote ?? ''),
        coordinatorPhotoUrl: sanitizeProfilePhotoUrl(p.coordinatorPhotoUrl as string | undefined),
        location: String(p.location ?? ''),
        status: (p.status as ProjectStatus) || 'Active',
        targetBeneficiaries: Number(p.targetBeneficiaries ?? 0),
        plannedBudgetUsd: Number(p.plannedBudgetUsd ?? 0),
        securedFundingUsd: Number(p.securedFundingUsd ?? 0),
        donorName: String(p.donorName ?? ''),
        description: String(p.description ?? ''),
        focalRaisingApproach: String(p.focalRaisingApproach ?? ''),
        teamMembers,
        communityFocalPeople,
      };
    });

    const albums: EventAlbum[] = albumsSnap.docs.map((docSnap) => {
      const a = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(a.ownerId),
        title: String(a.title),
        description: String(a.description),
        eventDate: String(a.eventDate),
        place: String(a.place),
        program: String(a.program),
        beneficiariesCount: Number(a.beneficiariesCount ?? 0),
        returningParticipants: Number(a.returningParticipants ?? 0),
        femaleCount: Number(a.femaleCount ?? 0),
        maleCount: Number(a.maleCount ?? 0),
        childrenCount: Number(a.childrenCount ?? 0),
        youthCount: Number(a.youthCount ?? 0),
        pwdCount: Number(a.pwdCount ?? 0),
        amountSpentUsd: Number(a.amountSpentUsd ?? 0),
        donorSource: String(a.donorSource ?? ''),
        followUpStatus: normalizeFollowUpStatus(a.followUpStatus as string | undefined),
        outcomeObserved: String(a.outcomeObserved ?? ''),
        driveFolderId: String(a.driveFolderId ?? ''),
        photoCount: Number(a.photoCount ?? 0),
        coverPhotoUrl: String(a.coverPhotoUrl ?? ''),
        submittedBy: String(a.submittedBy ?? ''),
      };
    });

    const photos: AlbumPhoto[] = photosSnap.docs.map((docSnap) => {
      const p = docSnap.data();
      return {
        id: docSnap.id,
        ownerId: String(p.ownerId),
        albumId: String(p.albumId),
        caption: String(p.caption ?? ''),
        takenDate: String(p.takenDate),
        place: String(p.place ?? ''),
        imageUrl: String(p.imageUrl),
        driveFileId: String(p.driveFileId ?? ''),
        driveWebViewLink: String(p.driveWebViewLink ?? ''),
        fileName: String(p.fileName),
        mimeType: String(p.mimeType ?? 'image/jpeg'),
        isSharedPublic: Boolean(p.isSharedPublic),
        contentHash: String(p.contentHash ?? ''),
        submittedBy: String(p.submittedBy ?? ''),
      };
    });

    return { page, projects, albums, photos };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, pagePath);
  }
}

export async function saveNgoPageDoc(page: NgoPage, isNew: boolean): Promise<void> {
  const path = `pages/${page.id}`;
  try {
    const coverImageUrls = normalizeCoverImageUrls(page.coverImageUrls, page.coverImageUrl);
    const annualTargets = sanitizeAnnualTargets(page.annualTargets);
    const payload = {
      name: page.name.slice(0, 120),
      tagline: page.tagline.slice(0, 220),
      mission: page.mission.slice(0, 1200),
      headquarters: page.headquarters.slice(0, 160),
      coverImageUrl: (coverImageUrls[0] ?? page.coverImageUrl).slice(0, 1000),
      coverImageUrls,
      logoUrl: (page.logoUrl ?? '').slice(0, 1000),
      driveRootFolderId: page.driveRootFolderId.slice(0, 200),
      spreadsheetId: (page.spreadsheetId ?? '').slice(0, 200),
      spreadsheetTitle: (page.spreadsheetTitle ?? '').slice(0, 200),
      mapLayoutJson: (page.mapLayoutJson ?? '').slice(0, 120000),
      shareId: page.shareId,
      isPublicShared: page.isPublicShared,
      reportingNote: (page.reportingNote ?? '').slice(0, 600),
      annualTargets,
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(doc(db, 'pages', page.id), {
        ownerId: page.ownerId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'pages', page.id), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveProjectDoc(
  pageId: string,
  project: NgoProject,
  isNew: boolean
): Promise<void> {
  const path = `pages/${pageId}/projects/${project.id}`;
  try {
    const safeTeam = (project.teamMembers ?? [])
      .filter((m) => m.name.trim().length > 0)
      .slice(0, 60)
      .map((m) => ({
        id: m.id.slice(0, 80),
        name: m.name.trim().slice(0, 120),
        role: m.role.trim().slice(0, 120),
        area: m.area.trim().slice(0, 160),
        focusNote: (m.focusNote ?? '').trim().slice(0, 240),
        photoUrl: sanitizeProfilePhotoUrl(m.photoUrl),
      }));
    const safeFocal = (project.communityFocalPeople ?? [])
      .filter((f) => f.name.trim().length > 0)
      .slice(0, 100)
      .map((f) => ({
        id: f.id.slice(0, 80),
        name: f.name.trim().slice(0, 120),
        role: f.role.trim().slice(0, 120),
        community: f.community.trim().slice(0, 180),
        mentorshipFocus: f.mentorshipFocus.trim().slice(0, 240),
        status: f.status,
        photoUrl: sanitizeProfilePhotoUrl(f.photoUrl),
      }));
    const payload = {
      name: project.name.slice(0, 120),
      code: project.code.slice(0, 32),
      lead: project.lead.slice(0, 120),
      coordinatorRole: (project.coordinatorRole ?? '').slice(0, 120),
      coordinatorNote: (project.coordinatorNote ?? '').slice(0, 500),
      coordinatorPhotoUrl: sanitizeProfilePhotoUrl(project.coordinatorPhotoUrl),
      location: project.location.slice(0, 180),
      status: project.status,
      targetBeneficiaries: Math.max(0, Math.round(project.targetBeneficiaries || 0)),
      plannedBudgetUsd: Math.max(0, Math.round((project.plannedBudgetUsd || 0) * 100) / 100),
      securedFundingUsd: Math.max(0, Math.round((project.securedFundingUsd || 0) * 100) / 100),
      donorName: (project.donorName ?? '').trim().slice(0, 240),
      description: project.description.slice(0, 1000),
      focalRaisingApproach: (project.focalRaisingApproach ?? '').slice(0, 1500),
      teamMembers: safeTeam,
      communityFocalPeople: safeFocal,
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(doc(db, 'pages', pageId, 'projects', project.id), {
        ownerId: project.ownerId,
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'pages', pageId, 'projects', project.id), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function upsertProjectDoc(pageId: string, project: NgoProject): Promise<void> {
  const path = `pages/${pageId}/projects/${project.id}`;
  try {
    const snap = await getDoc(doc(db, 'pages', pageId, 'projects', project.id));
    await saveProjectDoc(pageId, project, !snap.exists());
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProjectDoc(pageId: string, projectId: string): Promise<void> {
  const path = `pages/${pageId}/projects/${projectId}`;
  try {
    await deleteDoc(doc(db, 'pages', pageId, 'projects', projectId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncShareLinkDoc(
  ownerId: string,
  pageId: string,
  shareId: string,
  active: boolean
): Promise<void> {
  const path = `shareLinks/${shareId}`;
  try {
    const existing = await getDoc(doc(db, 'shareLinks', shareId));
    if (existing.exists()) {
      await updateDoc(doc(db, 'shareLinks', shareId), {
        active,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'shareLinks', shareId), {
        ownerId,
        pageId,
        active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveAlbumDoc(
  pageId: string,
  album: EventAlbum,
  isNew: boolean
): Promise<void> {
  const path = `pages/${pageId}/albums/${album.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'pages', pageId, 'albums', album.id), {
        ownerId: album.ownerId,
        submittedBy: (album.submittedBy ?? '').slice(0, 320).toLowerCase(),
        title: album.title.slice(0, 160),
        description: album.description.slice(0, 2500),
        eventDate: album.eventDate,
        place: album.place.slice(0, 180),
        program: album.program.slice(0, 120),
        beneficiariesCount: Math.max(0, Math.round(album.beneficiariesCount || 0)),
        returningParticipants: Math.max(0, Math.round(album.returningParticipants || 0)),
        femaleCount: Math.max(0, Math.round(album.femaleCount || 0)),
        maleCount: Math.max(0, Math.round(album.maleCount || 0)),
        childrenCount: Math.max(0, Math.round(album.childrenCount || 0)),
        youthCount: Math.max(0, Math.round(album.youthCount || 0)),
        pwdCount: Math.max(0, Math.round(album.pwdCount || 0)),
        amountSpentUsd: Math.max(0, Math.round((album.amountSpentUsd || 0) * 100) / 100),
        donorSource: (album.donorSource ?? '').trim().slice(0, 160),
        followUpStatus: normalizeFollowUpStatus(album.followUpStatus),
        outcomeObserved: (album.outcomeObserved ?? '').trim().slice(0, 1500),
        driveFolderId: album.driveFolderId.slice(0, 200),
        photoCount: Math.max(0, Math.round(album.photoCount || 0)),
        coverPhotoUrl: album.coverPhotoUrl.slice(0, 1000),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'pages', pageId, 'albums', album.id), {
        submittedBy: (album.submittedBy ?? '').slice(0, 320).toLowerCase(),
        title: album.title.slice(0, 160),
        description: album.description.slice(0, 2500),
        eventDate: album.eventDate,
        place: album.place.slice(0, 180),
        program: album.program.slice(0, 120),
        beneficiariesCount: Math.max(0, Math.round(album.beneficiariesCount || 0)),
        returningParticipants: Math.max(0, Math.round(album.returningParticipants || 0)),
        femaleCount: Math.max(0, Math.round(album.femaleCount || 0)),
        maleCount: Math.max(0, Math.round(album.maleCount || 0)),
        childrenCount: Math.max(0, Math.round(album.childrenCount || 0)),
        youthCount: Math.max(0, Math.round(album.youthCount || 0)),
        pwdCount: Math.max(0, Math.round(album.pwdCount || 0)),
        amountSpentUsd: Math.max(0, Math.round((album.amountSpentUsd || 0) * 100) / 100),
        donorSource: (album.donorSource ?? '').trim().slice(0, 160),
        followUpStatus: normalizeFollowUpStatus(album.followUpStatus),
        outcomeObserved: (album.outcomeObserved ?? '').trim().slice(0, 1500),
        driveFolderId: album.driveFolderId.slice(0, 200),
        photoCount: Math.max(0, Math.round(album.photoCount || 0)),
        coverPhotoUrl: album.coverPhotoUrl.slice(0, 1000),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function upsertAlbumDoc(pageId: string, album: EventAlbum): Promise<void> {
  const path = `pages/${pageId}/albums/${album.id}`;
  try {
    const snap = await getDoc(doc(db, 'pages', pageId, 'albums', album.id));
    await saveAlbumDoc(pageId, album, !snap.exists());
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAlbumAndPhotosDocs(
  pageId: string,
  albumId: string,
  photoIds: string[]
): Promise<void> {
  const path = `pages/${pageId}/albums/${albumId}`;
  try {
    const batch = writeBatch(db);
    for (const pid of photoIds) {
      batch.delete(doc(db, 'pages', pageId, 'photos', pid));
    }
    batch.delete(doc(db, 'pages', pageId, 'albums', albumId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePhotoDoc(
  pageId: string,
  photo: AlbumPhoto,
  isNew: boolean
): Promise<void> {
  const path = `pages/${pageId}/photos/${photo.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, 'pages', pageId, 'photos', photo.id), {
        ownerId: photo.ownerId,
        submittedBy: (photo.submittedBy ?? '').slice(0, 320).toLowerCase(),
        albumId: photo.albumId,
        caption: photo.caption.slice(0, 500),
        takenDate: photo.takenDate,
        place: photo.place.slice(0, 180),
        imageUrl: photo.imageUrl.slice(0, 1500),
        driveFileId: photo.driveFileId.slice(0, 200),
        driveWebViewLink: photo.driveWebViewLink.slice(0, 1000),
        fileName: photo.fileName.slice(0, 240),
        mimeType: photo.mimeType.slice(0, 100),
        isSharedPublic: photo.isSharedPublic,
        contentHash: (photo.contentHash ?? '').slice(0, 64),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'pages', pageId, 'photos', photo.id), {
        submittedBy: (photo.submittedBy ?? '').slice(0, 320).toLowerCase(),
        albumId: photo.albumId,
        caption: photo.caption.slice(0, 500),
        takenDate: photo.takenDate,
        place: photo.place.slice(0, 180),
        imageUrl: photo.imageUrl.slice(0, 1500),
        driveFileId: photo.driveFileId.slice(0, 200),
        driveWebViewLink: photo.driveWebViewLink.slice(0, 1000),
        fileName: photo.fileName.slice(0, 240),
        mimeType: photo.mimeType.slice(0, 100),
        isSharedPublic: photo.isSharedPublic,
        contentHash: (photo.contentHash ?? '').slice(0, 64),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function upsertPhotoDoc(pageId: string, photo: AlbumPhoto): Promise<void> {
  const path = `pages/${pageId}/photos/${photo.id}`;
  try {
    const snap = await getDoc(doc(db, 'pages', pageId, 'photos', photo.id));
    await savePhotoDoc(pageId, photo, !snap.exists());
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePhotoDoc(pageId: string, photoId: string): Promise<void> {
  const path = `pages/${pageId}/photos/${photoId}`;
  try {
    await deleteDoc(doc(db, 'pages', pageId, 'photos', photoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

function sanitizeProjectForStorage(project: NgoProject) {
  const safeTeam = (project.teamMembers ?? [])
    .filter((m) => m.name.trim().length > 0)
    .slice(0, 60)
    .map((m) => ({
      id: m.id.slice(0, 80),
      name: m.name.trim().slice(0, 120),
      role: m.role.trim().slice(0, 120),
      area: m.area.trim().slice(0, 160),
      focusNote: (m.focusNote ?? '').trim().slice(0, 240),
      photoUrl: sanitizeProfilePhotoUrl(m.photoUrl),
    }));
  const safeFocal = (project.communityFocalPeople ?? [])
    .filter((f) => f.name.trim().length > 0)
    .slice(0, 100)
    .map((f) => ({
      id: f.id.slice(0, 80),
      name: f.name.trim().slice(0, 120),
      role: f.role.trim().slice(0, 120),
      community: f.community.trim().slice(0, 180),
      mentorshipFocus: f.mentorshipFocus.trim().slice(0, 240),
      status: f.status,
      photoUrl: sanitizeProfilePhotoUrl(f.photoUrl),
    }));
  return {
    id: project.id.slice(0, 128),
    ownerId: project.ownerId,
    name: project.name.slice(0, 120),
    code: project.code.slice(0, 32),
    lead: project.lead.slice(0, 120),
    coordinatorRole: (project.coordinatorRole ?? '').slice(0, 120),
    coordinatorNote: (project.coordinatorNote ?? '').slice(0, 500),
    coordinatorPhotoUrl: sanitizeProfilePhotoUrl(project.coordinatorPhotoUrl),
    location: project.location.slice(0, 180),
    status: project.status,
    targetBeneficiaries: Math.max(0, Math.round(project.targetBeneficiaries || 0)),
    plannedBudgetUsd: Math.max(0, Math.round((project.plannedBudgetUsd || 0) * 100) / 100),
    securedFundingUsd: Math.max(0, Math.round((project.securedFundingUsd || 0) * 100) / 100),
    donorName: (project.donorName ?? '').trim().slice(0, 240),
    description: project.description.slice(0, 1000),
    focalRaisingApproach: (project.focalRaisingApproach ?? '').slice(0, 1500),
    teamMembers: safeTeam,
    communityFocalPeople: safeFocal,
  };
}

function sanitizeAlbumForStorage(album: EventAlbum) {
  return {
    id: album.id.slice(0, 128),
    ownerId: album.ownerId,
    submittedBy: (album.submittedBy ?? '').slice(0, 320).toLowerCase(),
    title: album.title.slice(0, 160),
    description: album.description.slice(0, 2500),
    eventDate: album.eventDate,
    place: album.place.slice(0, 180),
    program: album.program.slice(0, 120),
    beneficiariesCount: Math.max(0, Math.round(album.beneficiariesCount || 0)),
    returningParticipants: Math.max(0, Math.round(album.returningParticipants || 0)),
    femaleCount: Math.max(0, Math.round(album.femaleCount || 0)),
    maleCount: Math.max(0, Math.round(album.maleCount || 0)),
    childrenCount: Math.max(0, Math.round(album.childrenCount || 0)),
    youthCount: Math.max(0, Math.round(album.youthCount || 0)),
    pwdCount: Math.max(0, Math.round(album.pwdCount || 0)),
    amountSpentUsd: Math.max(0, Math.round((album.amountSpentUsd || 0) * 100) / 100),
    donorSource: (album.donorSource ?? '').trim().slice(0, 160),
    followUpStatus: normalizeFollowUpStatus(album.followUpStatus),
    outcomeObserved: (album.outcomeObserved ?? '').trim().slice(0, 1500),
    driveFolderId: album.driveFolderId.slice(0, 200),
    photoCount: Math.max(0, Math.round(album.photoCount || 0)),
    coverPhotoUrl: album.coverPhotoUrl.slice(0, 1000),
  };
}

function sanitizePhotoForStorage(photo: AlbumPhoto) {
  return {
    id: photo.id.slice(0, 128),
    ownerId: photo.ownerId,
    submittedBy: (photo.submittedBy ?? '').slice(0, 320).toLowerCase(),
    albumId: photo.albumId.slice(0, 128),
    caption: photo.caption.slice(0, 500),
    takenDate: photo.takenDate,
    place: photo.place.slice(0, 180),
    imageUrl: photo.imageUrl.slice(0, 1500),
    driveFileId: photo.driveFileId.slice(0, 200),
    driveWebViewLink: photo.driveWebViewLink.slice(0, 1000),
    fileName: photo.fileName.slice(0, 240),
    mimeType: photo.mimeType.slice(0, 100),
    isSharedPublic: photo.isSharedPublic,
    contentHash: (photo.contentHash ?? '').slice(0, 64),
  };
}

function serializeTrashItem(item: TrashItem) {
  return {
    ownerId: item.ownerId,
    kind: item.kind,
    title: item.title.slice(0, 240),
    subtitle: item.subtitle.slice(0, 400),
    deletedAt: item.deletedAt.slice(0, 64),
    ...(item.album ? { album: sanitizeAlbumForStorage(item.album) } : {}),
    ...(item.photos
      ? { photos: item.photos.slice(0, 400).map((ph) => sanitizePhotoForStorage(ph)) }
      : {}),
    ...(item.photo ? { photo: sanitizePhotoForStorage(item.photo) } : {}),
    ...(item.parentAlbumTitle
      ? { parentAlbumTitle: item.parentAlbumTitle.slice(0, 200) }
      : {}),
    ...(item.project ? { project: sanitizeProjectForStorage(item.project) } : {}),
  };
}

export async function loadTrashItems(pageId: string): Promise<TrashItem[]> {
  const path = `pages/${pageId}/trash`;
  try {
    const snap = await getDocs(
      query(collection(db, 'pages', pageId, 'trash'), orderBy('deletedAt', 'desc'), limit(200))
    );
    const validKinds = new Set<TrashItemKind>(['album', 'photo', 'project']);
    return snap.docs
      .map((docSnap): TrashItem | null => {
        const d = docSnap.data();
        const kind = String(d.kind ?? '') as TrashItemKind;
        if (!validKinds.has(kind)) return null;
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId ?? ''),
          kind,
          title: String(d.title ?? 'Deleted Item'),
          subtitle: String(d.subtitle ?? ''),
          deletedAt: String(d.deletedAt ?? ''),
          album: d.album ? (d.album as EventAlbum) : undefined,
          photos: Array.isArray(d.photos) ? (d.photos as AlbumPhoto[]) : undefined,
          photo: d.photo ? (d.photo as AlbumPhoto) : undefined,
          parentAlbumTitle: d.parentAlbumTitle ? String(d.parentAlbumTitle) : undefined,
          project: d.project ? (d.project as NgoProject) : undefined,
        };
      })
      .filter((item): item is TrashItem => item !== null);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function moveAlbumToTrashDocs(
  pageId: string,
  trashItem: TrashItem,
  albumId: string,
  photoIds: string[]
): Promise<void> {
  const path = `pages/${pageId}/trash/${trashItem.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'pages', pageId, 'trash', trashItem.id), serializeTrashItem(trashItem));
    batch.delete(doc(db, 'pages', pageId, 'albums', albumId));
    for (const pid of photoIds.slice(0, 450)) {
      batch.delete(doc(db, 'pages', pageId, 'photos', pid));
    }
    await batch.commit();
    for (let i = 450; i < photoIds.length; i += 450) {
      const extraBatch = writeBatch(db);
      for (const pid of photoIds.slice(i, i + 450)) {
        extraBatch.delete(doc(db, 'pages', pageId, 'photos', pid));
      }
      await extraBatch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function movePhotoToTrashDocs(
  pageId: string,
  trashItem: TrashItem,
  photoId: string,
  patchedParentAlbum?: EventAlbum
): Promise<void> {
  const path = `pages/${pageId}/trash/${trashItem.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'pages', pageId, 'trash', trashItem.id), serializeTrashItem(trashItem));
    batch.delete(doc(db, 'pages', pageId, 'photos', photoId));
    if (patchedParentAlbum) {
      batch.update(doc(db, 'pages', pageId, 'albums', patchedParentAlbum.id), {
        photoCount: Math.max(0, Math.round(patchedParentAlbum.photoCount || 0)),
        coverPhotoUrl: patchedParentAlbum.coverPhotoUrl.slice(0, 1000),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function moveProjectToTrashDocs(
  pageId: string,
  trashItem: TrashItem,
  projectId: string
): Promise<void> {
  const path = `pages/${pageId}/trash/${trashItem.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'pages', pageId, 'trash', trashItem.id), serializeTrashItem(trashItem));
    batch.delete(doc(db, 'pages', pageId, 'projects', projectId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function restoreTrashItemDocs(
  pageId: string,
  trashItem: TrashItem,
  options?: {
    patchedParentAlbum?: EventAlbum;
    restoredParentAlbum?: EventAlbum;
    alsoDeleteTrashIds?: string[];
  }
): Promise<void> {
  const path = `pages/${pageId}/trash/${trashItem.id}`;
  try {
    const batch = writeBatch(db);
    if (trashItem.kind === 'album' && trashItem.album) {
      const alb = sanitizeAlbumForStorage(trashItem.album);
      batch.set(doc(db, 'pages', pageId, 'albums', alb.id), {
        ...alb,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const firstBatchPhotos = (trashItem.photos ?? []).slice(0, 440);
      for (const ph of firstBatchPhotos) {
        const cleanPh = sanitizePhotoForStorage(ph);
        batch.set(doc(db, 'pages', pageId, 'photos', cleanPh.id), {
          ...cleanPh,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else if (trashItem.kind === 'photo' && trashItem.photo) {
      const cleanPh = sanitizePhotoForStorage(trashItem.photo);
      batch.set(doc(db, 'pages', pageId, 'photos', cleanPh.id), {
        ...cleanPh,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (options?.restoredParentAlbum) {
        const cleanAlb = sanitizeAlbumForStorage(options.restoredParentAlbum);
        batch.set(doc(db, 'pages', pageId, 'albums', cleanAlb.id), {
          ...cleanAlb,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (options?.patchedParentAlbum) {
        batch.update(doc(db, 'pages', pageId, 'albums', options.patchedParentAlbum.id), {
          photoCount: Math.max(0, Math.round(options.patchedParentAlbum.photoCount || 0)),
          coverPhotoUrl: options.patchedParentAlbum.coverPhotoUrl.slice(0, 1000),
          updatedAt: serverTimestamp(),
        });
      }
    } else if (trashItem.kind === 'project' && trashItem.project) {
      const cleanPrj = sanitizeProjectForStorage(trashItem.project);
      batch.set(doc(db, 'pages', pageId, 'projects', cleanPrj.id), {
        ...cleanPrj,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.delete(doc(db, 'pages', pageId, 'trash', trashItem.id));
    for (const extraTrashId of options?.alsoDeleteTrashIds ?? []) {
      if (extraTrashId !== trashItem.id) {
        batch.delete(doc(db, 'pages', pageId, 'trash', extraTrashId));
      }
    }
    await batch.commit();

    if (trashItem.kind === 'album' && (trashItem.photos?.length ?? 0) > 440) {
      const remaining = trashItem.photos!.slice(440);
      for (let i = 0; i < remaining.length; i += 450) {
        const extraBatch = writeBatch(db);
        for (const ph of remaining.slice(i, i + 450)) {
          const cleanPh = sanitizePhotoForStorage(ph);
          extraBatch.set(doc(db, 'pages', pageId, 'photos', cleanPh.id), {
            ...cleanPh,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await extraBatch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTrashItemDoc(pageId: string, trashId: string): Promise<void> {
  const path = `pages/${pageId}/trash/${trashId}`;
  try {
    await deleteDoc(doc(db, 'pages', pageId, 'trash', trashId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearTrashItemsDocs(pageId: string, trashIds: string[]): Promise<void> {
  const path = `pages/${pageId}/trash`;
  try {
    for (let i = 0; i < trashIds.length; i += 450) {
      const batch = writeBatch(db);
      for (const tid of trashIds.slice(i, i + 450)) {
        batch.delete(doc(db, 'pages', pageId, 'trash', tid));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordActivityEvent(pageId: string, event: ActivityEvent): Promise<void> {
  const path = `pages/${pageId}/activityEvents/${event.id}`;
  try {
    await setDoc(doc(db, 'pages', pageId, 'activityEvents', event.id), {
      ownerId: pageId,
      action: event.action,
      targetType: event.targetType,
      targetId: event.targetId.slice(0, 128),
      targetTitle: event.targetTitle.slice(0, 240),
      actorId: event.actorId.slice(0, 128),
      actorEmail: event.actorEmail.trim().toLowerCase().slice(0, 320),
      actorName: event.actorName.trim().slice(0, 120) || 'Anonymous Visitor',
      visitorKey: event.visitorKey.slice(0, 160),
      sessionId: event.sessionId.slice(0, 80),
      source: event.source,
      occurredAt: event.occurredAt.slice(0, 64),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadActivityEvents(
  pageId: string,
  maxItems: number = 1000
): Promise<ActivityEvent[]> {
  const path = `pages/${pageId}/activityEvents`;
  try {
    const snap = await readCollectionFresh(
      query(
        collection(db, 'pages', pageId, 'activityEvents'),
        orderBy('occurredAt', 'desc'),
        limit(maxItems)
      ),
      true
    );
    const validActions = new Set<ActivityAction>(['view', 'download', 'print']);
    const validTargets = new Set<ActivityTargetType>([
      'archive',
      'album',
      'photo',
      'report',
      'summary',
    ]);
    const validSources = new Set<ActivitySource>(['owner', 'shared_link']);

    return snap.docs
      .map((docSnap): ActivityEvent | null => {
        const d = docSnap.data() as Record<string, unknown>;
        const action = String(d.action ?? '') as ActivityAction;
        const targetType = String(d.targetType ?? '') as ActivityTargetType;
        const source = String(d.source ?? 'owner') as ActivitySource;
        if (!validActions.has(action) || !validTargets.has(targetType)) return null;
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId ?? pageId),
          action,
          targetType,
          targetId: String(d.targetId ?? ''),
          targetTitle: String(d.targetTitle ?? 'Archive'),
          actorId: String(d.actorId ?? ''),
          actorEmail: String(d.actorEmail ?? ''),
          actorName: String(d.actorName ?? 'Anonymous Visitor'),
          visitorKey: String(d.visitorKey ?? docSnap.id),
          sessionId: String(d.sessionId ?? ''),
          source: validSources.has(source) ? source : 'owner',
          occurredAt: String(d.occurredAt ?? ''),
        };
      })
      .filter((item): item is ActivityEvent => item !== null);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function clearActivityEvents(pageId: string, eventIds: string[]): Promise<void> {
  const path = `pages/${pageId}/activityEvents`;
  try {
    for (let i = 0; i < eventIds.length; i += 450) {
      const batch = writeBatch(db);
      for (const eid of eventIds.slice(i, i + 450)) {
        batch.delete(doc(db, 'pages', pageId, 'activityEvents', eid));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
