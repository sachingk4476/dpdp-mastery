// One small function for scenario and boardroom answers.
// Today it returns the self-marking checklist. An AI model may be connected here later:
// keep the signature and return shape ({ mode, checklist, feedback? }).

export const CHECKLIST = [
  { k: 'issue', label: 'Issue spotted' },
  { k: 'clause', label: 'Clause correct' },
  { k: 'uncertainty', label: 'Uncertainty stated' },
  { k: 'action', label: 'Action clear' },
  { k: 'business', label: 'Business language used' }
];

export function evaluateAnswer(item, answer) {
  const hints = item.checklist || {};
  return {
    mode: 'self',
    answerLength: (answer || '').trim().split(/\s+/).filter(Boolean).length,
    checklist: CHECKLIST.map(c => ({ ...c, hint: hints[c.k] || '' }))
  };
}
