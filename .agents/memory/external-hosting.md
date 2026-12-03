---
name: External hosting
description: Hosting target selected for the Rudrant namkeen storefront.
---

The intended external hosting provider for the Rudrant storefront is Contabo, using a VPS deployment. The owner chose a local PostgreSQL database and product-image files inside the project directory instead of a separate S3-compatible bucket.

**Why:** The owner explicitly asked for a self-contained VPS install and said all uploaded images should stay in the project directory, with no separate bucket service.

**How to apply:** Keep deployment guidance provider-specific to Contabo, provision PostgreSQL on the VPS, and retain uploaded product photos under the checkout's public uploads directory. Do not require S3 unless the owner changes this decision.
