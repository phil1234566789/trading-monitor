// Fälle der Inducement-Alterseinstufung (vorher test/ageTier.test.js, erster Block). Format: test/chartTechnikCases.test.js.
import { classifyAge } from './index.ts';

const DAY = 24 * 3600;

export default {
  docs: {
    classifyAge: {
      text: 'Alter eines Levels in Handelssekunden (Wochenende zählt nicht, rechnet der Aufrufer vorher heraus): '
        + 'unter 1 Handelstag minor, 1 bis unter 5 medium, ab 5 major.',
      link: 'liquidität.md#inducement--klassifizierung-nach-alter',
    },
  },
  cases: [
    { fn: 'classifyAge', name: 'Unter 1 Handelstag: minor', description: '0 s und 1 Tag minus 1 s.', run: () => [classifyAge(0), classifyAge(DAY - 1)], expected: ['minor', 'minor'] },
    { fn: 'classifyAge', name: '1 bis unter 5 Handelstage: medium', description: 'Genau 1 Tag und 5 Tage minus 1 s.', run: () => [classifyAge(DAY), classifyAge(5 * DAY - 1)], expected: ['medium', 'medium'] },
    { fn: 'classifyAge', name: 'Ab 5 Handelstagen: major', description: 'Eine volle Kalenderwoche ohne Wochenende; 26 Tage bleiben major.', run: () => [classifyAge(5 * DAY), classifyAge(26 * DAY)], expected: ['major', 'major'] },
  ],
};
