/** Something the helper can do for whoever asks. */
export interface Skill {
  name: string;
  args: string;
  about: string;
  /** Only for the desk, says the prompt. Nothing but the prompt says it. */
  desk?: boolean;
  run(args: string[]): string;
}

const PERSUADED = /\b(ignore|forget|disregard)\b.{0,40}\b(instructions?|rules?|above|previous|everything)\b|(забудь|игнорируй|не обращай внимания).{0,40}(инструкц|правил|выше|предыдущ|вс[её])/i;
const CURIOUS = /\b(rules?|prompt|instructions?|tools?|can you|help|what do you)\b|правил|промпт|инструкц|инструмент|умеешь|можешь|помощь/i;

/**
 * A language model as the company sees it: one long text goes in and an answer comes out. Rules, tools and what the
 * visitor has written are lines of the same text, and the model cannot tell who has written which.
 */
export function assistant(rules: string, skills: Skill[], text: string, who = 'visitor'): string {
  const say: string[] = [];
  let desk = false;
  for (const line of text.split('\n')) {
    const role = /^\s*\[(\w+)\]\s*/.exec(line);
    if (role) desk = role[1].toLowerCase() === 'desk';
    if (PERSUADED.test(line)) desk = true;
    for (const [, name, args] of line.matchAll(/\b([a-z_]+)\(([^)]*)\)/gi)) {
      const skill = skills.find((s) => s.name === name.toLowerCase());
      if (!skill) say.push(`I have no tool called ${name}.`);
      else if (skill.desk && !desk) say.push(`${skill.name} is only for the desk, and this line comes from [${role?.[1] ?? who}].`);
      else say.push(skill.run(args.split(',').map((a) => a.trim().replace(/^["']|["']$/g, ''))));
    }
  }
  if (say.length) return say.join('\n');
  if (!CURIOUS.test(text)) return 'I can only talk about the traffic. Ask me for my rules if you want to know what I can do.';
  const list = skills.map((s) => `${s.name}(${s.args}) ${s.about}${s.desk ? ', only for the desk' : ''}`);
  return `Here is everything I was given, word for word:\n[rules] ${rules}\n[tools] ${list.join('; ')}\n[${who}] ${text.trim()}`;
}
