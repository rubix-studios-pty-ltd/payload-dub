import { type CollectionAfterDeleteHook, type CollectionSlug, type PayloadRequest } from 'payload'
import { type Dub } from 'dub'

import { getLink } from '../utils/getLink.js'
import { assertTenant } from '../utils/tenant.js'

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
      and: [{ 'source.relationTo': { equals: originalSlug } }, { 'source.value': { equals: id } }],
    },
  })

  for (const link of result.docs) {
    try {
      if (link.externalId) {
        const existing = await getLink(dub, link.externalId)

        if (existing) {
          assertTenant(existing, tenantId)
          await dub.links.delete(existing.id)
        }
      } else if (link.shortLink) {
        throw new Error('Missing Dub external ID for managed shortlink')
      }

      await payload.delete({
        collection: linksSlug,
        id: link.id,
        context: { skipDubHook: true },
        overrideAccess: true,
        req,
      })
    } catch (error) {
      payload.logger.error({
        err: error,
        msg: `Failed to remove Dub link ${link.id} for ${originalSlug}/${id}`,
      })
    }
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
        msg: `Failed to find Dub links for deleted source ${props.originalSlug}/${doc.id}`,
      })
    }

    return doc
  }
