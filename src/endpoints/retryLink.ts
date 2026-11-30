import { type CollectionSlug, type Endpoint } from 'payload'

export function retryLink(collection: CollectionSlug): Endpoint {
  return {
    path: '/:id/retry',
    method: 'post',
    handler: async (req) => {
      const id = req.routeParams?.id

      if (req.user?.collection !== req.payload.config.admin.user) {
        return Response.json({ error: 'Forbidden' }, { status: 403 })
      }

      if (typeof id !== 'string' || !id) {
        return Response.json({ error: 'Invalid link identifier' }, { status: 400 })
      }

      try {
        const options = { collection, id, req, overrideAccess: false as const }
        const doc = await req.payload.findByID({
          ...options,
          depth: 0,
        })

        if (doc.pendingOperation === 'delete') {
          await req.payload.delete({
            ...options,
            context: {
              retryDubDelete: true,
            },
          })

          return Response.json({ status: 'deleted' })
        }

        if (!['failed', 'pending'].includes(doc.syncStatus)) {
          return Response.json({ error: 'No pending synchronization' }, { status: 409 })
        }

        const result = await req.payload.update({
          ...options,
          depth: 0,
          context: { retryDubLink: true },
          data: {},
        })

        return Response.json(
          { status: result.syncStatus },
          { status: result.syncStatus === 'synced' ? 200 : 502 }
        )
      } catch (error) {
        req.payload.logger.error({ err: error, msg: 'Dub retry failed' })

        const status =
          error &&
          typeof error === 'object' &&
          'status' in error &&
          (error.status === 403 || error.status === 404)
            ? error.status
            : 502

        return Response.json({ error: 'Dub retry failed' }, { status })
      }
    },
  }
}
