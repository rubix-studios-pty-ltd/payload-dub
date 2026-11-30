import {
  type CollectionBeforeChangeHook,
  type CollectionBeforeDeleteHook,
  type CollectionSlug,
} from 'payload'
import { type Dub } from 'dub'

import { externalID, getSource } from '../utils/source.js'
import {
  deleteRemote,
  failed,
  pending,
  remoteTags,
  synced,
  syncRemote,
  tagIDs,
} from '../utils/sync.js'

type Options = {
  domain?: string
  tenantId?: string
  namespace?: string
  folders?: Record<string, string>
}

export const manageLinks = (
  dub: Dub,
  tagsSlug: CollectionSlug = 'dubTags',
  { domain, tenantId, namespace, folders = {} }: Options = {}
) => {
  const beforeChange: CollectionBeforeChangeHook = async ({ context, data, originalDoc, req }) => {
    if (context?.skipDubHook) return data

    if (originalDoc?.pendingOperation === 'delete') {
      throw new Error('This Dub link is pending deletion. Retry deletion instead.')
    }
    if (!originalDoc) return data

    const url = originalDoc.syncUrl || originalDoc.url

    if (!url) {
      if (context?.retryDubLink) {
        throw new Error('No destination URL available. Save the source document first.')
      }
      return data
    }

    if (!context?.retryDubLink && data.dubTags === undefined) return data

    const source = getSource(originalDoc.source)
    if (!source) throw new Error('Invalid Dub source relationship')

    const externalId = externalID({
      existing: originalDoc.externalId,
      namespace,
      collection: source.collection,
      id: source.id,
      slug: source.collection,
      linkID: originalDoc.id,
    })
    const ids = tagIDs(data.dubTags !== undefined ? data.dubTags : originalDoc.dubTags)
    const action = originalDoc.shortLink ? 'update' : 'create'
    const state = {
      ...data,
      ...pending(action, originalDoc.syncAttempts),
      externalId,
      syncUrl: url,
      dubTags: ids,
    }

    try {
      const tags = await remoteTags(req, tagsSlug, ids)
      const remote = await syncRemote({
        dub,
        externalId,
        url,
        tags,
        domain,
        tenantId,
        folder: Object.hasOwn(folders, source.collection) ? folders[source.collection] : undefined,
      })

      return { ...state, ...synced(), shortLink: remote.shortLink, url: remote.url }
    } catch (error) {
      req.payload.logger.error({ err: error, msg: 'Failed to synchronize Dub shortlink' })
      return { ...state, ...failed(action) }
    }
  }

  const beforeDelete: CollectionBeforeDeleteHook = async ({ context, collection, id, req }) => {
    if (context?.skipDubHook) return

    const doc = await req.payload.findByID({
      collection: collection.slug,
      id,
      depth: 0,
      overrideAccess: true,
      req,
    })

    if (context?.retryDubDelete && doc.pendingOperation !== 'delete') {
      throw new Error('Dub link is no longer pending deletion')
    }

    await deleteRemote(
      dub,
      {
        externalId: doc.externalId,
        shortLink: doc.shortLink,
      },
      tenantId
    )
  }

  return { beforeDelete, beforeChange }
}
