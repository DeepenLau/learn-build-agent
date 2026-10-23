import assert from 'node:assert/strict';

// Run after restoring an old checkpoint, opening contracts, then restoring the final project.
export async function assertCheckpointDiagnostics(tab, project) {
  const contracts = `file:///project/${project.id}/src/contracts.ts`;
  const main = `file:///project/${project.id}/${project.entry}`;
  const cdp = await tab.capabilities.get('cdp');
  const result = await cdp.send('Runtime.evaluate', {
    expression: `(async () => {
      const monaco = window.monaco;
      const model = monaco.editor.getModel(monaco.Uri.parse(${JSON.stringify(contracts)}));
      const worker = await (await monaco.typescript.getTypeScriptWorker())(monaco.Uri.parse(${JSON.stringify(main)}));
      const errors = await worker.getSemanticDiagnostics(${JSON.stringify(main)});
      return {
        contractsMatch: model?.getValue() === ${JSON.stringify(project.files['src/contracts.ts'])},
        errorCodes: errors.map(error => error.code),
      };
    })()`,
    awaitPromise: true,
    returnByValue: true,
  });
  const proof = result.result?.value;
  assert.equal(proof?.contractsMatch, true, 'cached declarations must match the restored source');
  assert.equal(proof.errorCodes.length, 0, 'restored valid imports must have no type errors');
  return proof;
}
