import { type Dub } from 'dub'

export const normalizeTenant = (tenantId?: string): string | undefined =>
  tenantId ? (tenantId.startsWith('user_') ? tenantId : `user_${tenantId}`) : undefined

export function assertTenant(link: Awaited<ReturnType<Dub['links']['get']>>, tenantId?: string) {
  const expected = normalizeTenant(tenantId)

  if (expected && link.tenantId !== expected) {
    throw new Error('Dub link belongs to a different tenant')
  }
}
