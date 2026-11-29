/**
 * Whether a file matches an `accept` list, as the chooser's filter means it (blocks H3, section 2). A browser filters its chooser by `accept` and never a drop,
 * so the file drop checks every file itself. Tokens are split on commas, trimmed and compared without case: `.ext` matches the end of the name, `type/*` the
 * start of the file's type, `type/subtype` all of it, and `*\/*` and an empty list everything. A file with no type passes only on an extension. Not exported from
 * the package; pure, and loading it does nothing.
 */
export function acceptsFile(accept: string | undefined, file: { readonly name: string; readonly type: string }): boolean {
  const tokens = (accept ?? "").split(",").map((token) => token.trim().toLowerCase()).filter(Boolean);
  if (!tokens.length) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return tokens.some((token) => {
    if (token === "*/*") return true;
    if (token.startsWith(".")) return name.endsWith(token);
    if (!type) return false;
    if (token.endsWith("/*")) return type.startsWith(token.slice(0, -1));
    return type === token;
  });
}
