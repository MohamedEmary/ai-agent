import { invokeSkill } from "../skills/invoke_skill";
import type { Skill } from "../types";

export function runSlashCommand(skills: Skill[], name: string, promptRest: string): string | null {
  // Currently, our only supported slash command is /skill. Later, we will support more commands.
  return invokeSkill(skills, name, promptRest);
}
