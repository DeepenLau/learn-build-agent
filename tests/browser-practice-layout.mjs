// Run with page.evaluate(checkPracticeLayout) on /project/first-model-request at 1269 × 940.
export function checkPracticeLayout() {
  const snippet = document.querySelector('.code-snippet');
  const expected = "import { greet } from './greeting';\n\nexport function run(name: string) {\n  const message = greet(name);\n  console.log(message);\n  return { message };\n}";
  if (snippet?.textContent !== expected) throw new Error('Highlighting must preserve the complete source and whitespace');
  const keyword = snippet.querySelector('[data-token="keyword"]');
  const string = snippet.querySelector('[data-token="string"]');
  if (!keyword || !string) throw new Error('TypeScript tokens must finish loading');
  const colors = [snippet, keyword, string].map(element => getComputedStyle(element).color);
  if (new Set(colors).size !== 3) throw new Error('Source, keywords and strings must have distinct colors');
  const files = [...document.querySelectorAll('#course-content .project-guide-code details pre')];
  if (!files.length || files[0].textContent.trimEnd() !== expected) throw new Error('Full-file source must remain intact');
  const comparisons = [...document.querySelectorAll('#course-content details')].filter(detail => detail.querySelector('summary')?.textContent.startsWith('对照本课改动：'));
  const codeBlocks = [...files, ...comparisons.flatMap(detail => [...detail.querySelectorAll('pre')])];
  for (const block of codeBlocks) {
    const token = block.querySelector('.code-snippet [data-token="keyword"]');
    if (!token || getComputedStyle(token).color === getComputedStyle(block.querySelector('.code-snippet')).color) throw new Error('Full files and before/after code must be highlighted');
  }
  const settings = document.querySelector('.project-workspace-settings');
  if (settings.open) throw new Error('Engineering settings must start collapsed');
  const heading = document.querySelector('.project-practice-heading').getBoundingClientRect();
  const results = document.querySelector('.practice-results-pane').getBoundingClientRect();
  if (heading.height > 70 || results.height < 280 || results.bottom > innerHeight + 1) throw new Error('Code and results must retain the desktop workspace');
  return { sourcePreserved: true, colors, headingHeight: heading.height, resultHeight: results.height };
}
