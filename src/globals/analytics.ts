import { type CollectionSlug, type GlobalConfig } from 'payload'

import { adminAccess } from '../utils/access.js'

type Props = {
  baseUrl?: string
  dubApiKey: string
  isPro?: boolean
  linksSlug: CollectionSlug
  overrides?: Partial<GlobalConfig>
  tenantId?: string
}

export function getAnalytics({
  baseUrl,
  dubApiKey,
  isPro = false,
  linksSlug,
  overrides,
  tenantId,
}: Props): GlobalConfig {
  return {
    ...overrides,
    slug: overrides?.slug || 'dubAnalytics',
    label: overrides?.label || 'Analytics',
    access: {
      read: adminAccess,
      update: () => false,
      ...overrides?.access,
    },
    admin: {
      group: 'Dub',
      components: {
        views: {
          edit: {
            root: {
              Component: {
                path: '@rubixstudios/payload-dub/analytics#DubAnalytics',
                serverProps: {
                  baseUrl,
                  dubApiKey,
                  isPro,
                  linksSlug,
                  tenantId,
                },
              },
            },
          },
        },
      },
      ...overrides?.admin,
    },
    fields: overrides?.fields ?? [],
  }
}
