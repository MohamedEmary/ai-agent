export type SkillContext = "fork";

export type Skill = {
  name: string;
  description: string;
  path: string;
  context?: SkillContext;
};
