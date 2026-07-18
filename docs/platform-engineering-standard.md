# De'ciZhen Platform Engineering Standard

## Canonical Source

The canonical cross-repository documentation set is maintained in the frontend repository.

Start from:

- `frontend-de-cizhen/docs/README.md`

Core platform files there include:

- `frontend-de-cizhen/docs/architecture/platform-engineering-standard.md`
- `frontend-de-cizhen/docs/architecture/project-current-state.md`
- `frontend-de-cizhen/docs/architecture/project-target-state.md`
- `frontend-de-cizhen/docs/architecture/frontend-backend-boundary.md`
- `frontend-de-cizhen/docs/architecture/workspace-refactor-roadmap.md`

This backend-side file is intentionally only a pointer.

## Why

The platform standard belongs to the product shell and workspace-first application surface, which is anchored in the frontend repository.

Backend should follow the same standard, but should not maintain a competing copy of the document.

## Backend Usage

When backend architecture, contracts, or implementation decisions are changed:

1. update the canonical frontend-hosted documentation if the rule itself changes
2. keep backend module-level docs focused on backend-specific behavior
3. avoid creating a second platform-wide standard in this repository
