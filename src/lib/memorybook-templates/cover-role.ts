import type { Block, BlockRole } from "@/lib/memorybook-templates/types";

/**
 * Cover templates paint named roles (title, subtitle, dates).
 * Older published books stored a heading and body with no role, which left the cover blank.
 * When no block declares a role, use the first heading as the title and the first paragraph as the subtitle.
 */
export function coverRoleBlock(blocks: Block[], role: BlockRole): Block | undefined {
  const named = blocks.find((block) => block.role === role && Boolean(block.content?.trim()));
  if (named) return named;
  if (blocks.some((block) => Boolean(block.role))) return undefined;
  if (role === "title") {
    return blocks.find((block) => block.type === "heading" && Boolean(block.content?.trim()));
  }
  if (role === "subtitle") {
    return blocks.find((block) => block.type === "text" && Boolean(block.content?.trim()));
  }
  return undefined;
}
