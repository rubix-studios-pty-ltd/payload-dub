import { type CollectionBeforeChangeHook, type CollectionBeforeDeleteHook } from 'payload'
import { type Dub } from 'dub'

import { type DubTagColor } from '../types.js'
import { isNotFound } from '../utils/sync.js'

export const manageTags = (dub: Dub) => {
  const beforeChange: CollectionBeforeChangeHook = async ({
    context,
    data,
    originalDoc,
    req: { payload },
  }) => {
    if (context?.skipDubHook) {
      return data
    }

    const name = data.name !== undefined ? data.name : originalDoc?.name
    const color = data.color !== undefined ? data.color : originalDoc?.color
    const tagID = originalDoc?.tagID

    if (typeof name !== 'string' || !name.trim()) {
      return data
    }

    if (tagID && name === originalDoc.name && color === originalDoc.color) {
      return {
        ...data,
        tagID,
      }
    }

    try {
      const input = {
        name,
        ...(color ? { color: color as DubTagColor } : {}),
      }

      const tag = tagID ? await dub.tags.update(tagID, input) : await dub.tags.create(input)

      return {
        ...data,
        tagID: tag.id,
        color: tag.color,
      }
    } catch (error) {
      payload.logger.error({
        err: error,
        msg: 'Failed to create or update Dub tag',
      })

      throw new Error('Failed to synchronize Dub tag')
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

    if (!doc.tagID) return

    try {
      await dub.tags.delete(doc.tagID)
    } catch (error) {
      if (!isNotFound(error)) throw error
    }
  }

  return { beforeDelete, beforeChange }
}
