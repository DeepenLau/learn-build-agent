import type { DemoPlan } from './session';

// Guided simulation accepts explicit course queries; it never guesses an unsupported location.
export function resolveDemoQuestion(question: string, previous?: DemoPlan): DemoPlan | null {
  const text = question.trim().replace(/\s+/g, '').replace(/[？?。]$/, '');
  if (!text || text.length > 300) return null;
  const followup = /^(?:那)?(华东|华南|华北)(?:呢|怎么样)?$/.exec(text);
  if (followup) return previous ? { region: followup[1], months: [...previous.months] } : null;
  if (/^(?:那)?上个月(?:呢|的销售额是多少)?$/.test(text)) {
    if (!previous) return null;
    const [year, month] = previous.months.at(-1)!.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 2, 1));
    return { region: previous.region, months: [date.toISOString().slice(0, 7)] };
  }
  const regions = [...new Set(text.match(/华东|华南|华北/g))];
  if (regions.length !== 1 || !/销售|比较|对比/.test(text)) return null;
  const remainder = text.replace(/\d{4}-\d{1,2}|\d{4}年|\d{1,2}月|华东|华南|华北/g, '').replace(/比较|对比|查询|请|给我|查看|看看|和|与|的|销售额|销售情况|是多少|有多少|怎么样|全部渠道|所有渠道|呢|[、,，。?？]/g, '');
  if (remainder) return null;
  const iso = [...text.matchAll(/(\d{4})-(\d{1,2})/g)];
  const years = [...new Set([...text.matchAll(/(\d{4})年/g)].map(match => match[1]))];
  const localMonths = [...text.matchAll(/(\d{1,2})月/g)];
  if (years.length > 1 || (iso.length && (localMonths.length || years.length))) return null;
  const year = years[0] ?? '2026';
  const months = iso.length ? iso.map(match => `${match[1]}-${match[2]}`) : localMonths.map(match => `${year}-${match[1].padStart(2, '0')}`);
  const unique = [...new Set(months)].sort();
  if (!unique.length || unique.length > 2 || unique.some(month => !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))) return null;
  if (/比较|对比/.test(text) && unique.length !== 2) return null;
  return { region: regions[0], months: unique };
}
