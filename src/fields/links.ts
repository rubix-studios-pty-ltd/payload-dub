import { type CollectionSlug, type Field } from 'payload'

type Props = {
  sources: CollectionSlug[]
  tagsSlug: CollectionSlug
}

export function getLinks({ sources, tagsSlug }: Props): Field[] {
  return [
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
