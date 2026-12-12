/** 格式化课时代码时出的错。line 从 1 开始，找不到位置时为 undefined。 */
export class FormatError extends Error {
  constructor(message: string, readonly line?: number) {
    super(message);
  }
}

/** 课时代码和「格式化」按钮共用的 Prettier 选项；scripts/format-lessons.mjs 里有一份相同的。 */
export const PRETTIER_OPTIONS = { parser: 'typescript', printWidth: 80 } as const;

/**
 * 用 Prettier 把代码排成多行。Prettier 体积不小，第一次点格式化时才加载。
 * 选项贴近课时代码原来的写法：双引号、分号、多行时保留尾逗号。
 */
export async function formatCode(source: string): Promise<string> {
  const [{ format }, typescript, estree] = await Promise.all([
    import('prettier/standalone'),
    import('prettier/plugins/typescript'),
    import('prettier/plugins/estree'),
  ]);
  try {
    return await format(source, { ...PRETTIER_OPTIONS, plugins: [typescript, estree] });
  } catch (e) {
    const loc = (e as { loc?: { start?: { line?: number } } }).loc;
    const first = (e as Error).message.split('\n')[0];
    throw new FormatError(first, loc?.start?.line);
  }
}
