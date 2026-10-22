import type { ProjectSource } from '../execution/types';
import { salesComparisonProject } from './sales-query-projects';
import { reportSource } from './report-source';
import { reportAdapterSource, reportLifecycleSource } from './report-lifecycle-source';
export const reportPreviewProject: ProjectSource = {
  ...salesComparisonProject, version:'report-checked-v1',
  files: {...salesComparisonProject.files, 'src/report.ts':reportSource,
    'src/main.ts':salesComparisonProject.files['src/main.ts']
      .replace("import { runAgent } from './agent';", "import { generateReport } from './report';")
      .replace('return runAgent(input, adapters, instructions);', 'const { report } = await generateReport(input, adapters, instructions);\n  return { report };'),
  },
};

export const approvedReportProject: ProjectSource = {
  ...reportPreviewProject, version:'report-approval-v1',
  files:{...reportPreviewProject.files,
    'src/report-contract.ts':reportAdapterSource,
    'src/report-approval.ts':reportLifecycleSource,
    'src/contracts.ts':"import type { ReportAdapter } from './report-contract';\n"+reportPreviewProject.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  report?: ReportAdapter;'),
    'src/main.ts':reportPreviewProject.files['src/main.ts'].replace("import { generateReport } from './report';", "import { generateReport } from './report';\nimport { runReportCommand } from './report-approval';").replace('run(input: string,','run(input: unknown,').replace('  const { report }', "  if (typeof input !== 'string') return runReportCommand(input, adapters, instructions);\n  const { report }"),
  },
};
