# Backfill

The Dub plugin uses `sourceKey` to enforce one link mapping per source document. Existing shortlinks, external IDs and analytics are preserved during backfilling.

## MongoDB

Missing source keys are automatically populated during Payload initialization. No configuration changes are required.

The plugin validates existing mappings before writing, skips completed records and does not contact Dub. Duplicate mappings, invalid relationships and conflicting keys prevent initialization until resolved.

MongoDB index creation is managed by Payload. Verify the sparse unique index on `sourceKey`, particularly if automatic index creation is disabled. Conflicting indexes or duplicate explicit null values may require database maintenance before startup.

## SQL databases

Existing PostgreSQL and SQLite installations require a staged migration.

1. Back up the database and pause application writes.
2. Set `uniqueSources: false` and apply the schema migration.
3. Validate all source relationships and resolve duplicate mappings.
4. Populate missing source keys using the format below, without invoking collection hooks.
5. Restore `uniqueSources: true`, apply the unique index migration and verify the constraint before resuming writes.

```tsx
const sourceKey = JSON.stringify([collectionSlug, String(documentId)])
```

Use the original source collection slug and source document ID, not the URL slug or Dub link ID.

## Maintenance

Stop other application instances and background writers during migration. Resolve duplicate mappings manually to preserve existing links and analytics.

Automatic MongoDB backfilling can be temporarily disabled with `autoBackfill: false`. Restore the default after maintenance. Interrupted backfills resume on restart.
