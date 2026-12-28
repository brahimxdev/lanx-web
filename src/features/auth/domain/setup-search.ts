export const setupSearch = (redirectTo: string | undefined) => ({
  setup: true,
  ...(redirectTo !== undefined && { redirectTo }),
});
