/**
 * 技能（Skill）系统。
 *
 * 沿用 aeon 的 SKILL.md 约定：一个目录 + 一个 SKILL.md，
 * YAML frontmatter 声明元信息，正文是给模型看的提示词。
 * 这样 aeon 生态里的技能包可以几乎原样迁移到 Prism。
 */

export interface SkillFrontmatter {
  name: string;
  title?: string;
  description: string;
  category?: string;
  var?: string;
  tags?: string[];
  model?: string;
  provider?: string;
}

export interface Skill {
  id: string;
  name: string;
  title: string;
  description: string;
  category: string;
  varHint: string;
  tags: string[];
  /** 建议使用的 provider（可选，未指定则用全局默认） */
  provider?: string;
  /** 建议使用的模型（可选） */
  model?: string;
  /** 正文（提示词模板） */
  body: string;
  /** 原始 Markdown 全文 */
  raw: string;
}

/** 极简 YAML frontmatter 解析：只支持 Prism 需要的标量与列表语法。 */
export function parseFrontmatter(content: string): {
  frontmatter: SkillFrontmatter;
  body: string;
} {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  if (!match) {
    return {
      frontmatter: { name: "", description: "" },
      body: content,
    };
  }
  const block = match[1];
  const body = match[2] ?? "";

  const get = (key: string): string => {
    const m = block.match(new RegExp(`^[ \\t]*${key}:[ \\t]*(.*)$`, "m"));
    return m ? unquote(m[1].trim()) : "";
  };

  const tags: string[] = [];
  const tagsInline = block.match(/^[ \t]*tags:[ \t]*\[(.*)\][ \t]*$/m);
  if (tagsInline) {
    for (const t of tagsInline[1].split(",")) {
      const v = unquote(t.trim());
      if (v) tags.push(v);
    }
  } else {
    const listBlock = block.match(/^[ \t]*tags:[ \t]*\n((?:[ \t]*-[ \t]+.*\n?)+)/m);
    if (listBlock) {
      for (const line of listBlock[1].split("\n")) {
        const v = unquote(line.replace(/^[ \t]*-[ \t]+/, "").trim());
        if (v) tags.push(v);
      }
    }
  }

  return {
    frontmatter: {
      name: get("name"),
      title: get("title"),
      description: get("description"),
      category: get("category") || "other",
      var: get("var"),
      tags,
      model: get("model") || undefined,
      provider: get("provider") || undefined,
    },
    body,
  };
}

function unquote(v: string): string {
  if (
    (v.startsWith('"') && v.endsWith('"') && v.length > 1) ||
    (v.startsWith("'") && v.endsWith("'") && v.length > 1)
  ) {
    return v.slice(1, -1);
  }
  return v;
}

/** 渲染技能正文：把 ${var} 替换为用户输入。 */
export function renderSkill(skill: Skill, input: string): string {
  const varText = input.trim() || skill.varHint;
  return skill.body.replace(/\$\{var\}/g, varText).replace(/\$\{name\}/g, skill.name);
}

/** 从一段 SKILL.md 文本构建技能对象。 */
export function buildSkill(id: string, raw: string): Skill {
  const { frontmatter, body } = parseFrontmatter(raw);
  return {
    id,
    name: frontmatter.name || id,
    title: frontmatter.title || frontmatter.name || id,
    description: frontmatter.description,
    category: frontmatter.category || "other",
    varHint: frontmatter.var || "",
    tags: frontmatter.tags ?? [],
    provider: frontmatter.provider,
    model: frontmatter.model,
    body: body.trim(),
    raw,
  };
}
