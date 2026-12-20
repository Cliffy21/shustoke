# Workspace instructions

- Keep the monorepo modular; do not import across applications.
- Use strict TypeScript and reject unnecessary `any` usage.
- Keep domain and payment logic in backend services, never controllers or frontend components.
- Never add real secrets or credentials to source control.
- Validate external input at API boundaries.
- Preserve server-side price and inventory authority.
- Implement loading, success, empty and error states for user-facing features.
