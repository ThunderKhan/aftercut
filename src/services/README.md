Application services belong here. Keep business rules independent of React and
the DOM. Pass repository and provider operations in as typed dependencies.
Put concrete credentials and privileged adapters in `src/server`, not in a
shared service. Browser-reachable imports are checked by `npm run check:imports`.
