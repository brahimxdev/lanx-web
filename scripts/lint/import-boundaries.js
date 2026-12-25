import path from "node:path";

const SESSION = "shared/api/session";
const UI_PACKAGES = /^(react|react-dom|@tanstack\/.+)(\/.*)?$/;

const isWithin = (target, folder) => target === folder || target.startsWith(`${folder}/`);

const resolveInSrc = (file, specifier) => {
  if (specifier.startsWith("@/")) return path.posix.normalize(specifier.slice(2));
  if (!specifier.startsWith(".")) return null;
  const target = path.posix.join(path.posix.dirname(file), specifier);
  return target.startsWith("..") ? null : target;
};

const featureOf = (target) => {
  const [layer, name, ...rest] = target.split("/");
  return layer === "features" && name ? { name, inner: rest.join("/") } : null;
};

const isEntry = (inner) => inner === "" || inner === "index";
const isPublicEntry = (inner) => inner === "public" || inner === "public/index";

const fromFeature = (own, target) => {
  if (isWithin(target, "routes")) return "A feature never imports routes.";
  const other = featureOf(target);

  if (isWithin(own.inner, "public")) {
    if (isWithin(target, SESSION)) return "Public pages never load session code.";
    if (other && other.name !== own.name) return "Public pages import only their own feature.";
    if (other && !isWithin(other.inner, "public") && !isWithin(other.inner, "domain")) {
      return "Public pages import only their feature's public/ and domain/.";
    }
  }
  if (isWithin(own.inner, "domain")) {
    if (other?.name === own.name && !isWithin(other.inner, "domain")) {
      return "domain/ never imports the rest of its feature.";
    }
  }
  if (other && other.name !== own.name && !isEntry(other.inner)) {
    return `Import from "@/features/${other.name}", not from inside it.`;
  }
  return null;
};

const fromRoute = (file, target) => {
  const feature = featureOf(target);
  if (isWithin(file, "routes/p")) {
    if (isWithin(target, SESSION)) return "Public pages never load session code.";
    if (feature && !isPublicEntry(feature.inner)) {
      return `Public routes import only "@/features/${feature.name}/public".`;
    }
    return null;
  }
  return feature && !isEntry(feature.inner)
    ? `Import from "@/features/${feature.name}", not from inside it.`
    : null;
};

/** `file` is relative to src/, with forward slashes. */
export const boundaryProblem = (file, specifier) => {
  const own = featureOf(file);
  if (own && isWithin(own.inner, "domain") && UI_PACKAGES.test(specifier)) {
    return "domain/ is pure: no React, no TanStack.";
  }
  const target = resolveInSrc(file, specifier);
  if (target === null) return null;
  if (isWithin(file, "shared")) {
    return isWithin(target, "shared") ? null : "shared never imports features or routes.";
  }
  if (own) return fromFeature(own, target);
  if (isWithin(file, "routes")) return fromRoute(file, target);
  return null;
};
