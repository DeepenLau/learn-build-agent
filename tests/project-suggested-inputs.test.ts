import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';
import { projectLessons } from '../src/lib/project-course/lessons';

const lessonsWithSuggestions = projectLessons.filter(
  lesson => lesson.suggestedInputs && lesson.suggestedInputs.length > 0,
);

test('suggestedInputs are defined on relevant lessons and bounded to 1-3 entries per lesson', () => {
  assert.ok(lessonsWithSuggestions.length > 0);
  for (const lesson of lessonsWithSuggestions) {
    assert.ok(
      lesson.suggestedInputs!.length >= 1 && lesson.suggestedInputs!.length <= 3,
      `${lesson.id} should have 1-3 suggestedInputs`,
    );
  }
});

for (const lesson of lessonsWithSuggestions) {
  test(`${lesson.id} suggestedInputs run to completed on reference in simulated mode`, async () => {
    for (const suggestion of lesson.suggestedInputs!) {
      let conversation: { id: string; revision: number; state: unknown } = {
        id: `suggested-${lesson.id}`,
        revision: 0,
        state: null,
      };

      if (suggestion.requiresHistory) {
        const seed = await executeSandbox(
          {
            project: structuredClone(lesson.reference),
            input: lesson.input,
            conversation,
            budget: projectModelBudget,
            mode: 'simulated',
          },
          { simulatedModel: simulateProjectModel },
        );
        assert.equal(
          seed.status,
          'completed',
          `${lesson.id} seed turn for "${suggestion.label}" failed: ${seed.error}`,
        );
        assert.ok(
          seed.conversation,
          `${lesson.id} seed turn for "${suggestion.label}" did not return a committed conversation`,
        );
        conversation = seed.conversation;
      }

      const result = await executeSandbox(
        {
          project: structuredClone(lesson.reference),
          input: structuredClone(suggestion.input),
          conversation,
          budget: projectModelBudget,
          mode: 'simulated',
        },
        { simulatedModel: simulateProjectModel },
      );

      assert.equal(
        result.status,
        'completed',
        `${lesson.id} suggestion "${suggestion.label}" failed: ${result.error}`,
      );

      if (suggestion.requiresHistory) {
        assert.ok(
          result.events?.some(event => event.kind === 'tool-call'),
          `${lesson.id} follow-up "${suggestion.label}" should resolve session history and invoke a tool`,
        );
      }
    }
  });
}
