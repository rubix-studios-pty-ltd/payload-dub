import { type CollectionSlug, type Payload } from 'payload'

import { getSource, sourceKey } from './source.js'

type Link = {
  id: string | number
  source?: unknown
  sourceKey?: unknown
}

const batchSize = 100

export async function backfillSources(payload: Payload, collection: CollectionSlug): Promise<void> {
  if (payload.db.packageName !== '@payloadcms/db-mongodb') return

  const keys = new Map<string, Link['id']>()
  const missing: { id: Link['id']; key: string }[] = []

  let page = 1

  while (true) {
    const result = await payload.db.find<Link>({
      collection,
      limit: batchSize,
      page,
      pagination: true,
      select: { source: true, sourceKey: true },
      sort: 'id',
    })

    for (const link of result.docs) {
      const source = getSource(link.source)

      if (!source) {
        throw new Error(`Dub backfill: invalid source relationship on ${collection}/${link.id}`)
      }

      const key = sourceKey(source.collection, source.id)
      const previous = keys.get(key)

      if (previous !== undefined && previous !== link.id) {
        throw new Error(
          `Dub backfill: duplicate source mapping ${key} on ${collection}/${previous} and ${collection}/${link.id}`
        )
      }

      keys.set(key, link.id)

      if (link.sourceKey === undefined || link.sourceKey === null || link.sourceKey === '') {
        missing.push({ id: link.id, key })
      } else if (link.sourceKey !== key) {
        throw new Error(`Dub backfill: conflicting source key on ${collection}/${link.id}`)
      }
    }

    if (!result.hasNextPage) break

    page++
  }

  for (const { id, key } of missing) {
    const updated = await payload.db.updateOne({
      collection,
      data: {
        sourceKey: key,
      },
      where: {
        and: [
          { id: { equals: id } },
          {
            or: [
              {
                sourceKey: {
                  exists: false,
                },
              },
              {
                sourceKey: {
                  equals: null,
                },
              },
              {
                sourceKey: {
                  equals: '',
                },
              },
              {
                sourceKey: {
                  equals: key,
                },
              },
            ],
          },
        ],
      },
    })

    if (!updated || updated.sourceKey !== key) {
      throw new Error(`Dub backfill: unable to persist source key on ${collection}/${id}`)
    }
  }

  if (missing.length) {
    payload.logger.info({
      msg: `Dub backfill: populated ${missing.length} source keys in ${collection}`,
    })
  }
}
