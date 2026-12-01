import { type CollectionAfterChangeHook, type CollectionSlug } from 'payload'
import { type Dub } from 'dub'

import { type DubTags } from '../types.js'
import { externalID, sourceKey } from '../utils/source.js'
import { failed, pending, remoteTags, synced, syncRemote, tagIDs } from '../utils/sync.js'
import { trimSlash } from '../utils/trimSlash.js'
import { deleteLinks } from './removeLinks.js'

type Props = {
  domain?: string
  dub: Dub
  isPro?: boolean
  linksSlug?: CollectionSlug
  namespace?: string
  onUnpublish?: 'retain' | 'delete'
  originalSlug: string
  siteUrl: string
  slug: string
  tagsSlug?: CollectionSlug
  tenantId?: string
}

export const createSingle =
  ({
    slug,
    domain,
    dub,
    isPro = false,
    linksSlug = 'dubLinks',
    namespace,
    onUnpublish = 'retain',
    originalSlug,
    siteUrl,
    tagsSlug = 'dubTags',
    tenantId,
  }: Props): CollectionAfterChangeHook =>
  async ({ collection, context, doc, operation, req }) => {
    if (context?.skipDubHook || !['create', 'update'].includes(operation)) return doc

    const { payload } = req

    if (collection.versions?.drafts && doc._status !== 'published') {
      if (onUnpublish === 'delete') {
        const published = await payload.findByID({
          collection: originalSlug as CollectionSlug,
          id: doc.id,
          depth: 0,
          draft: false,
          disableErrors: true,
          overrideAccess: true,
          req,
        })

        if (published?._status !== 'published') {
          await deleteLinks({ dub, linksSlug, originalSlug, tenantId, req, id: doc.id })
        }
      }

      return doc
    }

    if (typeof doc.slug !== 'string' || !doc.slug.trim()) {
      payload.logger.warn({ msg: `Missing slug for Dub source ${originalSlug}/${doc.id}` })
      return doc
    }

    const key = sourceKey(originalSlug, doc.id)

    const find = () =>
      payload.find({
        collection: linksSlug,
        depth: 0,
        limit: 2,
        overrideAccess: true,
        req,
        where: {
          or: [
            { sourceKey: { equals: key } },
            {
              and: [
                { 'source.relationTo': { equals: originalSlug } },
                { 'source.value': { equals: doc.id } },
              ],
            },
          ],
        },
      })

    const lookup = await find()

    if (lookup.docs.length > 1) throw new Error(`Duplicate Dub source mapping for ${key}`)

    const url = `${trimSlash(siteUrl)}/${slug}/${doc.slug}`
    const ids = tagIDs((doc as DubTags).dubTags)
    const options = {
      collection: linksSlug,
      context: { ...context, skipDubHook: true },
      depth: 0,
      overrideAccess: true,
      req,
    }

    let link = lookup.docs[0]

    if (!link) {
      const transactional = req.transactionID != null

      try {
        link = await payload.create({
          ...options,
          data: {
            source: { relationTo: originalSlug, value: doc.id },
            sourceKey: key,
            syncUrl: url,
            dubTags: ids,
            syncStatus: 'pending',
            pendingOperation: 'create',
          },
        })
      } catch (error) {
        if (transactional) throw error

        const retry = await find()
        if (retry.docs.length !== 1 || !retry.docs[0]) throw error
        link = retry.docs[0]
      }
    }

    const externalId = externalID({
      existing: link.externalId,
      namespace,
      collection: originalSlug,
      id: doc.id,
      slug,
      linkID: link.id,
    })

    const action = link.shortLink ? 'update' : 'create'
    const state = pending(action, link.syncAttempts)
    const linkID = link.id

    const update = (data: Record<string, unknown>) =>
      payload.update({ ...options, id: linkID, data })

    await update({ ...state, externalId, sourceKey: key, syncUrl: url, dubTags: ids })

    let remote: Awaited<ReturnType<typeof syncRemote>>

    try {
      const tags = await remoteTags(req, tagsSlug, ids)

      remote = await syncRemote({
        dub,
        externalId,
        url,
        tags,
        domain,
        folder: isPro ? slug : undefined,
        tenantId,
      })
    } catch (error) {
      payload.logger.error({ err: error, msg: 'Failed to create or update Dub shortlink' })
      await update(failed(action))
      return doc
    }

    await update({ ...synced(), shortLink: remote.shortLink, url: remote.url })
    return doc
  }
