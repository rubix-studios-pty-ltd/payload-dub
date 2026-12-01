import { type CollectionSlug, type PayloadRequest } from 'payload'
import { type Dub } from 'dub'

import { type DubTypes } from '../types.js'
import { getLink } from './getLink.js'
import { matches } from './matches.js'
import { assertTenant, normalizeTenant } from './tenant.js'

type SyncOptions = {
  dub: Dub
  externalId: string
  url: string
  tags: string[]
  domain?: string
  folder?: string
  tenantId?: string
}

export const isNotFound = (error: unknown): boolean => {
  return (
    typeof error === 'object' && error !== null && 'statusCode' in error && error.statusCode === 404
  )
}

export function tagIDs(value: unknown): (string | number)[] {
  if (!Array.isArray(value)) return []

  return [
    ...new Set(
      value
        .map((tag) => (tag && typeof tag === 'object' ? tag.id : tag))
        .filter(
          (id): id is string | number =>
            typeof id === 'number' || (typeof id === 'string' && id.length > 0)
        )
    ),
  ]
}

export async function remoteTags(
  req: PayloadRequest,
  tagsSlug: CollectionSlug,
  ids: (string | number)[]
): Promise<string[]> {
  if (!ids.length) return []

  const result = await req.payload.find({
    collection: tagsSlug,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
    where: { id: { in: ids } },
  })

  const byID = new Map(result.docs.map((tag) => [String(tag.id), tag.tagID]))
  const tags = ids.map((id) => byID.get(String(id)))

  if (tags.some((tag) => typeof tag !== 'string' || !tag)) {
    throw new Error('One or more Dub tags have not been synchronized')
  }

  return [...new Set(tags as string[])]
}

export type SyncOperation = 'create' | 'update' | 'delete'

export function pending(operation: SyncOperation, attempts: unknown) {
  return {
    pendingOperation: operation,
    syncStatus: 'pending',
    syncError: null,
    syncAttempts:
      typeof attempts === 'number' && Number.isSafeInteger(attempts) && attempts >= 0
        ? attempts + 1
        : 1,
  } as const
}

export function synced() {
  return {
    syncStatus: 'synced',
    syncError: null,
    pendingOperation: null,
    lastSyncedAt: new Date().toISOString(),
    syncUrl: null,
  } as const
}

export function failed(operation: SyncOperation) {
  return {
    syncStatus: 'failed',
    pendingOperation: operation,
    syncError: `Dub ${operation} failed. Review server logs and retry.`,
  } as const
}

export async function syncRemote({
  dub,
  externalId,
  url,
  tags,
  domain,
  folder,
  tenantId,
}: SyncOptions) {
  let existing = await getLink(dub, externalId)

  if (existing) assertTenant(existing, tenantId)

  let folderId: string | undefined

  if (folder) {
    const folders = await dub.folders.list()
    const match =
      folders.find((item) => item.name === folder) ?? (await dub.folders.create({ name: folder }))
    folderId = match.id
  }

  const tid = normalizeTenant(tenantId)
  const data: DubTypes = {
    externalId,
    url,
    tagIds: tags,
    ...(domain ? { domain } : {}),
    ...(folderId ? { folderId } : {}),
    ...(tid ? { tenantId: tid } : {}),
  }

  if (!existing) {
    try {
      return await dub.links.create(data)
    } catch (error) {
      existing = await getLink(dub, externalId)
      if (!existing) throw error
      assertTenant(existing, tenantId)
    }
  }

  if (
    existing.url === url &&
    matches(existing.tags?.map((tag) => tag.id) ?? [], tags) &&
    (!domain || existing.domain === domain) &&
    (!folderId || existing.folderId === folderId)
  ) {
    return existing
  }

  return dub.links.update(existing.id, data)
}

export async function deleteRemote(
  dub: Dub,
  link: { externalId?: unknown; shortLink?: unknown },
  tenantId?: string
): Promise<void> {
  if (typeof link.externalId !== 'string' || !link.externalId) {
    if (link.shortLink) throw new Error('Missing Dub external ID for managed shortlink')
    return
  }

  const existing = await getLink(dub, link.externalId)
  if (!existing) return

  assertTenant(existing, tenantId)

  try {
    await dub.links.delete(existing.id)
  } catch (error) {
    if (!isNotFound(error)) throw error
  }
}
