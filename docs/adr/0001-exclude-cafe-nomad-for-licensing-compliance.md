---
status: accepted
---

# Exclude Cafe Nomad API and use OGDL + labeled mock community data for MVP

Cafe Nomad's API is free and requires no key, which makes it the obvious source for Taipei study cafes, but its terms of service (`cafenomad.tw/terms`) do not explicitly grant commercial usage rights and reserve termination at any time. To avoid any licensing ambiguity or unauthorized-data risk, the MVP exclusively consumes explicitly licensed Taipei Open Data (OGDL) for municipal libraries and transit, and replaces third-party cafe data with clearly labeled mock community-contributed test listings behind a data-source adapter boundary.

## Consequences

- Cafe listings in the MVP must carry an explicit UI disclaimer stating they are simulated user-contributed test records rather than live Cafe Nomad data.
- A future commercial release can swap in OpenStreetMap (ODbL) or a formally licensed venue dataset through the adapter without changing domain logic or UI components.
