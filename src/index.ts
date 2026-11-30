import { type CollectionConfig, type CollectionSlug, type Field, type Plugin } from 'payload'
import { Dub } from 'dub'

import { retryLink } from './endpoints/retryLink.js'
import { getLinks } from './fields/links.js'
import { getTags } from './fields/tags.js'
import { getAnalytics } from './globals/analytics.js'
import { createSingle } from './hooks/createSingle.js'
import { manageLinks } from './hooks/manageLinks.js'
import { manageTags } from './hooks/manageTags.js'
import { removeLinks } from './hooks/removeLinks.js'
import { type DubConfig } from './types.js'
import { adminAccess } from './utils/access.js'
import { backfillSources } from './utils/backfill.js'
import { setSourceKey } from './utils/source.js'

export const payloadDub =
  (pluginConfig: DubConfig): Plugin =>
  (incomingConfig) => {
    const enabled = pluginConfig.collections

    if (pluginConfig.disabled || !enabled?.length) {
      return incomingConfig
    }

    const linksOverride = pluginConfig.dubCollection?.overrides
    const tagsOverride = pluginConfig.dubTagCollection?.overrides

    const linksSlug = (linksOverride?.slug || 'dubLinks') as CollectionSlug
    const tagsSlug = (tagsOverride?.slug || 'dubTags') as CollectionSlug

    const sources = [
      ...new Set(
        enabled.map((collection) => (typeof collection === 'string' ? collection : collection.docs))
      ),
    ]

    const existingSlugs = new Set((incomingConfig.collections ?? []).map(({ slug }) => slug))

    if (linksSlug === tagsSlug || existingSlugs.has(linksSlug) || existingSlugs.has(tagsSlug)) {
      throw new Error(
        'Dub collection slugs must be distinct and must not conflict with existing collections'
      )
    }

    for (const source of sources) {
      if (!existingSlugs.has(source)) {
        throw new Error(`Unknown Dub source collection: ${source}`)
      }
    }

    if (
      pluginConfig.namespace !== undefined &&
      !/^[a-zA-Z0-9_-]{1,48}$/.test(pluginConfig.namespace)
    ) {
      throw new Error('Dub namespace must contain 1 to 48 letters, digits, underscores or hyphens')
    }

    const folders = Object.fromEntries(
      pluginConfig.isPro
        ? enabled.map((entry) =>
            typeof entry === 'string'
              ? [entry, entry]
              : [entry.docs, entry.slugOverride || entry.docs]
          )
        : []
    )

    const dub = new Dub({
      token: pluginConfig.dubApiKey,
      serverURL: pluginConfig.baseUrl,
    })

    const linkHooks = manageLinks(dub, tagsSlug, {
      domain: pluginConfig.domain,
      tenantId: pluginConfig.tenantId,
      namespace: pluginConfig.namespace,
      folders,
    })

    const tagHooks = manageTags(dub)

    const linksFields = getLinks({
      sources,
      tagsSlug,
      uniqueSources: pluginConfig.uniqueSources,
    })

    const tagsFields = getTags()

    const dubLinks: CollectionConfig = {
      ...linksOverride,
      slug: linksSlug,
      access: {
        create: adminAccess,
        delete: adminAccess,
        read: adminAccess,
        update: adminAccess,
        ...linksOverride?.access,
      },
      admin: {
        group: 'Dub',
        useAsTitle: 'shortLink',
        ...linksOverride?.admin,
      },
      fields: linksOverride?.fields
        ? linksOverride.fields({ defaultFields: linksFields })
        : linksFields,
      endpoints: [...(linksOverride?.endpoints || []), retryLink(linksSlug)],
      hooks: {
        ...linksOverride?.hooks,
        beforeValidate: [...(linksOverride?.hooks?.beforeValidate || []), setSourceKey],
        beforeDelete: [...(linksOverride?.hooks?.beforeDelete || []), linkHooks.beforeDelete],
        beforeChange: [...(linksOverride?.hooks?.beforeChange || []), linkHooks.beforeChange],
      },
      labels: {
        plural: 'Links',
        singular: 'Link',
        ...linksOverride?.labels,
      },
    }

    const dubTags: CollectionConfig = {
      ...tagsOverride,
      slug: tagsSlug,
      access: {
        create: adminAccess,
        delete: adminAccess,
        read: adminAccess,
        update: adminAccess,
        ...tagsOverride?.access,
      },
      admin: {
        group: 'Dub',
        useAsTitle: 'name',
        ...tagsOverride?.admin,
      },
      fields: tagsOverride?.fields
        ? tagsOverride.fields({ defaultFields: tagsFields })
        : tagsFields,
      hooks: {
        ...tagsOverride?.hooks,
        beforeDelete: [...(tagsOverride?.hooks?.beforeDelete || []), tagHooks.beforeDelete],
        beforeChange: [...(tagsOverride?.hooks?.beforeChange || []), tagHooks.beforeChange],
      },
      labels: {
        plural: 'Tags',
        singular: 'Tag',
        ...tagsOverride?.labels,
      },
    }

    const collections = (incomingConfig.collections || []).map((collection): CollectionConfig => {
      const match = enabled.find((item) =>
        typeof item === 'string' ? item === collection.slug : item.docs === collection.slug
      )

      if (!match) {
        return collection
      }

      const targetSlug = typeof match === 'string' ? match : match.slugOverride || match.docs

      const fields: Field[] = [...collection.fields]

      if (!fields.some((field) => 'name' in field && field.name === 'dubLink')) {
        fields.push({
          name: 'dubLink',
          type: 'text',
          access: {
            create: () => false,
            update: () => false,
          },
          admin: {
            position: 'sidebar',
            readOnly: true,
          },
          hooks: {
            afterRead: [
              async ({ originalDoc, req }) => {
                if (originalDoc?.id === undefined || originalDoc.id === null) {
                  return ''
                }

                try {
                  const result = await req.payload.find({
                    collection: linksSlug,
                    depth: 0,
                    limit: 1,
                    overrideAccess: true,
                    req,
                    select: {
                      shortLink: true,
                    },
                    where: {
                      and: [
                        {
                          'source.relationTo': {
                            equals: collection.slug,
                          },
                        },
                        {
                          'source.value': {
                            equals: originalDoc.id,
                          },
                        },
                      ],
                    },
                  })

                  return result.docs[0]?.shortLink || ''
                } catch (error) {
                  req.payload.logger.error({
                    err: error,
                    msg: 'Failed to read Dub shortlink',
                  })

                  return ''
                }
              },
            ],
          },
        })
      }

      if (!fields.some((field) => 'name' in field && field.name === 'dubTags')) {
        fields.push({
          name: 'dubTags',
          type: 'relationship',
          admin: {
            allowCreate: true,
            position: 'sidebar',
          },
          hasMany: true,
          relationTo: tagsSlug,
        })
      }

      return {
        ...collection,
        fields,
        hooks: {
          ...collection.hooks,
          afterDelete: [
            ...(collection.hooks?.afterDelete || []),
            ...(pluginConfig.onDelete === 'retain'
              ? []
              : [
                  removeLinks({
                    dub,
                    linksSlug,
                    originalSlug: collection.slug,
                    tenantId: pluginConfig.tenantId,
                  }),
                ]),
          ],
          afterChange: [
            ...(collection.hooks?.afterChange || []),
            createSingle({
              slug: targetSlug,
              domain: pluginConfig.domain,
              dub,
              isPro: pluginConfig.isPro,
              linksSlug,
              namespace: pluginConfig.namespace,
              onUnpublish: pluginConfig.onUnpublish,
              originalSlug: collection.slug,
              siteUrl: pluginConfig.siteUrl,
              tagsSlug,
              tenantId: pluginConfig.tenantId,
            }),
          ],
        },
      }
    })

    const analytics = getAnalytics({
      baseUrl: pluginConfig.baseUrl,
      dubApiKey: pluginConfig.dubApiKey,
      isPro: pluginConfig.isPro,
      linksSlug,
      overrides: pluginConfig.dubAnalytics?.overrides,
      tenantId: pluginConfig.tenantId,
    })

    return {
      ...incomingConfig,
      collections: [...collections, dubLinks, dubTags],
      globals: [...(incomingConfig.globals || []), analytics],
      onInit: async (payload) => {
        if (pluginConfig.autoBackfill !== false) {
          await backfillSources(payload, linksSlug)
        }

        await incomingConfig.onInit?.(payload)
      },
    }
  }
