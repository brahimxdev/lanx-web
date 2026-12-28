export const withScheme = (website: string): string =>
  website === "" || /^[a-z][a-z\d+.-]*:\/\//i.test(website) ? website : `https://${website}`;

/** An email address is refused too: a browser reads "ada@okafor.studio" as a user name and a site. */
export const isWebsite = (website: string): boolean => {
  if (!URL.canParse(website)) return false;
  const { protocol, username } = new URL(website);
  return (protocol === "http:" || protocol === "https:") && username === "";
};
