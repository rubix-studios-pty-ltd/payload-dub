import { type CollectionSlug, type Field } from 'payload'

type Props = {
  sources: CollectionSlug[]
  tagsSlug: CollectionSlug
  uniqueSources?: boolean
}

export function getLinks({ sources, tagsSlug, uniqueSources = true }: Props): Field[] {
  const protectedAccess = {
    create: () => false,
    update: () => false,
  }

  const readOnly = { readOnly: true }

  return [
    {
      name: 'sourceKey',
      type: 'text',
      unique: uniqueSources,
      index: true,
      access: protectedAccess,
      admin: {
        ...readOnly,
        hidden: true,
      },
    },
    {
      name: 'syncStatus',
      type: 'select',
      options: ['pending', 'synced', 'failed'],
      access: protectedAccess,
      admin: readOnly,
      index: true,
    },
    {
      name: 'pendingOperation',
      type: 'select',
      options: ['create', 'update', 'delete'],
      access: protectedAccess,
      admin: readOnly,
    },
    {
      name: 'syncError',
      type: 'text',
      access: protectedAccess,
      admin: readOnly,
    },
    {
      name: 'lastSyncedAt',
      type: 'date',
      access: protectedAccess,
      admin: readOnly,
    },
    {
      name: 'syncAttempts',
      type: 'number',
      min: 0,
      access: protectedAccess,
      admin: readOnly,
    },
    {
      name: 'syncUrl',
      type: 'text',
      access: protectedAccess,
      admin: {
        ...readOnly,
        hidden: true,
      },
    },
    {
      name: 'externalId',
      type: 'text',
      access: {
        create: () => false,
        update: () => false,
      },
      admin: {
        readOnly: true,
      },
      unique: true,
    },
    {
      name: 'shortLink',
      type: 'text',
      access: {
        create: () => false,
        update: () => false,
      },
      admin: {
        readOnly: true,
      },
      unique: true,
    },
    {
      name: 'url',
      type: 'text',
      admin: {
        readOnly: true,
      },
      access: {
        create: () => false,
        update: () => false,
      },
    },
    {
      name: 'dubTags',
      type: 'relationship',
      hasMany: true,
      relationTo: tagsSlug,
    },
    {
      name: 'source',
      type: 'relationship',
      access: {
        update: () => false,
      },
      relationTo: sources,
      required: true,
    },
  ]
}
