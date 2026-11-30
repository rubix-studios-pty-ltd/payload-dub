import { createHash } from 'node:crypto'
import { type CollectionBeforeValidateHook } from 'payload'

type ExternalID = {
  existing?: string
  namespace?: string
  collection: string
  id: string | number
  slug: string
  linkID: string | number
}

export function getSource(
  source: unknown
): { collection: string; id: string | number } | undefined {
  if (!source || typeof source !== 'object' || !('relationTo' in source) || !('value' in source)) {
    return undefined
  }

  const collection = source.relationTo
  const value = source.value
  const id = value && typeof value === 'object' && 'id' in value ? value.id : value

  if (
    typeof collection !== 'string' ||
    !collection ||
    !((typeof id === 'string' && id.length > 0) || (typeof id === 'number' && Number.isFinite(id)))
  ) {
    return undefined
  }

  return { collection, id }
}

export function sourceKey(collection: string, id: string | number): string {
  return JSON.stringify([collection, String(id)])
}

export function externalID({
  existing,
  namespace,
  collection,
  id,
  slug,
  linkID,
}: ExternalID): string {
  if (existing) return existing.startsWith('ext_') ? existing : `ext_${existing}`
  if (!namespace) return `ext_${slug}_${linkID}`

  const hash = createHash('sha256').update(sourceKey(collection, id)).digest('hex')
  return `ext_${namespace}_${hash}`
}

export const setSourceKey: CollectionBeforeValidateHook = ({ data, originalDoc }) => {
  if (!data) return data

  const previous = getSource(originalDoc?.source)
  const source = getSource(data.source) ?? previous

  if (!source) throw new Error('Invalid Dub source relationship')

  if (
    previous &&
    sourceKey(previous.collection, previous.id) !== sourceKey(source.collection, source.id)
  ) {
    throw new Error('Dub source relationships cannot be changed')
  }

  return { ...data, sourceKey: sourceKey(source.collection, source.id) }
}
