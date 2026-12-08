/** 课时代码里统一写的模型名。保存了真实模型以后，编辑器里的这个名字会换成保存的模型名。 */
export const LESSON_MODEL = 'gpt-4.1-mini';

const literal = (name: string) => `model: ${JSON.stringify(name)}`;

/**
 * 把代码里的 model: "from" 换成 model: "to"。只换这种写法，
 * 像 E1 里 env.OPENAI_MODEL || "gpt-4.1-mini" 这样的默认值不受影响。
 */
export function swapModel(code: string, from: string, to: string): string {
  return from === to ? code : code.split(literal(from)).join(literal(to));
}
