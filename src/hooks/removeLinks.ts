import { type CollectionAfterDeleteHook, type CollectionSlug, type PayloadRequest } from 'payload'
import { type Dub } from 'dub'

import { sourceKey } from '../utils/source.js'
import { deleteRemote, failed, pending } from '../utils/sync.js'

type Props = {
  dub: Dub
  linksSlug: CollectionSlug
  originalSlug: string
  tenantId?: string
}

export async function deleteLinks({
  dub,
  linksSlug,
  originalSlug,
  tenantId,
  req,
  id,
}: Props & { req: PayloadRequest; id: string | number }): Promise<void> {
  const { payload } = req

  const result = await payload.find({
    collection: linksSlug,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
    where: {
      or: [
        { sourceKey: { equals: sourceKey(originalSlug, id) } },
        {
          and: [
            { 'source.relationTo': { equals: originalSlug } },
            { 'source.value': { equals: id } },
          ],
        },
      ],
    },
  })

  for (const link of result.docs) {
    const options = {
      collection: linksSlug,
      id: link.id,
      context: { skipDubHook: true },
      overrideAccess: true,
      req,
    }

    const state = (data: Record<string, unknown>) =>
      payload.db.updateOne({ collection: linksSlug, id: link.id, data, req })
    await state(pending('delete', link.syncAttempts))

    try {
      await deleteRemote(
        dub,
        {
          externalId: link.externalId,
          shortLink: link.shortLink,
        },
        tenantId
      )
    } catch (error) {
      payload.logger.error({
        err: error,
        msg: `Failed to remove Dub link ${link.id} for ${originalSlug}/${id}`,
      })
      await state(failed('delete'))
      continue
    }
    await payload.delete(options)
  }
}

export const removeLinks =
  (props: Props): CollectionAfterDeleteHook =>
  async ({ context, doc, req }) => {
    if (context?.skipDubHook) return doc

    try {
      await deleteLinks({ ...props, req, id: doc.id })
    } catch (error) {
      req.payload.logger.error({
        err: error,
        msg: `Failed to persist Dub cleanup for deleted source ${props.originalSlug}/${doc.id}`,
      })
      throw error
    }

    return doc
  }
