// Opening --- line, the YAML block in group 1, a closing --- line,
// then an optional newline. `[\s\S]` lets the YAML span newlines.
const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;

/** Parses leading YAML front-matter and remaining body from `content`, or returns `null` if absent. */
export function parseSkillFrontMatter(content: string): SkillFile | null {
  // match[0] is the whole string
  // match[1] is the YAML block
  const match = FRONT_MATTER.exec(content);
  if (!match) return null;
  return {
    frontMatter: Bun.YAML.parse(match[1]),
    skillBody: content.slice(match[0].length)
  };
}

type SkillFile = {
  frontMatter: unknown;
  skillBody: string;
};
